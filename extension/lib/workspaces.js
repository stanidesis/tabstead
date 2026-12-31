// Workspaces ↔ browser windows.
//
// A window can be "bound" to one workspace. While bound, the workspace's tab
// list simply mirrors the window (snapshotWindow). Switching workspaces swaps
// the window's tabs. Everything exported here expects the caller to hold the
// store lock (store.locked), except where noted.

import * as store from "./store.js";
import * as linkOps from "./links.js";
import { aboutPage } from "./about.js";
import { dropParked, isParking, park, parkedFor, realWindows } from "./parking.js";
import { putToSleep, sleepEarly, sleepingIconFor } from "./asleep.js";
import {
  LAYOUT_ID,
  looksLikeUrl,
  moveSection as moveSectionIn,
  GROUP_COLORS,
  normalizeTabs,
  overlap,
  placeWorkspace,
  pruneGroups,
  removeFromLayout,
  sameGroups,
  sameStructure,
  savableUrl,
  uid,
  DEFAULT_SECTION_ID,
  asIcon,
  splitIcon,
  unsavedName,
} from "./model.js";

const BUSY_TTL_MS = 30_000;
const LAZY_TIMEOUT_MS = 10_000;

// Set by background.js.
export const hooks = {
  bindingsChanged: () => {},
  snapshotLater: (_windowId) => {},
};

// ---- bindings --------------------------------------------------------------

export async function getBindings() {
  return store.sess("bindings");
}

export async function windowOf(workspaceId) {
  const bindings = await getBindings();
  const id = Object.keys(bindings).find((w) => bindings[w] === workspaceId);
  return id === undefined ? null : Number(id);
}

// A workspace leaves its window: `recent` is from when it was opened, and you
// may have used it long since.
async function leaves(windowId, workspaceId) {
  const [seen, { windowOrder = [] }] = await Promise.all([store.sess("windowSeen"), chrome.storage.session.get("windowOrder")]);
  const last = windowOrder[0] === Number(windowId) ? Date.now() - 1 : seen[windowId] || 0;
  await store.setCfg((c) => ({ recent: { ...c.recent, [workspaceId]: Math.max(c.recent?.[workspaceId] || 0, last) } }));
}

async function bind(windowId, workspaceId) {
  const before = (await getBindings())[windowId];
  if (before && before !== workspaceId) await leaves(windowId, before);
  await store.sessUpdate("bindings", (b) => {
    for (const w of Object.keys(b)) if (b[w] === workspaceId) delete b[w];
    b[windowId] = workspaceId;
  });
  await store.setCfg((c) => ({ recent: { ...c.recent, [workspaceId]: Date.now() } }));
  hooks.bindingsChanged();
}

export async function unbind(windowId) {
  const bindings = await getBindings();
  if (!(windowId in bindings)) return;
  await leaves(windowId, bindings[windowId]);
  await store.sessUpdate("bindings", (b) => {
    delete b[windowId];
  });
  hooks.bindingsChanged();
}

async function setBusy(windowId) {
  await store.sessUpdate("busy", (b) => {
    b[windowId] = Date.now();
  });
}

async function clearBusy(windowId) {
  await store.sessUpdate("busy", (b) => {
    delete b[windowId];
  });
  hooks.snapshotLater(windowId);
}

// Drop bindings for windows that no longer exist.
export async function pruneBindings() {
  const bindings = await getBindings();
  const open = new Set((await chrome.windows.getAll({ windowTypes: ["normal"] })).map((w) => String(w.id)));
  const gone = Object.keys(bindings).filter((w) => !open.has(w));
  if (!gone.length) return;
  await store.sessUpdate("bindings", (b) => {
    for (const w of gone) delete b[w];
  });
  hooks.bindingsChanged();
}

