// Gives a tab a dimmed favicon with a small moon just before it is unloaded,
// so sleeping tabs can be told apart in the tab strip. The page gets its own
// icon back when it loads again. Needs to run a line of script in the page;
// where that isn't allowed the tab is unloaded with its usual icon.
//
// The session map "asleep" ({ tabId: the tab's own favicon address }) lets us
// put the icon back if a page doesn't do so itself when it wakes.

import { sess, sessUpdate } from "./store.js";

export const SIZE = 64;
const NIGHT = [28, 14, 36]; // the badge's exact colour, also how we recognise our own icons
export const drowsy = new Set(); // tabs being put to sleep right now: their icon is ours to set
const cache = new Map(); // favicon address → sleeping icon (data URL)

export function drawDisc(ctx) {
  ctx.globalAlpha = 1;
  ctx.filter = "none";
  ctx.fillStyle = `rgb(${NIGHT})`;
  ctx.beginPath();
  ctx.arc(45, 45, 19, 0, Math.PI * 2);
  ctx.fill();
}

function badge(ctx) {
  drawDisc(ctx);
  // crescent moon
  ctx.fillStyle = "#ffb23e";
  ctx.beginPath();
  ctx.arc(45, 45, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgb(${NIGHT})`;
  ctx.beginPath();
  ctx.arc(51, 40, 10.5, 0, Math.PI * 2);
  ctx.fill();
}

// Stand-in for a page that has no icon of its own.
function plain(ctx) {
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = "#9a8f9e";
  ctx.beginPath();
  ctx.roundRect(6, 6, 52, 52, 12);
  ctx.fill();
}

let plainUrl;
async function plainIcon() {
  if (plainUrl) return plainUrl;
  const canvas = new OffscreenCanvas(SIZE, SIZE);
  plain(canvas.getContext("2d"));
  return (plainUrl = await toDataUrl(canvas));
}

const dark = ([r, g, b, a]) => a > 200 && Math.abs(r - NIGHT[0]) < 48 && Math.abs(g - NIGHT[1]) < 48 && Math.abs(b - NIGHT[2]) < 48;
const amber = ([r, g, b, a]) => a > 200 && r > 190 && g > 120 && b < 130;

// Is this already one of our sleeping icons? The browser may hand it back
// scaled, so the badge is recognised by colour in four places, with slack.
// The last, the dark side of the moon, is bright in a saved-link mark.
export function isOurs(ctx) {
  const at = (x, y) => [...ctx.getImageData(x, y, 1, 1).data];
  return dark(at(45, 61)) && dark(at(29, 45)) && amber(at(36, 47)) && dark(at(51, 40));
}

// The same for either badge, the moon or the saved-link mark: the rim of the
// disc under it, and the amber they have in common.
export function wearsBadge(ctx) {
  const at = (x, y) => [...ctx.getImageData(x, y, 1, 1).data];
  const rim = [[45, 61], [29, 45], [61, 45], [45, 29]].every(([x, y]) => dark(at(x, y)));
  return rim && (amber(at(36, 47)) || amber(at(41, 40)));
}

export async function toDataUrl(canvas) {
  const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer());
  let text = "";
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return "data:image/png;base64," + btoa(text);
}

// The icon the browser itself has on file for a page: works for every format
// (SVG and .ico included) and needs no network. A page it has never seen gets
// the browser's default globe.
export const browserIcon = (pageUrl, size = SIZE) => chrome.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(pageUrl)}&size=${size}`);

export async function loadImage(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`No icon at ${url}`);
  return createImageBitmap(await res.blob());
}

const ours = new Set(); // sleeping icons made since the worker started

