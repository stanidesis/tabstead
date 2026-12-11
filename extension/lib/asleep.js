// Gives a tab a dimmed favicon with a small moon just before it is unloaded,
// so sleeping tabs can be told apart in the tab strip. The page gets its own
// icon back when it loads again. Needs to run a line of script in the page;
// where that isn't allowed the tab is unloaded with its usual icon.
//
// The session map "asleep" ({ tabId: the tab's own favicon address }) lets us
// put the icon back if a page doesn't do so itself when it wakes.

import { sess, sessUpdate } from "./store.js";

const SIZE = 64;
const NIGHT = [28, 14, 36]; // the badge's exact colour, also how we recognise our own icons
const cache = new Map(); // favicon address → sleeping icon (data URL)

function badge(ctx) {
  ctx.globalAlpha = 1;
  ctx.filter = "none";
  ctx.fillStyle = `rgb(${NIGHT})`;
  ctx.beginPath();
  ctx.arc(45, 45, 19, 0, Math.PI * 2);
  ctx.fill();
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

function isOurs(ctx) {
  const at = (x, y) => [...ctx.getImageData(x, y, 1, 1).data];
  const [r, g, b, a] = at(45, 61);
  return a === 255 && r === NIGHT[0] && g === NIGHT[1] && b === NIGHT[2];
}

async function toDataUrl(canvas) {
  const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer());
  let text = "";
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return "data:image/png;base64," + btoa(text);
}

async function sleepingIcon(favIconUrl) {
  const key = favIconUrl || "";
  if (cache.has(key)) return cache.get(key);
  const canvas = new OffscreenCanvas(SIZE, SIZE);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  let drawn = false;
  if (/^(https?|data):/i.test(key)) {
    try {
      const image = await createImageBitmap(await (await fetch(key)).blob());
      ctx.drawImage(image, 0, 0, SIZE, SIZE);
      if (isOurs(ctx)) return key; // already a sleeping icon
      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.globalAlpha = 0.5;
      ctx.filter = "grayscale(0.8)";
      ctx.drawImage(image, 0, 0, SIZE, SIZE);
      drawn = true;
    } catch {
      // no icon to be had; use the plain one
    }
  }
  if (!drawn) {
    ctx.clearRect(0, 0, SIZE, SIZE);
    plain(ctx);
  }
  badge(ctx);
  const url = await toDataUrl(canvas);
  if (cache.size > 300) cache.clear();
  cache.set(key, url);
  return url;
}

function setIcon(href) {
  for (const link of document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"], link[rel="mask-icon"]')) link.remove();
  const link = document.createElement("link");
  link.rel = "icon";
  link.href = href;
  (document.head || document.documentElement).append(link);
}

function iconChanged(tabId, timeout) {
  return new Promise((resolve) => {
    const done = () => {
      chrome.tabs.onUpdated.removeListener(listener);
      clearTimeout(timer);
      resolve();
    };
    const listener = (id, info) => id === tabId && info.favIconUrl !== undefined && done();
    const timer = setTimeout(done, timeout);
    chrome.tabs.onUpdated.addListener(listener);
  });
}

// Unload a tab, sleeping icon first. Returns the tab as chrome.tabs.discard does.
export async function putToSleep(tab) {
  let marked = false;
  try {
    if (chrome.scripting && /^https?:/i.test(tab.url || "")) {
      const icon = await sleepingIcon(tab.favIconUrl);
      if (icon !== tab.favIconUrl) {
        const changed = iconChanged(tab.id, 700);
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: setIcon, args: [icon] });
        await changed;
        marked = true;
      }
    }
  } catch {
    // a page we can't touch (the web store, a PDF…)
  }
  try {
    const after = await chrome.tabs.discard(tab.id);
    if (marked) {
      await sessUpdate("asleep", (m) => {
        m[after?.id ?? tab.id] = tab.favIconUrl || "";
      });
    }
    return after;
  } catch (err) {
    // Still awake after all: give it its own icon back.
    if (marked && tab.favIconUrl) chrome.scripting.executeScript({ target: { tabId: tab.id }, func: setIcon, args: [tab.favIconUrl] }).catch(() => {});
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
// icon it had when saved; without one, the site's /favicon.ico is tried.
export function sleepingIconFor(url, favIconUrl) {
  let source = favIconUrl || "";
  if (!source) {
    try {
      source = new URL("/favicon.ico", url).href;
    } catch {
      // keep the plain icon
    }
  }
  return sleepingIcon(source).catch(() => sleepingIcon(""));
}

// Unload a tab whose page has only started loading, wearing its saved title
// and a sleeping icon. Throws where the page can't be touched.
export async function sleepEarly(tabId, { title, icon, favIconUrl }) {
  const changed = iconChanged(tabId, 1000);
  const [done] = await chrome.scripting.executeScript({ target: { tabId }, func: dress, args: [title || "", icon], injectImmediately: true });
  if (!done?.result) throw new Error("The page could not be dressed.");
  await changed;
  try {
    const tab = await chrome.tabs.get(tabId);
    if (tab.active) throw new Error("You got there first.");
    const after = await chrome.tabs.discard(tabId);
    if (!after?.discarded) throw new Error("The tab could not be unloaded.");
    await sessUpdate("asleep", (m) => {
      m[after.id] = favIconUrl || "";
    });
    return after;
  } catch {
    // It is showing the emptied page: bring the real one back.
    await chrome.tabs.reload(tabId).catch(() => {});
    return chrome.tabs.get(tabId).catch(() => null);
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
  const sleeping = await sleepingIcon(asleep[tab.id]);
  const changed = iconChanged(tab.id, 1500);
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: restoreIcon, args: [own] }).catch(() => {});
  await changed;
  // Some sites answer for an icon with something that isn't one, and the
  // browser then keeps showing the sleeping icon. Replace it with a plain one.
  const now = await chrome.tabs.get(tab.id).catch(() => null);
  if (now && !now.discarded && now.favIconUrl === sleeping) {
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
