// What the browser tests share: the extension in a real Chromium, and a small
// web site for it to visit.

import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright";
import { ROOT } from "../helpers.js";

const EXTENSION = path.join(ROOT, "extension");
export const EXTENSION_ID = "nnokkfdjmiihpmepiimledkljdhkfagd";

// A tiny website so tests don't touch the internet.
// A second of silence, as a WAV file.
const SILENCE = (() => {
  const rate = 8000;
  const wav = Buffer.alloc(44 + rate, 128);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + rate, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20); // PCM
  wav.writeUInt16LE(1, 22); // mono
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate, 28);
  wav.writeUInt16LE(1, 32);
  wav.writeUInt16LE(8, 34); // 8 bits
  wav.write("data", 36);
  wav.writeUInt32LE(rate, 40);
  return "data:audio/wav;base64," + wav.toString("base64");
})();

// The test browser has no sound, so tabs never play: the extension is told
// these do (muting them is real). Returns a function that undoes it.
export async function pretendPlaying(b, ids) {
  await b.evaluate((playing) => {
    self.realTabs ||= { query: chrome.tabs.query, get: chrome.tabs.get, getAll: chrome.windows.getAll };
    const fix = (t) => (t && playing.includes(t.id) ? { ...t, audible: true } : t);
    chrome.tabs.query = async (filter = {}, ...a) => {
      if (!filter.audible) return (await self.realTabs.query.call(chrome.tabs, filter, ...a)).map(fix);
      const { audible, ...rest } = filter;
      return (await self.realTabs.query.call(chrome.tabs, rest, ...a)).filter((t) => playing.includes(t.id) || t.audible).map(fix);
    };
    chrome.tabs.get = async (...a) => fix(await self.realTabs.get.apply(chrome.tabs, a));
    chrome.windows.getAll = async (...a) => (await self.realTabs.getAll.apply(chrome.windows, a)).map((w) => ({ ...w, tabs: w.tabs?.map(fix) }));
  }, ids);
  return () => b.evaluate(() => self.realTabs && (Object.assign(chrome.tabs, { query: self.realTabs.query, get: self.realTabs.get }), (chrome.windows.getAll = self.realTabs.getAll))).catch(() => {});
}

export function startSite() {
  return new Promise((resolve) => {
    const hits = [];
    const server = http.createServer((req, res) => {
      const name = decodeURIComponent(new URL(req.url, "http://x").pathname.slice(1)) || "home";
      hits.push(name);
      res.writeHead(200, { "content-type": "text/html" });
      const html = `<!doctype html><title>Page ${name}</title><h1>${name}</h1>`;
      // The search engine's results wear an icon, which Open / Find borrows for the engine.
      if (name === "search") return res.end(`<!doctype html><title>Results</title><link rel="icon" href="data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8" fill="#e53238"/></svg>')}"><h1>results</h1>`);
      // A shop's search results, for adding it as a search engine.
      if (name === "find") return res.end(`<!doctype html><title>Results &amp; more | Corner Shop</title><h1>found</h1>`);
      // A "song" page plays (a silent loop, muted so it may start by itself)
      // and tells the browser's media controls what it is; "song-plain" doesn't say.
      if (name.startsWith("song")) {
        const named = name === "song" ? `navigator.mediaSession.metadata = new MediaMetadata({ title: "So What", artist: "Miles Davis" });` : "";
        return res.end(`<!doctype html><title>Page ${name}</title><video muted loop autoplay src="${SILENCE}"></video><script>${named}</script>`);
      }
      // A "hop" page sends the browser on at once, the way sign-in checks do.
      if (name.startsWith("hop")) return res.end(`<!doctype html><title>Hop</title><script>location.replace("/heavy-after-${name}")</script>`);
      // A "stuck" page never finishes arriving.
      if (name.startsWith("stuck")) {
        res.write(html + " ".repeat(2048));
        return void setTimeout(() => res.end(), 60_000).unref();
      }
      if (!name.startsWith("heavy")) return res.end(html);
      // A "heavy" page arrives in two parts like a real one, the second with a
      // script, so a test can tell whether the page got to run.
      res.write(html + " ".repeat(2048));
      setTimeout(() => res.end(`<script src="/script-of-${name}"></script>`), 1200);
    });
    server.listen(0, "127.0.0.1", () => {
      const origin = `http://127.0.0.1:${server.address().port}`;
      resolve({ page: (name) => `${origin}/${name}`, hits, stop: () => server.close() });
    });
  });
}

// Double-clicks the barn, where no animal is in front of it: that would be a
// double-click on the animal.
export async function dblclickBarn(page) {
  const [x, y] = await until(
    () =>
      page.evaluate(() => {
        for (const [across, down] of [[0.5, 0.5], [0.5, 0.3], [0.3, 0.35], [0.6, 0.65], [0.2, 0.6]]) {
          const at = [barnAt.left + (barnAt.right - barnAt.left) * across, barnAt.top + (barnAt.bottom - barnAt.top) * down];
          if (!document.elementFromPoint(...at)?.closest("#bar, #panel, .card, footer, .animal")) return at;
        }
        return null;
      }),
    "a clear view of the barn"
  );
  await page.mouse.dblclick(x, y);
}

