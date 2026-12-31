// Service worker: listens to the browser, keeps workspaces in step with their
// windows, and answers requests from the side panel, the Open/Find window and
// the options page.

import * as store from "./lib/store.js";
import * as ws from "./lib/workspaces.js";
import { login, logout, syncNow } from "./lib/sync.js";
import { suspendOthers, sweep } from "./lib/suspend.js";
import { forgetAsleep, movedAsleep, sleepLog, wokeUp } from "./lib/asleep.js";
import { aboutTabChanged, knownAbout, readAllAbout } from "./lib/about.js";
import * as parking from "./lib/parking.js";
import * as savedmark from "./lib/savedmark.js";
import { syncNames } from "./lib/namer.js";
import * as media from "./lib/media.js";
import * as closing from "./lib/closing.js";
import { SETTINGS_ID, linkMenu, looksLikeUrl, pageKey, placeWindow, savableUrl } from "./lib/model.js";
import { findCity, getWeather, getWeatherSettings, setWeatherSettings } from "./lib/weather.js";
import { readWorkona } from "./lib/workona.js";
import { holidayChoice } from "./lib/holidays.js";
import { DEFAULT_ENGINES, engineChoices, readOpenSearch, readPage, siteLabel } from "./lib/engines.js";
import { engineIcons } from "./lib/engineicons.js";

const RECENT_DAYS = 30; // how far back Open/Find looks for pages you closed
const PALETTE = { width: 760, height: 560 };
const TAB_SWITCHER = { width: 760, height: 820 }; // the open tabs: taller, as there are more of them

// ---- timers ----------------------------------------------------------------

const snapshotTimers = new Map();

// Snapshot a window soon. Repeated calls don't push the deadline back, so a
// page that keeps changing its title can't postpone it forever.
function snapshotLater(windowId, delay = 800) {
  if (windowId === undefined || windowId === chrome.windows.WINDOW_ID_NONE) return;
  const due = Date.now() + delay;
  const pending = snapshotTimers.get(windowId);
  if (pending) {
    if (pending.due <= due) return;
    clearTimeout(pending.timer);
  }
  const timer = setTimeout(() => {
    snapshotTimers.delete(windowId);
    store
      .locked(async () => {
        await ws.snapshotWindow(windowId);
        await ws.trackWindow(windowId); // a window nobody saved gets an unsaved workspace
      })
      .catch(console.error);
  }, delay);
  snapshotTimers.set(windowId, { timer, due });
}

let syncTimer = null;
function syncSoon(delay = 3000) {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => syncNow(), delay);
}

let nameTimer = null;
let nameOptions = {};
function namesSoon(options = {}) {
  const verifyAll = (nameOptions.verify && nameOptions.only === undefined) || (options.verify && options.only === undefined);
  nameOptions = { ...nameOptions, ...options };
  if (verifyAll) delete nameOptions.only;
  clearTimeout(nameTimer);
  nameTimer = setTimeout(() => {
    const opts = nameOptions;
    nameOptions = {};
    syncNames(opts).catch(console.error);
  }, 400);
}

ws.hooks.snapshotLater = (windowId) => snapshotLater(windowId, 1500);
ws.hooks.bindingsChanged = () => {
  namesSoon();
  menuSoon();
};
store.onDirty(() => syncSoon());

// ---- browser events --------------------------------------------------------

chrome.tabs.onCreated.addListener((tab) => snapshotLater(tab.windowId));
chrome.tabs.onUpdated.addListener((tabId, info, tab) => {
  if (info.status === "complete") wokeUp(tab).catch(() => {}).then(() => savedmark.lookSoon(tabId));
  savedmark.tabChanged(tabId, info);
  aboutTabChanged(tabId, info);
  media.soundChanged(tabId, info);
  if (parking.isParkingPage(info.url)) tidyStrays();
  if (info.url !== undefined || info.pinned !== undefined || info.groupId !== undefined || info.splitViewId !== undefined) snapshotLater(tab.windowId);
  else if (info.title !== undefined) snapshotLater(tab.windowId, 5000);
});
chrome.tabs.onRemoved.addListener((tabId, info) => {
  ws.forgetIntended(tabId);
  forgetAsleep(tabId);
  savedmark.tabGone(tabId);
  media.tabGone(tabId);
  parking.parkedTabGone(tabId).catch(console.error);
  if (!info.isWindowClosing) snapshotLater(info.windowId);
});
chrome.tabs.onMoved.addListener((_id, info) => snapshotLater(info.windowId));
chrome.tabs.onAttached.addListener((tabId, info) => {
  parking.parkedTabAttached(tabId).catch(console.error);
  snapshotLater(info.newWindowId);
  namesSoon({ verify: true });
});
chrome.tabs.onDetached.addListener((_id, info) => {
  snapshotLater(info.oldWindowId);
  namesSoon({ verify: true });
});
chrome.tabs.onActivated.addListener(async ({ tabId, windowId }) => {
  // Once you look at a tab we opened, its real address counts again.
  await ws.forgetIntended(tabId);
  snapshotLater(windowId);
});
chrome.tabs.onReplaced.addListener((addedTabId, removedTabId) => {
  ws.moveIntended(removedTabId, addedTabId);
  movedAsleep(removedTabId, addedTabId);
  savedmark.tabGone(removedTabId);
  parking.parkedTabReplaced(removedTabId, addedTabId).catch(console.error);
});
chrome.storage.local.onChanged.addListener(savedmark.storageChanged);

