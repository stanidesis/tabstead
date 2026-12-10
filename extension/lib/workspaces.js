// Workspaces ↔ browser windows.
//
// A window can be "bound" to one workspace. While bound, the workspace's tab
// list simply mirrors the window (snapshotWindow). Switching workspaces swaps
// the window's tabs. Everything exported here expects the caller to hold the
// store lock (store.locked), except where noted.

import * as store from "./store.js";
import {
  LAYOUT_ID,
  looksLikeUrl,
  moveSection as moveSectionIn,
  overlap,
  placeWorkspace,
  removeFromLayout,
  sameStructure,
  savableUrl,
  uid,
} from "./model.js";

const BUSY_TTL_MS = 30_000;
const LAZY_TIMEOUT_MS = 8_000;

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

async function bind(windowId, workspaceId) {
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
export async function rebindWindows({ minShared = 2, only } = {}) {
  const bindings = await getBindings();
  const taken = new Set(Object.values(bindings));
  const workspaces = (await store.getWorkspaces()).filter((w) => !taken.has(w.id) && w.data.tabs?.length);
  if (!workspaces.length) return;
  const windows = await chrome.windows.getAll({ windowTypes: ["normal"], populate: true });
  const candidates = [];
  for (const win of windows) {
    if (bindings[win.id] || (only !== undefined && win.id !== only)) continue;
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
    await bind(c.windowId, c.wsId);
  }
}

// ---- window → workspace ----------------------------------------------------

function liveUrl(tab, intended) {
  return intended[tab.id] || tab.pendingUrl || tab.url;
}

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
  if (!rec || rec.deleted) {
    await unbind(windowId);
    return false;
  }

  const intended = await store.sess("intended");
  const old = rec.data.tabs || [];
  const oldTitle = new Map(old.map((t) => [t.url, t.title]));
  const next = [];
  let activeUrl = rec.data.activeUrl;
  let titlesChanged = false;
  for (const tab of tabs.sort((a, b) => a.index - b.index)) {
    const url = liveUrl(tab, intended);
    if (!savableUrl(url)) continue;
    let title = tab.title;
    if (intended[tab.id] || looksLikeUrl(title)) title = oldTitle.get(url) || (looksLikeUrl(title) ? url : title);
    if (oldTitle.get(url) !== title) titlesChanged = true;
    next.push({ url, title, pinned: !!tab.pinned });
    if (tab.active) activeUrl = url;
  }

  const structural = !sameStructure(old, next);
  if (!structural && !titlesChanged && activeUrl === rec.data.activeUrl) return false;
  await store.saveRec({ ...rec, data: { ...rec.data, tabs: next, activeUrl } }, { touch: structural });
  return structural;
}

export async function snapshotAll() {
  for (const windowId of Object.keys(await getBindings())) await snapshotWindow(Number(windowId));
}

// ---- workspace → window ----------------------------------------------------

