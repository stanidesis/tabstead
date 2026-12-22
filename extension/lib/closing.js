// Closing tabs and workspaces from Open / Find, and bringing them back (⌘Z).

import * as store from "./store.js";
import * as ws from "./workspaces.js";
import { realWindows } from "./parking.js";
import { duplicateTabs, otherTabs, savableUrl } from "./model.js";

const NO_SPLIT = () => chrome.tabs.SPLIT_VIEW_ID_NONE ?? -1;
const NO_GROUP = -1;
const liveUrl = (tab, intended) => intended[tab.id] || tab.pendingUrl || tab.url;

// Close the tabs `tabIds`. What comes back is what reopenTabs needs. A window
// that would lose every tab keeps an empty one, so that it stays open (and a
// saved workspace in it).
export async function closeTabs(tabIds) {
  const want = new Set(tabIds);
  const intended = await store.sess("intended");
  const closed = [];
  const ids = [];
  for (const win of await chrome.windows.getAll({ populate: true })) {
    const going = win.tabs.filter((t) => want.has(t.id)).sort((a, b) => a.index - b.index);
    if (!going.length) continue;
    if (going.length === win.tabs.length) await chrome.tabs.create({ windowId: win.id, active: false });
    for (const t of going) {
      ids.push(t.id);
      closed.push({ url: liveUrl(t, intended), title: t.title, windowId: win.id, index: t.index, pinned: t.pinned, groupId: t.groupId ?? NO_GROUP, asleep: !!intended[t.id] });
    }
  }
  if (ids.length) await chrome.tabs.remove(ids);
  return closed;
}

// The tabs closeTabs closed, back where they were. One tab comes back from
// the browser's recently closed, with its history; several are opened anew.
export async function reopenTabs(closed) {
  if (closed.length === 1 && !closed[0].asleep) {
    const recent = await chrome.sessions.getRecentlyClosed({ maxResults: 10 }).catch(() => []);
    const entry = recent.find((e) => e.tab?.url === closed[0].url);
    if (entry && (await chrome.sessions.restore(entry.tab.sessionId).then(() => true, () => false))) return;
  }
  const there = new Set((await chrome.windows.getAll()).map((w) => w.id));
  let elsewhere = null; // for tabs whose window has closed since
  for (const t of [...closed].sort((a, b) => a.windowId - b.windowId || a.index - b.index)) {
    let windowId = t.windowId;
    if (!there.has(windowId)) {
      if (elsewhere === null) {
        elsewhere = (await chrome.windows.create({ url: t.url })).id;
        continue;
      }
      windowId = elsewhere;
    }
    const tab = await chrome.tabs.create({ windowId, url: t.url, index: t.index, pinned: t.pinned, active: false }).catch(() => chrome.tabs.create({ windowId, url: t.url, active: false }));
    if (t.groupId !== NO_GROUP && chrome.tabGroups) {
      const group = await chrome.tabGroups.get(t.groupId).catch(() => null);
      if (group?.windowId === windowId) await chrome.tabs.group({ tabIds: [tab.id], groupId: t.groupId }).catch(() => {});
    }
  }
}

// How many tabs Close other tabs and Close duplicate tabs would close, for
// Open / Find to say. `windows`: realWindows(); `windowId`: the one you are in.
export async function closeCounts(windows, windowId, order) {
  const intended = await store.sess("intended");
  const all = windows.flatMap((w) => w.tabs).map((t) => ({ ...t, url: liveUrl(t, intended) }));
  const here = all.filter((t) => t.windowId === windowId);
  return {
    otherTabs: otherTabs(here, NO_SPLIT()).length,
    duplicatesHere: duplicateTabs(here, windowId, order).length,
    duplicatesEverywhere: duplicateTabs(all, windowId, order).length,
  };
}

export async function closeOtherTabs(windowId) {
  const tabs = await chrome.tabs.query({ windowId });
  return closeTabs(otherTabs(tabs, NO_SPLIT()).map((t) => t.id));
}

// In the window `windowId`, or in every window.
export async function closeDuplicates(windowId, everywhere = false) {
  const intended = await store.sess("intended");
  const { windowOrder = [] } = await chrome.storage.session.get("windowOrder");
  const all = (await realWindows()).flatMap((w) => w.tabs).map((t) => ({ ...t, url: liveUrl(t, intended) }));
  const tabs = everywhere ? all : all.filter((t) => t.windowId === windowId);
  return closeTabs(duplicateTabs(tabs, windowId, windowOrder).map((t) => t.id));
}

// Close the windows of the workspaces `wsIds` (saved first; an unsaved one
// is gone with its window). Not every window, though: that would quit the
// browser. What comes back is what reopenWorkspaces needs.
export async function closeWorkspaces(wsIds) {
  const bindings = await ws.getBindings();
  const windows = await realWindows();
  const going = windows.filter((w) => wsIds.includes(bindings[w.id]));
  if (going.length && going.length === windows.length) {
    throw new Error(going.length === 1 ? "That is the only window open: closing it would quit the browser." : "That would close every window, and quit the browser.");
  }
  const intended = await store.sess("intended");
  const closed = [];
  for (const win of going) {
    const wsId = bindings[win.id];
    const rec = await store.getRec(wsId);
    closed.push({ wsId, name: rec?.data?.name || "", unsaved: !!rec?.data?.unsaved, urls: win.tabs.map((t) => liveUrl(t, intended)).filter(savableUrl) });
    await ws.closeWorkspace(wsId);
  }
  return closed;
}

// Open them again: a saved workspace as itself, an unsaved window from the
// browser's recently closed (or anew, if it has forgotten it).
export async function reopenWorkspaces(closed) {
  for (const c of closed) {
    const rec = !c.unsaved && (await store.getRec(c.wsId));
    if (rec && !rec.deleted) {
      await ws.openWorkspace(c.wsId, { newWindow: true });
      continue;
    }
    const recent = await chrome.sessions.getRecentlyClosed({ maxResults: 25 }).catch(() => []);
    const entry = recent.find((e) => e.window?.tabs?.some((t) => c.urls.includes(t.url)));
    if (entry) await chrome.sessions.restore(entry.window.sessionId);
    else if (c.urls.length) await chrome.windows.create({ url: c.urls });
  }
}