// Four seconds before sunrise in New York on June 21, 2026.
export const beforeSunrise = (at) =>
  at.evaluate(async () => {
    const { skyAt } = await import("../lib/sky.js");
    const from = Date.parse("2026-06-22T04:00:00-04:00");
    let s = 0;
    while (skyAt(new Date(from + s * 1000), "America/New_York").sun.altitude <= 0) s += 1;
    return new Date(from + (s - 4) * 1000 - 4 * 3600_000).toISOString().slice(11, 19);
  });

export async function until(check, what, timeout = 15_000) {
  const start = Date.now();
  let last;
  for (;;) {
    try {
      last = await check();
      if (last) return last;
    } catch (err) {
      last = err;
    }
    if (Date.now() - start > timeout) throw new Error(`Timed out waiting for: ${what} (last: ${last instanceof Error ? last.message : JSON.stringify(last)})`);
    await new Promise((r) => setTimeout(r, 200));
  }
}

// `dir`: a profile to come back to (kept on close), as after quitting the browser.
export async function launch({ dir: profile } = {}) {
  const dir = profile || fs.mkdtempSync(path.join(os.tmpdir(), "tabstead-browser-"));
  // TABSTEAD_BROWSER=/path/to/a/Chromium-based/browser runs the tests in that one.
  const context = await chromium.launchPersistentContext(dir, {
    ...(process.env.TABSTEAD_BROWSER ? { executablePath: process.env.TABSTEAD_BROWSER } : { channel: "chromium" }),
    headless: true,
    args: [`--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`],
  });
  const worker = async () => context.serviceWorkers()[0] || (await context.waitForEvent("serviceworker"));
  await until(async () => (await worker()).evaluate(() => !!self.tabstead), "extension to start");

  const browser = {
    context,
    call: async (type, args = {}) => (await worker()).evaluate(([t, a]) => self.tabstead.dispatch({ type: t, ...a }), [type, args]),
    evaluate: async (fn, arg) => (await worker()).evaluate(fn, arg),
    // Without the one where tabs of closed workspaces wait (see parked).
    windows: async () => (await browser.allWindows()).filter((w) => !w.tabs.some((x) => (x.pendingUrl || x.url).endsWith("/ui/parking.html"))),
    allWindows: () => browser.evaluate(() => chrome.windows.getAll({ windowTypes: ["normal"], populate: true })),
    parked: async () => (await browser.allWindows()).find((w) => w.tabs.some((x) => (x.pendingUrl || x.url).endsWith("/ui/parking.html"))),
    // Addresses of the web pages in a window, in tab order.
    urls: async (windowId) => {
      const tabs = await browser.evaluate((id) => chrome.tabs.query({ windowId: id }), windowId);
      return tabs.sort((a, b) => a.index - b.index).map((t) => t.pendingUrl || t.url).filter((u) => u.startsWith("http"));
    },
    openTab: (windowId, url) => browser.evaluate(([id, u]) => chrome.tabs.create({ windowId: id, url: u }).then((t) => t.id), [windowId, url]),
    state: (windowId) => browser.call("state", { windowId }),
    // The window's tab groups as [{ title, color, collapsed, urls }], left to right.
    groups: async (windowId) =>
      browser.evaluate(async (id) => {
        const tabs = (await chrome.tabs.query({ windowId: id })).sort((x, y) => x.index - y.index);
        const out = [];
        for (const g of await chrome.tabGroups.query({ windowId: id })) {
          const mine = tabs.filter((t) => t.groupId === g.id);
          out.push({ title: g.title, color: g.color, collapsed: g.collapsed, urls: mine.map((t) => t.pendingUrl || t.url), at: mine[0]?.index });
        }
        return out.sort((x, y) => x.at - y.at).map(({ at, ...g }) => g);
      }, windowId),
    // Put the tabs showing `urls` into a new group.
    group: (windowId, urls, look) =>
      browser.evaluate(
        async ([id, wanted, props]) => {
          const tabs = await chrome.tabs.query({ windowId: id });
          const tabIds = tabs.filter((t) => wanted.includes(t.pendingUrl || t.url)).map((t) => t.id);
          const groupId = await chrome.tabs.group({ tabIds, createProperties: { windowId: id } });
          await chrome.tabGroups.update(groupId, props);
          return groupId;
        },
        [windowId, urls, look]
      ),
    saved: async (wsId) => ((await browser.state()).workspaces[wsId]?.tabs || []).map((t) => t.url),
    close: async () => {
      await context.close();
      if (!profile) fs.rmSync(dir, { recursive: true, force: true });
    },
  };
  return browser;
}