// `sources`: addresses to take the tab's own icon from, best first.
async function sleepingIcon(sources) {
  sources = sources.filter(Boolean);
  const key = sources.join("\n");
  if (cache.has(key)) return cache.get(key);
  const canvas = new OffscreenCanvas(SIZE, SIZE);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  let image = null;
  for (const source of sources) {
    try {
      image = await loadImage(source);
      break;
    } catch {
      // try the next one
    }
  }
  let already = false;
  if (image) {
    ctx.drawImage(image, 0, 0, SIZE, SIZE);
    already = isOurs(ctx); // the icon on file is a sleeping one: use it as it is
    if (!already) {
      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.globalAlpha = 0.5;
      ctx.filter = "grayscale(0.8)";
      ctx.drawImage(image, 0, 0, SIZE, SIZE);
    }
  } else {
    plain(ctx);
  }
  if (!already) badge(ctx);
  const url = await toDataUrl(canvas);
  if (cache.size > 300) cache.clear();
  cache.set(key, url);
  ours.add(url);
  return url;
}

export async function isSleepingIcon(url) {
  if (!url) return false;
  if (ours.has(url) || url === STOCK) return true;
  if (!url.startsWith("data:image/png;base64,")) return false;
  try {
    const canvas = new OffscreenCanvas(SIZE, SIZE);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(await loadImage(url), 0, 0, SIZE, SIZE);
    return isOurs(ctx);
  } catch {
    return false;
  }
}