// Let a background tab load just far enough to get its title, then unload it.
// Not under the lock; runs on its own.
function lazyDiscard(tabId) {
  let done = false;
  const finish = async () => {
    if (done) return;
    done = true;
    chrome.tabs.onUpdated.removeListener(onUpdated);
    clearTimeout(timer);
    try {
      const tab = await chrome.tabs.get(tabId);
      if (tab.active || tab.discarded) return;
      const after = await chrome.tabs.discard(tabId);
      if (after && after.id !== tabId) await moveIntended(tabId, after.id);
    } catch {
      // tab is gone
    }
  };
  const onUpdated = (id, info) => {
    if (id !== tabId) return;
    if ((info.title && !looksLikeUrl(info.title)) || info.status === "complete") finish();
  };
  chrome.tabs.onUpdated.addListener(onUpdated);
  const timer = setTimeout(finish, LAZY_TIMEOUT_MS);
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

async function createLazyTab(windowId, tab, extra = {}) {
  const created = await chrome.tabs.create({ windowId, url: tab.url, pinned: !!tab.pinned, active: false, ...extra });
  await store.sessUpdate("intended", (m) => {
    m[created.id] = tab.url;
  });
  lazyDiscard(created.id);
  return created;
}

// Open `tabs` in the window, then close `removeIds` (the tabs that were there).
async function fillWindow(windowId, tabs, activeIndex, removeIds) {
  if (!tabs.length) await chrome.tabs.create({ windowId, active: true });
  for (let i = 0; i < tabs.length; i++) {
    try {
      if (i === activeIndex) await chrome.tabs.create({ windowId, url: tabs[i].url, pinned: !!tabs[i].pinned, active: true });
      else await createLazyTab(windowId, tabs[i]);
    } catch (err) {
      console.warn("Could not open", tabs[i].url, err);
    }
  }
  if (removeIds.length) await chrome.tabs.remove(removeIds).catch(() => {});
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
  const rec = await store.getRec(wsId);
  if (!rec || rec.deleted) throw new Error("That workspace no longer exists.");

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
  const inPlace = win && !newWindow && (bindings[win.id] || isBlank);

  if (inPlace) {
    await snapshotWindow(win.id); // last look at the workspace we are leaving
  } else {
    // Same size as the window you came from, slightly offset; the browser
    // refuses positions that are mostly off screen, so fall back to its default.
    const like = win && win.state === "normal" ? { width: win.width, height: win.height, left: win.left + 24, top: win.top + 24 } : {};
    win = await chrome.windows.create({ focused: true, ...like }).catch(() => chrome.windows.create({ focused: true }));
  }

  const tabs = rec.data.tabs || [];
  const wanted = url || rec.data.activeUrl;
  let activeIndex = tabs.findIndex((t) => t.url === wanted);
  if (activeIndex < 0) activeIndex = tabs.findIndex((t) => !t.pinned);
  if (activeIndex < 0) activeIndex = 0;

  await setBusy(win.id);
  try {
    const removeIds = (await chrome.tabs.query({ windowId: win.id })).map((t) => t.id);
    await bind(win.id, wsId);
    await fillWindow(win.id, tabs, activeIndex, removeIds);
    if (inPlace) await chrome.windows.update(win.id, { focused: true }).catch(() => {});
  } finally {
    await clearBusy(win.id);
  }
  return win.id;
}

// Make an open window match a tab list that changed somewhere else: close
// what's gone, open what's new (unloaded), fix the order.
export async function reconcileWindow(windowId, target) {
  let tabs;
  try {
    tabs = (await chrome.tabs.query({ windowId })).sort((a, b) => a.index - b.index);
  } catch {
    return;
  }
  const intended = await store.sess("intended");
  const current = tabs.filter((t) => savableUrl(liveUrl(t, intended)));
  if (sameStructure(current.map((t) => ({ url: liveUrl(t, intended), pinned: t.pinned })), target)) return;

  await setBusy(windowId);
  try {
    const pool = new Map();
    for (const tab of current) {
      const url = liveUrl(tab, intended);
      if (!pool.has(url)) pool.set(url, []);
      pool.get(url).push(tab);
    }
    const plan = target.map((want) => ({ want, tab: pool.get(want.url)?.shift() || null }));
    const toClose = [...pool.values()].flat().map((t) => t.id);

    for (const step of plan) {
      if (!step.tab) step.tab = await createLazyTab(windowId, step.want).catch(() => null);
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
  } finally {
    await clearBusy(windowId);
  }
}

// ---- editing ---------------------------------------------------------------

async function updateLayout(fn) {
  const rec = await store.getLayoutRec();
  await store.saveRec({ ...rec, id: LAYOUT_ID, kind: "layout", deleted: false, data: fn(rec.data) });
}

export async function createWorkspace({ name, sectionId, index, fromWindowId } = {}) {
  const id = uid("w_");
  await store.saveRec({ id, kind: "workspace", deleted: false, data: { name: (name || "").trim() || "Untitled", tabs: [] }, base: [] });
  await updateLayout((layout) => placeWorkspace(layout, id, sectionId, index));
  if (fromWindowId != null) {
    await bind(fromWindowId, id);
    await snapshotWindow(fromWindowId);
  }
  return id;
}

export async function renameWorkspace(wsId, name) {
  const rec = await store.getRec(wsId);
  const clean = (name || "").trim();
  if (!rec || rec.deleted || !clean || clean === rec.data.name) return;
  await store.saveRec({ ...rec, data: { ...rec.data, name: clean } });
  hooks.bindingsChanged();
}

// The window (if any) stays open as an ordinary window.
export async function deleteWorkspace(wsId) {
  const rec = await store.getRec(wsId);
  if (!rec) return;
  const windowId = await windowOf(wsId);
  if (windowId !== null) await unbind(windowId);
  await store.saveRec({ ...rec, deleted: true, data: { name: rec.data?.name }, base: undefined });
  await updateLayout((layout) => removeFromLayout(layout, wsId));
}

export async function closeWorkspace(wsId) {
  const windowId = await windowOf(wsId);
  if (windowId === null) return;
  await snapshotWindow(windowId);
  await unbind(windowId);
  await chrome.windows.remove(windowId).catch(() => {});
}

export async function moveWorkspace(wsId, sectionId, index) {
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
