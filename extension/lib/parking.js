// Keeps the tabs of workspaces you are not looking at alive, so that coming
// back finds them as you left them: typed text, scroll position, a playing
// song. Extensions can't hide tabs, so they wait in one minimized window, the
// parking window. It holds a page of ours besides (a window closes with its
// last tab), by which it is also recognised when the browser restores it.
//
// Nothing depends on it: a workspace's record still lists its tabs, and any
// that aren't parked are opened from that, as they are with parking turned off.
//
//   parking = { windowId, tabs: { <tabId>: { ws, url, pinned } } }
//
// `url` is the address in the workspace's record. The page may have moved on
// since, so tabs are matched by that and not by the address they show.
//
// Kept in session storage, with a copy in local storage because reloading the
// extension empties the former while the window lives on. Functions marked
// (lock) expect the caller to hold the store lock.

import * as store from "./store.js";
import { savableUrl } from "./model.js";

const PAGE = chrome.runtime.getURL("ui/parking.html");
const MAX_AWAKE = 50; // with automatic suspension off, parked tabs beyond this are put to sleep

const isPage = (tab) => (tab.pendingUrl || tab.url || "").startsWith(PAGE);

async function read() {
  const { windowId = null, tabs = {} } = await store.sess("parking");
  return { windowId, tabs };
}

async function write(fn) {
  const next = await store.sessUpdate("parking", (p) => {
    const now = { windowId: p.windowId ?? null, tabs: p.tabs || {} };
    return fn(now) || now;
  });
  await chrome.storage.local.set({ parking: next });
}

const forgetTabs = (ids) =>
  write((p) => {
    for (const id of ids) delete p.tabs[id];
  });

// { tabId: { ws, url, pinned } }
export const parkedTabs = async () => (await read()).tabs;

// `win` with its tabs (populate).
export async function isParking(win) {
  return win.id === (await read()).windowId || (win.tabs || []).some(isPage);
}

// The ordinary windows, with their tabs: every one but the parking window.
export async function realWindows() {
  const { windowId } = await read();
  const all = await chrome.windows.getAll({ windowTypes: ["normal"], populate: true });
  return all.filter((w) => w.id !== windowId && !w.tabs.some(isPage));
}

async function parkingWindow() {
  const { windowId } = await read();
  return windowId === null ? null : chrome.windows.get(windowId, { populate: true }).catch(() => null);
}

// ---- parking ---------------------------------------------------------------

async function ensureWindow() {
  const win = await parkingWindow();
  if (win) {
    if (!win.tabs.some(isPage)) await chrome.tabs.create({ windowId: win.id, url: PAGE, index: 0, active: true });
    return win.id;
  }
  const made = await chrome.windows.create({ url: PAGE, state: "minimized" });
  await write(() => ({ windowId: made.id, tabs: {} }));
  // Now and then a new window shows up un-minimized.
  for (const delay of [300, 1200]) {
    setTimeout(async () => {
      const now = await chrome.windows.get(made.id).catch(() => null);
      if (now && now.state !== "minimized") chrome.windows.update(made.id, { state: "minimized" }).catch(() => {});
    }, delay);
  }
  return made.id;
}

// Move tabs into the parking window. `list`: [{ id, ws, url, pinned }].
// Returns the ids of those that made it; the rest are still where they were. (lock)
export async function park(list) {
  const done = new Set();
  if (!list.length || !(await store.getSettings()).keepAlive) return done;
  try {
    const windowId = await ensureWindow();
    await write((p) => {
      for (const { id, ws, url, pinned } of list) p.tabs[id] = { ws, url, pinned: !!pinned };
    });
    const move = (ids) => chrome.tabs.move(ids, { windowId, index: -1 });
    try {
      await move(list.map((t) => t.id));
    } catch {
      for (const { id } of list) await move(id).catch(() => {}); // one of them is gone, or can't be moved
    }
    for (const tab of await chrome.tabs.query({ windowId })) done.add(tab.id);
  } catch (err) {
    console.warn("Could not park tabs", err);
  }
  const ids = list.map((t) => t.id);
  const left = ids.filter((id) => !done.has(id));
  if (left.length) await forgetTabs(left);
  return new Set(ids.filter((id) => done.has(id)));
}

// The parked tab for each of a workspace's saved `tabs` (an id, or null), in
// the same order. They stay parked until moved out. (lock)
export async function parkedFor(wsId, tabs) {
  const win = await parkingWindow();
  if (!win) return tabs.map(() => null);
  const mine = await parkedTabs();
  const free = new Map();
  for (const { id } of win.tabs) {
    if (mine[id]?.ws !== wsId) continue;
    if (!free.has(mine[id].url)) free.set(mine[id].url, []);
    free.get(mine[id].url).push(id);
  }
  return tabs.map((t) => free.get(t.url)?.shift() ?? null);
}

// A page may ask "leave this site?" first. Don't wait for the answer: it is
// asked in a window nobody is looking at, and the caller holds the lock.
const remove = (ids) => Promise.race([chrome.tabs.remove(ids).catch(() => {}), new Promise((resolve) => setTimeout(resolve, 1500))]);

async function closeTabs(ids) {
  if (!ids.length) return;
  await forgetTabs(ids);
  await Promise.all(ids.map((id) => remove(id)));
}

