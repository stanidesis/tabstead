// Puts a small bookmark in the corner of a tab's favicon while the page it
// shows is a saved link of some workspace. Only for tabs that are awake: a
// sleeping tab wears its moon instead (asleep.js), in the same corner.
//
// The session map "marked" ({ tabId: the tab's own favicon address }) says
// which tabs wear one, and what they had before.

import { SIZE, browserIcon, drawDisc, drowsy, isOurs, isSleepingIcon, loadImage, toDataUrl, waitTab, wearsBadge } from "./asleep.js";
import { pageKey } from "./model.js";
import { getWorkspaces, sess, sessUpdate } from "./store.js";

// The ending changes nothing for the browser; we know our icons by it.
const ENDING = "#tabstead-saved";
const isMarked = (icon) => !!icon?.startsWith("data:") && icon.endsWith(ENDING);

// ---- drawing ---------------------------------------------------------------

// The same disc as under the moon, so that covers this completely should the
// browser hand us back an icon that is already marked.
function drawMark(ctx) {
  drawDisc(ctx);
  ctx.fillStyle = "#ffb23e";
  ctx.fill(new Path2D("M38.5 34h13a1.5 1.5 0 0 1 1.5 1.5V56l-8-6-8 6V35.5a1.5 1.5 0 0 1 1.5-1.5z"));
}

async function raster(url) {
  const canvas = new OffscreenCanvas(SIZE, SIZE);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(await loadImage(url), 0, 0, SIZE, SIZE);
  return { canvas, ctx };
}

// What the browser shows for a page without an icon.
let globe;
const globeIcon = () => (globe ||= raster(browserIcon("https://no-icon.invalid/")).then((r) => toDataUrl(r.canvas)));

// Whether the icon the browser has on file for a page is the site's own: not
// the globe, and not one we drew on. It keeps what a tab wore last, so a page
// that was put to sleep has its moon on file, and a saved link its bookmark.
export async function hasOwnIcon(pageUrl) {
  const drawn = await raster(browserIcon(pageUrl)).catch(() => null);
  return !!drawn && !wearsBadge(drawn.ctx) && (await toDataUrl(drawn.canvas)) !== (await globeIcon());
}

// The tab's own icon with the mark on it. The browser's copy is preferred (it
// reads every format), but it may be a moment behind the tab.
async function markedIcon(tab, own) {
  const finish = async ({ canvas, ctx }) => {
    drawMark(ctx);
    return (await toDataUrl(canvas)) + ENDING;
  };
  if (own.startsWith("data:")) {
    const drawn = await raster(own).catch(() => null);
    if (drawn) return finish(drawn);
  }
  for (let round = 0; round < 4; round++) {
    const drawn = await raster(browserIcon(tab.url)).catch(() => null);
    if (drawn && !isOurs(drawn.ctx) && (await toDataUrl(drawn.canvas)) !== (await globeIcon())) return finish(drawn);
    await new Promise((r) => setTimeout(r, 300));
  }
  return finish(await raster(own));
}

// ---- in the page -----------------------------------------------------------

// Runs in the page. Shows `icon`, or with null, the page's own again. The
// page's <link> elements are kept and only pointed elsewhere, because many
// pages hold on to them to change their icon later (unread counts and such).
// When one does, we step aside; the browser reports the new icon and the
// worker marks that one. `own` is for pages that name no icon.
function wear(icon, own) {
  const me = (globalThis.tabsteadIcon ||= { was: new Map(), icon: null, added: null, watch: null });
  const links = () => [...document.querySelectorAll('link[rel~="icon"]')];
  const undo = () => {
    me.watch?.disconnect();
    for (const [link, { type, href }] of me.was) {
      if (link.getAttribute("href") !== me.icon) continue; // the page has changed it since
      if (link === me.added && links().length > 1) {
        link.remove();
        continue;
      }
      if (type !== null) link.setAttribute("type", type);
      if (href !== null) link.setAttribute("href", href);
      else link.removeAttribute("href");
    }
    me.was.clear();
    me.icon = null;
  };
  const add = (href) => {
    const link = document.createElement("link");
    link.rel = "icon";
    link.setAttribute("href", href);
    (document.head || document.documentElement).append(link);
    return (me.added = link);
  };

  if (!icon) {
    if (me.icon) undo();
    else if (!links().length) add(own); // the browser remembered ours from an earlier visit
    return;
  }
  me.watch?.disconnect();
  const found = links();
  if (!found.length) me.was.set(add(icon), { type: null, href: own });
  for (const link of found) {
    if (!me.icon || link.getAttribute("href") !== me.icon) me.was.set(link, { type: link.getAttribute("type"), href: link.getAttribute("href") });
    link.removeAttribute("type");
    link.setAttribute("href", icon);
  }
  me.icon = icon;
  me.watch = new MutationObserver(() => links().some((l) => l.getAttribute("href") !== me.icon) && undo());
  me.watch.observe(document.head || document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["href", "rel"] });
}