// ---- the parking window ----------------------------------------------------

// Closes a parking window the browser restored, as soon as it shows itself.
function tidyStrays() {
  store.locked(() => parking.closeStrays()).catch(console.error);
}

// A workspace with parked tabs changed (here or in another browser), or the
// setting was switched off.
chrome.storage.local.onChanged.addListener(async (changes) => {
  const off = changes["rec:" + SETTINGS_ID]?.newValue?.data?.keepAlive === false;
  const parked = Object.values(await parking.parkedTabs());
  if (off) await store.locked(() => parking.closeParking()).catch(console.error);
  else if (parked.some((t) => changes["rec:" + t.ws])) await store.locked(() => parking.trimParked()).catch(console.error);
});

if (chrome.tabGroups) {
  chrome.tabGroups.onUpdated.addListener((group) => snapshotLater(group.windowId));
  chrome.tabGroups.onMoved.addListener((group) => snapshotLater(group.windowId));
  chrome.tabGroups.onRemoved.addListener((group) => {
    ws.forgetGroup(group.id);
    snapshotLater(group.windowId);
  });
}

// Unsaved workspaces whose window was closed are dropped a little later, when
// it is clear the browser isn't quitting (see ws.windowClosed).
let tossTimer = null;
function tossSoon(delay = 4200) {
  clearTimeout(tossTimer);
  tossTimer = setTimeout(async () => {
    const waiting = await store.locked(() => ws.tossClosed()).catch(() => 0);
    if (waiting) tossSoon(5000);
  }, delay);
}

chrome.windows.onRemoved.addListener((windowId) => {
  parking.parkingWindowClosed(windowId).catch(console.error);
  setTimeout(() => store.locked(() => parking.closeIfAlone()).catch(console.error), 1200);
  store
    .locked(() => ws.windowClosed(windowId))
    .then((unsaved) => unsaved && tossSoon())
    .catch(console.error);
});
chrome.windows.onCreated.addListener((win) => {
  if (win.type !== "normal") return;
  // A window restored by the browser (e.g. "reopen closed window").
  setTimeout(() => store.locked(() => ws.rebindWindows({ only: win.id, minShared: 2 })).catch(console.error), 2000);
});
chrome.windows.onFocusChanged.addListener((windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) return void usedWindow(null); // you went to another app
  namesSoon({ verify: true, only: windowId });
  usedWindow(windowId);
});

// Windows, the one used last first, and when each was last in front. The
// browser itself only says when you last switched to a tab, which going from
// one window to another doesn't change (see paletteData).
let windowOrder = null;
async function usedWindow(windowId) {
  windowOrder ||= (await chrome.storage.session.get("windowOrder")).windowOrder || [];
  const [before] = windowOrder;
  const now = Date.now();
  if (windowId !== null) windowOrder = [windowId, ...windowOrder.filter((id) => id !== windowId)].slice(0, 50);
  const order = windowOrder;
  await store.sessUpdate("windowSeen", (seen) => {
    if (before !== undefined && before !== windowId) seen[before] = now - 1; // in front until just now
    if (windowId !== null) seen[windowId] = now;
    for (const id of Object.keys(seen)) if (!order.includes(Number(id))) delete seen[id];
  });
  await chrome.storage.session.set({ windowOrder });
}

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "sync") syncNow();
  if (alarm.name === "tick") {
    sweep().catch(console.error);
    store
      .locked(async () => {
        await ws.pruneBindings();
        await ws.tossClosed();
        await ws.pruneUnsaved();
        await ws.trackWindows();
        await parking.tidyParking();
      })
      .catch(console.error);
    namesSoon({ verify: true });
  }
});

chrome.commands.onCommand.addListener((command) => {
  if (command === "open-palette") openPalette().catch(console.error);
  if (command === "open-tabs") openPalette("tabs").catch(console.error);
  if (command === "suspend-others") suspendOthers().catch(console.error);
});