// After a browser restart window ids are new, so recognise restored windows
// by their tabs. `minShared` guards against matching on a single common tab.
//
// A window that was given an unsaved workspace before its tabs had all come
// back counts as free too: if it turns out to be a workspace we know, it
// goes to that one and the stand-in is dropped.
export async function rebindWindows({ minShared = 2, only } = {}) {
  const bindings = await getBindings();
  const taken = new Set(Object.values(bindings));
  const all = await store.getWorkspaces();
  const standIn = new Set(all.filter((w) => w.data.unsaved && !linkCount(w)).map((w) => w.id));
  const workspaces = all.filter((w) => !taken.has(w.id) && !w.data.archived && w.data.tabs?.length);
  if (!workspaces.length) return;
  const windows = await realWindows();
  const candidates = [];
  for (const win of windows) {
    if ((bindings[win.id] && !standIn.has(bindings[win.id])) || (only !== undefined && win.id !== only)) continue;
    const urls = win.tabs.map((t) => t.pendingUrl || t.url).filter(savableUrl);
    for (const ws of workspaces) {
      const { score, shared } = overlap(urls, ws.data.tabs.map((t) => t.url));
      if (score >= 0.6 && shared >= minShared) candidates.push({ windowId: win.id, wsId: ws.id, score });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  const usedWindows = new Set();
  for (const c of candidates) {
    if (usedWindows.has(c.windowId) || taken.has(c.wsId)) continue;
    usedWindows.add(c.windowId);
    taken.add(c.wsId);
    const was = bindings[c.windowId];
    await bind(c.windowId, c.wsId);
    if (was) await store.dropRec(was);
  }
}

// ---- unsaved workspaces ------------------------------------------------------
//
// Every ordinary window with pages in it has a workspace. One that nobody
// saved gets an unsaved workspace: kept on this browser only, under a made-up
// name, until it is saved (given a section) or its window is closed.

const linkCount = (rec) => (rec.data.links || []).reduce((n, g) => n + g.items.length, 0);

// Give the window an unsaved workspace, unless it has a workspace already or
// nothing worth keeping. Returns the workspace's id, or null.
export async function trackWindow(windowId) {
  if ((await getBindings())[windowId]) return null;
  const busy = (await store.sess("busy"))[windowId];
  if (busy && Date.now() - busy < BUSY_TTL_MS) return null;
  const win = await chrome.windows.get(windowId, { populate: true }).catch(() => null);
  if (!win || win.type !== "normal" || win.incognito || (await isParking(win))) return null;
  if (!win.tabs.some((t) => savableUrl(t.pendingUrl || t.url))) return null;
  // It may be a window we know, reopened.
  await rebindWindows({ only: windowId });
  const now = (await getBindings())[windowId];
  if (now) return now;
  const id = uid("w_");
  const { name, icon } = unsavedName((await store.getWorkspaces()).map((w) => w.data.name));
  await store.saveRec({ id, kind: "workspace", deleted: false, data: { name, icon, unsaved: true, tabs: [] } });
  await bind(windowId, id);
  await snapshotWindow(windowId);
  return id;
}

export async function trackWindows() {
  for (const win of await realWindows()) await trackWindow(win.id);
}

// The window is gone. An unsaved workspace goes with it, but not at once:
// when the whole browser is quitting its windows close too, and those are to
// come back next time. tossClosed() decides a little later, if we are still here.
export async function windowClosed(windowId) {
  const wsId = (await getBindings())[windowId];
  if (!wsId) return false;
  await unbind(windowId);
  const rec = await store.getRec(wsId);
  if (!rec?.data?.unsaved) return false;
  await store.sessUpdate("tossing", (m) => {
    m[wsId] = Date.now();
  });
  return true;
}

const TOSS_AFTER_MS = 4000;
const TOSS_ALONE_MS = 15_000;

// Drop the unsaved workspaces whose windows were closed by hand. With no
// window left at all the browser may be on its way out, so that waits longer.
// Returns how many are still waiting.
export async function tossClosed() {
  const tossing = await store.sess("tossing");
  const ids = Object.keys(tossing);
  if (!ids.length) return 0;
  const windows = await realWindows();
  const done = [];
  for (const id of ids) {
    const age = Date.now() - tossing[id];
    if ((await windowOf(id)) !== null) done.push(id); // its window came back
    else if (age >= (windows.length ? TOSS_AFTER_MS : TOSS_ALONE_MS)) {
      const rec = await store.getRec(id);
      if (rec?.data?.unsaved) await store.dropRec(id);
      done.push(id);
    }
  }
  if (done.length) {
    await store.sessUpdate("tossing", (m) => {
      for (const id of done) delete m[id];
    });
    hooks.bindingsChanged();
  }
  return ids.length - done.length;
}

// Unsaved workspaces with nothing in them and no window are not worth keeping.
export async function pruneUnsaved() {
  const open = new Set(Object.values(await getBindings()));
  for (const rec of await store.getWorkspaces()) {
    if (rec.data.unsaved && !open.has(rec.id) && !rec.data.tabs?.length && !linkCount(rec)) await store.dropRec(rec.id);
  }
}

// Make an unsaved workspace a real one: named, in a section, and synced.
export async function saveWorkspace(wsId, { name, sectionId, index } = {}) {
  const rec = await store.getRec(wsId);
  if (!rec || rec.deleted) throw new Error("That workspace no longer exists.");
  if (rec.data.unsaved) {
    const typed = splitIcon(name);
    const { unsaved, ...data } = rec.data;
    // The made-up icon belongs to the made-up name; a new name starts without it.
    const renamed = typed.name && typed.name !== data.name;
    const icon = typed.icon || (renamed ? "" : data.icon);
    await store.saveRec({ ...rec, data: { ...data, name: typed.name || data.name, ...(icon ? { icon } : { icon: undefined }) }, base: [] });
  }
  await updateLayout((layout) => placeWorkspace(layout, wsId, sectionId, index));
  hooks.bindingsChanged();
  return wsId;
}

// ---- window → workspace ----------------------------------------------------

function liveUrl(tab, intended) {
  return intended[tab.id] || tab.pendingUrl || tab.url;
}

// ---- tab groups ------------------------------------------------------------
//
// The browser's group ids only last for a session, so each group gets an id
// of ours; the session map "groups" remembers which is which.

async function liveGroups(windowId) {
  if (!chrome.tabGroups) return new Map();
  const list = await chrome.tabGroups.query({ windowId }).catch(() => []);
  return new Map(list.map((g) => [g.id, g]));
}

// browser group id → our id, for every group in `live`. A group we haven't
// seen before (new, or the browser restarted) is recognised by the saved
// group of the pages in it; otherwise it gets a new id.
async function groupKeys(live, tabs, intended, saved) {
  const known = await store.sess("groups");
  const keys = new Map();
  const used = new Set();
  for (const id of live.keys()) {
    if (!known[id] || used.has(known[id])) continue;
    keys.set(id, known[id]);
    used.add(known[id]);
  }
  const savedGroup = new Map(saved.filter((t) => t.group).map((t) => [t.url, t.group]));
  const fresh = {};
  for (const id of live.keys()) {
    if (keys.has(id)) continue;
    const votes = new Map();
    for (const tab of tabs) {
      if (tab.groupId !== id) continue;
      const g = savedGroup.get(liveUrl(tab, intended));
      if (g && !used.has(g)) votes.set(g, (votes.get(g) || 0) + 1);
    }
    const best = [...votes].sort((a, b) => b[1] - a[1])[0]?.[0] || uid("g_");
    keys.set(id, best);
    used.add(best);
    fresh[id] = best;
  }
  if (Object.keys(fresh).length) await rememberGroups(fresh);
  return keys;
}

async function rememberGroups(map) {
  await store.sessUpdate("groups", (m) => {
    Object.assign(m, map);
  });
}

export async function forgetGroup(groupId) {
  if (!((await store.sess("groups"))[groupId])) return;
  await store.sessUpdate("groups", (m) => {
    delete m[groupId];
  });
}

const groupLook = (meta) => ({
  title: meta?.title || "",
  ...(GROUP_COLORS.includes(meta?.color) ? { color: meta.color } : {}),
});

// Copy the window's tabs into its workspace. Returns true if the tab list
// itself changed (as opposed to just titles / the active tab).
export async function snapshotWindow(windowId) {
  const wsId = (await getBindings())[windowId];
  if (!wsId) return false;
  const busy = (await store.sess("busy"))[windowId];
  if (busy && Date.now() - busy < BUSY_TTL_MS) return false;

  let tabs;
  try {
    tabs = await chrome.tabs.query({ windowId });
  } catch {
    return false;
  }
  if (!tabs.length) return false; // window is closing

  const rec = await store.getRec(wsId);
  if (!rec || rec.deleted || rec.data.archived) {
    await unbind(windowId);
    return false;
  }

  const intended = await store.sess("intended");
  const old = rec.data.tabs || [];
  const oldTitle = new Map(old.map((t) => [t.url, t.title]));
  const oldFav = new Map(old.map((t) => [t.url, t.fav]));
  const asleep = await store.sess("asleep");
  const marked = await store.sess("marked"); // own icons of tabs that wear the saved-link mark
  const live = await liveGroups(windowId);
  const keys = await groupKeys(live, tabs, intended, old);
  const next = [];
  const views = []; // the browser's split view of each tab in `next`, or null
  const seen = {};
  let activeUrl = rec.data.activeUrl;
  let titlesChanged = false;
  for (const tab of tabs.sort((a, b) => a.index - b.index)) {
    const url = liveUrl(tab, intended);
    if (!savableUrl(url)) continue;
    let title = tab.title;
    if (intended[tab.id] || looksLikeUrl(title)) title = oldTitle.get(url) || (looksLikeUrl(title) ? url : title);
    // The tab's own icon, kept so it can be shown (dimmed) while the tab sleeps.
    const icon = marked[tab.id] || tab.favIconUrl || "";
    const own = /^https?:/i.test(icon) && icon.length < 400 && !(tab.id in asleep) && !intended[tab.id];
    const fav = own ? icon : oldFav.get(url);
    if (oldTitle.get(url) !== title || oldFav.get(url) !== fav) titlesChanged = true;
    const group = tab.pinned ? undefined : keys.get(tab.groupId);
    if (group) {
      const g = live.get(tab.groupId);
      seen[group] = { title: g.title || "", color: g.color, collapsed: !!g.collapsed };
    }
    next.push({ url, title, pinned: !!tab.pinned, ...(group ? { group } : {}), ...(fav ? { fav } : {}) });
    views.push(isSplit(tab) ? tab.splitViewId : null);
    if (tab.active) activeUrl = url;
  }
  // Split views: two neighbours the browser shows side by side. A pair that
  // was saved as one keeps its id, so two browsers agree on it.
  const oldSplit = new Map(old.filter((t) => t.split).map((t) => [t.url, t.split]));
  for (let i = 0; i + 1 < next.length; i++) {
    if (views[i] === null || views[i] !== views[i + 1]) continue;
    const kept = oldSplit.get(next[i].url);
    next[i].split = next[i + 1].split = kept && kept === oldSplit.get(next[i + 1].url) ? kept : uid("s");
    i++;
  }

  const oldGroups = pruneGroups(rec.data.groups, old);
  const structural = !sameStructure(old, next) || !sameGroups(oldGroups, seen);
  const folded = Object.keys(seen).some((id) => !!oldGroups[id]?.collapsed !== seen[id].collapsed);
  if (!structural && !titlesChanged && !folded && activeUrl === rec.data.activeUrl) return false;
  await store.saveRec({ ...rec, data: { ...rec.data, tabs: next, groups: seen, activeUrl } }, { touch: structural });
  return structural;
}

export async function snapshotAll() {
  for (const windowId of Object.keys(await getBindings())) await snapshotWindow(Number(windowId));
}

// ---- workspace → window ----------------------------------------------------

// Resolves once the tab's page has begun to arrive (its address is settled).
function committed(tabId) {
  return new Promise((resolve, reject) => {
    const started = (tab) => /^https?:/i.test(tab.url || "") && !tab.pendingUrl;
    const finish = (ok) => {
      chrome.tabs.onUpdated.removeListener(onUpdated);
      clearTimeout(timer);
      ok ? resolve() : reject(new Error("The tab did not start loading."));
    };
    const onUpdated = (id, info, tab) => id === tabId && (info.url || started(tab)) && finish(true);
    chrome.tabs.onUpdated.addListener(onUpdated);
    const timer = setTimeout(() => finish(false), LAZY_TIMEOUT_MS);
    chrome.tabs.get(tabId).then(
      (tab) => started(tab) && finish(true),
      () => finish(false)
    );
  });
}

async function startAsleep(tabId, saved) {
  const icon = sleepingIconFor(saved.url, saved.fav);
  await committed(tabId);
  const after = await sleepEarly(tabId, { title: saved.title, icon: await icon, favIconUrl: saved.fav });
  if (after && after.id !== tabId) await moveIntended(tabId, after.id);
}

// Let a background tab load just far enough to get its title, then unload it.
// Not under the lock; runs on its own.
function lazyDiscard(tabId, saved) {
  // With the saved title in hand there is nothing to wait for: unload it as
  // soon as the page starts to arrive, before it runs anything.
  if (saved?.title && !looksLikeUrl(saved.title) && /^https?:/i.test(saved.url || "") && chrome.scripting) {
    startAsleep(tabId, saved).catch(() => lazyDiscard(tabId));
    return;
  }
  // Otherwise the page has to load once, for its title; then it is unloaded.
  committed(tabId)
    .then(() => chrome.tabs.get(tabId))
    .then((tab) => (tab.active || tab.discarded ? null : putToSleep(tab, { wait: LAZY_TIMEOUT_MS, path: "switch, slow way" })))
    .then((after) => after && after.id !== tabId && moveIntended(tabId, after.id))
    .catch(() => {
      // gone, in use, or never finished loading: left as it is
    });
}

export async function moveIntended(fromTabId, toTabId) {
  await store.sessUpdate("intended", (m) => {
    if (m[fromTabId]) {
      m[toTabId] = m[fromTabId];
      delete m[fromTabId];
    }
  });
}

export async function forgetIntended(tabId) {
  const intended = await store.sess("intended");
  if (!(tabId in intended)) return false;
  await store.sessUpdate("intended", (m) => {
    delete m[tabId];
  });
  return true;
}

// Open a tab that will be unloaded again. Unloading can give the tab a new
// id, so the caller starts it (lazyDiscard) only when it is done moving and
// grouping the tab.
async function createLazyTab(windowId, tab, extra = {}) {
  const created = await chrome.tabs.create({ windowId, url: tab.url, pinned: !!tab.pinned, active: false, ...extra });
  await store.sessUpdate("intended", (m) => {
    m[created.id] = tab.url;
  });
  return created;
}

// Show a workspace's `tabs` in the window, grouped as saved: the ones still
// running are brought back (parking.js), the rest opened. Then the tabs that
// were there go: `leaving` ([{ id, ws, url, pinned }]) are parked if they can
// be, and what is left of `removeIds` is closed.
async function fillWindow(windowId, tabs, groups, activeIndex, removeIds, { wsId, leaving = [] } = {}) {
  const running = wsId ? await parkedFor(wsId, tabs) : [];
  const showing = [...tabs]; // with the address each has now
  if (!tabs.length) await chrome.tabs.create({ windowId, active: true });
  const made = new Map(); // our group id → the browser's
  for (let i = 0; i < tabs.length; i++) {
    try {
      // The tab you land on loads, and so does the one it shares a split
      // view with: that one is on screen too.
      const shown = i === activeIndex || (!!tabs[i].split && tabs[i].split === tabs[activeIndex]?.split);
      const back = running[i] == null ? null : await bringBack(running[i], windowId, { pinned: !!tabs[i].pinned, active: i === activeIndex });
      if (back) showing[i] = { ...tabs[i], url: liveUrl(back, await store.sess("intended")) };
      const tab = back
        ? back
        : shown
        ? await chrome.tabs.create({ windowId, url: tabs[i].url, pinned: !!tabs[i].pinned, active: i === activeIndex })
        : await createLazyTab(windowId, tabs[i]);
      const group = tabs[i].group;
      if (group && !tabs[i].pinned && chrome.tabGroups) {
        if (made.has(group)) await chrome.tabs.group({ tabIds: [tab.id], groupId: made.get(group) });
        else made.set(group, await chrome.tabs.group({ tabIds: [tab.id], createProperties: { windowId } }));
      }
      // The tab is where it belongs; nothing below needs its id again, so it
      // can be put to sleep right away, before its page gets far.
      if (!shown && !back) lazyDiscard(tab.id, tabs[i]);
    } catch (err) {
      console.warn("Could not open", tabs[i].url, err);
    }
  }
  const remember = {};
  for (const [group, id] of made) {
    remember[id] = group;
    // A group can't stay collapsed around the tab you are looking at.
    const collapsed = !!groups[group]?.collapsed && tabs[activeIndex]?.group !== group;
    await chrome.tabGroups.update(id, { ...groupLook(groups[group]), collapsed }).catch(() => {});
  }
  if (made.size) await rememberGroups(remember);
  if (wsId) await dropParked(wsId); // whatever it no longer lists
  const parked = await park(leaving);
  const close = removeIds.filter((id) => !parked.has(id));
  if (close.length) await chrome.tabs.remove(close).catch(() => {});
  await applySplits(windowId, showing);
}

// Move a parked tab to the end of a window. Pins don't survive the trip.
async function bringBack(tabId, windowId, { pinned, active }) {
  try {
    await chrome.tabs.move(tabId, { windowId, index: -1 });
    if (pinned || active) await chrome.tabs.update(tabId, { ...(pinned ? { pinned } : {}), ...(active ? { active } : {}) });
    return await chrome.tabs.get(tabId);
  } catch {
    return null; // closed, or the window won't have it: opened anew
  }
}

const isSplit = (tab) => tab.splitViewId !== undefined && tab.splitViewId !== (chrome.tabs.SPLIT_VIEW_ID_NONE ?? -1);

// Make the window's split views match the saved tabs: pair up the tabs saved
// as a split, and part any pair that isn't one. Only when the window's tabs
// are the saved ones, in order. Sleeping tabs can be paired; a tab that is
// just being put to sleep changes its id, hence the second look.
async function applySplits(windowId, saved) {
  if (!chrome.tabs.createSplit) return;
  for (let attempt = 0; attempt < 5; attempt++) {
    const intended = await store.sess("intended");
    let live;
    try {
      live = (await chrome.tabs.query({ windowId })).sort((a, b) => a.index - b.index).filter((t) => savableUrl(liveUrl(t, intended)));
    } catch {
      return;
    }
    if (live.length !== saved.length || live.some((t, i) => liveUrl(t, intended) !== saved[i].url)) return;
    let retry = false;
    const parted = new Set();
    const part = async (tab) => {
      if (!isSplit(tab) || parted.has(tab.splitViewId)) return;
      parted.add(tab.splitViewId);
      await chrome.tabs.unsplit(tab.splitViewId).catch(() => {});
    };
    for (let i = 0; i < live.length; i++) {
      const a = live[i];
      const b = live[i + 1];
      const want = !!saved[i].split && saved[i + 1]?.split === saved[i].split;
      const have = isSplit(a) && b?.splitViewId === a.splitViewId;
      if (want && !have) {
        await part(a);
        await part(b);
        await chrome.tabs.createSplit([a.id, b.id]).catch(() => (retry = true));
      } else if (!want) {
        await part(a);
      }
      if (want) i++;
    }
    if (!retry) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}

// Put the tabs in `plan` ([{ want, tab }]) into the groups they should be in.
// `keys` says which of our groups the window's current groups are.
async function applyGroups(windowId, plan, groups, keys) {
  if (!chrome.tabGroups) return;
  const now = new Map((await chrome.tabs.query({ windowId })).map((t) => [t.id, t]));
  const steps = plan.filter((s) => s.tab && now.has(s.tab.id));
  const wantOf = (s) => (s.want.pinned ? undefined : s.want.group);

  const leave = steps.filter((s) => now.get(s.tab.id).groupId > -1 && keys.get(now.get(s.tab.id).groupId) !== wantOf(s));
  if (leave.length) await chrome.tabs.ungroup(leave.map((s) => s.tab.id)).catch(() => {});

  const browserId = new Map([...keys].map(([id, group]) => [group, id]));
  const wanted = new Map();
  for (const s of steps) {
    const group = wantOf(s);
    if (!group) continue;
    if (!wanted.has(group)) wanted.set(group, []);
    wanted.get(group).push(s.tab.id);
  }
  const remember = {};
  for (const [group, ids] of wanted) {
    try {
      let id = browserId.get(group);
      const existing = id === undefined ? null : await chrome.tabGroups.get(id).catch(() => null);
      if (existing) {
        const add = ids.filter((tabId) => now.get(tabId).groupId !== id);
        if (add.length) await chrome.tabs.group({ tabIds: add, groupId: id });
        const look = groupLook(groups[group]);
        if ((existing.title || "") !== look.title || (look.color && existing.color !== look.color)) await chrome.tabGroups.update(id, look);
      } else {
        id = await chrome.tabs.group({ tabIds: ids, createProperties: { windowId } });
        const collapsed = !!groups[group]?.collapsed && !ids.some((tabId) => now.get(tabId).active);
        await chrome.tabGroups.update(id, { ...groupLook(groups[group]), collapsed });
      }
      remember[id] = group;
    } catch (err) {
      console.warn("Could not restore a tab group", err);
    }
  }
  if (Object.keys(remember).length) await rememberGroups(remember);
}

async function focusWindow(windowId, url) {
  await chrome.windows.update(windowId, { focused: true });
  if (!url) return;
  const intended = await store.sess("intended");
  const tabs = await chrome.tabs.query({ windowId });
  const tab = tabs.find((t) => liveUrl(t, intended) === url);
  if (tab) await chrome.tabs.update(tab.id, { active: true });
}

// Show a workspace. If it is already open somewhere, focus that window.
// Otherwise swap it into `windowId` (when that window holds a workspace or is
// empty), or open a new window.
export async function openWorkspace(wsId, { windowId, newWindow = false, url } = {}) {
  let rec = await store.getRec(wsId);
  if (!rec || rec.deleted) throw new Error("That workspace no longer exists.");
  if (rec.data.archived) {
    await restoreWorkspace(wsId);
    rec = await store.getRec(wsId);
  }

  const existing = await windowOf(wsId);
  if (existing !== null) {
    try {
      await focusWindow(existing, url);
      return existing;
    } catch {
      await unbind(existing);
    }
  }

  const bindings = await getBindings();
  let win = null;
  if (windowId != null) win = await chrome.windows.get(windowId, { populate: true }).catch(() => null);
  if (win && win.type !== "normal") win = null;
  const isBlank = win && win.tabs.every((t) => !savableUrl(t.pendingUrl || t.url));
  // A window that hasn't been saved keeps its tabs: the workspace opens beside it.
  const here = win && bindings[win.id] ? await store.getRec(bindings[win.id]) : null;
  const inPlace = win && !newWindow && ((here && !here.data?.unsaved) || isBlank);

  if (inPlace) {
    await snapshotWindow(win.id); // last look at the workspace we are leaving
  } else {
    // Same size as the window you came from, slightly offset; the browser
    // refuses positions that are mostly off screen, so fall back to its default.
    const like = win && win.state === "normal" ? { width: win.width, height: win.height, left: win.left + 24, top: win.top + 24 } : {};
    win = await chrome.windows.create({ focused: true, ...like }).catch(() => chrome.windows.create({ focused: true }));
  }

  const tabs = normalizeTabs(rec.data.tabs || []);
  const wanted = url || rec.data.activeUrl;
  let activeIndex = tabs.findIndex((t) => t.url === wanted);
  if (activeIndex < 0) activeIndex = tabs.findIndex((t) => !t.pinned);
  if (activeIndex < 0) activeIndex = 0;

  await setBusy(win.id);
  try {
    const before = (await chrome.tabs.query({ windowId: win.id })).sort((a, b) => a.index - b.index);
    const intended = await store.sess("intended");
    const leaving = inPlace && here ? before.map((t) => ({ id: t.id, ws: here.id, url: liveUrl(t, intended), pinned: t.pinned })).filter((t) => savableUrl(t.url)) : [];
    await bind(win.id, wsId);
    await fillWindow(win.id, tabs, rec.data.groups || {}, activeIndex, before.map((t) => t.id), { wsId, leaving: win.incognito ? [] : leaving });
    if (inPlace) await chrome.windows.update(win.id, { focused: true }).catch(() => {});
  } finally {
    await clearBusy(win.id);
  }
  return win.id;
}

// Make an open window match a workspace that changed somewhere else: close
// what's gone, open what's new (unloaded), fix the order and the tab groups.
export async function reconcileWindow(windowId, data) {
  const target = normalizeTabs(data?.tabs || []);
  const groups = pruneGroups(data?.groups, target);
  let tabs;
  try {
    tabs = (await chrome.tabs.query({ windowId })).sort((a, b) => a.index - b.index);
  } catch {
    return;
  }
  const intended = await store.sess("intended");
  const current = tabs.filter((t) => savableUrl(liveUrl(t, intended)));

  const live = await liveGroups(windowId);
  const keys = await groupKeys(live, current, intended, target);
  const shape = (t) => ({ url: liveUrl(t, intended), pinned: t.pinned, group: t.pinned ? undefined : keys.get(t.groupId), ...(isSplit(t) ? { split: `live${t.splitViewId}` } : {}) });
  const now = current.map(shape);
  const nowGroups = {};
  for (const [id, g] of live) nowGroups[keys.get(id)] = { title: g.title || "", color: g.color };
  if (sameStructure(now, target) && sameGroups(pruneGroups(nowGroups, now), groups)) return;

  const flat = (t) => ({ url: t.url, pinned: t.pinned });
  const sameOrder = sameStructure(now.map(flat), target.map(flat));

  const lazy = [];
  await setBusy(windowId);
  try {
    if (sameOrder) {
      await applyGroups(windowId, target.map((want, i) => ({ want, tab: current[i] })), groups, keys);
      await applySplits(windowId, target);
      return;
    }
    // Tabs are about to move around; take them out of their groups first so
    // the browser doesn't regroup them on the way, and rebuild the groups after.
    const grouped = current.filter((t) => t.groupId > -1).map((t) => t.id);
    if (grouped.length) await chrome.tabs.ungroup(grouped).catch(() => {});

    const pool = new Map();
    for (const tab of current) {
      const url = liveUrl(tab, intended);
      if (!pool.has(url)) pool.set(url, []);
      pool.get(url).push(tab);
    }
    const plan = target.map((want) => ({ want, tab: pool.get(want.url)?.shift() || null }));
    const toClose = [...pool.values()].flat().map((t) => t.id);

    for (const step of plan) {
      if (step.tab) continue;
      step.tab = await createLazyTab(windowId, step.want).catch(() => null);
      if (step.tab) lazy.push([step.tab.id, step.want]);
    }
    if (toClose.length) {
      if (toClose.length === tabs.length && !plan.some((s) => s.tab)) await chrome.tabs.create({ windowId });
      await chrome.tabs.remove(toClose).catch(() => {});
    }
    let index = 0;
    for (const { want, tab } of plan) {
      if (!tab) continue;
      try {
        if (!!tab.pinned !== !!want.pinned) await chrome.tabs.update(tab.id, { pinned: !!want.pinned });
        await chrome.tabs.move(tab.id, { index });
        index++;
      } catch {
        // closed meanwhile
      }
    }
    await applyGroups(windowId, plan, groups, new Map());
    await applySplits(windowId, target);
  } finally {
    lazy.forEach(([id, saved]) => lazyDiscard(id, saved));
    await clearBusy(windowId);
  }
}

// ---- editing ---------------------------------------------------------------

async function updateLayout(fn) {
  const rec = await store.getLayoutRec();
  await store.saveRec({ ...rec, id: LAYOUT_ID, kind: "layout", deleted: false, data: fn(rec.data) });
  hooks.bindingsChanged(); // window titles carry the section name
}

export async function createWorkspace({ name, sectionId, index, fromWindowId } = {}) {
  const id = uid("w_");
  const typed = splitIcon(name);
  await store.saveRec({
    id,
    kind: "workspace",
    deleted: false,
    data: { name: typed.name || "Untitled", ...(typed.icon ? { icon: typed.icon } : {}), tabs: [] },
    base: [],
  });
  await updateLayout((layout) => placeWorkspace(layout, id, sectionId, index));
  if (fromWindowId != null) {
    await bind(fromWindowId, id);
    await snapshotWindow(fromWindowId);
  }
  return id;
}

export async function renameWorkspace(wsId, name) {
  const rec = await store.getRec(wsId);
  // An emoji typed in front of the name becomes the icon.
  const typed = splitIcon(name);
  if (!rec || rec.deleted || !typed.name) return;
  const icon = typed.icon || rec.data.icon || "";
  if (typed.name === rec.data.name && icon === (rec.data.icon || "")) return;
  await store.saveRec({ ...rec, data: { ...rec.data, name: typed.name, icon } });
  hooks.bindingsChanged();
}

// `icon` is one emoji; anything else (or nothing) removes the icon.
export async function setWorkspaceIcon(wsId, icon) {
  const rec = await store.getRec(wsId);
  if (!rec || rec.deleted) return;
  const next = asIcon(icon);
  if (next === (rec.data.icon ?? null)) return;
  await store.saveRec({ ...rec, data: { ...rec.data, icon: next } });
  hooks.bindingsChanged();
}

// Workspaces named "🏠 House" from before icons existed: move the emoji into
// the icon. Ones whose icon was set or removed on purpose are left alone,
// unless asked for by hand (all): then every workspace without an icon whose
// name starts with an emoji is converted, archived ones included.
export async function adoptNameIcons({ all = false } = {}) {
  let changed = 0;
  for (const rec of await store.getWorkspaces()) {
    if (all ? rec.data.icon : rec.data.icon !== undefined) continue;
    const { icon, name } = splitIcon(rec.data.name);
    if (!icon) continue;
    await store.saveRec({ ...rec, data: { ...rec.data, name, icon } });
    changed++;
  }
  if (changed) hooks.bindingsChanged();
  return changed;
}

// The window (if any) stays open as an ordinary window.
export async function deleteWorkspace(wsId) {
  const rec = await store.getRec(wsId);
  if (!rec) return;
  const windowId = await windowOf(wsId);
  if (windowId !== null) {
    await unbind(windowId);
    hooks.snapshotLater(windowId); // the window goes on as an unsaved one
  }
  if (rec.data?.unsaved) return store.dropRec(wsId); // never left this browser
  await store.saveRec({ ...rec, deleted: true, data: { name: rec.data?.name }, base: undefined });
  await updateLayout((layout) => removeFromLayout(layout, wsId));
}

export async function closeWorkspace(wsId) {
  const windowId = await windowOf(wsId);
  if (windowId === null) return;
  await snapshotWindow(windowId);
  await unbind(windowId);
  await chrome.windows.remove(windowId).catch(() => {});
  // Closing an unsaved workspace on purpose is the end of it.
  if ((await store.getRec(wsId))?.data?.unsaved) await store.dropRec(wsId);
}

// Putting an unsaved workspace in a section is what saving it means.
export async function moveWorkspace(wsId, sectionId, index) {
  if ((await store.getRec(wsId))?.data?.unsaved) return void (await saveWorkspace(wsId, { sectionId, index }));
  await updateLayout((layout) => placeWorkspace(layout, wsId, sectionId, index));
}

export async function removeTab(wsId, index) {
  const rec = await store.getRec(wsId);
  const target = rec?.data?.tabs?.[index];
  if (!target) return;
  const windowId = await windowOf(wsId);
  if (windowId !== null) {
    const intended = await store.sess("intended");
    const tabs = await chrome.tabs.query({ windowId });
    const tab = tabs.find((t) => liveUrl(t, intended) === target.url);
    if (tab) {
      if (tabs.length === 1) await chrome.tabs.create({ windowId });
      await chrome.tabs.remove(tab.id).catch(() => {});
      await snapshotWindow(windowId);
      return;
    }
  }
  const tabs = rec.data.tabs.filter((_, i) => i !== index);
  await store.saveRec({ ...rec, data: { ...rec.data, tabs } });
}

export async function addSection(name) {
  const id = uid("s_");
  await updateLayout((layout) => ({ sections: [...layout.sections, { id, name: (name || "").trim() || "New section", workspaces: [] }] }));
  return id;
}

export async function renameSection(sectionId, name) {
  const clean = (name || "").trim();
  if (!clean) return;
  await updateLayout((layout) => ({ sections: layout.sections.map((s) => (s.id === sectionId ? { ...s, name: clean } : s)) }));
}

// Its workspaces move to the first remaining section.
export async function deleteSection(sectionId) {
  await updateLayout((layout) => {
    const gone = layout.sections.find((s) => s.id === sectionId);
    const rest = layout.sections.filter((s) => s.id !== sectionId);
    if (!gone || !rest.length) return layout;
    rest[0] = { ...rest[0], workspaces: [...rest[0].workspaces, ...gone.workspaces] };
    return { sections: rest };
  });
}

export async function moveSection(sectionId, index) {
  await updateLayout((layout) => moveSectionIn(layout, sectionId, index));
}

// ---- archive ---------------------------------------------------------------
//
// An archived workspace keeps its tabs and saved links but is not in any
// section and not open in any window.

export async function archiveWorkspace(wsId) {
  const windowId = await windowOf(wsId);
  if (windowId !== null) {
    await snapshotWindow(windowId);
    await unbind(windowId);
    const others = (await realWindows()).filter((w) => w.id !== windowId);
    if (others.length) {
      await chrome.windows.remove(windowId).catch(() => {});
    } else {
      // The last window stays, emptied, so the browser doesn't quit.
      const removeIds = (await chrome.tabs.query({ windowId })).map((t) => t.id);
      await fillWindow(windowId, [], {}, 0, removeIds);
    }
  }
  const rec = await store.getRec(wsId);
  if (!rec || rec.deleted || rec.data.archived || rec.data.unsaved) return;
  const from = (await store.getLayoutRec()).data.sections.find((s) => s.workspaces.includes(wsId))?.id;
  await store.saveRec({ ...rec, data: { ...rec.data, archived: true, archivedAt: Date.now(), archivedFrom: from } });
  await updateLayout((layout) => removeFromLayout(layout, wsId));
}

// Back into the section it came from (the first one if that is gone).
export async function restoreWorkspace(wsId) {
  const rec = await store.getRec(wsId);
  if (!rec || rec.deleted || !rec.data.archived) return;
  const { archivedFrom, ...data } = rec.data;
  await store.saveRec({ ...rec, data: { ...data, archived: false, archivedAt: Date.now() } });
  await updateLayout((layout) => placeWorkspace(layout, wsId, archivedFrom));
}

// ---- saved links -----------------------------------------------------------

// `linksAt` lets sync tell whose list is newer, apart from tab changes.
async function editLinks(wsId, fn) {
  const rec = await store.getRec(wsId);
  if (!rec || rec.deleted) throw new Error("That workspace no longer exists.");
  await store.saveRec({ ...rec, data: { ...rec.data, links: fn(rec.data.links || []), linksAt: Date.now() } });
}

export async function addLink(wsId, { url, title, note, groupId, index, fromWindowId } = {}) {
  if (fromWindowId != null) {
    const [tab] = await chrome.tabs.query({ windowId: fromWindowId, active: true });
    const intended = await store.sess("intended");
    url = tab && liveUrl(tab, intended);
    title = tab?.title;
  }
  if (url && !/^[a-z][a-z0-9+.-]*:/i.test(url)) url = "https://" + url;
  if (!savableUrl(url)) throw new Error(fromWindowId != null ? "This tab can't be saved as a link." : "That isn't a web address.");
  const about = await aboutPage(url);
  await editLinks(wsId, (links) => linkOps.addLink(links, { url, title, note, about }, groupId, index));
}

export const removeLink = (wsId, linkId) => editLinks(wsId, (links) => linkOps.removeLink(links, linkId));
export const renameLink = (wsId, linkId, title) => editLinks(wsId, (links) => linkOps.renameLink(links, linkId, title));
export const describeLink = (wsId, linkId, text) => editLinks(wsId, (links) => linkOps.describeLink(links, linkId, text));
export const moveLink = (wsId, linkId, groupId, index) => editLinks(wsId, (links) => linkOps.moveLink(links, linkId, groupId, index));
export const addLinkGroup = (wsId, name) => editLinks(wsId, (links) => linkOps.addLinkGroup(links, name));
export const renameLinkGroup = (wsId, groupId, name) => editLinks(wsId, (links) => linkOps.renameLinkGroup(links, groupId, name));
export const removeLinkGroup = (wsId, groupId) => editLinks(wsId, (links) => linkOps.removeLinkGroup(links, groupId));
export const moveLinkGroup = (wsId, groupId, index) => editLinks(wsId, (links) => linkOps.moveLinkGroup(links, groupId, index));

// ---- sending a tab somewhere else ------------------------------------------

async function tabToSend(tabId) {
  const tab = await chrome.tabs.get(tabId);
  const intended = await store.sess("intended");
  const url = liveUrl(tab, intended);
  if (!savableUrl(url)) throw new Error("This tab can't be saved.");
  const from = (await getBindings())[tab.windowId] || null;
  const saved = from && (await store.getRec(from))?.data.tabs?.find((t) => t.url === url);
  // A tab we opened asleep shows a stand-in title; the saved one is the real one.
  const title = (intended[tab.id] || looksLikeUrl(tab.title) ? saved?.title : tab.title) || tab.title || url;
  return { tab, url, title, fav: saved?.fav, from };
}

// Keep the tab as a saved link in a workspace: in the section `groupId`, or
// in a new one called `groupName`. The tab itself stays where it is.
export async function saveTabTo(tabId, wsId, { newWorkspace, groupId, groupName } = {}) {
  const { url, title } = await tabToSend(tabId);
  if (newWorkspace) wsId = await createWorkspace({ name: newWorkspace });
  if (!groupId && (groupName || "").trim()) {
    groupId = uid("lg_");
    await editLinks(wsId, (links) => linkOps.addLinkGroup(links, groupName, groupId));
  }
  await addLink(wsId, { url, title, groupId });
  return wsId;
}

// Move the tab to another workspace: into its window if it is open, else
// onto its list of tabs, and the tab itself is parked until that is opened. `group` is one of that workspace's tab groups;
// `groupName` makes a new one.
export async function moveTabTo(tabId, wsId, { newWorkspace, group, groupName } = {}) {
  const { tab, url, title, fav, from } = await tabToSend(tabId);
  if (newWorkspace) wsId = await createWorkspace({ name: newWorkspace });
  if (from === wsId) throw new Error("The tab is already in that workspace.");
  const rec = await store.getRec(wsId);
  if (!rec || rec.deleted) throw new Error("That workspace no longer exists.");
  if (rec.data.archived) throw new Error("That workspace is archived.");
  const groups = { ...(rec.data.groups || {}) };
  if (!group && (groupName || "").trim()) {
    group = uid("g");
    groups[group] = { title: groupName.trim(), color: GROUP_COLORS[Object.keys(groups).length % GROUP_COLORS.length], collapsed: false };
  }
  if (group && !groups[group]) group = undefined;

  // The window the tab leaves must not close with it.
  const siblings = await chrome.tabs.query({ windowId: tab.windowId });
  if (siblings.length === 1) await chrome.tabs.create({ windowId: tab.windowId, active: true });

  const target = await windowOf(wsId);
  if (target !== null) {
    await setBusy(target);
    try {
      await chrome.tabs.move(tabId, { windowId: target, index: -1 });
      if (group && chrome.tabGroups) {
        const intended = await store.sess("intended");
        const there = await chrome.tabs.query({ windowId: target });
        const keys = await groupKeys(await liveGroups(target), there, intended, rec.data.tabs || []);
        const live = [...keys].find(([, key]) => key === group)?.[0];
        if (live !== undefined) await chrome.tabs.group({ tabIds: [tabId], groupId: live });
        else {
          const made = await chrome.tabs.group({ tabIds: [tabId], createProperties: { windowId: target } });
          await chrome.tabGroups.update(made, groupLook(groups[group])).catch(() => {});
          await rememberGroups({ [made]: group });
        }
      }
    } finally {
      await clearBusy(target);
    }
    await snapshotWindow(target);
  } else {
    const tabs = rec.data.tabs || [];
    if (!tabs.some((t) => t.url === url)) {
      const next = normalizeTabs([...tabs, { url, title, pinned: false, ...(group ? { group } : {}), ...(fav ? { fav } : {}) }]);
      await store.saveRec({ ...rec, data: { ...rec.data, tabs: next, groups: pruneGroups(groups, next) } });
    }
    await dropParked(wsId, url); // an older copy of the page: this one is what you were looking at
    const parked = tab.incognito ? new Set() : await park([{ id: tabId, ws: wsId, url }]);
    if (!parked.has(tabId)) await chrome.tabs.remove(tabId);
  }
  await snapshotWindow(tab.windowId);
  return wsId;
}

// Move the tab into an open window: to its workspace, if it has one. A window
// with nothing but new tabs has none yet, and gets one by this.
export async function moveTabToWindow(tabId, windowId) {
  const wsId = (await getBindings())[windowId];
  if (wsId) return moveTabTo(tabId, wsId);
  const { tab } = await tabToSend(tabId);
  // The window the tab leaves must not close with it.
  const siblings = await chrome.tabs.query({ windowId: tab.windowId });
  if (siblings.length === 1) await chrome.tabs.create({ windowId: tab.windowId, active: true });
  await chrome.tabs.move(tabId, { windowId, index: -1 });
  await snapshotWindow(tab.windowId);
  return trackWindow(windowId);
}

// Move the tab out of its workspace into a window of its own, which then is an
// unsaved one like any other new window. `create` makes a window from options
// for chrome.windows.create. With `incognito` the window is a private one: a
// tab can't cross over into one, so the page opens there anew and the tab here
// closes. TabStead keeps nothing of a private window; it returns null then.
export async function moveTabOut(tabId, create, { incognito = false } = {}) {
  const { tab, url, from } = await tabToSend(tabId);
  const crossing = incognito && !tab.incognito;
  const siblings = await chrome.tabs.query({ windowId: tab.windowId });
  const unsaved = !from || (await store.getRec(from))?.data?.unsaved;
  if (siblings.length === 1 && !(crossing && unsaved)) {
    if (unsaved) throw new Error("The tab already has a window of its own.");
    // The window of a saved workspace must not close with its last tab.
    await chrome.tabs.create({ windowId: tab.windowId, active: false });
  }
  if (crossing) {
    await create({ url, incognito: true }); // first, so that nothing is lost if it can't be done
    await chrome.tabs.remove(tab.id);
    await snapshotWindow(tab.windowId).catch(() => {}); // gone, if that was its last tab
    return null;
  }
  const win = await create({ tabId, incognito: tab.incognito });
  await snapshotWindow(tab.windowId);
  await trackWindow(win.id);
  return win.id;
}

// Show a tab beside the tab `anchorId`, the two in a split view, with it on
// `side` ("right" or "left"): the tab `tabId`, brought over from wherever it
// is (out of its workspace, as Move tab does), or a new tab for `url`. If the
// tab you are on is already split, the new one takes its partner's place.
// The tab joins the other's tab group, and is pinned if it is, as the
// browser splits only tabs that agree on those. Returns the tab's id.
export async function splitBeside(anchorId, { tabId, url, side = "right" } = {}) {
  if (!chrome.tabs.createSplit) throw new Error("This browser can't show tabs side by side.");
  if (tabId === anchorId) throw new Error("That is the tab you are on.");
  const get = (id) => chrome.tabs.get(id);
  const part = async (tab) => isSplit(tab) && (await chrome.tabs.unsplit(tab.splitViewId).catch(() => {}));
  let anchor = await get(anchorId);
  await part(anchor);
  // Next to the tab you are on, on the side asked for.
  const place = async (id) => {
    anchor = await get(anchorId);
    const tab = await get(id);
    let index = side === "left" ? anchor.index : anchor.index + 1;
    if (tab.windowId === anchor.windowId && tab.index < anchor.index) index -= 1;
    if (tab.windowId !== anchor.windowId || tab.index !== index) await chrome.tabs.move(id, { windowId: anchor.windowId, index });
  };
  let id;
  if (tabId != null) {
    const tab = await get(tabId);
    await part(tab);
    if (tab.windowId !== anchor.windowId) {
      const from = (await getBindings())[tab.windowId];
      const alone = (await chrome.tabs.query({ windowId: tab.windowId })).length === 1;
      // The window of a saved workspace must not close with its last tab.
      if (alone && from && !(await store.getRec(from))?.data?.unsaved) await chrome.tabs.create({ windowId: tab.windowId, active: false });
    }
    if (tab.pinned !== anchor.pinned) await chrome.tabs.update(tabId, { pinned: anchor.pinned });
    await place(tabId);
    id = tabId;
  } else {
    id = (await chrome.tabs.create({ windowId: anchor.windowId, url, active: false, pinned: anchor.pinned, index: side === "left" ? anchor.index : anchor.index + 1 })).id;
  }
  anchor = await get(anchorId);
  const tab = await get(id);
  if (chrome.tabGroups && tab.groupId !== anchor.groupId) {
    if (anchor.groupId !== (chrome.tabGroups.TAB_GROUP_ID_NONE ?? -1)) await chrome.tabs.group({ groupId: anchor.groupId, tabIds: [id] });
    else await chrome.tabs.ungroup(id);
    await place(id); // taking it out of a group may have moved it
  }
  const pair = side === "left" ? [id, anchorId] : [anchorId, id];
  // A tab that is just being put to sleep or woken can't be split for a moment.
  for (let attempt = 0; ; attempt++) {
    try {
      await chrome.tabs.createSplit(pair);
      break;
    } catch (err) {
      if (attempt >= 4) throw new Error(`Couldn't show them side by side: ${err.message || err}`);
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
  await chrome.tabs.update(id, { active: true });
  await chrome.windows.update(anchor.windowId, { focused: true });
  return id;
}

// Open a saved link as a tab in its workspace (going to the tab if the page
// is already open there).
export async function openLink(wsId, url, { windowId, newWindow } = {}) {
  const win = await openWorkspace(wsId, { windowId, newWindow, url });
  const intended = await store.sess("intended");
  const tabs = await chrome.tabs.query({ windowId: win });
  const tab = tabs.find((t) => liveUrl(t, intended) === url);
  if (tab) await chrome.tabs.update(tab.id, { active: true });
  else await chrome.tabs.create({ windowId: win, url, active: true });
  return win;
}

// ---- import ----------------------------------------------------------------

// Add what `readWorkona` found. Workspaces whose name is already taken are
// left alone, so importing the same file again changes nothing.
export async function importWorkspaces({ sections = [], archived = [] }) {
  const taken = new Set((await store.getWorkspaces()).map((w) => splitIcon(w.data.name).name));
  const result = { workspaces: 0, archived: 0, tabs: 0, links: 0, sections: 0, skipped: 0 };
  let layout = (await store.getLayoutRec()).data;

  const create = async (w, extra) => {
    if (taken.has(w.name)) {
      result.skipped++;
      return null;
    }
    taken.add(w.name);
    const id = uid("w_");
    const links = w.links.map((g) => ({ id: uid("lg_"), name: g.name, items: g.items.map((l) => ({ id: uid("l_"), ...l })) }));
    await store.saveRec({
      id,
      kind: "workspace",
      deleted: false,
      data: { name: w.name, ...(w.icon ? { icon: w.icon } : {}), tabs: w.tabs.map((t) => ({ ...t, pinned: false })), ...(links.length ? { links, linksAt: Date.now() } : {}), ...extra },
      base: [],
    });
    result.tabs += w.tabs.length;
    result.links += linkOps.countLinks(links);
    return id;
  };

  for (const section of sections) {
    let target = layout.sections.find((s) => s.name === section.name);
    for (const w of section.workspaces) {
      const id = await create(w);
      if (!id) continue;
      result.workspaces++;
      if (!target) {
        target = { id: uid("s_"), name: section.name, workspaces: [] };
        layout = { sections: [...layout.sections, target] };
        result.sections++;
      }
      layout = placeWorkspace(layout, id, target.id);
    }
  }
  for (const w of archived) {
    if (await create(w, { archived: true, archivedAt: Date.now() })) result.archived++;
  }
  if (result.workspaces) {
    // The untouched starter section would just sit there empty.
    const rest = layout.sections.filter((x) => !(x.id === DEFAULT_SECTION_ID && !x.workspaces.length));
    if (rest.length) layout = { sections: rest };
    await updateLayout(() => layout);
  }
  return result;
}
