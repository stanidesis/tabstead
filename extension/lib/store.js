// Storage layout
//
// chrome.storage.local
//   rec:<id>   synced records: { id, kind, data, updatedAt, deleted, dirty, base }
//                kind "workspace": data = { name, tabs: [{url,title,pinned}], activeUrl }
//                                  data.unsaved: a window nobody has saved yet; this browser only
//                kind "layout":    data = { sections: [{id,name,workspaces:[ids]}] }
//                kind "settings":  data = see DEFAULT_SETTINGS
//              `dirty` = changed here and not yet accepted by the server.
//              `base`  = the tab list both sides last agreed on (for merging).
//   cfg        this device only: server URL, token, device id, UI state
//   about      { page address: its description }, this browser only (about.js)
//   parking    copy of the session map of that name, for when the extension reloads
//   engineIcons  the icons search engines wear, this browser only (engineicons.js)
//
// chrome.storage.session (forgotten when the browser quits)
//   bindings   { windowId: workspaceId }
//   busy       { windowId: timestamp }  windows we are rearranging right now
//   intended   { tabId: url }           tabs we opened that the user hasn't visited
//   named      { windowId: name }       window names we applied
//   tossing    { workspaceId: timestamp } unsaved workspaces whose window was just closed
//   asleep     { tabId: favicon address } sleeping tabs' own icons (asleep.js)
//   marked     { tabId: favicon address } same, for tabs wearing the saved-link mark (savedmark.js)
//   parking    { windowId, tabs }       the window where tabs of closed workspaces wait (parking.js)
//   windowOrder  [windowId]             windows, the one used last first
//   windowSeen { windowId: timestamp }  when each was last in front
//   devices    other signed-in browsers, as reported by the server

import { DEFAULT_SETTINGS } from "./engines.js";
import { LAYOUT_ID, SETTINGS_ID, defaultLayout, uid } from "./model.js";

const key = (id) => "rec:" + id;

// One queue for everything that reads-then-writes workspace state, so event
// handlers can't interleave. Never call locked() from inside locked().
let chain = Promise.resolve();
export function locked(fn) {
  const run = chain.then(fn, fn);
  chain = run.catch(() => {});
  return run;
}

let dirtyListener = () => {};
export function onDirty(fn) {
  dirtyListener = fn;
}

export async function getRec(id) {
  return (await chrome.storage.local.get(key(id)))[key(id)];
}

export async function getRecs() {
  const all = await chrome.storage.local.get(null);
  return Object.keys(all)
    .filter((k) => k.startsWith("rec:"))
    .map((k) => all[k]);
}

// touch=true: a real change that has to reach the server.
// touch=false: bookkeeping (titles, active tab) or a record taken from the server.
export async function saveRec(rec, { touch = true } = {}) {
  const out = { ...rec };
  // An unsaved workspace stays on this browser: it is never sent anywhere.
  if (rec.kind === "workspace" && rec.data?.unsaved) {
    touch = false;
    out.dirty = false;
  }
  if (touch) {
    out.updatedAt = Math.max(Date.now(), (rec.updatedAt || 0) + 1);
    out.dirty = true;
  }
  await chrome.storage.local.set({ [key(out.id)]: out });
  if (touch) dirtyListener();
  return out;
}

// Gone without a trace. Only for records that never left this browser.
export async function dropRec(id) {
  await chrome.storage.local.remove(key(id));
}

export async function getWorkspaces() {
  return (await getRecs()).filter((r) => r.kind === "workspace" && !r.deleted);
}

// Layout and settings exist "virtually" until first changed, so a fresh
// browser never overwrites what the server already has.
export async function getLayoutRec() {
  return (await getRec(LAYOUT_ID)) || { id: LAYOUT_ID, kind: "layout", data: defaultLayout(), updatedAt: 0 };
}

export async function getSettingsRec() {
  return (await getRec(SETTINGS_ID)) || { id: SETTINGS_ID, kind: "settings", data: {}, updatedAt: 0 };
}

export async function getSettings() {
  return { ...DEFAULT_SETTINGS, ...(await getSettingsRec()).data };
}

// ---- device config ---------------------------------------------------------

let cfgChain = Promise.resolve();
export async function getCfg() {
  const { cfg = {} } = await chrome.storage.local.get("cfg");
  return cfg;
}

export function setCfg(patch) {
  const run = cfgChain.then(async () => {
    const cfg = await getCfg();
    const next = { ...cfg, ...(typeof patch === "function" ? patch(cfg) : patch) };
    await chrome.storage.local.set({ cfg: next });
    return next;
  });
  cfgChain = run.catch(() => {});
  return run;
}

export async function ensureDevice() {
  const cfg = await getCfg();
  if (cfg.deviceId) return cfg;
  return setCfg((c) => (c.deviceId ? {} : { deviceId: uid("d_") }));
}

// ---- session maps ----------------------------------------------------------

export async function sess(name) {
  return (await chrome.storage.session.get(name))[name] || {};
}

let sessChain = Promise.resolve();
export function sessUpdate(name, fn) {
  const run = sessChain.then(async () => {
    const value = await sess(name);
    const next = fn(value) || value;
    await chrome.storage.session.set({ [name]: next });
    return next;
  });
  sessChain = run.catch(() => {});
  return run;
}