async function start() {
  await store.locked(() => parking.recoverParking()).catch(console.error);
  tidyStrays();
  await store.ensureDevice();
  await store.locked(() => ws.adoptNameIcons()).catch(console.error);
  chrome.alarms.create("tick", { periodInMinutes: 1 });
  chrome.alarms.create("sync", { periodInMinutes: 0.5 });
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
  // Windows come back gradually after a restart; look a few times.
  for (const delay of [1500, 6000, 20000]) {
    setTimeout(() => {
      store
        .locked(async () => {
          await ws.pruneBindings();
          await ws.rebindWindows({ minShared: 1 });
          await ws.trackWindows();
        })
        .catch(console.error);
    }, delay);
  }
  savedmark.lookAll().catch(() => {});
  readAllAbout().catch(() => {});
  syncSoon(3000);
  menuSoon(0, true);
}

chrome.runtime.onStartup.addListener(start);
chrome.runtime.onInstalled.addListener(start);

// ---- right-clicking a link -------------------------------------------------

// "Open in…" or "Save to…" a workspace (see linkMenu). Open in opens it the
// way a saved link opens in Open / Find: in the workspace's window if it is
// open, else the workspace opens where you are, as if you went to it. Save to
// keeps it as a saved link there (in its first section), named after the
// link's text on the page; the toolbar button shows a ✓ for a moment.
const OPEN_IN = "open-in";
const SAVE_TO = "save-to";
let menuTimer;
let menuShown = null; // what the menu holds now, so that it is only made again when that changes
let menuWork = Promise.resolve();

function menuSoon(delay = 1000, again = false) {
  if (again) menuShown = null;
  clearTimeout(menuTimer);
  menuTimer = setTimeout(() => (menuWork = menuWork.then(buildMenu).catch(console.error)), delay);
}

async function buildMenu() {
  const { workspaces, layout, bindings } = await describe();
  const items = linkMenu(workspaces, layout, new Set(Object.values(bindings)));
  const shown = JSON.stringify(items);
  if (shown === menuShown) return;
  menuShown = shown;
  await chrome.contextMenus.removeAll();
  if (!items.length) return;
  const make = (props) =>
    new Promise((resolve) =>
      chrome.contextMenus.create({ contexts: ["link"], targetUrlPatterns: ["http://*/*", "https://*/*"], ...props }, () => resolve(void chrome.runtime.lastError)),
    );
  for (const [parent, title] of [
    [OPEN_IN, "Open in…"],
    [SAVE_TO, "Save to…"],
  ]) {
    await make({ id: parent, title });
    for (const item of items) await make({ id: `${parent}:${item.id}`, parentId: parent, title: item.title });
  }
}

function menuClicked(info, tab) {
  const [parent, wsId] = String(info.menuItemId).split(/:(.*)/);
  if (!wsId || !info.linkUrl) return;
  if (parent === SAVE_TO) return saveLinkTo(wsId, info, tab).catch(console.error);
  if (parent !== OPEN_IN) return;
  const windowId = tab && !tab.incognito && tab.windowId >= 0 ? tab.windowId : undefined;
  return store.locked(() => ws.openLink(wsId, info.linkUrl, { windowId })).catch(console.error);
}

async function saveLinkTo(wsId, info, tab) {
  const onPage = tab?.id >= 0;
  const title = onPage ? await linkText(tab.id, info.frameId, info.linkUrl) : "";
  await store.locked(() => ws.addLink(wsId, { url: info.linkUrl, title }));
  if (!onPage) return;
  await chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: "#2e7d32" }).catch(() => {});
  await chrome.action.setBadgeText({ tabId: tab.id, text: "✓" }).catch(() => {});
  setTimeout(() => chrome.action.setBadgeText({ tabId: tab.id, text: "" }).catch(() => {}), 2500);
}

// What the link says on the page: a better name for it than its address. The
// page itself isn't fetched: following a link can do things (sign you in once,
// unsubscribe you).
async function linkText(tabId, frameId, href) {
  try {
    const [found] = await chrome.scripting.executeScript({
      target: { tabId, frameIds: [frameId ?? 0] },
      func: (href) => {
        const a = [...document.querySelectorAll("a[href]")].find((x) => x.href === href);
        return (a?.innerText || a?.title || a?.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 200);
      },
      args: [href],
    });
    return found?.result || "";
  } catch {
    return "";
  }
}
chrome.contextMenus.onClicked.addListener(menuClicked);
// For the tests: the menu as it is now, and a click on it.
const linkMenuNow = async () => (await buildMenu(), JSON.parse(menuShown));

// Workspaces made, renamed, archived or moved, here or by sync.
chrome.storage.local.onChanged.addListener((changes) => {
  if (Object.keys(changes).some((k) => k.startsWith("rec:"))) menuSoon();
});

// ---- Open/Find window ------------------------------------------------------