function setIcon(href) {
  globalThis.tabsteadIcon?.watch?.disconnect(); // the saved-link mark (savedmark.js) gives way
  for (const link of document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"], link[rel="mask-icon"]')) link.remove();
  const link = document.createElement("link");
  link.rel = "icon";
  link.href = href;
  (document.head || document.documentElement).append(link);
}

// Resolves with the tab once it passes `test`, or with null when time is up
// or the tab is gone.
export function waitTab(tabId, test, timeout) {
  return new Promise((resolve) => {
    const finish = (tab) => {
      chrome.tabs.onUpdated.removeListener(listener);
      clearTimeout(timer);
      resolve(tab);
    };
    const listener = (id, _info, tab) => id === tabId && test(tab) && finish(tab);
    chrome.tabs.onUpdated.addListener(listener);
    const timer = setTimeout(() => finish(null), timeout);
    chrome.tabs.get(tabId).then(
      (tab) => test(tab) && finish(tab),
      () => finish(null)
    );
  });
}

const loaded = (tab) => tab.status === "complete";

// A sleeping icon that ships with the extension, for sites whose security
// policy refuses an icon made on the spot (a data: address).
const STOCK = chrome.runtime.getURL("icons/asleep.png");

// Put the sleeping icon on a page and wait until the tab really shows it.
// If it doesn't take (the site refuses it, or put its own back), the stock
// one is tried. False if neither shows.
async function wearIcon(tabId, icon) {
  for (const href of [icon, STOCK]) {
    await chrome.scripting.executeScript({ target: { tabId }, func: setIcon, args: [href] });
    if (await waitTab(tabId, (tab) => tab.favIconUrl === href, 1200)) return true;
  }
  return false;
}

// A short record of what happened to each tab, for when something looks
// wrong: Settings can copy it.
const LOG_MAX = 300;
async function note(tab, path, outcome, started) {
  let host = "";
  try {
    host = new URL(tab.url || tab.pendingUrl || "").hostname;
  } catch {
    // no address
  }
  const entry = { at: new Date().toISOString(), host, path, outcome, ms: Date.now() - started };
  await sessUpdate("sleeplog", (list) => [...(Array.isArray(list) ? list : []), entry].slice(-LOG_MAX)).catch(() => {});
}

export async function sleepLog() {
  return (await chrome.storage.session.get("sleeplog")).sleeplog || [];
}

// Unload a tab, sleeping icon first. Returns the tab as chrome.tabs.discard
// does. A tab that is still loading is given `wait` ms to finish; if it
// hasn't by then, its page is emptied and it is unloaded anyway (it loads
// afresh when woken). `path` says who asked, for the record.
export async function putToSleep(tab, options) {
  drowsy.add(tab.id);
  try {
    return await unload(tab, options);
  } finally {
    drowsy.delete(tab.id);
  }
}

// The tab's own icon address: not a moon, and not one with a saved-link mark.
async function ownIcon(tab) {
  const marked = (await sess("marked"))[tab.id];
  if (marked) return marked;
  return (await isSleepingIcon(tab.favIconUrl)) ? "" : tab.favIconUrl || "";
}

async function unload(tab, { wait = 0, path = "sleep" } = {}) {
  const started = Date.now();
  if (tab.active) throw new Error("The tab is in use.");
  const canTouch = (t) => chrome.scripting && /^https?:/i.test(t.url || "");
  if (!loaded(tab)) {
    const done = await waitTab(tab.id, loaded, wait);
    if (!done) {
      const now = await chrome.tabs.get(tab.id);
      if (now.active) throw new Error("The tab is in use.");
      if (now.discarded) return now;
      if (canTouch(now)) {
        const own = await ownIcon(now);
        const icon = await sleepingIcon([browserIcon(now.url), now.favIconUrl]);
        try {
          return await sleepEarly(now.id, { title: now.title || "", icon, favIconUrl: own, path: `${path}, still loading` });
        } catch {
          // couldn't be emptied; unloaded as it is, below
        }
      }
      const again = await chrome.tabs.get(tab.id);
      if (again.active) throw new Error("The tab is in use.");
      const after = again.discarded ? again : await chrome.tabs.discard(tab.id);
      await note(again, path, "unloaded while loading, no moon", started);
      return after;
    }
    tab = done;
  }
  const own = await ownIcon(tab);
  let marked = false;
  try {
    if (canTouch(tab)) {
      const icon = await sleepingIcon([browserIcon(tab.url), tab.favIconUrl]);
      marked = tab.favIconUrl === icon || (await wearIcon(tab.id, icon));
    }
  } catch {
    // a page we can't touch (the web store, a PDF…)
  }
  try {
    const now = await chrome.tabs.get(tab.id);
    if (now.active) throw new Error("The tab is in use.");
    const after = await chrome.tabs.discard(tab.id);
    if (marked) {
      await sessUpdate("asleep", (m) => {
        m[after?.id ?? tab.id] = own;
      });
    }
    await note(tab, path, marked ? "asleep with moon" : "asleep, moon did not take", started);
    return after;
  } catch (err) {
    // still awake after all: give it its own icon back
    if (marked && own) chrome.scripting.executeScript({ target: { tabId: tab.id }, func: setIcon, args: [own] }).catch(() => {});
    await note(tab, path, `left awake: ${err.message}`, started);
    throw err;
  }
}

// Runs in a page that has only just started to arrive. Stops it there and
// leaves an empty page that carries the saved title and the sleeping icon, so
// the tab can be unloaded at once and still be recognised in the tab strip.
// (The browser only takes a page's icon once the page has finished loading,
// and an emptied page finishes at once.) The real page loads when the tab is
// woken: the tab's address has not changed.
function dress(title, icon) {
  try {
    const esc = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
    // Writing a new document drops the one that was arriving. (Don't call
    // window.stop() first: the browser then never takes the icon.)
    document.open();
    document.write(`<!doctype html><html><head><title>${esc(title)}</title><link rel="icon" href="${esc(icon)}"></head><body></body></html>`);
    document.close();
    return true;
  } catch {
    return false;
  }
}

// The sleeping icon for a saved tab, made ahead of time. `favIconUrl` is the
// icon it had when saved; failing that, the one the browser has on file.
export function sleepingIconFor(url, favIconUrl) {
  return sleepingIcon([favIconUrl, browserIcon(url)]).catch(() => sleepingIcon([]));
}

// Empty the tab's page and wait until it sits still wearing the title and
// icon. A page may already have sent the browser on to another address (a
// sign-in check, say); that page is emptied in turn when it arrives. Returns
// whether the tab shows the sleeping icon.
async function settle(tabId, title, icon) {
  const here = (t) => !t.pendingUrl && /^https?:/i.test(t.url || "");
  for (let round = 0; round < 6; round++) {
    const { url } = await chrome.tabs.get(tabId);
    const moved = (t) => !!t.pendingUrl || t.url !== url; // the next page is on its way, or here
    let done;
    try {
      [done] = await chrome.scripting.executeScript({ target: { tabId }, func: dress, args: [title || "", icon], injectImmediately: true });
    } catch (err) {
      // "Frame was removed": the page was replaced under us by the next one. Go round again.
      if (!/removed|detached|navigat/i.test(err.message)) throw err;
      if (!(await waitTab(tabId, here, 8000))) break;
      continue;
    }
    if (!done?.result) throw new Error("The page could not be emptied.");
    const wearing = (t) => loaded(t) && t.favIconUrl === icon;
    const tab = (await waitTab(tabId, (t) => moved(t) || wearing(t), 1200)) || (await chrome.tabs.get(tabId));
    if (tab.active) throw new Error("You got there first.");
    if (!moved(tab)) {
      let marked = wearing(tab);
      if (!marked && loaded(tab)) marked = await wearIcon(tabId, icon).catch(() => false);
      // Still for a moment? Then nothing else is on its way.
      if (!(await waitTab(tabId, (t) => moved(t) || !loaded(t), 250))) return marked;
    }
    if (!(await waitTab(tabId, here, 8000))) break;
  }
  return false;
}

// Unload a tab whose page is still arriving, wearing its saved title and a
// sleeping icon. Throws (with the real page loading again) where the page
// can't be touched or you went to the tab meanwhile.
export async function sleepEarly(tabId, { title, icon, favIconUrl, path = "switch" }) {
  const started = Date.now();
  const before = await chrome.tabs.get(tabId).catch(() => ({}));
  const outer = drowsy.has(tabId);
  drowsy.add(tabId);
  try {
    const marked = await settle(tabId, title, icon);
    const tab = await chrome.tabs.get(tabId);
    if (tab.active) throw new Error("You got there first.");
    const after = await chrome.tabs.discard(tabId);
    if (!after?.discarded) throw new Error("The tab could not be unloaded.");
    if (marked) {
      await sessUpdate("asleep", (m) => {
        m[after.id] = favIconUrl || "";
      });
    }
    await note(tab, path, marked ? "asleep with moon, before its page ran" : "asleep, moon did not take", started);
    return after;
  } catch (err) {
    // It is showing the emptied page: bring the real one back.
    await chrome.tabs.reload(tabId).catch(() => {});
    await note(before, path, `could not be put to sleep early: ${err.message}`, started);
    throw err;
  } finally {
    if (!outer) drowsy.delete(tabId);
  }
}

function restoreIcon(href) {
  if (document.querySelector('link[rel~="icon"]')) return; // the page names its own
  const link = document.createElement("link");
  link.rel = "icon";
  link.href = href;
  (document.head || document.documentElement).append(link);
}

// A tab finished loading. If it is one we put to sleep, make sure it shows its
// own icon again: a page that names no icon would otherwise keep the sleeping
// one, which the browser remembers for that address.
export async function wokeUp(tab) {
  const asleep = await sess("asleep");
  if (!(tab.id in asleep) || tab.discarded) return;
  await forgetAsleep(tab.id);
  if (!/^https?:/i.test(tab.url || "")) return;
  const own = asleep[tab.id] || new URL("/favicon.ico", tab.url).href;
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: restoreIcon, args: [own] }).catch(() => {});
  await waitTab(tab.id, (t) => t.favIconUrl !== tab.favIconUrl, 1500);
  // Some sites answer for an icon with something that isn't one, and the
  // browser then keeps showing the sleeping icon. Replace it with a plain one.
  const now = await chrome.tabs.get(tab.id).catch(() => null);
  if (now && !now.discarded && (await isSleepingIcon(now.favIconUrl))) {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: setIcon, args: [await plainIcon()] }).catch(() => {});
  }
}

export async function forgetAsleep(tabId) {
  if (!(tabId in (await sess("asleep")))) return;
  await sessUpdate("asleep", (m) => {
    delete m[tabId];
  });
}

export async function movedAsleep(fromTabId, toTabId) {
  if (!(fromTabId in (await sess("asleep")))) return;
  await sessUpdate("asleep", (m) => {
    m[toTabId] = m[fromTabId];
    delete m[fromTabId];
  });
}
