// The icons search engines wear in Open / Find and on the new tab page.
//
// The browser keeps icons by page, not by site, and only for pages you have
// been on, so one of those is looked up in the history. The icon itself is
// kept, so that it is there at once the next time, and stays as it is
// whatever happens to the page. The page's address is not kept.
//
// chrome.storage.local
//   engineIcons  { engine id: { url, icon, at } }  url: the engine's own, as set
//                up; icon: a data address. This browser only, never synced

import { browserIcon, toDataUrl } from "./asleep.js";
import { hasOwnIcon } from "./savedmark.js";

const WEEK = 7 * 24 * 60 * 60 * 1000; // then it is looked up again, in case the site has a new one

const hostOf = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};

// Best a search of its own, else a page in the same part of the site (Maps,
// not the rest of Google), else any. Passes over pages whose icon on file is
// not the site's own: one that was asleep, or a saved link.
async function find(engine) {
  let site;
  try {
    site = new URL(engine.url.replace(/%s/g, ""));
  } catch {
    return "";
  }
  if (!/^https?:$/.test(site.protocol)) return "";
  const host = hostOf(site.href);
  const part = site.pathname.split("/")[1] || "";
  const visits = (await chrome.history.search({ text: host, startTime: 0, maxResults: 100 }).catch(() => [])).filter((v) => hostOf(v.url) === host);
  const rank = (url) => (url.startsWith(engine.url.split("%s")[0]) ? 0 : new URL(url).pathname.split("/")[1] === part ? 1 : 2);
  for (const { url } of visits.sort((x, y) => rank(x.url) - rank(y.url))) {
    if (await hasOwnIcon(url)) return draw(url).catch(() => "");
  }
  return "";
}

const SIDE = 32; // shown at 16, on a sharp screen
async function draw(pageUrl) {
  const image = await createImageBitmap(await (await fetch(browserIcon(pageUrl, SIDE))).blob());
  const canvas = new OffscreenCanvas(SIDE, SIDE);
  canvas.getContext("2d").drawImage(image, 0, 0, SIDE, SIDE);
  return toDataUrl(canvas);
}

// { engine id: icon }, for those that have one. Only engines without one are
// waited for; one that is a week old is still handed out while it is renewed.
export async function engineIcons(engines) {
  engines = engines.filter((e) => e.url);
  const { engineIcons: kept = {} } = await chrome.storage.local.get("engineIcons");
  const mine = Object.fromEntries(engines.filter((e) => kept[e.id]?.url === e.url).map((e) => [e.id, kept[e.id]]));
  const look = async (list) => {
    const found = await Promise.all(list.map(async (e) => [e.id, { url: e.url, icon: await find(e), at: Date.now() }]));
    const news = found.filter(([, f]) => f.icon);
    if (!news.length) return;
    Object.assign(mine, Object.fromEntries(news));
    await chrome.storage.local.set({ engineIcons: mine });
  };
  await look(engines.filter((e) => !mine[e.id]));
  const icons = Object.fromEntries(Object.entries(mine).map(([id, { icon }]) => [id, icon]));
  look(engines.filter((e) => mine[e.id]?.at < Date.now() - WEEK)).catch(() => {});
  return icons;
}