// mode "tabs": the open tabs only (⌘⇧A). Its shortcut again closes it; the
// other one swaps it for the other kind.
async function openPalette(mode = "") {
  const { paletteWindow, paletteMode = "" } = await chrome.storage.session.get(["paletteWindow", "paletteMode"]);
  if (paletteWindow) {
    const open = await chrome.windows.get(paletteWindow).catch(() => null);
    if (open) {
      await chrome.windows.remove(paletteWindow).catch(() => {});
      if (paletteMode === mode) return;
    }
  }
  let target = await chrome.windows.getLastFocused({ windowTypes: ["normal"], populate: true }).catch(() => null);
  if (target && (await parking.isParking(target))) target = null;
  const size = { ...(mode === "tabs" ? TAB_SWITCHER : PALETTE) };
  const shown = target && target.state !== "minimized" && target.width;
  if (shown) size.height = Math.min(size.height, Math.max(PALETTE.height, target.height - 80));
  const opts = { url: `ui/palette.html?win=${target?.id ?? ""}${mode ? `&mode=${mode}` : ""}`, type: "popup", focused: true, ...size };
  if (shown) {
    opts.left = Math.round(target.left + (target.width - size.width) / 2);
    opts.top = Math.round(target.top + Math.max(40, (target.height - size.height) / 3));
  }
  const win = await chrome.windows.create(opts);
  await chrome.storage.session.set({ paletteWindow: win.id, paletteMode: mode });
}

// The browser refuses positions that are mostly off screen; then it chooses.
// `screen` is the usable part of the screen it was asked for from, `from` the
// window to put it beside.
function createWindow(screen, from, options = {}) {
  const at = placeWindow(screen, from?.state === "normal" ? from : null);
  return chrome.windows.create({ focused: true, ...options, ...at }).catch(() => chrome.windows.create({ focused: true, ...options }));
}

// A page's text, or "" if it doesn't come within a few seconds. Without
// cookies: it is only read for the site's name.
async function fetchText(url) {
  try {
    const res = await fetch(url, { credentials: "omit", redirect: "follow", signal: AbortSignal.timeout(6000) });
    if (!res.ok || !/html|xml/i.test(res.headers.get("content-type") || "")) return "";
    return (await res.text()).slice(0, 400_000);
  } catch {
    return "";
  }
}

async function normalWindow(windowId) {
  if (windowId == null) return null;
  const win = await chrome.windows.get(windowId, { populate: true }).catch(() => null);
  return win && win.type === "normal" && !(await parking.isParking(win)) ? win : null;
}

// ---- requests from our pages -----------------------------------------------

async function describe() {
  const [recs, layoutRec, settings, bindings, cfg, intended] = await Promise.all([
    store.getRecs(),
    store.getLayoutRec(),
    store.getSettings(),
    ws.getBindings(),
    store.getCfg(),
    store.sess("intended"),
  ]);
  const workspaces = {};
  for (const r of recs) {
    if (r.kind !== "workspace" || r.deleted) continue;
    workspaces[r.id] = {
      id: r.id,
      name: r.data.name,
      icon: r.data.icon || "",
      tabs: r.data.tabs || [],
      groups: r.data.groups || {},
      links: r.data.links || [],
      archived: !!r.data.archived,
      unsaved: !!r.data.unsaved,
    };
  }
  return { workspaces, layout: layoutRec.data, settings, bindings, cfg, intended };
}

// Tabs with what their page says about itself, where that is known.
const withAbout = (tabs, about) => tabs.map((t) => (about[pageKey(t.url)] ? { ...t, about: about[pageKey(t.url)] } : t));

