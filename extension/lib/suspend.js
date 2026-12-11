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

function isExempt(tab, settings) {
  if (tab.active || tab.audible || tab.discarded || tab.autoDiscardable === false) return true;
  if (tab.pinned && !settings.suspendPinned) return true;
  if (!/^https?:/i.test(tab.url || "")) return true;
  const host = hostOf(tab.url);
  return (settings.neverSuspend || []).some((h) => h && (host === h || host.endsWith("." + h)));
}

async function discardAll(tabs) {
  let count = 0;
  for (const tab of tabs) {
    try {
      await putToSleep(tab);
      count++;
    } catch {
      // can't be discarded right now
    }
  }
  return count;
}

export async function sweep() {
  const settings = await getSettings();
  const minutes = Number(settings.suspendMinutes) || 0;
  if (minutes <= 0) return 0;
  const cutoff = Date.now() - minutes * 60_000;
  const tabs = await chrome.tabs.query({ discarded: false, active: false });
  return discardAll(tabs.filter((t) => !isExempt(t, settings) && t.status === "complete" && (t.lastAccessed || 0) < cutoff));
}

export async function suspendOthers() {
  const settings = await getSettings();
  const tabs = await chrome.tabs.query({ discarded: false, active: false });
  return discardAll(tabs.filter((t) => !isExempt(t, settings)));
}
