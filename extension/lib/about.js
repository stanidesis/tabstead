// What pages say about themselves (<meta name="description">), so that they
// can be found by it. Read when a page has loaded.
//
// chrome.storage.local
//   about   { <page address>: text }   this browser only, never synced, and
//           only for pages that are open or kept in a workspace
//
// A saved link carries its page's description too (`about`), which syncs with
// it. What you write yourself is the link's `note`, and goes before it.

import { describePage } from "./links.js";
import { drowsy } from "./asleep.js";
import { pageKey, savableUrl } from "./model.js";
import { getWorkspaces, locked, saveRec } from "./store.js";

const MAX = 300;

// Runs in the page. Null when there is nothing (new) to say.
function read(max) {
  const meta = (name) => document.querySelector(`meta[name="${name}" i], meta[property="${name}" i]`)?.content?.replace(/\s+/g, " ").trim();
  const full = meta("description") || meta("og:description") || meta("twitter:description") || "";
  const text = full.length > max ? full.slice(0, max - 1).trimEnd() + "…" : full;
  const before = globalThis.tabsteadAbout;
  globalThis.tabsteadAbout = { url: location.href, text };
  if (!text || text === document.title.trim()) return null;
  // The page went to another address without loading anew, and still says what
  // it said: that is about the address before, or about the site at large.
  if (before && before.url !== location.href && before.text === text) return null;
  return { url: location.href, text };
}

export async function knownAbout() {
  return (await chrome.storage.local.get("about")).about || {};
}

export const aboutPage = async (url) => (await knownAbout())[pageKey(url)] || "";

let chain = Promise.resolve();
function remember(url, text) {
  const run = chain.then(async () => {
    const about = await knownAbout();
    const key = pageKey(url);
    if (about[key] === text) return;
    about[key] = text;
    const keep = new Set([key]);
    for (const tab of await chrome.tabs.query({})) keep.add(pageKey(tab.url));
    for (const { data } of await getWorkspaces()) {
      for (const t of data.tabs || []) keep.add(pageKey(t.url));
      for (const g of data.links || []) for (const l of g.items || []) keep.add(pageKey(l.url));
    }
    await chrome.storage.local.set({ about: Object.fromEntries(Object.entries(about).filter(([k]) => keep.has(k))) });
  });
  chain = run.catch(() => {});
  return run;
}

// Links saved before their page was ever read get its description now. One
// that has it keeps it, or two browsers that are told different things (in
// their own languages, say) would go on correcting each other.
async function fillLinks(url, text) {
  for (const rec of await getWorkspaces()) {
    const links = describePage(rec.data.links, pageKey(url), text);
    if (!links) continue;
    // To be synced, but not as an edit of yours: it mustn't win over one made
    // in another browser in the meantime (see applyRemote).
    await saveRec({ ...rec, data: { ...rec.data, links }, updatedAt: (rec.updatedAt || 0) + 1, dirty: true }, { touch: false });
  }
}

async function readTab(tabId) {
  const tab = await chrome.tabs.get(tabId);
  if (tab.discarded || tab.incognito || tab.status !== "complete" || drowsy.has(tabId) || !/^https?:/i.test(tab.url || "") || !savableUrl(tab.url)) return;
  const [found] = await chrome.scripting.executeScript({ target: { tabId }, func: read, args: [MAX] });
  if (!found?.result) return;
  const { url, text } = found.result;
  await remember(url, text);
  await locked(() => fillLinks(url, text));
}

const timers = new Map();
function readSoon(tabId, delay) {
  clearTimeout(timers.get(tabId));
  timers.set(
    tabId,
    setTimeout(() => {
      timers.delete(tabId);
      readTab(tabId).catch(() => {}); // gone, or a page we can't touch
    }, delay)
  );
}

// An address that changes within a page: give the page a moment to catch up.
export function aboutTabChanged(tabId, info) {
  if (info.url !== undefined) readSoon(tabId, 1500);
  else if (info.status === "complete") readSoon(tabId, 500);
}

export async function readAllAbout() {
  for (const tab of await chrome.tabs.query({ discarded: false })) readSoon(tab.id, 500);
}