const api = {
  async state({ windowId }) {
    const { workspaces, layout, settings, bindings, cfg } = await describe();
    const about = await knownAbout();
    for (const w of Object.values(workspaces)) w.tabs = withAbout(w.tabs, about);
    const { devices = [], namerError = null } = await chrome.storage.session.get(["devices", "namerError"]);
    let unsavedTabs = 0;
    if (windowId != null && !bindings[windowId]) {
      const tabs = await chrome.tabs.query({ windowId }).catch(() => []);
      unsavedTabs = tabs.filter((t) => savableUrl(t.pendingUrl || t.url)).length;
    }
    return {
      workspaces,
      layout,
      settings,
      bindings,
      currentWorkspace: bindings[windowId] || null,
      unsavedTabs,
      devices,
      namerError,
      collapsed: cfg.collapsed || {},
      sync: {
        serverUrl: cfg.serverUrl || "",
        username: cfg.username || "",
        deviceName: cfg.deviceName || "",
        signedIn: !!cfg.token,
        lastSyncAt: cfg.lastSyncAt || 0,
        lastError: cfg.lastError || null,
      },
    };
  },

  async paletteData({ windowId }) {
    const { workspaces, layout, settings, bindings, cfg, intended } = await describe();
    const sectionOf = {};
    for (const s of layout.sections) for (const id of s.workspaces) sectionOf[id] = s.name;
    const openIds = new Set(Object.values(bindings));
    const savedTitle = {};
    for (const w of Object.values(workspaces)) for (const t of w.tabs) savedTitle[t.url] = t.title;

    const windows = await parking.realWindows();
    const live = windows.flatMap((w) => w.tabs).sort((x, y) => x.windowId - y.windowId || x.index - y.index);
    const minimized = new Set(windows.filter((w) => w.state === "minimized").map((w) => w.id));
    const windowSeen = await store.sess("windowSeen");
    const liveTabs = [];
    const noSplit = chrome.tabs.SPLIT_VIEW_ID_NONE ?? -1;
    const inSplit = (t) => t && t.splitViewId !== undefined && t.splitViewId !== noSplit;
    for (const [at, tab] of live.entries()) {
      const url = intended[tab.id] || tab.pendingUrl || tab.url;
      if (!savableUrl(url)) continue;
      const wsId = bindings[tab.windowId] || null;
      // Which half of a split view it is, going by its neighbour in the window.
      const pairs = (other) => inSplit(other) && other.windowId === tab.windowId && other.splitViewId === tab.splitViewId;
      const side = !inSplit(tab) ? "" : pairs(live[at + 1]) ? "left" : pairs(live[at - 1]) ? "right" : "";
      liveTabs.push({ tabId: tab.id, windowId: tab.windowId, index: tab.index, minimized: minimized.has(tab.windowId), asleep: !!tab.discarded || !!intended[tab.id], url, title: (intended[tab.id] && savedTitle[url]) || tab.title || url, wsId, side, pinned: !!tab.pinned, active: !!tab.active, playing: !!tab.audible, muted: !!tab.mutedInfo?.muted, at: intended[tab.id] ? 0 : Math.max(tab.lastAccessed || 0, (tab.active && windowSeen[tab.windowId]) || 0) }); // `at`: last looked at; 0 if not since it was opened
    }
    // Tabs of a closed workspace that are still running say what they show now.
    const parked = await parking.parkedTabs();
    const running = new Map((await Promise.all(Object.keys(parked).map((id) => chrome.tabs.get(Number(id)).catch(() => null)))).filter(Boolean).map((t) => [t.id, t]));
    const closedTabs = async (w) => {
      if (!Object.values(parked).some((t) => t.ws === w.id)) return w.tabs;
      const ids = await parking.parkedFor(w.id, w.tabs);
      return w.tabs.map((t, i) => {
        const tab = running.get(ids[i]);
        if (!tab) return t;
        const title = tab.discarded || intended[tab.id] || looksLikeUrl(tab.title) ? t.title : tab.title;
        return { ...t, title, shows: intended[tab.id] || tab.url, running: !tab.discarded, liveTabId: tab.id, playing: !!tab.audible, muted: !!tab.mutedInfo?.muted, at: intended[tab.id] ? 0 : tab.lastAccessed || 0 };
      });
    };
    const about = await knownAbout();
    const tabsOf = {};
    for (const w of Object.values(workspaces)) tabsOf[w.id] = openIds.has(w.id) ? [] : withAbout(await closedTabs(w), about);
    const { windowOrder = [] } = await chrome.storage.session.get("windowOrder");
    return {
      workspaces: Object.values(workspaces).map((w) => ({
        id: w.id,
        name: w.name,
        icon: w.icon,
        section: w.unsaved ? "Unsaved" : sectionOf[w.id] || "",
        unsaved: w.unsaved,
        open: openIds.has(w.id),
        tabCount: w.tabs.length,
        recent: cfg.recent?.[w.id] || 0,
        seen: windowSeen[Object.keys(bindings).find((id) => bindings[id] === w.id)] || 0, // its window, last in front
        tabs: tabsOf[w.id],
        links: w.links,
        groups: w.groups || {},
        archived: w.archived,
      })),
      liveTabs: withAbout(liveTabs, about),
      // The tab you were on when you opened this, if it is one that can be kept.
      currentTab: liveTabs.find((t) => live.some((x) => x.id === t.tabId && x.active && x.windowId === windowId)) || null,
      sections: layout.sections.map((s) => ({ id: s.id, name: s.name })),
      // Windows, the one used last first (as far as is known).
      windowOrder,
      // `on`: the page you looked at last there.
      windows: windows
        .filter((w) => !w.incognito)
        .map((w) => ({ id: w.id, wsId: bindings[w.id] || null, tabs: w.tabs.length, on: w.tabs.filter((t) => /^https?:/.test(t.url || "")).sort((x, y) => (y.lastAccessed || 0) - (x.lastAccessed || 0))[0]?.title || "" })),
      // How many tabs Close other tabs and Close duplicate tabs would close.
      counts: await closing.closeCounts(windows, windowId, windowOrder),
      settings,
      currentWorkspace: bindings[windowId] || null,
    };
  },

  // What tabs play, or were paused: { [tabId]: { title, artist, state } }.
  nowPlaying: () => media.nowPlaying(),
  setPlaying: ({ tabId, play }) => media.setPlaying(tabId, !!play),

  open: ({ wsId, windowId, newWindow, url }) => store.locked(() => ws.openWorkspace(wsId, { windowId, newWindow, url })),

  createWorkspace: ({ name, sectionId, windowId, open = true }) =>
    store.locked(async () => {
      const id = await ws.createWorkspace({ name, sectionId });
      if (open) await ws.openWorkspace(id, { windowId });
      return id;
    }),

  // Turn an ordinary window into a workspace, keeping its tabs.
  adoptWindow: ({ windowId, name, sectionId }) =>
    store.locked(async () => {
      if (!(await normalWindow(windowId))) throw new Error("That window can't become a workspace.");
      const bound = (await ws.getBindings())[windowId];
      if (!bound) return ws.createWorkspace({ name, sectionId, fromWindowId: windowId });
      if (!(await store.getRec(bound))?.data?.unsaved) throw new Error("That window already is a workspace.");
      return ws.saveWorkspace(bound, { name, sectionId });
    }),

  // Name an unsaved workspace and put it in a section.
  saveWorkspace: ({ wsId, name, sectionId }) => store.locked(() => ws.saveWorkspace(wsId, { name, sectionId })),

  renameWorkspace: ({ wsId, name }) => store.locked(() => ws.renameWorkspace(wsId, name)),
  setWorkspaceIcon: ({ wsId, icon }) => store.locked(() => ws.setWorkspaceIcon(wsId, icon)),
  sleepLog: () => sleepLog(),
  // Both take `newWorkspace` (a name) instead of `wsId` to make the workspace first, and return its id.
  saveTabTo: ({ tabId, wsId, newWorkspace, groupId, groupName }) => store.locked(() => ws.saveTabTo(tabId, wsId, { newWorkspace, groupId, groupName })),
  moveTabTo: ({ tabId, wsId, newWorkspace, group, groupName }) => store.locked(() => ws.moveTabTo(tabId, wsId, { newWorkspace, group, groupName })),
  nameIcons: () => store.locked(() => ws.adoptNameIcons({ all: true })),
  deleteWorkspace: ({ wsId }) => store.locked(() => ws.deleteWorkspace(wsId)),
  closeWorkspace: ({ wsId }) => store.locked(() => ws.closeWorkspace(wsId)),
  moveWorkspace: ({ wsId, sectionId, index }) => store.locked(() => ws.moveWorkspace(wsId, sectionId, index)),
  removeTab: ({ wsId, index }) => store.locked(() => ws.removeTab(wsId, index)),
  archiveWorkspace: ({ wsId }) => store.locked(() => ws.archiveWorkspace(wsId)),
  restoreWorkspace: ({ wsId }) => store.locked(() => ws.restoreWorkspace(wsId)),

  // Saved links. addLink with `windowId` and no `url` saves that window's current tab.
  addLink: ({ wsId, url, title, note, groupId, index, windowId }) =>
    store.locked(() => ws.addLink(wsId, { url, title, note, groupId, index, fromWindowId: url ? undefined : windowId })),
  removeLink: ({ wsId, linkId }) => store.locked(() => ws.removeLink(wsId, linkId)),
  renameLink: ({ wsId, linkId, title }) => store.locked(() => ws.renameLink(wsId, linkId, title)),
  describeLink: ({ wsId, linkId, text }) => store.locked(() => ws.describeLink(wsId, linkId, text)),
  moveLink: ({ wsId, linkId, groupId, index }) => store.locked(() => ws.moveLink(wsId, linkId, groupId, index)),
  addLinkGroup: ({ wsId, name }) => store.locked(() => ws.addLinkGroup(wsId, name)),
  renameLinkGroup: ({ wsId, groupId, name }) => store.locked(() => ws.renameLinkGroup(wsId, groupId, name)),
  removeLinkGroup: ({ wsId, groupId }) => store.locked(() => ws.removeLinkGroup(wsId, groupId)),
  moveLinkGroup: ({ wsId, groupId, index }) => store.locked(() => ws.moveLinkGroup(wsId, groupId, index)),
  openLink: ({ wsId, url, windowId, newWindow }) => store.locked(() => ws.openLink(wsId, url, { windowId, newWindow })),

  // `text` is the contents of a Workona export file.
  importWorkona: ({ text }) => {
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error("That file isn't JSON.");
    }
    const found = readWorkona(data);
    return store.locked(() => ws.importWorkspaces(found));
  },
  addSection: ({ name }) => store.locked(() => ws.addSection(name)),
  renameSection: ({ sectionId, name }) => store.locked(() => ws.renameSection(sectionId, name)),
  deleteSection: ({ sectionId }) => store.locked(() => ws.deleteSection(sectionId)),
  moveSection: ({ sectionId, index }) => store.locked(() => ws.moveSection(sectionId, index)),

  setCollapsed: ({ sectionId, collapsed }) => store.setCfg((c) => ({ collapsed: { ...c.collapsed, [sectionId]: !!collapsed } })),

  async openUrl({ url, windowId, newWindow }) {
    const win = newWindow ? null : await normalWindow(windowId);
    if (!win) return chrome.windows.create({ url, focused: true });
    await chrome.tabs.create({ windowId: win.id, url, active: true });
    await chrome.windows.update(win.id, { focused: true, ...(win.state === "minimized" ? { state: "normal" } : {}) });
  },

  // A new window on the screen it was asked for from (`screen`: its usable
  // part). Left to itself the browser puts it wherever its last window was,
  // which may be another screen. Which Space it is on is up to the system:
  // a new window goes to the one you are looking at.
  // `incognito` makes it a private one. TabStead doesn't see into those (unless
  // allowed to at brave://extensions), so then the browser tells it nothing back.
  async newWindow({ windowId, screen, incognito = false }) {
    const win = await createWindow(screen, await normalWindow(windowId), incognito ? { incognito: true } : {});
    return win?.id ?? null;
  },

  // The tab you are on, popped out into a new window there; with `incognito`,
  // a private one.
  moveTabOut: ({ tabId, screen, incognito = false }) =>
    store.locked(async () => {
      const from = await normalWindow((await chrome.tabs.get(tabId)).windowId);
      return ws.moveTabOut(tabId, (options) => createWindow(screen, from, options), { incognito });
    }),

  // A tab into another open window, and you with it.
  async moveTabToWindow({ tabId, windowId }) {
    await store.locked(() => ws.moveTabToWindow(tabId, windowId));
    const { state } = await chrome.windows.get(windowId);
    await chrome.tabs.update(tabId, { active: true });
    await chrome.windows.update(windowId, { focused: true, ...(state === "minimized" ? { state: "normal" } : {}) });
  },

  // A tab or a page beside the tab you are on (`anchorTabId`, else the active
  // tab of `windowId`), the two in a split view. See ws.splitBeside.
  splitBeside: ({ anchorTabId, windowId, tabId, url, side }) =>
    store.locked(async () => {
      let anchor = anchorTabId;
      if (anchor == null) {
        const win = await normalWindow(windowId);
        anchor = win?.tabs.find((t) => t.active)?.id;
      }
      if (anchor == null) throw new Error("There is no tab here to go beside.");
      return ws.splitBeside(anchor, { tabId, url, side });
    }),

  // For a new search engine: the site's name, from the page pasted or else
  // its home page, and the address its own OpenSearch description gives.
  async lookupEngine({ url }) {
    let raw = url.trim().replace(/\{searchTerms\}|%s/g, "search");
    if (!/^https?:\/\//i.test(raw)) raw = "https://" + raw;
    const page = new URL(raw);
    let found = readPage(await fetchText(page.href), page.href, engineChoices(url)[0]?.query);
    const bare = found.name.toLowerCase() === siteLabel(page.hostname);
    if (bare && !found.openSearch && page.pathname !== "/") found = readPage(await fetchText(page.origin + "/"), page.origin + "/");
    const open = found.openSearch ? readOpenSearch(await fetchText(found.openSearch)) : { name: "", url: "" };
    return { name: open.name || found.name, url: open.url };
  },

  addEngine: ({ name, keyword, url }) =>
    store.locked(async () => {
      const rec = await store.getSettingsRec();
      const engines = rec.data.engines || DEFAULT_ENGINES;
      name = (name || "").trim();
      keyword = (keyword || "").trim();
      if (!name || !url?.includes("%s")) throw new Error("That engine needs a name and an address with %s in it.");
      const same = engines.find((e) => e.keyword && e.keyword.toLowerCase() === keyword.toLowerCase());
      if (keyword && same) throw new Error(`“${keyword}” is already ${same.name}'s shortcut.`);
      const engine = { id: "e_" + Math.random().toString(36).slice(2, 10), name, keyword, url };
      await store.saveRec({ ...rec, id: SETTINGS_ID, kind: "settings", deleted: false, data: { ...rec.data, engines: [...engines, engine] } });
      return engine;
    }),

  // Every bookmark, with the folder it is in.
  async bookmarks() {
    const out = [];
    const walk = (nodes, path) => {
      for (const node of nodes) {
        if (node.url) {
          if (savableUrl(node.url)) out.push({ url: node.url, title: node.title || node.url, folder: path.join(" › ") });
        } else if (node.children) {
          walk(node.children, node.title ? [...path, node.title] : path);
        }
      }
    };
    walk(await chrome.bookmarks.getTree(), []);
    return out;
  },

  // The icons of these search engines' sites, as far as known (engineicons.js).
  async engineIcons({ engines = [] }) {
    return engineIcons(engines);
  },

  // Pages you were on lately, newest first: what the browser lists as
  // recently closed, then its history. Stays in the browser; never stored or
  // synced. One row per page, however often it was visited.
  async recentPages() {
    const [sessions, visits] = await Promise.all([
      chrome.sessions.getRecentlyClosed().catch(() => []),
      chrome.history.search({ text: "", startTime: Date.now() - RECENT_DAYS * 86_400_000, maxResults: 3000 }).catch(() => []),
    ]);
    const closed = sessions.flatMap((s) => (s.tab ? [s.tab] : s.window?.tabs || []).map((t) => ({ url: t.url, title: t.title, at: s.lastModified * 1000 })));
    const all = [...closed, ...visits.map((v) => ({ url: v.url, title: v.title, at: v.lastVisitTime }))].filter((p) => savableUrl(p.url));
    const seen = new Set();
    return all
      .sort((a, b) => b.at - a.at)
      .filter((p) => !seen.has(pageKey(p.url)) && seen.add(pageKey(p.url)))
      .map((p) => ({ ...p, title: p.title || p.url }));
  },

  async gotoTab({ tabId }) {
    const tab = await chrome.tabs.get(tabId);
    await chrome.windows.update(tab.windowId, { focused: true });
    await chrome.tabs.update(tabId, { active: true });
  },

  saveSettings: ({ patch }) =>
    store.locked(async () => {
      const rec = await store.getSettingsRec();
      await store.saveRec({ ...rec, id: SETTINGS_ID, kind: "settings", deleted: false, data: { ...rec.data, ...patch } });
    }),

  // Weather on the new tab page: this browser only, off unless turned on.
  weather: () => getWeather(),
  weatherSettings: () => getWeatherSettings(),
  setWeatherSettings: ({ patch }) => setWeatherSettings(patch),
  findCity: ({ name }) => findCity(name),

  // Holidays on the new tab page: this browser only, on unless turned off.
  holidaySettings: async () => holidayChoice(await store.getCfg()),
  setHolidaySettings: ({ patch }) => store.setCfg((c) => ({ holidays: { ...holidayChoice(c), ...patch } })),

  async login(args) {
    await login(args);
    await syncNow();
    return (await store.getCfg()).lastError;
  },
  async logout() {
    await logout();
  },
  async setDeviceName({ deviceName }) {
    await store.setCfg({ deviceName: (deviceName || "").trim() || "Browser" });
    syncSoon(500);
  },
  async syncNow() {
    await syncNow();
    return (await store.getCfg()).lastError;
  },

  suspendOthers: () => suspendOthers(),
  openPalette: ({ mode } = {}) => openPalette(mode),
  closeTab: ({ tabId }) => chrome.tabs.remove(tabId),
  // Closing from Open / Find; each returns what its reopen… needs for ⌘Z.
  closeTabs: ({ tabIds }) => closing.closeTabs(tabIds),
  closeOtherTabs: ({ windowId }) => closing.closeOtherTabs(windowId),
  closeDuplicates: ({ windowId, everywhere }) => closing.closeDuplicates(windowId, !!everywhere),
  reopenTabs: ({ tabs }) => closing.reopenTabs(tabs),
  closeWorkspaces: ({ wsIds }) => store.locked(() => closing.closeWorkspaces(wsIds)),
  reopenWorkspaces: ({ closed }) => store.locked(() => closing.reopenWorkspaces(closed)),
  async checkNamer() {
    await syncNames({ verify: true });
    return (await chrome.storage.session.get("namerError")).namerError || null;
  },

  async exportData() {
    const { workspaces, layout, settings } = await describe();
    return { exportedAt: new Date().toISOString(), layout, workspaces: Object.values(workspaces).filter((w) => !w.unsaved), settings };
  },
};

async function dispatch(message) {
  const handler = api[message?.type];
  if (!handler) throw new Error("Unknown request: " + message?.type);
  return handler(message);
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  dispatch(message).then(
    (result) => sendResponse({ ok: true, result }),
    (err) => {
      console.error(message?.type, err);
      sendResponse({ ok: false, error: String(err?.message || err) });
    }
  );
  return true;
});

// For automated tests and for poking around in the service worker console.
globalThis.tabstead = { dispatch, usedWindow, syncNow, store, ws, parking, linkMenuNow, menuClicked };