const run = (tabId, ...args) => chrome.scripting.executeScript({ target: { tabId }, func: wear, args });

// ---- which tabs ------------------------------------------------------------

let pages = null; // pages that are saved links, until one is added or removed
function savedPages() {
  return (pages ||= getWorkspaces().then((all) => {
    const urls = all.filter((w) => !w.data.archived).flatMap((w) => (w.data.links || []).flatMap((g) => (g.items || []).map((l) => pageKey(l.url))));
    return new Set(urls);
  }));
}

const refused = new Map(); // tabId → the icon it had when its site didn't take ours
const times = new Map(); // tabId → when it was marked lately

// A page that keeps changing its icon (a blinking one, say) is left alone.
function tooOften(tabId) {
  const lately = (times.get(tabId) || []).filter((at) => Date.now() - at < 60_000);
  times.set(tabId, lately);
  return lately.length >= 8;
}

async function look(tabId) {
  let tab = await chrome.tabs.get(tabId).catch(() => null);
  const ready = (t) => t && !t.discarded && t.status === "complete" && !drowsy.has(t.id) && /^https?:/i.test(t.url || "");
  if (!ready(tab)) return;
  const saved = (await savedPages()).has(pageKey(tab.url));
  if (saved === isMarked(tab.favIconUrl)) return;
  if (!saved) {
    const own = (await sess("marked"))[tabId];
    await run(tabId, null, own || (await globeIcon()));
    return forgetMarked(tabId);
  }

  if (!tab.favIconUrl) tab = (await waitTab(tabId, (t) => !!t.favIconUrl, 2000)) || (await chrome.tabs.get(tabId));
  // A moon still showing is replaced when the tab has woken (asleep.js); then we are called again.
  if (!ready(tab) || isMarked(tab.favIconUrl) || tabId in (await sess("asleep")) || (await isSleepingIcon(tab.favIconUrl))) return;
  const own = tab.favIconUrl || (await globeIcon());
  if (refused.get(tabId) === own || tooOften(tabId)) return;
  const icon = await markedIcon(tab, own);
  // Things may have moved on while that was drawn.
  const now = await chrome.tabs.get(tabId);
  if (!ready(now) || now.url !== tab.url || (now.favIconUrl || "") !== (tab.favIconUrl || "")) return lookSoon(tabId);
  if (!(await savedPages()).has(pageKey(now.url))) return;
  times.get(tabId).push(Date.now());
  await sessUpdate("marked", (m) => {
    m[tabId] = own;
  });
  await run(tabId, icon, own);
  if (await waitTab(tabId, (t) => t.favIconUrl === icon, 1500)) return;
  // The site's security policy refuses icons made on the spot: its own stays.
  if (drowsy.has(tabId)) return;
  refused.set(tabId, own);
  await run(tabId, null, own);
  await forgetMarked(tabId);
}

// Check a tab shortly; one check at a time for each.
const timers = new Map();
const busy = new Map();
export function lookSoon(tabId, delay = 250) {
  clearTimeout(timers.get(tabId));
  timers.set(
    tabId,
    setTimeout(() => {
      timers.delete(tabId);
      const turn = (busy.get(tabId) || Promise.resolve()).then(() => look(tabId)).catch(() => {}); // gone, or a page we can't touch
      busy.set(tabId, turn);
      turn.then(() => busy.get(tabId) === turn && busy.delete(tabId));
    }, delay)
  );
}

export async function lookAll() {
  for (const tab of await chrome.tabs.query({ discarded: false })) lookSoon(tab.id);
}

// ---- events ----------------------------------------------------------------

export function tabChanged(tabId, info) {
  if (info.status === "complete") refused.delete(tabId);
  if (info.status === "complete" || info.url !== undefined || (info.favIconUrl && !isMarked(info.favIconUrl))) lookSoon(tabId);
}

// Links can change here or arrive from another browser; either way it is a
// change to a stored workspace.
export function storageChanged(changes) {
  const links = (rec) => (rec?.kind === "workspace" && !rec.deleted && !rec.data?.archived && JSON.stringify(rec.data?.links || [])) || "[]";
  if (!Object.entries(changes).some(([key, c]) => key.startsWith("rec:") && links(c.oldValue) !== links(c.newValue))) return;
  pages = null;
  lookAll().catch(() => {});
}

export async function forgetMarked(tabId) {
  if (!(tabId in (await sess("marked")))) return;
  await sessUpdate("marked", (m) => {
    delete m[tabId];
  });
}

export function tabGone(tabId) {
  clearTimeout(timers.get(tabId));
  for (const map of [timers, refused, times]) map.delete(tabId);
  return forgetMarked(tabId);
}
