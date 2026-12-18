// Names each window after its workspace ("Name Window…"). Extensions have no
// API for that, so a small native helper does it through AppleScript (macOS).
// Without the helper installed everything else still works.

import * as store from "./store.js";
import { windowTitle } from "./model.js";

const NATIVE_HOST = "com.tabstead.host";

async function setName(windowId, name) {
  try {
    const response = await chrome.runtime.sendNativeMessage(NATIVE_HOST, { windowId, name });
    if (!response?.ok) throw new Error(response?.error || "no response");
    await chrome.storage.session.set({ namerError: null });
    return true;
  } catch (err) {
    const message = String(err?.message || err);
    const missing = /not found|forbidden/i.test(message);
    await chrome.storage.session.set({ namerError: missing ? "helper-missing" : message });
    return false;
  }
}

// verify: re-check windows even if we think their name is right (the browser
// drops names in some situations, e.g. when tabs move between windows).
// only: limit the verification to one window (the others are still updated
// if their workspace changed).
export async function syncNames({ verify = false, only } = {}) {
  const { namerError } = await chrome.storage.session.get("namerError");
  if (namerError === "helper-missing" && !verify) return;

  const bindings = await store.sess("bindings");
  const named = await store.sess("named");
  const windows = await chrome.windows.getAll({ windowTypes: ["normal"] });
  const sectionOf = {};
  for (const s of (await store.getLayoutRec()).data.sections || []) for (const id of s.workspaces || []) sectionOf[id] = s.name;
  const next = {};
  for (const win of windows) {
    const rec = bindings[win.id] ? await store.getRec(bindings[win.id]) : null;
    const want = rec && !rec.deleted ? windowTitle(rec.data, sectionOf[rec.id]) : "";
    const had = named[win.id];
    if (want === "" && had === undefined) continue; // never touch a window we didn't name
    if (want === had && !(verify && (only === undefined || only === win.id))) {
      next[win.id] = had;
      continue;
    }
    const ok = await setName(win.id, want);
    if (!ok) {
      if (had !== undefined) next[win.id] = had;
      if ((await chrome.storage.session.get("namerError")).namerError === "helper-missing") break;
      continue;
    }
    if (want !== "") next[win.id] = want;
  }
  await chrome.storage.session.set({ named: next });
}
