// Unload tabs that haven't been looked at for a while. Uses the browser's own
// tab discarding: the tab stays in the strip and reloads when you click it.

import { getSettings } from "./store.js";
import { putToSleep } from "./asleep.js";

function hostOf(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

// Tabs on screen beside the active tab, in a split view.
const NO_SPLIT = chrome.tabs.SPLIT_VIEW_ID_NONE ?? -1;
async function shownSplits() {
  const active = await chrome.tabs.query({ active: true });
  return new Set(active.map((t) => t.splitViewId).filter((id) => id !== undefined && id !== NO_SPLIT));
}

function isExempt(tab, settings, shown = new Set()) {
  if (tab.active || tab.audible || tab.discarded || tab.autoDiscardable === false) return true;
  if (shown.has(tab.splitViewId)) return true;
  if (tab.pinned && !settings.suspendPinned) return true;
  if (!/^https?:/i.test(tab.url || "")) return true;
  const host = hostOf(tab.url);
  return (settings.neverSuspend || []).some((h) => h && (host === h || host.endsWith("." + h)));
}

// A few at a time: each tab waits until it shows its sleeping icon.
async function discardAll(tabs, options) {
  let count = 0;
  const queue = [...tabs];
  const worker = async () => {
    for (let tab = queue.shift(); tab; tab = queue.shift()) {
      try {
        await putToSleep(tab, options);
        count++;
      } catch {
        // in use, still loading, or can't be discarded right now
      }
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  return count;
}

export async function sweep() {
  const settings = await getSettings();
  const minutes = Number(settings.suspendMinutes) || 0;
  if (minutes <= 0) return 0;
  const cutoff = Date.now() - minutes * 60_000;
  const tabs = await chrome.tabs.query({ discarded: false, active: false });
  const shown = await shownSplits();
  return discardAll(tabs.filter((t) => !isExempt(t, settings, shown) && t.status === "complete" && (t.lastAccessed || 0) < cutoff), { path: "timer" });
}

export async function suspendOthers() {
  const settings = await getSettings();
  const tabs = await chrome.tabs.query({ discarded: false, active: false });
  const shown = await shownSplits();
  // Tabs that are still loading get a moment to finish, then are unloaded regardless.
  return discardAll(tabs.filter((t) => !isExempt(t, settings, shown)), { wait: 3000, path: "suspend others" });
}