// Close what is still parked for a workspace: all of it, or one page. (lock)
export async function dropParked(wsId, url) {
  const { windowId, tabs } = await read();
  const ids = Object.keys(tabs).filter((id) => tabs[id].ws === wsId && (url === undefined || tabs[id].url === url)).map(Number);
  // One that was taken out of the parking window is no longer ours to close.
  const here = new Set((windowId === null ? [] : await chrome.tabs.query({ windowId }).catch(() => [])).map((t) => t.id));
  await forgetTabs(ids.filter((id) => !here.has(id)));
  await closeTabs(ids.filter((id) => here.has(id)));
}

// Close parked tabs that their workspace no longer lists: a tab removed here
// or in another browser, a workspace deleted or archived. (lock)
export async function trimParked() {
  const tabs = await parkedTabs();
  const extra = [];
  const byWs = new Map();
  for (const [id, t] of Object.entries(tabs)) {
    if (!byWs.has(t.ws)) byWs.set(t.ws, []);
    byWs.get(t.ws).push([Number(id), t.url]);
  }
  for (const [wsId, list] of byWs) {
    const rec = await store.getRec(wsId);
    const listed = rec && !rec.deleted && !rec.data.archived ? (rec.data.tabs || []).map((t) => t.url) : [];
    for (const [id, url] of list) {
      const at = listed.indexOf(url);
      if (at < 0) extra.push(id);
      else listed.splice(at, 1);
    }
  }
  await closeTabs(extra);
}

// ---- the window ------------------------------------------------------------

// By its tabs: asked to close a window with several, Brave first asks you.
const closeWindow = (win) => remove(win.tabs.map((t) => t.id));

// Close the parking window. Pages that got in there some other way (dragged
// in, say) are not ours to close: the window is then left to them. (lock)
export async function closeParking() {
  const win = await parkingWindow();
  const { tabs } = await read();
  await write(() => ({ windowId: null, tabs: {} }));
  if (!win) return;
  const ours = win.tabs.filter((t) => isPage(t) || tabs[t.id]);
  const others = win.tabs.filter((t) => !ours.includes(t) && savableUrl(t.pendingUrl || t.url));
  if (others.length) await remove(ours.map((t) => t.id));
  else await closeWindow(win);
}

// A parking window from before a restart, brought back by the browser. Its
// tabs have loaded afresh and their workspaces list them, so it can go. (lock)
export async function closeStrays() {
  const { windowId } = await read();
  const bindings = await store.sess("bindings");
  for (const win of await chrome.windows.getAll({ windowTypes: ["normal"], populate: true })) {
    if (win.id === windowId || !win.tabs.some(isPage)) continue;
    if (bindings[win.id]) {
      // Our page was dragged into a workspace's window.
      await remove(win.tabs.filter(isPage).map((t) => t.id));
      continue;
    }
    if (!(await realWindows()).length) await chrome.windows.create({}); // don't let the browser quit
    await closeWindow(win);
  }
}

// After the extension was reloaded: carry on with the window there was. (lock)
export async function recoverParking() {
  if ((await read()).windowId !== null) return;
  const { parking } = await chrome.storage.local.get("parking");
  if (parking?.windowId == null) return;
  const win = await chrome.windows.get(parking.windowId, { populate: true }).catch(() => null);
  const known = win ? win.tabs.filter((t) => parking.tabs?.[t.id]) : [];
  if (!win || !(known.length || win.tabs.some(isPage))) return void (await write(() => ({ windowId: null, tabs: {} })));
  await write(() => ({ windowId: win.id, tabs: Object.fromEntries(known.map((t) => [t.id, parking.tabs[t.id]])) }));
  await ensureWindow();
}

// Every minute: nothing left over, and no empty window in the Dock. (lock)
export async function tidyParking() {
  await closeStrays();
  await trimParked();
  const win = await parkingWindow();
  if (win && win.tabs.every(isPage)) await closeParking();
}

// With the last ordinary window closed, the parking window shouldn't be what
// is left of the browser. (lock)
export async function closeIfAlone() {
  if ((await read()).windowId !== null && !(await realWindows()).length) await closeParking();
}

// ---- events ----------------------------------------------------------------

export const isParkingPage = (url) => !!url?.startsWith(PAGE);

export async function parkingWindowClosed(windowId) {
  if (windowId === (await read()).windowId) await write(() => ({ windowId: null, tabs: {} }));
}

export async function parkedTabGone(tabId) {
  if ((await parkedTabs())[tabId]) await forgetTabs([tabId]);
}

// Dragged out of the parking window by hand, or brought back by us. By the
// time we hear of it the tab may be back there, so look where it is now.
export async function parkedTabAttached(tabId) {
  const { windowId, tabs } = await read();
  if (!tabs[tabId]) return;
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  if (tab?.windowId !== windowId) await forgetTabs([tabId]);
}

export async function parkedTabReplaced(fromTabId, toTabId) {
  if (!(await parkedTabs())[fromTabId]) return;
  await write((p) => {
    if (p.tabs[fromTabId]) p.tabs[toTabId] = p.tabs[fromTabId];
    delete p.tabs[fromTabId];
  });
}

// Parked tabs to put to sleep when no timer does it: those unused longest.
export function overLimit(tabs, parked) {
  const awake = tabs.filter((t) => parked[t.id]).sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));
  return awake.slice(MAX_AWAKE);
}
