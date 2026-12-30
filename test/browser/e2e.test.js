// Loads the real extension into Chromium and drives it. Run: npm run test:browser
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright";
import { ROOT, startServer } from "../helpers.js";
import { workonaExport } from "../fixtures/workona.js";

const EXTENSION = path.join(ROOT, "extension");
const EXTENSION_ID = "nnokkfdjmiihpmepiimledkljdhkfagd";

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
async function pretendPlaying(b, ids) {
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

function startSite() {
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
async function dblclickBarn(page) {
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
const beforeSunrise = (at) =>
  at.evaluate(async () => {
    const { skyAt } = await import("../lib/sky.js");
    const from = Date.parse("2026-06-22T04:00:00-04:00");
    let s = 0;
    while (skyAt(new Date(from + s * 1000), "America/New_York").sun.altitude <= 0) s += 1;
    return new Date(from + (s - 4) * 1000 - 4 * 3600_000).toISOString().slice(11, 19);
  });

async function until(check, what, timeout = 15_000) {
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
async function launch({ dir: profile } = {}) {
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

// A new tab page on Memorial Day, and ways to ask it about the poppies and the flag.
async function memorialPage(context, errors) {
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  const go = async (when, on = page, settled = true) => {
    await on.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${when}&tz=America/New_York`);
    if (settled) await until(async () => on.evaluate(() => globalThis.farm && farm.animals.length >= 4 && farm.animals.every((a) => a.state !== "fall")), "the animals to land");
  };
  const poppies = (on = page) => on.evaluate(() => [...document.querySelectorAll("#scene [data-poppy]")].map((el) => el.dataset.poppy));
  const kept = (on = page) => on.evaluate(() => JSON.parse(localStorage.getItem("tabstead.memorial")));
  const laid = (on = page) => on.evaluate(() => document.querySelectorAll("#scene .flagpole .laid > g").length);
  // How far up the pole the flag is, 0 … 1, by where it is drawn; null when it isn't out.
  const height = (on = page) =>
    on.evaluate(() => {
      const el = document.querySelector("#scene .staff-flag");
      return el && Number(((-new DOMMatrix(getComputedStyle(el).transform).f - 27) / 122).toFixed(2));
    });
  const click = (key, on = page) =>
    on.evaluate((key) => {
      const box = document.querySelector(`#scene [data-poppy="${key}"]`).getBoundingClientRect();
      document.getElementById("scene").dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: box.x + box.width / 2, clientY: box.y + box.height * 0.3 }));
    }, key);
  const rancher = (what) => page.evaluate((what) => !!farm.rancher && (farm.rancher.state === what || farm.rancher.el.classList.contains(what)), what);
  // So many poppies laid already.
  const start = async (many) => {
    await go("2027-05-31T10:00", page, false);
    await page.evaluate((laid) => localStorage.setItem("tabstead.memorial", JSON.stringify({ year: 2027, picked: [], laid })), many);
  };
  const done = async () => {
    await page.evaluate(() => localStorage.removeItem("tabstead.memorial"));
    await page.close();
    assert.deepEqual(errors, []);
  };
  return { page, go, poppies, kept, laid, height, click, rancher, start, done };
}

// A new tab page on Father's Day, and ways to ask it about the bulls and what they fixed.
async function fathersPage(context, errors) {
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  const go = async (when, on = page, settled = true) => {
    await on.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${when}&tz=America/New_York`);
    if (settled) await until(async () => on.evaluate(() => globalThis.farm && farm.animals.length >= 4 && farm.animals.every((a) => a.state !== "fall")), "the animals to land");
  };
  const kept = (on = page) => on.evaluate(() => JSON.parse(localStorage.getItem("tabstead.fathers")));
  const bulls = () => page.evaluate(() => farm.animals.filter((a) => a.kind === "bull").map((a) => a.state));
  // On one of the things they fix.
  const click = (key, on = page) =>
    on.evaluate((key) => {
      const box = document.querySelector(`#scene [data-fix="${key}"], .props [data-fix="${key}"]`).getBoundingClientRect();
      document.getElementById("scene").dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 }));
    }, key);
  // On a bull with nothing to do.
  const tap = (on = page) =>
    on.evaluate(() => {
      const a = farm.animals.find((a) => a.kind === "bull" && !a.job && ["walk", "graze", "nap", "look", "stand"].includes(a.state));
      const box = a.el.getBoundingClientRect();
      const at = { bubbles: true, pointerId: 1, button: 0, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 };
      a.el.setPointerCapture = () => {}; // there is no such pointer
      a.el.dispatchEvent(new PointerEvent("pointerdown", at));
      a.el.dispatchEvent(new PointerEvent("pointerup", at));
    });
  await go("2027-06-10T13:00", page, false);
  await page.evaluate(() => localStorage.removeItem("tabstead.fathers"));
  const done = async () => {
    await page.evaluate(() => localStorage.removeItem("tabstead.fathers"));
    await page.close();
    assert.deepEqual(errors, []);
  };
  return { page, go, kept, bulls, click, tap, done };
}

// A new tab page on Independence Day, and ways to ask it about the show, the
// silo and the watermelon.
async function julyPage(context, errors) {
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  const go = async (when, on = page, settled = true) => {
    await on.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${when}&tz=America/New_York`);
    if (settled) await until(async () => on.evaluate(() => globalThis.farm && farm.animals.length >= 4 && farm.animals.every((a) => a.state !== "fall")), "the animals to land");
  };
  const kept = (on = page) => on.evaluate(() => JSON.parse(localStorage.getItem("tabstead.july")));
  // On the middle of what a selector finds, or a point, as the page would get it.
  const click = (what, on = page) =>
    on.evaluate((what) => {
      const box = typeof what === "string" ? document.querySelector(what).getBoundingClientRect() : { x: what[0], y: what[1], width: 0, height: 0 };
      document.getElementById("scene").dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 }));
    }, what);
  const rancher = () => page.evaluate(() => farm.rancher && { state: farm.rancher.state, says: farm.rancher.bubble.textContent });
  const into = () => page.evaluate(() => july.into);
  await go("2027-06-10T13:00", page, false);
  await page.evaluate(() => localStorage.removeItem("tabstead.july"));
  const done = async () => {
    await page.evaluate(() => localStorage.removeItem("tabstead.july"));
    await page.close();
    assert.deepEqual(errors, []);
  };
  return { page, go, kept, click, rancher, into, done };
}

async function columbusPage(context, errors) {
  const { page, go, click, rancher, done } = await julyPage(context, errors);
  const forget = () => page.evaluate(() => localStorage.removeItem("tabstead.columbus"));
  await forget();
  // Everything said out at sea that can still be read.
  const said = () => page.evaluate(() => [...document.querySelectorAll(".calls .says")].map((el) => el.textContent));
  return { page, go, click, rancher, said, done: async () => (await forget(), done()) };
}

// Halloween; and all that is said that belongs to nobody's own bubble.
async function halloweenPage(context, errors) {
  const { page, go, click, rancher, done } = await julyPage(context, errors);
  const forget = () => page.evaluate(() => localStorage.removeItem("tabstead.halloween"));
  await forget();
  const called = () => page.evaluate(() => [...document.querySelectorAll(".calls .says")].map((el) => el.textContent));
  const said = () => page.evaluate(() => farm.animals.map((a) => a.el.querySelector(".says").textContent));
  // { pumpkin: { face, lit } }
  const pumpkins = (on = page) => on.evaluate(() => Object.fromEntries([...document.querySelectorAll("#scene [data-pumpkin]")].map((el) => [el.dataset.pumpkin, { face: el.dataset.face, lit: el.dataset.lit === "true" }])));
  return { page, go, click, rancher, called, said, pumpkins, done: async () => (await forget(), done()) };
}

// Veterans Day.
async function veteransPage(context, errors) {
  const { page, go, click, rancher, done } = await julyPage(context, errors);
  const forget = () => page.evaluate(() => localStorage.removeItem("tabstead.veterans"));
  await forget();
  const kept = (on = page) => on.evaluate(() => JSON.parse(localStorage.getItem("tabstead.veterans")));
  const called = () => page.evaluate(() => [...document.querySelectorAll(".calls .says")].map((el) => el.textContent));
  const said = () => page.evaluate(() => farm.animals.map((a) => a.el.querySelector(".says").textContent));
  return { page, go, click, rancher, kept, called, said, done: async () => (await forget(), done()) };
}

// Thanksgiving.
async function thanksgivingPage(context, errors) {
  const { page, go, rancher, done } = await julyPage(context, errors);
  // As if he had already been after it so many times that year.
  const tried = (tries) => page.evaluate((tries) => localStorage.setItem("tabstead.thanksgiving", JSON.stringify({ year: 2027, tries })), tries);
  const forget = () => page.evaluate(() => localStorage.removeItem("tabstead.thanksgiving"));
  await forget();
  const turkey = (on = page) => on.evaluate(() => { const t = thanksgiving.turkey; return t && { pose: t.pose, x: t.x, y: t.y, says: t.el.querySelector(".says").textContent, wears: ["in-hay", "as-crow", "napkined", "in-hat"].filter((what) => t.el.classList.contains(what)) }; });
  const tap = (on = page) => on.evaluate(() => thanksgiving.turkey.el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
  const duty = (on = page) => on.evaluate(() => thanksgiving.duty?.name ?? null);
  const said = () => page.evaluate(() => farm.animals.map((a) => a.el.querySelector(".says").textContent));
  const says = (words, seconds = 12) => until(async () => (await rancher())?.says === words, `"${words}"`, seconds * 1000);
  const over = () => until(async () => page.evaluate(() => !thanksgiving.duty && farm.animals.every((a) => !a.job) && !document.querySelector(".in-hay, .as-crow, .dropped-card, .balloon, .ropes")), "that done, and nothing left of it", 15_000);
  return { page, go, rancher, tried, turkey, tap, duty, said, says, over, done: async () => (await forget(), done()) };
}

// Hanukkah.
async function hanukkahPage(context, errors) {
  const { page, go, rancher, done } = await julyPage(context, errors);
  const forget = () => page.evaluate(() => localStorage.removeItem("tabstead.hanukkah"));
  await forget();
  const state = () => page.evaluate(() => hanukkah.state);
  const duty = () => page.evaluate(() => hanukkah.duty?.name ?? null);
  const said = () => page.evaluate(() => farm.animals.map((a) => a.el.querySelector(".says").textContent));
  const says = (words, seconds = 12) => until(async () => (await rancher())?.says === words, `"${words}"`, seconds * 1000);
  // What is said when the old lantern is clicked.
  const ask = () => page.evaluate(() => (document.querySelector(".old-lantern svg").dispatchEvent(new MouseEvent("click", { bubbles: true })), [...document.querySelectorAll(".calls .says")].at(-1).textContent));
  const over = (seconds = 15) => until(async () => page.evaluate(() => !hanukkah.duty && farm.animals.every((a) => !a.job) && !document.querySelector(".ladder, .up-ladder, .dreidel.giant, .pile")), "that done, and nothing left of it", seconds * 1000);
  return { page, go, rancher, state, duty, said, says, ask, over, done: async () => (await forget(), done()) };
}

// Christmas, and December up to it.
async function christmasPage(context, errors) {
  const { page, go, rancher, done } = await julyPage(context, errors);
  const forget = () => page.evaluate(() => ["tabstead.christmas", "tabstead.hanukkah"].forEach((key) => localStorage.removeItem(key)));
  await forget();
  // As if so much had been hung, and opened, already that year.
  const as = (more) => page.evaluate((more) => localStorage.setItem("tabstead.christmas", JSON.stringify({ year: 2026, hung: 0, star: false, opened: [], pig: null, ...more })), more);
  const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem("tabstead.christmas")));
  const duty = () => page.evaluate(() => christmas.duty?.name ?? null);
  const tap = (what, on = page) => on.evaluate((what) => document.querySelector(what).dispatchEvent(new MouseEvent("click", { bubbles: true })), what);
  const card = (on = page) => on.evaluate(() => document.querySelector(".xm-says b")?.textContent ?? null);
  // Everything that is being said, by whomever.
  const said = () => page.evaluate(() => [...document.querySelectorAll("#animals .says.show")].map((el) => el.textContent));
  const hears = (words, seconds = 15) => until(async () => (await said()).includes(words), `"${words}"`, seconds * 1000);
  const says = (words, seconds = 15) => until(async () => (await rancher())?.says === words, `"${words}"`, seconds * 1000);
  const over = (seconds = 15) => until(async () => page.evaluate(() => !christmas.duty && farm.animals.every((a) => !a.job) && !document.querySelector(".xm-sleigh, .xm-wire, .xm-lyric, .xm-pop")), "that done, and nothing left of it", seconds * 1000);
  return { page, go, rancher, as, kept, duty, tap, card, said, hears, says, over, done: async () => (await forget(), done()) };
}

test("workspaces in one browser", async (t) => {
  const site = await startSite();
  const b = await launch();
  t.after(async () => {
    await b.close();
    site.stop();
  });
  const [win] = await b.windows();
  let one, two;

  await t.test("an ordinary window becomes a workspace and is tracked", async () => {
    await b.openTab(win.id, site.page("a"));
    await b.openTab(win.id, site.page("b"));
    // Until it is saved, the window has an unsaved workspace that keeps its tabs.
    const loose = await until(async () => {
      const st = await b.state(win.id);
      const w = st.workspaces[st.currentWorkspace];
      return w?.unsaved && w.tabs.length === 2 && w;
    }, "an unsaved workspace with two tabs");
    assert.ok(loose.name && loose.icon, "it goes by a made-up name and icon");
    one = await b.call("adoptWindow", { windowId: win.id, name: "One" });
    assert.deepEqual(await b.saved(one), [site.page("a"), site.page("b")]);

    await b.openTab(win.id, site.page("c"));
    await until(async () => (await b.saved(one)).length === 3, "new tab to be saved");
    const state = await b.state(win.id);
    assert.equal(state.currentWorkspace, one);
    assert.equal(state.workspaces[one].tabs[2].title, "Page c");
    assert.deepEqual(state.layout.sections[0].workspaces, [one]);
  });

  await t.test("switching swaps the window's tabs and keeps each workspace's own", async () => {
    await b.call("saveSettings", { patch: { keepAlive: false } }); // tabs are closed and opened anew
    two = await b.call("createWorkspace", { name: "Two", windowId: win.id });
    assert.equal((await b.windows()).length, 1, "switches in place");
    await until(async () => (await b.urls(win.id)).length === 0, "window to be emptied");
    assert.equal((await b.state(win.id)).currentWorkspace, two);

    await b.openTab(win.id, site.page("x"));
    await until(async () => (await b.saved(two)).length === 1, "tab saved into Two");
    assert.deepEqual(await b.saved(one), [site.page("a"), site.page("b"), site.page("c")], "One is untouched");

    await b.call("open", { wsId: one, windowId: win.id });
    await until(async () => (await b.urls(win.id)).length === 3, "One's tabs to come back");
    assert.deepEqual(await b.urls(win.id), [site.page("a"), site.page("b"), site.page("c")]);
    assert.equal((await b.state(win.id)).currentWorkspace, one);
    // Give the snapshot timers a chance to do damage, then check nothing leaked.
    await new Promise((r) => setTimeout(r, 2500));
    assert.deepEqual(await b.saved(two), [site.page("x")]);
    assert.deepEqual(await b.saved(one), [site.page("a"), site.page("b"), site.page("c")]);
  });

  await t.test("restored background tabs are unloaded but keep their titles", async () => {
    const tabs = await until(async () => {
      const all = await b.evaluate((id) => chrome.tabs.query({ windowId: id }), win.id);
      const background = all.filter((x) => !x.active);
      return background.length === 2 && background.every((x) => x.discarded) && all;
    }, "background tabs to be discarded");
    assert.equal(tabs.filter((x) => x.active).length, 1);
    assert.deepEqual((await b.state()).workspaces[one].tabs.map((x) => x.title), ["Page a", "Page b", "Page c"]);
    await b.call("saveSettings", { patch: { keepAlive: true } });
  });

  await t.test("a workspace opens in a new window on request, and is only open once", async () => {
    const opened = await b.call("open", { wsId: two, windowId: win.id, newWindow: true });
    assert.notEqual(opened, win.id);
    assert.equal((await b.windows()).length, 2);
    assert.deepEqual(await b.urls(opened), [site.page("x")]);
    assert.equal(await b.call("open", { wsId: two, windowId: win.id }), opened, "second open focuses the same window");
    assert.equal((await b.windows()).length, 2);

    await b.call("closeWorkspace", { wsId: two });
    await until(async () => (await b.windows()).length === 1, "window to close");
    assert.deepEqual(await b.saved(two), [site.page("x")], "closing the window keeps the tabs");
    assert.equal(Object.values((await b.state()).bindings).includes(two), false);
  });

  await t.test("windows are recognised again after their ids are lost (browser restart)", async () => {
    await b.evaluate(() => chrome.storage.session.remove("bindings"));
    assert.equal((await b.state(win.id)).currentWorkspace, null);
    await b.evaluate(() => self.tabstead.store.locked(() => self.tabstead.ws.rebindWindows({ minShared: 1 })));
    assert.equal((await b.state(win.id)).currentWorkspace, one);
  });

  await t.test("Open/Find: search engine by name + Tab, then a query", async () => {
    await b.call("saveSettings", {
      patch: { engines: [{ id: "ebay", name: "eBay", keyword: "eb", url: site.page("search") + "?q=%s" }], defaultEngine: "ebay" },
    });
    const page = await b.context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`chrome-extension://${EXTENSION_ID}/ui/palette.html?win=${win.id}&stay=1`);
    await page.waitForSelector(".item");
    assert.match(await page.locator(".item").first().innerText(), /Two|One/, "lists workspaces when empty");

    await page.keyboard.type("eBa");
    const suggestion = page.locator(".item", { hasText: "Search eBay" }).first();
    await suggestion.waitFor();
    assert.match(await suggestion.innerText(), /Tab/);

    await page.keyboard.press("Tab");
    await page.waitForSelector("#chip:not([hidden])");
    assert.equal(await page.locator("#chip").innerText(), "eBay");
    assert.equal(await page.locator("#query").inputValue(), "");

    await page.keyboard.type("vintage lamp");
    assert.match(await page.locator(".item").first().innerText(), /Search eBay for “vintage lamp”/);
    await page.keyboard.press("Enter");
    await until(async () => (await b.urls(win.id)).includes(site.page("search") + "?q=vintage%20lamp"), "search tab to open");
    assert.deepEqual(errors, []);
  });

  // What an icon looks like, by the colors where the badges go: the site's own
  // is all red.
  const wears = (src) =>
    b.evaluate(async (src) => {
      if (!src) return "none";
      const image = await createImageBitmap(await (await fetch(src)).blob());
      const ctx = new OffscreenCanvas(64, 64).getContext("2d");
      ctx.drawImage(image, 0, 0, 64, 64);
      const [[r, g, blue], [mid]] = [[45, 61], [46, 40]].map(([x, y]) => [...ctx.getImageData(x, y, 1, 1).data]);
      if (r > 200 && g < 80) return "its own";
      if (r < 60 && g < 30 && blue < 60) return mid > 190 ? "bookmark" : "moon";
      return r === 0 && blue === 255 ? "blue" : "none";
    }, src);

  await t.test("Open/Find: an engine's shortcut typed alone comes first, with its site's icon", async () => {
    const other = await b.openTab(win.id, site.page("ebooks")); // "Page ebooks": a tab, which would come first otherwise
    await new Promise((r) => setTimeout(r, 1500)); // the icon of the search page is kept
    const page = await b.context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`chrome-extension://${EXTENSION_ID}/ui/palette.html?win=${win.id}&stay=1`);
    await page.waitForSelector(".item");
    await page.locator("#query").fill("eb");
    const first = page.locator(".item").first();
    await first.locator(".title", { hasText: /^Search eBay$/ }).waitFor();
    assert.ok(await page.locator(".item", { hasText: "Page ebooks" }).count(), "the tab is still listed, below");
    // its icon is the one of a search done there
    await until(async () => (await wears(await first.locator("img.favicon").getAttribute("src", { timeout: 1000 }).catch(() => ""))) === "its own", "the engine's icon");
    if (process.env.SHOT_KEYWORD) await page.screenshot({ path: process.env.SHOT_KEYWORD });
    await page.locator("#query").fill("eb cats");
    await page.locator(".item").first().locator(".title", { hasText: "Search eBay for “cats”" }).waitFor();
    assert.ok(await page.locator(".item").first().locator("img.favicon").count(), "the search row wears it too");
    // and so does the chip, once you are in; typing leaves it be
    await page.locator("#query").fill("eb");
    await page.keyboard.press("Space");
    const worn = page.locator("#chip img.favicon");
    assert.equal(await wears(await worn.getAttribute("src")), "its own", "the chip's icon");
    assert.equal(await page.locator("#chip").innerText(), "eBay");
    await worn.evaluate((img) => (img.same = true));
    await page.keyboard.type("cats");
    await page.locator(".item").first().locator(".title", { hasText: "Search eBay for “cats”" }).waitFor();
    assert.equal(await worn.evaluate((img) => img.same), true);
    if (process.env.SHOT_CHIP) await page.screenshot({ path: process.env.SHOT_CHIP });
    // not on a chip that isn't an engine's
    await page.locator("#query").fill("");
    await page.keyboard.press("Backspace");
    await page.locator("#query").fill("Bookmarks");
    await page.locator(".item", { hasText: "Search bookmarks and saved links" }).first().waitFor();
    await page.keyboard.press("Tab");
    await page.locator("#chip", { hasText: "Bookmarks" }).waitFor();
    assert.equal(await worn.count(), 0);
    await page.keyboard.press("Backspace");
    // a name that only starts like the engine's keeps the usual order
    await page.locator("#query").fill("ebo");
    await page.locator(".item").first().locator(".title", { hasText: "Page ebooks" }).waitFor();
    assert.deepEqual(errors, []);
    await page.close();
    await b.evaluate((id) => chrome.tabs.remove(id), other);
  });

  await t.test("an engine never wears a sleeping icon, nor a saved link's, and its icon is kept", async () => {
    // The row's icon, as soon as there is one.
    const icon = async () => {
      const page = await b.context.newPage();
      await page.goto(`chrome-extension://${EXTENSION_ID}/ui/palette.html?win=${win.id}&stay=1`);
      await page.locator("#query").fill("eb");
      const img = page.locator(".item", { hasText: "Search eBay" }).first().locator("img.favicon");
      await img.waitFor();
      const src = await img.getAttribute("src");
      await page.close();
      return wears(src);
    };
    const forget = () => b.evaluate(() => chrome.storage.local.remove("engineIcons"));
    // What the browser has on file for a page (another page's of the site, until it has its own).
    const onFile = async (url) => wears(await b.evaluate((url) => chrome.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(url)}&size=32`), url));

    // A search whose tab was closed while awake keeps its own icon.
    const plain = site.page("search") + "?q=plain";
    const closed = await b.openTab(win.id, plain);
    await until(async () => (await onFile(plain)) === "its own", "its icon to be kept");
    await b.evaluate((id) => chrome.tabs.remove(id), closed);
    // The latest search of all, the one to borrow from, is then put to sleep.
    const slept = site.page("search") + "?q=sleepy";
    const tab = await b.openTab(win.id, slept);
    await until(async () => (await onFile(slept)) === "its own", "its icon to be kept");
    const other = await b.openTab(win.id, site.page("pillow"));
    await b.call("suspendOthers");
    await until(async () => (await onFile(slept)) === "moon", "the moon to be kept");
    await forget();
    assert.equal(await icon(), "its own", "not the moon");
    // The same with a search that is a saved link.
    const marked = site.page("search") + "?q=marked";
    await b.call("addLink", { wsId: one, url: marked, title: "Marked" });
    const linked = await b.openTab(win.id, marked);
    await until(async () => (await onFile(marked)) === "bookmark", "the bookmark to be kept", 12_000);
    await forget();
    assert.equal(await icon(), "its own", "not the bookmark");

    // Once found it is kept, and not looked up again for a week; then the
    // old one is shown while the new one is fetched.
    const keep = (days) =>
      b.evaluate(async (days) => {
        const canvas = new OffscreenCanvas(32, 32);
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#00f";
        ctx.fillRect(0, 0, 32, 32);
        const bytes = new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer());
        const { engineIcons } = await chrome.storage.local.get("engineIcons");
        engineIcons.ebay = { ...engineIcons.ebay, icon: "data:image/png;base64," + btoa(String.fromCharCode(...bytes)), at: Date.now() - days * 86_400_000 };
        await chrome.storage.local.set({ engineIcons });
      }, days);
    const stored = async () => wears(await b.evaluate(async () => (await chrome.storage.local.get("engineIcons")).engineIcons.ebay.icon));
    await keep(6);
    assert.equal(await icon(), "blue");
    await new Promise((r) => setTimeout(r, 700));
    assert.equal(await stored(), "blue", "not looked up again");
    await keep(8);
    assert.equal(await icon(), "blue");
    await until(async () => (await stored()) === "its own", "it to be renewed");
    assert.equal(await icon(), "its own");
    for (const id of [tab, other, linked]) await b.evaluate((id) => chrome.tabs.remove(id).catch(() => {}), id);
  });

  await t.test("a space after an engine's shortcut is Tab, in Open/Find and on the new tab page", async () => {
    for (const where of [`palette.html?win=${win.id}&stay=1`, "newtab.html?at=2026-06-22T12:00"]) {
      const page = await b.context.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(`chrome-extension://${EXTENSION_ID}/ui/${where}`);
      const query = page.locator(where.startsWith("palette") ? "#query" : "#bar input");
      const box = async () => [await page.locator("#chip:not([hidden])").allInnerTexts(), await query.inputValue()];
      const first = (title) => page.locator(".item").first().locator(".title", { hasText: title }).waitFor();
      await query.click();
      await page.keyboard.type("Eb");
      await first(/^Search eBay$/);
      await page.keyboard.press("Space");
      assert.deepEqual(await box(), [["eBay"], ""], where);
      if (process.env.SHOT_SPACE) await page.screenshot({ path: `${process.env.SHOT_SPACE}-${where.slice(0, 3)}.png` });
      await page.keyboard.type("old maps");
      await first("Search eBay for “old maps”");
      assert.deepEqual(await box(), [["eBay"], "old maps"], "spaces are spaces again");

      // Meant as a word after all: Backspace, and the next space is one.
      await query.fill("");
      await page.keyboard.press("Backspace");
      assert.deepEqual(await box(), [[], "Eb"]);
      await page.keyboard.type(" cats");
      assert.deepEqual(await box(), [[], "Eb cats"]);
      // Not with anything else in the box, nor from the middle of it.
      await query.fill("");
      await page.keyboard.type("my eb ");
      assert.deepEqual(await box(), [[], "my eb "]);
      await query.fill("");
      await page.keyboard.type("eb");
      await page.keyboard.press("ArrowLeft");
      await page.keyboard.press("Space");
      assert.deepEqual(await box(), [[], "e b"]);
      // Into it with Tab, Backspace only goes back out.
      await query.fill("");
      await page.keyboard.type("eb");
      await first(/^Search eBay$/);
      await page.keyboard.press("Tab");
      await page.keyboard.press("Backspace");
      assert.deepEqual(await box(), [[], ""]);
      // A word once is not a word for good.
      await page.keyboard.type("eb ");
      await page.keyboard.press("Backspace");
      await first(/^Search eBay$/);
      await page.keyboard.press("Tab");
      await page.keyboard.press("Backspace");
      await page.keyboard.type("eb ");
      assert.deepEqual(await box(), [["eBay"], ""]);
      assert.deepEqual(errors, []);
      await page.close();
    }
  });

  await t.test("Open/Find: finds a tab saved in a closed workspace and opens it there", async () => {
    const page = await b.context.newPage();
    await page.goto(`chrome-extension://${EXTENSION_ID}/ui/palette.html?win=${win.id}&stay=1`);
    await page.waitForSelector(".item");
    await page.keyboard.type("Page x");
    const hit = page.locator(".item", { hasText: "Page x" }).first();
    await hit.waitFor();
    assert.match(await hit.innerText(), /Two/);
    await page.keyboard.press("Enter");
    await until(async () => (await b.state(win.id)).currentWorkspace === two, "window to switch to Two");
    await until(async () => (await b.urls(win.id)).length === 1, "the other tabs to close");
    assert.deepEqual(await b.urls(win.id), [site.page("x")]);
  });

  await t.test("side panel shows sections and workspaces, and can rename", async () => {
    const page = await b.context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`chrome-extension://${EXTENSION_ID}/ui/panel.html`);
    await page.waitForSelector(".ws");
    assert.deepEqual(await page.locator(".section-head .name").allInnerTexts().then((x) => x.map((s) => s.toLowerCase())), ["workspaces"]);
    assert.deepEqual(await page.locator(".ws .name").allInnerTexts(), ["One", "Two"]);

    const row = page.locator(".ws", { hasText: "One" });
    await row.hover();
    await row.locator(".more").click();
    await page.locator(".menu button", { hasText: "Rename" }).click();
    await page.locator(".inline-edit").fill("Research");
    await page.keyboard.press("Enter");
    await until(async () => (await b.state()).workspaces[one].name === "Research", "rename to be saved");
    await page.locator(".ws .name", { hasText: "Research" }).waitFor();

    await page.locator(".ws", { hasText: "Research" }).locator(".chev").click();
    await page.locator(".tab", { hasText: "Page a" }).waitFor();
    assert.deepEqual(errors, []);
  });

  await t.test("suspend other tabs unloads background tabs", async () => {
    const [w] = await b.windows();
    await b.openTab(w.id, site.page("s1"));
    await b.openTab(w.id, site.page("s2"));
    await until(async () => {
      const tabs = await b.evaluate((id) => chrome.tabs.query({ windowId: id }), w.id);
      const mine = tabs.filter((x) => /\/s[12]$/.test(x.url));
      return mine.length === 2 && mine.every((x) => x.status === "complete");
    }, "tabs to load");
    assert.ok((await b.call("suspendOthers")) >= 1);
    const tabs = await b.evaluate((id) => chrome.tabs.query({ windowId: id, url: "http://127.0.0.1/*" }), w.id);
    assert.ok(tabs.filter((x) => !x.active).every((x) => x.discarded));
  });
});

test("windows nobody has saved", async (t) => {
  const site = await startSite();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "tabstead-profile-"));
  let b = await launch({ dir: profile });
  t.after(async () => {
    await b.close().catch(() => {});
    fs.rmSync(profile, { recursive: true, force: true });
    site.stop();
  });
  const [win] = await b.windows();
  const unsavedOf = async (windowId) => {
    const st = await b.state(windowId);
    const w = st.workspaces[st.currentWorkspace];
    return w?.unsaved ? w : null;
  };
  const newWindow = async (...names) => {
    const id = await b.evaluate((url) => chrome.windows.create({ url }).then((w) => w.id), site.page(names[0]));
    for (const name of names.slice(1)) await b.openTab(id, site.page(name));
    await until(async () => (await unsavedOf(id))?.tabs.length === names.length, `an unsaved workspace with ${names.length} tabs`);
    return id;
  };
  const rec = (id) => b.evaluate((id) => self.tabstead.store.getRec(id), id);
  let first;

  await t.test("a window with pages in it gets an unsaved workspace under a made-up name", async () => {
    assert.equal((await b.state(win.id)).currentWorkspace, null, "an empty window has none");
    await b.openTab(win.id, site.page("a"));
    await b.openTab(win.id, site.page("b"));
    first = await until(() => unsavedOf(win.id).then((w) => w?.tabs.length === 2 && w), "the window's unsaved workspace");
    assert.match(first.name, /^\S+ \S+$/);
    assert.ok(first.icon);
    const state = await b.state(win.id);
    assert.ok(!state.layout.sections.some((s) => s.workspaces.includes(first.id)), "it is in no section");
    // It is this browser's own: nothing marks it to be sent to a server.
    await b.openTab(win.id, site.page("c"));
    await until(async () => (await unsavedOf(win.id)).tabs.length === 3, "the new tab to be kept");
    assert.ok(!(await rec(first.id)).dirty);
    // Opening a workspace from here doesn't take the unsaved tabs away.
    const other = await b.call("createWorkspace", { name: "Other", open: false });
    const opened = await b.call("open", { wsId: other, windowId: win.id });
    assert.notEqual(opened, win.id);
    assert.equal((await b.urls(win.id)).length, 3);
    await b.call("closeWorkspace", { wsId: other });
  });

  await t.test("the side panel offers to save it: a name and a section", async () => {
    await b.call("addSection", { name: "Projects" });
    const page = await b.context.newPage();
    await page.goto(`chrome-extension://${EXTENSION_ID}/ui/panel.html?win=${win.id}`);
    await page.locator(".unsaved-section .ws.unsaved.current", { hasText: first.name }).waitFor();
    await page.locator(".banner button", { hasText: "Save workspace" }).click();
    const name = page.locator(".save-form input");
    assert.equal(await name.inputValue(), first.name, "the made-up name is offered");
    await name.fill("Trip planning");
    await page.locator(".save-form select").selectOption({ label: "Projects" });
    await name.press("Enter");
    await until(async () => !(await rec(first.id)).data.unsaved, "the workspace to be saved");
    const state = await b.state(win.id);
    assert.equal(state.workspaces[first.id].name, "Trip planning");
    assert.equal(state.workspaces[first.id].icon, "", "the made-up icon went with the made-up name");
    assert.deepEqual(state.layout.sections.find((s) => s.name === "Projects").workspaces, [first.id]);
    assert.equal(state.workspaces[first.id].tabs.length, 3);
    assert.ok((await rec(first.id)).dirty, "now it is one to sync");
    await page.locator(".unsaved-section").waitFor({ state: "detached" });
    await page.close();
  });

  await t.test("Open/Find has Save workspace while the window is unsaved", async () => {
    const second = await newWindow("d", "e");
    const made = await unsavedOf(second);
    const before = new Set(b.context.pages());
    await b.evaluate((url) => chrome.windows.create({ url, type: "popup", width: 760, height: 532 }), `chrome-extension://${EXTENSION_ID}/ui/palette.html?win=${second}&stay=1`);
    const page = await until(async () => b.context.pages().find((x) => !before.has(x) && x.url().includes("/ui/palette.html")), "Open/Find to open");
    await page.waitForSelector(".item");
    await page.locator("#query").fill("save workspace");
    await page.locator(".item.selected", { hasText: "Save workspace" }).waitFor();
    await page.keyboard.press("Enter");
    await page.locator(".item", { hasText: "Save in Projects" }).waitFor();
    assert.match(await page.locator(".item .subtitle").first().innerText(), new RegExp(made.name), "untouched, it keeps its name");
    await page.locator("#query").fill("📚 Reading");
    await page.keyboard.press("ArrowDown");
    await page.locator(".item.selected", { hasText: "Save in Projects" }).waitFor();
    await page.keyboard.press("Enter");
    await until(async () => !(await rec(made.id)).data.unsaved, "the workspace to be saved");
    const state = await b.state(second);
    assert.deepEqual([state.workspaces[made.id].name, state.workspaces[made.id].icon], ["Reading", "📚"]);
    assert.deepEqual(state.layout.sections.find((s) => s.name === "Projects").workspaces, [first.id, made.id]);
    await page.close().catch(() => {});
    // A saved workspace has no such command.
    await b.call("closeWorkspace", { wsId: made.id });
  });

  await t.test("closing an unsaved window by hand throws its workspace away", async () => {
    const third = await newWindow("f", "g");
    const made = await unsavedOf(third);
    await b.evaluate((id) => chrome.windows.remove(id), third);
    assert.ok(await rec(made.id), "not at once: the browser might be quitting");
    await until(async () => !(await rec(made.id)), "the workspace to be dropped", 20_000);
  });

  await t.test("quitting keeps it: it is there next time, and its window is recognised", async () => {
    const fourth = await newWindow("h", "i", "j");
    const made = await unsavedOf(fourth);
    await b.close();
    b = await launch({ dir: profile });
    const kept = await rec(made.id);
    assert.ok(kept?.data.unsaved, "still stored, still unsaved");
    assert.deepEqual(kept.data.tabs.map((x) => x.url), ["h", "i", "j"].map(site.page));
    assert.ok((await rec(first.id)).data.name === "Trip planning");
    // The browser puts the window back: same pages, a new window id.
    const back = await b.evaluate((urls) => chrome.windows.create({ url: urls }).then((w) => w.id), ["h", "i", "j"].map(site.page));
    await until(async () => (await b.state(back)).currentWorkspace === made.id, "the window to be recognised");
    const all = Object.values((await b.state(back)).workspaces).filter((w) => w.unsaved);
    assert.deepEqual(all.map((w) => w.id), [made.id], "and no second unsaved workspace was made for it");
    // One that never comes back can be thrown away from the side panel.
    await b.evaluate((id) => chrome.windows.remove(id), back);
    await until(async () => !(await rec(made.id)), "the workspace to be dropped", 20_000);
  });
});

test("sync between two browsers", async (t) => {
  const site = await startSite();
  const server = await startServer();
  const a = await launch();
  const b = await launch();
  t.after(async () => {
    await a.close();
    await b.close();
    server.stop();
    site.stop();
  });
  const signIn = (browser, deviceName) => browser.call("login", { serverUrl: server.url, username: "tester", password: server.password, deviceName });
  const syncBoth = async () => {
    for (const browser of [a, b, a, b]) assert.equal(await browser.call("syncNow"), null);
  };
  const [winA] = await a.windows();
  let wsId;

  await t.test("a wrong password is reported", async () => {
    await assert.rejects(a.call("login", { serverUrl: server.url, username: "tester", password: "wrong-wrong" }), /Wrong username or password/);
  });

  await t.test("a workspace made in one browser shows up in the other", async () => {
    await a.openTab(winA.id, site.page("a"));
    await a.openTab(winA.id, site.page("b"));
    await until(async () => (await a.state(winA.id)).unsavedTabs === 2, "tabs to open");
    wsId = await a.call("adoptWindow", { windowId: winA.id, name: "Shared" });
    assert.equal(await signIn(a, "Laptop"), null);
    assert.equal(await signIn(b, "Desktop"), null);
    const state = await b.state();
    assert.equal(state.workspaces[wsId].name, "Shared");
    assert.deepEqual(await b.saved(wsId), [site.page("a"), site.page("b")]);
    assert.deepEqual(state.layout.sections[0].workspaces, [wsId]);
    assert.deepEqual(state.devices.map((d) => d.name), ["Laptop"]);
  });

  let winB;
  await t.test("open in both: tabs opened and closed on one side follow on the other", async () => {
    const [first] = await b.windows();
    winB = await b.call("open", { wsId, windowId: first.id });
    await until(async () => (await b.urls(winB)).length === 2, "B to open the workspace");

    await a.openTab(winA.id, site.page("c"));
    await until(async () => (await a.saved(wsId)).length === 3, "A to save the new tab");
    await syncBoth();
    await until(async () => (await b.urls(winB)).length === 3, "B's window to get the new tab");
    assert.deepEqual(await b.urls(winB), [site.page("a"), site.page("b"), site.page("c")]);

    const tabsB = await b.evaluate((id) => chrome.tabs.query({ windowId: id }), winB);
    const tabA = tabsB.find((x) => (x.pendingUrl || x.url) === site.page("a"));
    await b.evaluate((id) => chrome.tabs.remove(id), tabA.id);
    await until(async () => (await b.saved(wsId)).length === 2, "B to save the closed tab");
    await syncBoth();
    await until(async () => (await a.urls(winA.id)).length === 2, "A's window to lose the tab");
    assert.deepEqual(await a.urls(winA.id), [site.page("b"), site.page("c")]);
  });

  await t.test("changes made on both sides before syncing are merged", async () => {
    await a.openTab(winA.id, site.page("from-a"));
    await b.openTab(winB, site.page("from-b"));
    await until(async () => (await a.saved(wsId)).length === 3 && (await b.saved(wsId)).length === 3, "both to save");
    await syncBoth();
    const want = [site.page("b"), site.page("c"), site.page("from-a"), site.page("from-b")].sort();
    await until(async () => {
      const [ua, ub] = [await a.urls(winA.id), await b.urls(winB)];
      return ua.length === 4 && ua.join() === ub.join();
    }, "both windows to have all four tabs in the same order");
    assert.deepEqual((await a.urls(winA.id)).sort(), want);
  });

  await t.test("once in step, the browsers stop sending changes", async () => {
    await new Promise((r) => setTimeout(r, 3000)); // let any follow-up snapshots happen
    await syncBoth();
    const token = (await server.post("/api/login", { username: "tester", password: server.password })).body.token;
    const before = (await server.post("/api/sync", { since: 0, changes: [] }, token)).body.rev;
    await new Promise((r) => setTimeout(r, 3000));
    await syncBoth();
    const after = (await server.post("/api/sync", { since: 0, changes: [] }, token)).body.rev;
    assert.equal(after, before, "no further writes");
    assert.deepEqual(await a.saved(wsId), await b.saved(wsId));
  });

  await t.test("rename and delete travel too", async () => {
    await b.call("renameWorkspace", { wsId, name: "Renamed" });
    await syncBoth();
    assert.equal((await a.state()).workspaces[wsId].name, "Renamed");
    await a.call("deleteWorkspace", { wsId });
    await syncBoth();
    const state = await b.state(winB);
    assert.equal(state.workspaces[wsId], undefined);
    assert.equal(state.currentWorkspace, null, "the window stays, but is no longer a workspace");
    assert.equal((await b.urls(winB)).length, 4);
  });
});

test("workspaces are listed by when you were last in their window", async (t) => {
  const site = await startSite();
  const b = await launch();
  t.after(async () => {
    await b.close();
    site.stop();
  });
  const errors = [];
  const [win] = await b.windows();
  await b.call("saveSettings", { patch: { keepAlive: false } });
  await b.openTab(win.id, site.page("home"));
  const ws = { Home: await b.call("adoptWindow", { windowId: win.id, name: "Home" }) };
  const at = { Home: win.id };
  for (const name of ["Barn", "Field", "Shed"]) {
    at[name] = await b.evaluate(async (url) => (await chrome.windows.create({ url, focused: true })).id, site.page(name));
    await until(async () => (await b.state()).bindings[at[name]] && (await b.urls(at[name])).length, `${name}'s window`);
    ws[name] = await b.call("adoptWindow", { windowId: at[name], name });
  }
  // Only the window is gone to: no tab is switched. (The test browser doesn't
  // tell which has the focus, so the extension is told.) null: another app.
  const goTo = async (name) => {
    await b.evaluate((id) => self.tabstead.usedWindow(id), name && at[name]);
    await new Promise((r) => setTimeout(r, 15));
  };
  const listed = async () => {
    const page = await b.context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`chrome-extension://${EXTENSION_ID}/ui/palette.html?win=${win.id}&stay=1`);
    await page.locator(".item").first().waitFor();
    const out = await page.evaluate(() => {
      const out = {};
      let head = "";
      for (const el of document.querySelector("#results").children) {
        if (el.className === "group") out[(head = el.textContent)] = [];
        else out[head].push(el.querySelector(".title").textContent);
      }
      return out;
    });
    await page.close();
    return out;
  };

  for (const name of ["Shed", "Field", "Barn", "Home"]) await goTo(name);
  let list = await listed();
  assert.deepEqual(list.Open, ["Barn", "Field", "Shed", "Home"], "the one you are in is last");
  assert.deepEqual(list.Tabs.slice(0, 3), ["Page Barn", "Page Field", "Page Shed"], "and so the tabs you saw there");
  // (Not Shed: the test's own page opens as a tab there, in front of the one it had.)
  await goTo("Field");
  await goTo(null);
  await goTo("Home");
  list = await listed();
  assert.deepEqual(list.Open, ["Field", "Barn", "Shed", "Home"]);
  assert.deepEqual(list.Tabs.slice(0, 2), ["Page Field", "Page Barn"]);

  // Closed, they go by when you were last in them, not by when they were opened.
  await goTo("Barn");
  await goTo("Home");
  for (const name of ["Barn", "Shed", "Field"]) {
    await b.evaluate((id) => chrome.windows.remove(id), at[name]);
    await until(async () => !(await b.state()).bindings[at[name]], `${name} to be closed`);
  }
  assert.deepEqual((await listed()).Recent, ["Barn", "Field", "Shed"]);
  assert.deepEqual(errors, []);
});

test("a search in another window: ⌘↵ asks which", async (t) => {
  const site = await startSite();
  const b = await launch();
  t.after(async () => {
    await b.close();
    site.stop();
  });
  const [win] = await b.windows();
  const mod = process.platform === "darwin" ? "Meta" : "Control";
  await b.call("saveSettings", { patch: { engines: [{ id: "ebay", name: "eBay", keyword: "eb", url: site.page("search") + "?q=%s" }], defaultEngine: "ebay" } });
  const result = (q) => `${site.page("search")}?q=${encodeURIComponent(q)}`;
  await b.openTab(win.id, site.page("home"));
  await b.call("adoptWindow", { windowId: win.id, name: "Home" });
  const other = async (name, page) => {
    const { id } = await b.evaluate((url) => chrome.windows.create({ url, focused: true }), site.page(page));
    await until(async () => (await b.state()).bindings[id] && (await b.urls(id)).length, `${name}'s window`);
    if (name) await b.call("adoptWindow", { windowId: id, name });
    return id;
  };
  const barn = await other("Barn", "hay");
  const field = await other("Field", "wheat");
  const loose = await other("", "stray");
  const shed = await b.call("createWorkspace", { name: "Shed", open: false });
  await b.call("addLink", { wsId: shed, url: site.page("spade"), title: "Spade" });
  const attic = await b.call("createWorkspace", { name: "Attic", open: false });
  await b.call("archiveWorkspace", { wsId: attic });
  // The test browser doesn't tell which window has the focus: the extension is
  // told which were used last, and which it brings to the front is noted.
  await b.evaluate((order) => {
    chrome.storage.session.set({ windowOrder: order });
    const update = chrome.windows.update.bind(chrome.windows);
    chrome.windows.update = (id, to) => (to.focused && (self.broughtUp = id), update(id, to));
  }, [win.id, field, barn]);
  const errors = [];
  const finder = async (where = `palette.html?win=${win.id}&stay=1`) => {
    const page = await b.context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`chrome-extension://${EXTENSION_ID}/ui/${where}`);
    await page.locator("#hints").waitFor({ state: "attached" });
    return page;
  };
  const titles = (page) => page.locator(".item .title").allInnerTexts();
  const shown = async (windowId, url) => until(async () => (await b.evaluate((id) => chrome.tabs.query({ windowId: id, active: true }), windowId)).some((x) => (x.pendingUrl || x.url) === url), `${url} in front`);
  const lastUsed = (windowId) => until(async () => (await b.evaluate(() => self.broughtUp)) === windowId, "to be taken there");
  const looseName = (await b.state()).workspaces[(await b.state()).bindings[loose]].name;

  await t.test("holding the key says so, and ⌘↵ lists the windows, then the closed workspaces", async () => {
    const page = await finder();
    await page.locator("#query").click();
    await page.keyboard.type("eb");
    await page.keyboard.press("Space");
    await page.keyboard.type("old hats");
    const row = page.locator(".item").first().locator(".title");
    await row.filter({ hasText: /^Search eBay for “old hats”$/ }).waitFor();
    assert.match(await page.locator("#hints").innerText(), /choose window/);
    await page.keyboard.down(mod);
    assert.equal(await row.innerText(), "Search eBay for “old hats” in…");
    if (process.env.SHOT_WHERE) await page.screenshot({ path: process.env.SHOT_WHERE + "-held.png" });
    await page.keyboard.up(mod);
    assert.equal(await row.innerText(), "Search eBay for “old hats”");
    await page.keyboard.press(`${mod}+Enter`);
    await page.locator("#chip", { hasText: "Search eBay for “old hats” in" }).waitFor();
    assert.deepEqual(await titles(page), ["Field", "Barn", looseName, "New window", "Home", "Shed"], "the one used last first; nothing archived");
    assert.deepEqual(await page.locator("#results .group").allTextContents(), ["Open windows", "Closed workspaces"]);
    assert.match(await page.locator(".item", { hasText: looseName }).innerText(), /on “Page stray”/, "an unsaved one says what it shows");
    if (process.env.SHOT_WHERE) await page.screenshot({ path: process.env.SHOT_WHERE + "-list.png" });
    // Back out, to the search as it was, and once more to where you were before.
    await page.keyboard.press("Backspace");
    assert.deepEqual([await page.locator("#chip").innerText(), await page.locator("#query").inputValue()], ["eBay", "old hats"]);
    await page.keyboard.press(`${mod}+Enter`);
    await page.keyboard.type("bar");
    await page.locator(".item.selected", { hasText: "Barn" }).waitFor();
    await page.keyboard.press("Enter").catch(() => {});
    await shown(barn, result("old hats"));
    await lastUsed(barn);
    assert.ok((await b.urls(barn)).includes(site.page("hay")), "in a tab of its own");
  });

  await t.test("the same without going into the engine, and by clicking", async () => {
    let page = await finder();
    await page.locator("#query").fill("eb magnifying glasses");
    await page.locator(".item.selected", { hasText: "Search eBay for “magnifying glasses”" }).waitFor();
    // Only the search you are on changes: the web search below is one too.
    await page.keyboard.press(`${mod}+Enter`);
    await page.locator("#chip", { hasText: "magnifying glasses" }).waitFor();
    await page.keyboard.press("Backspace");
    assert.equal(await page.locator("#query").inputValue(), "eb magnifying glasses");
    await page.keyboard.down(mod);
    await page.locator(".item", { hasText: "Search eBay for “magnifying glasses” in…" }).click();
    await page.keyboard.up(mod);
    await page.locator(".item", { hasText: "Field" }).click().catch(() => {});
    await shown(field, result("magnifying glasses"));
    await lastUsed(field);

    // The web search at the bottom of the list, where ⌫ comes back to.
    page = await finder();
    await page.locator("#query").fill("zebra");
    const web = page.locator(".item", { hasText: "Search eBay for “zebra”" });
    await web.click({ modifiers: [mod] });
    await page.locator("#chip", { hasText: "zebra" }).waitFor();
    // A long search is cut short there, to leave room to type.
    await page.keyboard.press("Backspace");
    await page.locator("#query").fill("eb a lamp shaped like a goose for the hall");
    await page.locator(".item.selected", { hasText: "goose" }).waitFor();
    await page.keyboard.press(`${mod}+Enter`);
    await page.locator("#chip", { hasText: "Search eBay for “a lamp shaped like a goo…” in" }).waitFor();
    await page.keyboard.press("Backspace");
    await page.locator("#query").fill("zebra");
    await web.click({ modifiers: [mod] });
    await page.locator("#chip", { hasText: "zebra" }).waitFor();
    // Anything but a search still opens in a new window with ⌘↵: not asked here.
    const before = (await b.windows()).map((w) => w.id);
    await page.keyboard.type("new win");
    await page.locator(".item.selected", { hasText: "New window" }).waitFor();
    await page.keyboard.press("Enter").catch(() => {});
    const made = await until(async () => (await b.windows()).find((w) => !before.includes(w.id)), "a new window");
    await shown(made.id, result("zebra"));
    await b.evaluate((id) => chrome.windows.remove(id), made.id);
  });

  await t.test("on the new tab page, and in the window you are in", async () => {
    await b.evaluate((id) => chrome.windows.update(id, { focused: true }), win.id);
    let page = await finder("newtab.html?at=2026-06-22T12:00");
    const here = await page.evaluate(async () => (await chrome.windows.getCurrent()).id);
    await page.locator("#bar input").click();
    await page.keyboard.type("eb");
    await page.keyboard.press("Space");
    await page.keyboard.type("boots");
    await page.keyboard.press(`${mod}+Enter`);
    await page.locator("#chip", { hasText: "Search eBay for “boots” in" }).waitFor();
    if (process.env.SHOT_WHERE) await page.screenshot({ path: process.env.SHOT_WHERE + "-new.png" });
    await page.locator(".item", { hasText: "this window" }).click();
    await page.waitForURL(result("boots"));
    assert.equal(await b.evaluate(async (url) => (await chrome.tabs.query({ url: url.split("?")[0] + "*" })).find((x) => x.url === url)?.windowId, result("boots")), here, "in this very tab");
    assert.deepEqual(errors, []);
  });

  await t.test("a closed workspace opens, with the search in front", async () => {
    const page = await finder();
    await page.locator("#query").fill("eb rakes");
    await page.locator(".item.selected", { hasText: "“rakes”" }).waitFor();
    await page.keyboard.press(`${mod}+Enter`);
    await page.locator(".item", { hasText: "Shed" }).click().catch(() => {});
    const at = await until(async () => Number(Object.entries((await b.state()).bindings).find(([, id]) => id === shed)?.[0]), "it to open");
    await shown(at, result("rakes"));
  });
});

test("right-clicking a link: Open in… or Save to… a workspace", async (t) => {
  const site = await startSite();
  const b = await launch();
  t.after(async () => {
    await b.close();
    site.stop();
  });
  const [win] = await b.windows();
  await b.openTab(win.id, site.page("a"));
  const home = await b.call("adoptWindow", { windowId: win.id, name: "Home" });
  const shelf = await b.call("createWorkspace", { name: "Shelf", open: false });
  await b.call("setWorkspaceIcon", { wsId: shelf, icon: "📚" });
  await b.call("archiveWorkspace", { wsId: await b.call("createWorkspace", { name: "Put away", open: false }) });
  const menu = () => b.evaluate(() => self.tabstead.linkMenuNow());
  const click = (wsId, linkUrl) => b.evaluate(([id, linkUrl, windowId]) => self.tabstead.menuClicked({ menuItemId: "open-in:" + id, linkUrl }, { windowId, incognito: false }), [wsId, linkUrl, win.id]);
  const listed = [
    { id: home, title: "Workspaces » Home" },
    { id: shelf, title: "📚 Workspaces » Shelf" },
  ];

  await t.test("every workspace as “Section » Name”, in alphabetical order; nothing archived", async () => {
    assert.deepEqual(await menu(), listed);
    // The browser has them too.
    for (const id of ["open-in", "save-to", "open-in:" + home, "save-to:" + shelf]) await b.evaluate((id) => chrome.contextMenus.update(id, {}), id);
  });

  await t.test("a closed workspace opens where you are, with the link", async () => {
    await click(shelf, site.page("x"));
    await until(async () => (await b.state()).bindings[win.id] === shelf, "the window to show the workspace");
    await until(async () => (await b.urls(win.id)).includes(site.page("x")), "the link to open in it");
    assert.deepEqual(await menu(), listed, "the same order, open or not");
  });

  await t.test("an open one gets a new tab, or goes to the page if it is there already", async () => {
    await click(shelf, site.page("y"));
    await until(async () => (await b.urls(win.id)).includes(site.page("y")), "a new tab for the link");
    const count = (await b.urls(win.id)).length;
    await click(shelf, site.page("x"));
    await until(async () => (await b.evaluate((id) => chrome.tabs.query({ windowId: id, active: true }), win.id))[0]?.url === site.page("x"), "the page that was there to come forward");
    assert.equal((await b.urls(win.id)).length, count, "no new tab");
  });

  await t.test("a workspace made or renamed shows up", async () => {
    const made = await b.call("createWorkspace", { name: "Fresh", open: false });
    await until(async () => (await menu()).some((x) => x?.id === made && x.title === "Workspaces » Fresh"), "the new one");
  });

  await t.test("Save to… keeps the link in a workspace, named after its text on the page", async () => {
    const tabId = await b.openTab(win.id, site.page("with-link"));
    await until(async () => (await b.evaluate((id) => chrome.tabs.get(id), tabId)).status === "complete", "the page to load");
    const href = site.page("report");
    await b.evaluate(([id, href]) => chrome.scripting.executeScript({ target: { tabId: id }, func: (href) => document.body.insertAdjacentHTML("beforeend", `<a href="${href}">  Quarterly\n report </a>`), args: [href] }), [tabId, href]);
    await b.evaluate(([id, linkUrl, tabId, windowId]) => self.tabstead.menuClicked({ menuItemId: "save-to:" + id, linkUrl, frameId: 0 }, { id: tabId, windowId, incognito: false }), [home, href, tabId, win.id]);
    const links = async () => (await b.state()).workspaces[home].links.flatMap((g) => g.items);
    await until(async () => (await links()).some((l) => l.url === href), "the link to be saved");
    assert.equal((await links()).find((l) => l.url === href).title, "Quarterly report");
    assert.equal(await b.evaluate((id) => chrome.action.getBadgeText({ tabId: id }), tabId), "✓", "a ✓ on the toolbar button");
    assert.deepEqual(await b.urls(win.id).then((u) => u.includes(href)), false, "nothing opened");
    // A link that is saved there already isn't saved twice.
    await b.evaluate(([id, linkUrl, tabId, windowId]) => self.tabstead.menuClicked({ menuItemId: "save-to:" + id, linkUrl, frameId: 0 }, { id: tabId, windowId, incognito: false }), [home, href, tabId, win.id]);
    assert.equal((await links()).filter((l) => l.url === href).length, 1);
  });
});

test("tab groups", async (t) => {
  const site = await startSite();
  const server = await startServer();
  const a = await launch();
  const b = await launch();
  t.after(async () => {
    await a.close();
    await b.close();
    server.stop();
    site.stop();
  });
  const signIn = (browser, deviceName) => browser.call("login", { serverUrl: server.url, username: "tester", password: server.password, deviceName });
  const syncBoth = async () => {
    for (const browser of [a, b, a, b]) assert.equal(await browser.call("syncNow"), null);
  };
  const savedGroups = async (browser, wsId) => {
    const ws = (await browser.state()).workspaces[wsId];
    return Object.entries(ws.groups).map(([id, g]) => ({ title: g.title, color: g.color, urls: ws.tabs.filter((x) => x.group === id).map((x) => x.url) }));
  };
  const [winA] = await a.windows();
  const docs = { title: "Docs", color: "purple", urls: [site.page("b"), site.page("c")] };
  let one, other, winB;

  await t.test("a group made in the browser is saved with its name and colour", async () => {
    for (const name of ["a", "b", "c", "d"]) await a.openTab(winA.id, site.page(name));
    await until(async () => (await a.state(winA.id)).unsavedTabs === 4, "tabs to open");
    one = await a.call("adoptWindow", { windowId: winA.id, name: "Grouped" });
    await a.group(winA.id, docs.urls, { title: "Docs", color: "purple" });
    await until(async () => (await savedGroups(a, one)).length === 1, "the group to be saved");
    assert.deepEqual(await savedGroups(a, one), [docs]);
  });

  await t.test("switching away and back brings the group back", async () => {
    other = await a.call("createWorkspace", { name: "Other", windowId: winA.id });
    await until(async () => (await a.urls(winA.id)).length === 0, "window to be emptied");
    assert.deepEqual(await a.groups(winA.id), []);
    await a.call("open", { wsId: one, windowId: winA.id });
    await until(async () => (await a.urls(winA.id)).length === 4, "tabs to come back");
    assert.deepEqual(await a.groups(winA.id), [{ ...docs, collapsed: false }]);
    assert.deepEqual(await a.urls(winA.id), ["a", "b", "c", "d"].map(site.page));
    await new Promise((r) => setTimeout(r, 2500)); // the follow-up snapshot
    assert.deepEqual(await savedGroups(a, one), [docs], "still one group, not a copy");
  });

  await t.test("a collapsed group comes back collapsed", async () => {
    await a.evaluate(async (id) => {
      const [g] = await chrome.tabGroups.query({ windowId: id });
      const tabs = await chrome.tabs.query({ windowId: id });
      await chrome.tabs.update(tabs.find((x) => x.groupId === -1).id, { active: true });
      await chrome.tabGroups.update(g.id, { collapsed: true });
    }, winA.id);
    await until(async () => Object.values((await a.state()).workspaces[one].groups)[0].collapsed, "collapse to be saved");
    await a.call("open", { wsId: other, windowId: winA.id });
    await until(async () => (await a.urls(winA.id)).length === 0, "window to be emptied");
    await a.call("open", { wsId: one, windowId: winA.id });
    await until(async () => (await a.urls(winA.id)).length === 4, "tabs to come back");
    assert.deepEqual(await a.groups(winA.id), [{ ...docs, collapsed: true }]);
  });

  await t.test("groups reach another browser, including one that has the workspace open", async () => {
    assert.equal(await signIn(a, "Laptop"), null);
    assert.equal(await signIn(b, "Desktop"), null);
    assert.deepEqual(await savedGroups(b, one), [docs]);
    const [first] = await b.windows();
    winB = await b.call("open", { wsId: one, windowId: first.id });
    await until(async () => (await b.urls(winB)).length === 4, "B to open the workspace");
    assert.deepEqual((await b.groups(winB)).map(({ collapsed, ...g }) => g), [docs]);

    // Rename and recolour on A, then ungroup on B.
    await a.evaluate(async (id) => {
      const [g] = await chrome.tabGroups.query({ windowId: id });
      await chrome.tabGroups.update(g.id, { title: "Reading", color: "green", collapsed: false });
    }, winA.id);
    await until(async () => (await savedGroups(a, one))[0].title === "Reading", "A to save the rename");
    await syncBoth();
    await until(async () => (await b.groups(winB))[0]?.title === "Reading", "B's group to be renamed");
    assert.equal((await b.groups(winB))[0].color, "green");

    await b.evaluate(async (id) => {
      const tabs = await chrome.tabs.query({ windowId: id });
      await chrome.tabs.ungroup(tabs.filter((x) => x.groupId > -1).map((x) => x.id));
    }, winB);
    await until(async () => (await savedGroups(b, one)).length === 0, "B to save the ungrouping");
    await syncBoth();
    await until(async () => (await a.groups(winA.id)).length === 0, "A's group to be dissolved");
    assert.deepEqual(await a.urls(winA.id), ["a", "b", "c", "d"].map(site.page));
  });

  await t.test("once in step, the browsers stop sending changes", async () => {
    await new Promise((r) => setTimeout(r, 3000));
    await syncBoth();
    const token = (await server.post("/api/login", { username: "tester", password: server.password })).body.token;
    const before = (await server.post("/api/sync", { since: 0, changes: [] }, token)).body.rev;
    await new Promise((r) => setTimeout(r, 3000));
    await syncBoth();
    const after = (await server.post("/api/sync", { since: 0, changes: [] }, token)).body.rev;
    assert.equal(after, before, "no further writes");
  });
});

test("split views", async (t) => {
  const site = await startSite();
  const server = await startServer();
  const a = await launch();
  const b = await launch();
  t.after(async () => {
    await a.close();
    await b.close();
    server.stop();
    site.stop();
  });
  const signIn = (browser, deviceName) => browser.call("login", { serverUrl: server.url, username: "tester", password: server.password, deviceName });
  const syncBoth = async () => {
    for (const browser of [a, b, a, b]) assert.equal(await browser.call("syncNow"), null);
  };
  // The window's split views as lists of addresses, left to right.
  const splits = (browser, windowId) =>
    browser.evaluate(async (id) => {
      const tabs = (await chrome.tabs.query({ windowId: id })).sort((x, y) => x.index - y.index);
      const out = new Map();
      for (const tab of tabs) {
        if (tab.splitViewId === undefined || tab.splitViewId === chrome.tabs.SPLIT_VIEW_ID_NONE) continue;
        if (!out.has(tab.splitViewId)) out.set(tab.splitViewId, []);
        out.get(tab.splitViewId).push(tab.pendingUrl || tab.url);
      }
      return [...out.values()];
    }, windowId);
  const split = (browser, windowId, urls) =>
    browser.evaluate(
      async ([id, wanted]) => {
        const tabs = await chrome.tabs.query({ windowId: id });
        return chrome.tabs.createSplit(wanted.map((url) => tabs.find((x) => (x.pendingUrl || x.url) === url).id));
      },
      [windowId, urls]
    );
  const savedSplits = async (browser, wsId) => {
    const out = new Map();
    for (const tab of (await browser.state()).workspaces[wsId].tabs) {
      if (!tab.split) continue;
      if (!out.has(tab.split)) out.set(tab.split, []);
      out.get(tab.split).push(tab.url);
    }
    return [...out.values()];
  };
  const [winA] = await a.windows();
  const pair = [site.page("b"), site.page("c")];
  const all = ["a", "b", "c", "d"].map(site.page);
  let one, other, winB;

  await t.test("a split made in the browser is saved with the workspace", async () => {
    for (const name of ["a", "b", "c", "d"]) await a.openTab(winA.id, site.page(name));
    await until(async () => (await a.state(winA.id)).unsavedTabs === 4, "tabs to open");
    one = await a.call("adoptWindow", { windowId: winA.id, name: "Side by side" });
    await split(a, winA.id, pair);
    await until(async () => (await savedSplits(a, one)).length === 1, "the split to be saved");
    assert.deepEqual(await savedSplits(a, one), [pair]);
  });

  await t.test("the side panel and Open/Find say which half of the split a tab is", async () => {
    const panel = await a.context.newPage();
    await panel.goto(`chrome-extension://${EXTENSION_ID}/ui/panel.html`);
    await panel.locator(".ws", { hasText: "Side by side" }).locator(".chev").click();
    const sides = async () => panel.locator(".tab").evaluateAll((rows) => rows.map((row) => [row.querySelector(".title").textContent, row.querySelector(".split-mark")?.title || ""]));
    await until(async () => (await sides()).length === 4, "the tabs to be listed");
    assert.deepEqual(await sides(), [
      ["Page a", ""],
      ["Page b", "Left side of a split view"],
      ["Page c", "Right side of a split view"],
      ["Page d", ""],
    ]);
    await panel.close();

    const finder = await a.context.newPage();
    await finder.goto(`chrome-extension://${EXTENSION_ID}/ui/palette.html?win=${winA.id}&stay=1`);
    await finder.waitForSelector(".item");
    await finder.locator("#query").fill("Page");
    await finder.locator(".item", { hasText: "Page c" }).waitFor();
    // the same half-window mark as in the side panel
    const mark = (name) => finder.locator(".item", { hasText: name }).locator(".split-mark").evaluateAll((els) => els.map((el) => el.title));
    assert.deepEqual(await mark("Page b"), ["Left side of a split view"]);
    assert.deepEqual(await mark("Page c"), ["Right side of a split view"]);
    assert.deepEqual(await mark("Page a"), []);
    assert.deepEqual(await finder.locator(".item", { hasText: "Page b" }).locator(".tag").allInnerTexts(), ["Open tab"]);
    await finder.close();
  });

  await t.test("switching away and back brings the split back, its tabs asleep", async () => {
    await a.call("saveSettings", { patch: { keepAlive: false } }); // the other way: "tabs keep running…"
    other = await a.call("createWorkspace", { name: "Other", windowId: winA.id });
    await until(async () => (await a.urls(winA.id)).length === 0, "window to be emptied");
    await a.call("open", { wsId: one, windowId: winA.id });
    await until(async () => (await splits(a, winA.id)).length === 1, "the split to come back");
    assert.deepEqual(await splits(a, winA.id), [pair]);
    assert.deepEqual(await a.urls(winA.id), all);
    await until(async () => (await a.evaluate((id) => chrome.tabs.query({ windowId: id, discarded: true }), winA.id)).length === 3, "the other tabs to be asleep");
    assert.deepEqual(await splits(a, winA.id), [pair], "still split once asleep");

    // Land on one tab of the pair: its partner is on screen too, so it loads, and stays awake.
    await a.call("open", { wsId: other, windowId: winA.id });
    await until(async () => (await a.urls(winA.id)).length === 0, "window to be emptied");
    await a.call("open", { wsId: one, windowId: winA.id, url: pair[0] });
    await until(async () => (await splits(a, winA.id)).length === 1, "the split to come back");
    await until(async () => (await a.evaluate((id) => chrome.tabs.query({ windowId: id, discarded: true }), winA.id)).length === 2, "only the tabs out of view to be asleep");
    const awake = async () => (await a.evaluate((id) => chrome.tabs.query({ windowId: id, discarded: false }), winA.id)).map((x) => x.url).sort();
    assert.deepEqual(await awake(), pair);
    await a.call("suspendOthers");
    assert.deepEqual(await awake(), pair, "Suspend other tabs leaves the visible partner alone");
    await new Promise((r) => setTimeout(r, 2500)); // the follow-up snapshot
    assert.deepEqual(await savedSplits(a, one), [pair]);
    assert.deepEqual((await a.state()).workspaces[one].tabs.map((x) => x.url), all);
  });

  await t.test("a split reaches another browser, and so does undoing it", async () => {
    assert.equal(await signIn(a, "Laptop"), null);
    assert.equal(await signIn(b, "Desktop"), null);
    await syncBoth();
    const [first] = await b.windows();
    winB = await b.call("open", { wsId: one, windowId: first.id });
    await until(async () => (await splits(b, winB)).length === 1, "B to show the split");
    assert.deepEqual(await splits(b, winB), [pair]);

    // A parts the pair and splits two others; B, which has the workspace open, follows.
    await a.evaluate(async (id) => {
      const tab = (await chrome.tabs.query({ windowId: id })).find((x) => x.splitViewId !== chrome.tabs.SPLIT_VIEW_ID_NONE);
      await chrome.tabs.unsplit(tab.splitViewId);
    }, winA.id);
    await until(async () => (await savedSplits(a, one)).length === 0, "the saved split to go");
    await split(a, winA.id, [site.page("c"), site.page("d")]);
    await until(async () => (await savedSplits(a, one)).length === 1, "the new split to be saved");
    await syncBoth();
    await until(async () => JSON.stringify(await splits(b, winB)) === JSON.stringify([[site.page("c"), site.page("d")]]), "B to follow");
  });

  await t.test("when one tab of a split is closed elsewhere, the other is an ordinary tab", async () => {
    await b.evaluate(async ([id, url]) => chrome.tabs.remove((await chrome.tabs.query({ windowId: id })).find((x) => (x.pendingUrl || x.url) === url).id), [winB, site.page("d")]);
    await until(async () => (await b.saved(one)).length === 3, "B to save it");
    await syncBoth();
    await until(async () => (await a.urls(winA.id)).length === 3, "A to close the tab");
    assert.deepEqual(await splits(a, winA.id), []);
    assert.deepEqual(await savedSplits(a, one), []);
  });
});

test("move or save the tab you are on, from Open/Find", async (t) => {
  const site = await startSite();
  const b = await launch();
  t.after(async () => {
    await b.close();
    site.stop();
  });
  const errors = [];
  const [win] = await b.windows();
  const urls = ["a", "b", "c", "d"].map(site.page);
  let home, closed, open, openWin;

  // Open/Find as it really is: a window of its own, beside the one you were in.
  const finder = async () => {
    const before = new Set(b.context.pages());
    await b.evaluate((url) => chrome.windows.create({ url, type: "popup", width: 760, height: 532 }), `chrome-extension://${EXTENSION_ID}/ui/palette.html?win=${win.id}&stay=1`);
    const page = await until(async () => b.context.pages().find((x) => !before.has(x) && x.url().includes("/ui/palette.html")), "Open/Find to open");
    page.on("pageerror", (e) => errors.push(e.message));
    await page.waitForSelector(".item");
    return page;
  };
  const choose = async (page, typed, expected) => {
    await page.locator("#query").fill(typed);
    await page.locator(".item.selected", { hasText: expected }).waitFor();
    await page.keyboard.press("Enter");
  };
  const goTo = (url) => b.evaluate(async ([id, url]) => chrome.tabs.update((await chrome.tabs.query({ windowId: id })).find((x) => (x.pendingUrl || x.url) === url).id, { active: true }), [win.id, url]);
  const ws = async (id) => (await b.state()).workspaces[id];

  await t.test("setting up", async () => {
    for (const url of urls) await b.openTab(win.id, url);
    await until(async () => (await b.state(win.id)).unsavedTabs === 4, "tabs to open");
    home = await b.call("adoptWindow", { windowId: win.id, name: "Home" });
    closed = await b.call("createWorkspace", { name: "Reading room", open: false });
    await b.call("addLinkGroup", { wsId: closed, name: "Articles" });
    open = await b.call("createWorkspace", { name: "Workbench", open: false });
    openWin = await b.call("open", { wsId: open, newWindow: true });
    await until(async () => (await b.state()).bindings[openWin] === open, "the second workspace to open");
  });

  await t.test("Save tab: pick a workspace, then a section; the tab stays", async () => {
    await goTo(urls[1]);
    const page = await finder();
    assert.equal(await page.locator(".item", { hasText: "Save tab" }).count(), 1, "offered before anything is typed");
    assert.equal(await page.locator(".item", { hasText: "Save tab" }).locator(".subtitle").innerText(), "Keep “Page b” as a saved link in a workspace", "it says which tab");
    await choose(page, "save t", "Save tab");
    assert.equal(await page.locator("#chip").innerText(), "Save tab");
    assert.deepEqual((await page.locator(".item .title").allInnerTexts()).slice(0, 1), ["Home"], "the workspace you are in comes first");
    await choose(page, "read", "Reading room");
    assert.equal(await page.locator("#chip").innerText(), "Save tab › Reading room");
    assert.deepEqual(await page.locator(".item .title").allInnerTexts(), ["Articles"]);
    // Backspace goes back a step, and the workspace can be picked again.
    await page.keyboard.press("Backspace");
    assert.equal(await page.locator("#chip").innerText(), "Save tab");
    await choose(page, "read", "Reading room");
    await page.locator(".item.selected", { hasText: "Articles" }).waitFor();
    await page.keyboard.press("Enter");
    await until(async () => (await ws(closed)).links[0].items.length === 1, "the link to be saved");
    assert.deepEqual((await ws(closed)).links[0].items.map((x) => [x.url, x.title]), [[urls[1], "Page b"]]);
    assert.deepEqual(await b.urls(win.id), urls, "the tab is still open");
  });

  await t.test("Save tab into a section made on the spot", async () => {
    await goTo(urls[2]);
    const page = await finder();
    await choose(page, "save", "Save tab");
    await choose(page, "reading", "Reading room");
    await choose(page, "Later", "New section “Later”");
    await until(async () => (await ws(closed)).links.length === 2, "the section to be made");
    const later = (await ws(closed)).links[1];
    assert.deepEqual([later.name, later.items.map((x) => x.url)], ["Later", [urls[2]]]);
  });

  await t.test("Move tab to a workspace that is closed, into a new tab group", async () => {
    await goTo(urls[1]);
    const page = await finder();
    await choose(page, "move", "Move tab");
    assert.equal(await page.locator(".item", { hasText: "Home" }).count(), 0, "not the workspace it is already in");
    await choose(page, "reading", "Reading room");
    assert.deepEqual(await page.locator(".item .title").allInnerTexts(), ["No group"]);
    await choose(page, "Research", "New tab group “Research”");
    // Last question: stay, or go there too. Backspace takes it back.
    assert.equal(await page.locator("#chip").innerText(), "Move tab › Reading room › Research");
    assert.deepEqual(await page.locator(".item .title").allInnerTexts(), ["Move and switch", "Move only"]);
    assert.match(await page.locator(".item .subtitle").first().innerText(), /“Page b” to Reading room/);
    await page.keyboard.press("Backspace");
    assert.equal(await page.locator("#chip").innerText(), "Move tab › Reading room");
    await choose(page, "Research", "New tab group “Research”");
    await page.locator(".item.selected", { hasText: "Move and switch" }).waitFor();
    await choose(page, "only", "Move only");
    await until(async () => (await ws(closed)).tabs.length === 1, "the tab to arrive");
    const there = await ws(closed);
    assert.deepEqual(there.tabs.map((x) => [x.url, x.title]), [[urls[1], "Page b"]]);
    assert.equal(there.groups[there.tabs[0].group].title, "Research");
    await until(async () => (await b.urls(win.id)).length === 3, "the tab to leave the window");
    await until(async () => (await ws(home)).tabs.length === 3, "and the workspace it was in");
    assert.deepEqual((await ws(home)).tabs.map((x) => x.url), [urls[0], urls[2], urls[3]]);
  });

  await t.test("Move tab to a workspace that is open: it goes to that window", async () => {
    await goTo(urls[3]);
    const page = await finder();
    await choose(page, "move tab", "Move tab");
    await choose(page, "bench", "Workbench");
    await page.locator(".item.selected", { hasText: "No group" }).waitFor();
    await page.keyboard.press("Enter");
    await page.locator(".item.selected", { hasText: "Move and switch" }).waitFor();
    await choose(page, "only", "Move only");
    await until(async () => (await b.urls(openWin)).includes(urls[3]), "the tab to arrive");
    await until(async () => (await ws(open)).tabs.some((x) => x.url === urls[3]) && (await ws(home)).tabs.length === 2, "both workspaces to be saved");
    assert.deepEqual(await b.urls(win.id), [urls[0], urls[2]]);
    assert.deepEqual(errors, []);
  });

  await t.test("Tab on a workspace looks inside it: only its tabs and saved links", async () => {
    const inside = await b.call("createWorkspace", { name: "Inside", open: false });
    await b.call("addLink", { wsId: inside, url: "https://kept.example.com/inside-link", title: "Inside link" });
    await b.evaluate(async ([id, url]) => {
      const rec = await self.tabstead.store.getRec(id);
      await self.tabstead.store.saveRec({ ...rec, data: { ...rec.data, tabs: [{ url, title: "Inside tab", pinned: false }] } });
    }, [inside, site.page("inside-tab")]);
    const page = await finder();
    await page.locator("#query").fill("inside");
    await page.locator(".item.selected", { hasText: "Inside" }).waitFor();
    assert.equal(await page.locator(".item.selected .glyph").innerText(), "▦", "the workspace is the one selected");
    await page.keyboard.press("Tab");
    await page.locator("#chip", { hasText: "Inside" }).waitFor();
    const titles = () => page.locator(".item .title").allInnerTexts();
    assert.deepEqual(await titles(), ["Inside tab", "Inside link"], "its tabs, then its saved links, and nothing else");
    await page.locator("#query").fill("link");
    await until(async () => (await titles()).join() === "Inside link", "the list to narrow");
    // A word of the workspace's own name doesn't find everything in it.
    await b.call("renameWorkspace", { wsId: inside, name: "Inside papers" });
    await page.reload();
    await page.locator("#query").fill("inside");
    await page.locator(".item.selected", { hasText: "Inside papers" }).waitFor();
    await page.keyboard.press("Tab");
    await page.locator("#chip", { hasText: "Inside papers" }).waitFor();
    assert.equal((await titles()).length, 2);
    await page.locator("#query").fill("papers");
    await page.locator(".none", { hasText: "No tab or saved link" }).waitFor();
    await page.locator("#query").fill("");
    await page.keyboard.press("Backspace");
    await page.locator("#chip").waitFor({ state: "hidden" });
    await page.close();
  });

  await t.test("archived results sit under one row at the end, closed until chosen", async () => {
    const old = await b.call("createWorkspace", { name: "Attic papers", open: false });
    await b.call("addLink", { wsId: old, url: "https://kept.example.com/attic", title: "Attic inventory" });
    await b.call("archiveWorkspace", { wsId: old });
    await b.call("addLink", { wsId: closed, url: "https://kept.example.com/plan", title: "Attic plan" });
    const page = await finder();
    const titles = () => page.locator(".item .title").allInnerTexts();
    await page.locator("#query").fill("attic");
    const toggle = page.locator(".item.archived-toggle");
    await toggle.waitFor();
    let list = await titles();
    assert.equal(list.at(-1), "2 archived results", list.join(" | "));
    assert.ok(list.includes("Attic plan") && !list.includes("Attic papers") && !list.includes("Attic inventory"), list.join(" | "));
    // From the keyboard: up from the top would not get there, End of list does.
    for (let i = 0; i < list.length; i++) await page.keyboard.press("ArrowDown");
    await page.locator(".item.archived-toggle.selected").waitFor();
    await page.keyboard.press("Enter");
    await page.locator(".item", { hasText: "Attic inventory" }).waitFor();
    list = await titles();
    assert.deepEqual(list.slice(-3), ["2 archived results", "Attic papers", "Attic inventory"], list.join(" | "));
    assert.equal(await page.locator(".item.archived-toggle.selected").count(), 1, "the selection stays put");
    // Typing on keeps them open; one that no longer matches drops out.
    await page.locator("#query").fill("attic inv");
    await page.locator(".item.archived-toggle", { hasText: "1 archived result" }).waitFor();
    assert.equal((await titles()).at(-1), "Attic inventory");
    // A new search starts with them tucked away again.
    const again = await finder();
    await again.locator("#query").fill("attic");
    await again.locator(".item.archived-toggle").waitFor();
    assert.equal(await again.locator(".item", { hasText: "Attic papers" }).count(), 0);
    await again.locator(".item.archived-toggle").click();
    await again.locator(".item", { hasText: "Attic papers" }).first().waitFor();
    await again.locator("#query").fill("zebra");
    await until(async () => (await again.locator(".item.archived-toggle").count()) === 0, "no row when nothing archived matches");
    assert.deepEqual(errors, []);
  });

  await t.test("Move and switch: the tab goes, and you go with it", async () => {
    await goTo(urls[2]);
    const page = await finder();
    await choose(page, "move", "Move tab");
    await choose(page, "reading", "Reading room");
    await page.locator(".item.selected", { hasText: "No group" }).waitFor();
    await page.keyboard.press("Enter");
    await choose(page, "switch", "Move and switch");
    await until(async () => (await b.state()).bindings[win.id] === closed, "the window to show the workspace the tab went to");
    await until(async () => (await b.urls(win.id)).join() === [urls[1], urls[2]].join(), "its tabs to open");
    const active = await until(async () => (await b.evaluate((id) => chrome.tabs.query({ windowId: id, active: true }), win.id))[0], "an active tab");
    assert.equal(active.pendingUrl || active.url, urls[2], "you land on the tab you moved");
    assert.deepEqual((await ws(home)).tabs.map((x) => x.url), [urls[0]]);
    assert.deepEqual(errors, []);
  });

  await t.test("Move tab and Save tab can make the workspace on the spot", async () => {
    const named = async (name) => Object.values((await b.state()).workspaces).filter((w) => w.name === name);
    const extra = ["new-a", "new-b"].map(site.page);
    for (const url of extra) await b.openTab(win.id, url);
    await until(async () => (await b.urls(win.id)).includes(extra[1]), "the tabs to open");

    // Saving: nothing more to ask, and the tab stays.
    await goTo(extra[0]);
    let page = await finder();
    await choose(page, "save", "Save tab");
    await page.locator("#query").fill("reading room");
    await page.locator(".item.selected", { hasText: "Reading room" }).waitFor();
    assert.equal(await page.locator(".item", { hasText: "New workspace" }).count(), 0, "not for a name that is taken");
    await choose(page, "🧭 Field notes", "New workspace “🧭 Field notes”");
    const [notes] = await until(async () => ((await named("Field notes"))[0]?.links.length ? named("Field notes") : null), "the link to be saved");
    assert.deepEqual([notes.icon, notes.links.flatMap((g) => g.items.map((x) => x.url))], ["🧭", [extra[0]]]);
    assert.ok((await b.urls(win.id)).includes(extra[0]), "the tab is still open");

    // Moving: straight to the last question. Going back leaves nothing behind.
    page = await finder();
    await choose(page, "move", "Move tab");
    await choose(page, "Harvest", "New workspace “Harvest”");
    assert.equal(await page.locator("#chip").innerText(), "Move tab › Harvest");
    assert.deepEqual(await page.locator(".item .title").allInnerTexts(), ["Move and switch", "Move only"]);
    await page.keyboard.press("Backspace");
    assert.equal(await page.locator("#chip").innerText(), "Move tab");
    assert.equal((await named("Harvest")).length, 0, "not made until the tab is moved");
    await choose(page, "Harvest", "New workspace “Harvest”");
    await choose(page, "only", "Move only");
    const [harvest] = await until(async () => ((await named("Harvest"))[0]?.tabs.length ? named("Harvest") : null), "the tab to arrive");
    assert.deepEqual(harvest.tabs.map((x) => x.url), [extra[0]]);
    await until(async () => !(await b.urls(win.id)).includes(extra[0]), "the tab to leave the window");

    await goTo(extra[1]);
    page = await finder();
    await choose(page, "move", "Move tab");
    await choose(page, "Orchard", "New workspace “Orchard”");
    await choose(page, "switch", "Move and switch");
    const orchard = await until(async () => (await named("Orchard"))[0], "the workspace to be made");
    await until(async () => (await b.state()).bindings[win.id] === orchard.id, "the window to show it");
    await until(async () => (await b.urls(win.id)).join() === extra[1], "its one tab to open");
    assert.equal((await named("Orchard")).length, 1);
    assert.deepEqual(errors, []);
  });

  await t.test("Move tab to a new window: the same tab, out of its workspace", async () => {
    const url = site.page("pop-out");
    const tabId = await b.openTab(win.id, url);
    const wsId = (await b.state()).bindings[win.id];
    await until(async () => (await ws(wsId)).tabs.some((x) => x.url === url), "the tab to be saved in its workspace");
    await goTo(url);
    const before = (await b.windows()).map((w) => w.id);
    const page = await finder();
    await choose(page, "move", "Move tab");
    await page.locator(".item", { hasText: "New window" }).first().waitFor();
    if (process.env.SHOT_OUT) await page.screenshot({ path: process.env.SHOT_OUT });
    await choose(page, "new window", "Pop “Page pop-out” out");
    const out = await until(async () => (await b.evaluate((id) => chrome.tabs.get(id), tabId)).windowId !== win.id && (await b.evaluate((id) => chrome.tabs.get(id), tabId)).windowId, "the very same tab to be in another window");
    assert.ok(!before.includes(out), "a new window");
    assert.deepEqual(await b.urls(out), [url], "with nothing else in it");
    const made = await until(async () => (await b.state()).bindings[out], "the new window to get an unsaved workspace");
    assert.equal((await ws(made)).unsaved, true);
    await until(async () => !(await ws(wsId)).tabs.some((x) => x.url === url), "the tab to leave its workspace");
    assert.equal((await b.state()).bindings[win.id], wsId, "which stays where it was");

    // On its own in an unsaved window there is nothing to pop it out of.
    await assert.rejects(b.call("moveTabOut", { tabId }), /window of its own/);
    // The last tab of a saved workspace: its window stays, with an empty tab.
    await b.call("saveWorkspace", { wsId: made, name: "Popped" });
    const again = await b.call("moveTabOut", { tabId });
    assert.notEqual(again, out);
    assert.deepEqual(await b.urls(again), [url]);
    assert.equal((await b.state()).bindings[out], made, "the saved workspace keeps its window");
    for (const id of [again, out]) await b.evaluate((id) => chrome.windows.remove(id), id);
    await b.call("deleteWorkspace", { wsId: made });
    assert.deepEqual(errors, []);
  });

  await t.test("Move tab to a new private window: the page opens there, and the tab goes", async () => {
    // TabStead can't see into private windows, so the test notes what it asks for.
    await b.evaluate(() => {
      self.privateAsked = [];
      self.realCreate ||= chrome.windows.create;
      chrome.windows.create = (options) => (options?.incognito && self.privateAsked.push(options), self.realCreate.call(chrome.windows, options));
    });
    try {
      const url = site.page("private");
      const tabId = await b.openTab(win.id, url);
      const wsId = (await b.state()).bindings[win.id];
      await until(async () => (await ws(wsId)).tabs.some((x) => x.url === url), "the tab to be saved in its workspace");
      await goTo(url);
      const page = await finder();
      await choose(page, "move", "Move tab");
      await page.locator(".item", { hasText: "New private window" }).waitFor();
      await choose(page, "private", "Open “Page private” in a private window");
      await until(async () => !(await b.evaluate((id) => chrome.tabs.get(id).then(() => true, () => false), tabId)), "the tab to close");
      const asked = await b.evaluate(() => self.privateAsked);
      assert.equal(asked.length, 1);
      assert.equal(asked[0].url, url);
      assert.equal(asked[0].tabId, undefined, "a new tab: a tab can't cross into a private window");
      await until(async () => !(await ws(wsId)).tabs.some((x) => x.url === url), "the tab to leave its workspace");
      assert.equal((await b.state()).bindings[win.id], wsId, "which stays where it was");

      // Open new private window, from the commands.
      const again = await finder();
      await again.locator("#query").fill("private window");
      await again.locator(".item.selected", { hasText: "Open new private window" }).waitFor();
      await again.keyboard.press("Enter").catch(() => {});
      await until(async () => (await b.evaluate(() => self.privateAsked)).length === 2, "a private window to be asked for");
      assert.equal((await b.evaluate(() => self.privateAsked))[1].url, undefined, "an empty one");
    } finally {
      await b.evaluate(() => (chrome.windows.create = self.realCreate));
    }
    assert.deepEqual(errors, []);
  });

  await t.test("Add search engine: paste the address of a search, and the rest is worked out", async () => {
    const engines = async () => (await b.evaluate(() => self.tabstead.store.getSettings())).engines;
    const pasted = site.page("find") + "?ref=nav&q=table+lamp&page=2&sort=new";
    const page = await finder();
    await choose(page, "add search", "Add search engine");
    await page.locator(".none", { hasText: "Paste the address" }).waitFor();
    await page.locator("#query").fill(pasted);
    const top = page.locator(".item.selected");
    await top.locator(".title", { hasText: "127.0.0.1" }).waitFor();
    assert.equal(await top.locator(".title").innerText(), site.page("find").replace("http://", "") + "?q=%s", "only the query is kept");
    assert.match(await top.locator(".subtitle").innerText(), /“table lamp” is where your search goes/);
    assert.match(await page.locator(".item").last().locator(".subtitle").innerText(), /the rest stays/, "or with the rest of the address");
    if (process.env.SHOT_ENGINE) await page.screenshot({ path: process.env.SHOT_ENGINE });
    await page.keyboard.press("Enter");
    // Its name from the page, and a shortcut nobody uses yet.
    await page.locator("#chip", { hasText: "Add search engine › Corner Shop" }).waitFor();
    assert.equal(await page.locator("#query").inputValue(), "cs");
    // ⌫ on an emptied box goes back to the address.
    await page.locator("#query").fill("");
    await page.keyboard.press("Backspace");
    assert.equal(await page.locator("#query").inputValue(), pasted);
    await page.keyboard.press("Enter");
    await page.locator("#chip", { hasText: "Corner Shop" }).waitFor();
    // A shortcut that is taken can't be had; a name after it renames.
    await page.locator("#query").fill("g");
    await page.locator(".none", { hasText: "“g” is already Google's shortcut" }).waitFor();
    await page.locator("#query").fill("cs Corner Lamps");
    await page.locator(".item.selected", { hasText: "Add Corner Lamps" }).waitFor();
    await page.keyboard.press("Enter");
    // Added, and ready for a first search.
    await page.locator("#chip", { hasText: "Corner Lamps" }).waitFor();
    const added = (await engines()).at(-1);
    assert.deepEqual([added.name, added.keyword, added.url], ["Corner Lamps", "cs", site.page("find") + "?q=%s"]);
    assert.equal(await page.locator("#query").getAttribute("placeholder").then(() => page.locator(".toast").innerText()), "Added Corner Lamps\nType cs and a space to search it");
    await page.close();

    // The same search again is already there.
    const again = await finder();
    await choose(again, "add search engine", "Add search engine");
    await again.locator("#query").fill(site.page("find") + "?q=desk");
    await again.locator(".item.selected .subtitle", { hasText: "Already added, as Corner Lamps" }).waitFor();
    await again.keyboard.press("Enter");
    await again.locator(".none", { hasText: "Already added, as Corner Lamps" }).waitFor();
    await again.close();
    assert.deepEqual(errors, []);
  });

  await t.test("what was typed in full goes first, above workspaces", async () => {
    await b.call("createWorkspace", { name: "Save link ideas", open: false });
    await b.call("createWorkspace", { name: "Settings", open: false });
    await b.call("addLink", { wsId: home, url: "https://kept.example.com/pages", title: "Pages" });
    const page = await finder();
    const top = async (typed) => {
      await page.locator("#query").fill(typed);
      await page.locator(".item").first().waitFor();
      return (await page.locator(".item .title").allInnerTexts()).slice(0, 2);
    };
    assert.deepEqual(await top("save link"), ["Save tab", "Save link ideas"], "another name for Save tab, typed in full");
    assert.deepEqual((await top("Save Tab")).slice(0, 1), ["Save tab"], "its own name, in any case");
    assert.deepEqual((await top("save li")).slice(0, 1), ["Save link ideas"], "short of the whole name, workspaces still lead");
    // A list that was scrolled starts at its top again when what is typed changes.
    await page.locator("#query").fill("e");
    await page.locator(".item").first().waitFor();
    assert.ok(await page.evaluate(() => { const r = document.getElementById("results"); r.scrollTop = 9999; return r.scrollTop; }) > 0, "long enough to scroll");
    await page.locator("#query").fill("a"); // another list long enough to stay scrolled
    await until(() => page.evaluate(() => document.getElementById("results").scrollTop === 0), "the list to go back to its top", 3000);
    assert.ok(await page.evaluate(() => { const r = document.getElementById("results"); return r.scrollHeight > r.clientHeight; }));
    await top("save li");
    // A workspace says whether it is open with the side panel's dot, not in words.
    assert.equal(await page.locator(".item").first().locator(".dot:not(.open)").count(), 1, "a closed workspace has the hollow dot");
    await page.locator("#query").fill("");
    await page.locator(".item .dot.open").first().waitFor();
    assert.ok(!(await page.locator(".item .subtitle").allInnerTexts()).some((x) => /\bopen\b/.test(x)));
    // Open tabs come before saved links, even one that matches a little better.
    await page.locator("#query").fill("page");
    await page.locator(".item", { hasText: "Pages" }).first().waitFor();
    const titles = await page.locator(".item .title").allInnerTexts();
    const openRows = await page.locator(".item", { has: page.locator(".tag.open") }).locator(".title").allInnerTexts();
    assert.ok(openRows.length > 0);
    assert.deepEqual(titles.slice(0, openRows.length + 1), [...openRows, "Pages"], titles.join(" | "));
    // Two things with the same name: the workspace keeps its lead.
    assert.deepEqual(await top("settings"), ["Settings", "Settings"]);
    assert.equal(await page.locator(".item").first().locator(".glyph").innerText(), "▦", "the workspace, then the command");
    assert.deepEqual(errors, []);
  });
});

test("saved links, archive and Workona import", async (t) => {
  const site = await startSite();
  const server = await startServer();
  const a = await launch();
  const b = await launch();
  t.after(async () => {
    await a.close();
    await b.close();
    server.stop();
    site.stop();
  });
  const signIn = (browser, deviceName) => browser.call("login", { serverUrl: server.url, username: "tester", password: server.password, deviceName });
  const syncBoth = async () => {
    for (const browser of [a, b, a, b]) assert.equal(await browser.call("syncNow"), null);
  };
  const ws = async (browser, wsId) => (await browser.state()).workspaces[wsId];
  // "Group: title, title | Group: …"
  const links = async (browser, wsId) => (await ws(browser, wsId)).links.map((g) => `${g.name}: ${g.items.map((l) => l.title).join(", ")}`).join(" | ");
  const linkId = async (browser, wsId, title) => (await ws(browser, wsId)).links.flatMap((g) => g.items).find((l) => l.title === title).id;
  const groupId = async (browser, wsId, name) => (await ws(browser, wsId)).links.find((g) => g.name === name).id;
  const [winA] = await a.windows();
  const errors = [];
  let home;

  await t.test("links are kept apart from tabs, in groups", async () => {
    await a.openTab(winA.id, site.page("a"));
    await a.openTab(winA.id, site.page("b"));
    await until(async () => (await a.state(winA.id)).unsavedTabs === 2, "tabs to open");
    home = await a.call("adoptWindow", { windowId: winA.id, name: "Home" });

    await a.call("addLink", { wsId: home, url: site.page("one"), title: "One" });
    await a.call("addLinkGroup", { wsId: home, name: "Reading" });
    const reading = await groupId(a, home, "Reading");
    await a.call("addLink", { wsId: home, url: site.page("two"), title: "Two", groupId: reading });
    await a.call("addLink", { wsId: home, url: site.page("three"), title: "Three", groupId: reading });
    assert.equal(await links(a, home), "Saved links: One | Reading: Two, Three");

    await a.call("moveLink", { wsId: home, linkId: await linkId(a, home, "One"), groupId: reading, index: 1 });
    await a.call("renameLink", { wsId: home, linkId: await linkId(a, home, "Three"), title: "Third" });
    await a.call("removeLink", { wsId: home, linkId: await linkId(a, home, "Two") });
    assert.equal(await links(a, home), "Saved links:  | Reading: One, Third");
    assert.deepEqual(await a.saved(home), [site.page("a"), site.page("b")], "tabs are untouched");
    await assert.rejects(a.call("addLink", { wsId: home, url: "chrome://settings" }), /web address/);
  });

  await t.test("the current tab can be saved, and a link opens as a tab in its workspace", async () => {
    await a.call("addLink", { wsId: home, windowId: winA.id, groupId: await groupId(a, home, "Saved links") });
    await until(async () => /^Saved links: Page b \|/.test(await links(a, home)), "the current tab to be saved as a link");

    await a.call("openLink", { wsId: home, url: site.page("one"), windowId: winA.id });
    await until(async () => (await a.urls(winA.id)).length === 3, "the link to open");
    await a.call("openLink", { wsId: home, url: site.page("one"), windowId: winA.id });
    assert.deepEqual(await a.urls(winA.id), [site.page("a"), site.page("b"), site.page("one")], "not opened twice");
    await until(async () => (await a.saved(home)).length === 3, "the new tab to be saved");
  });

  await t.test("side panel: links show under the workspace and can be added and renamed", async () => {
    const page = await a.context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`chrome-extension://${EXTENSION_ID}/ui/panel.html`);
    await page.locator(".ws", { hasText: "Home" }).locator(".chev").click();
    await page.locator(".links-head").waitFor();
    assert.deepEqual(await page.locator(".link-group .name").allInnerTexts(), ["Saved links", "Reading"]);
    assert.deepEqual(await page.locator(".tab.link .title").allInnerTexts(), ["Page b", "One", "Third"]);

    const group = page.locator(".link-group", { hasText: "Reading" });
    await group.hover();
    await group.locator(".icon-btn", { hasText: "+" }).click();
    await page.locator(".menu button", { hasText: "Add a link here" }).click();
    await page.locator(".inline-edit").fill("example.com/typed");
    await page.keyboard.press("Enter");
    await until(async () => (await links(a, home)).endsWith("Reading: One, Third, https://example.com/typed"), "typed link to be saved");

    const row = page.locator(".tab.link", { hasText: "example.com/typed" });
    await row.hover();
    await row.locator(".icon-btn").click();
    await page.locator(".menu button", { hasText: "Rename" }).click();
    await page.locator(".inline-edit").fill("Typed");
    await page.keyboard.press("Enter");
    await until(async () => (await links(a, home)).endsWith("Third, Typed"), "rename to be saved");

    const typed = page.locator(".tab.link", { hasText: "Typed" });
    await typed.hover();
    await typed.locator(".icon-btn").click();
    await page.locator(".menu button", { hasText: "Copy link" }).click();
    await page.locator(".toast", { hasText: "Link copied" }).waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()).catch(() => "https://example.com/typed"), "https://example.com/typed");

    await page.locator("#filter").fill("typed");
    await page.locator(".tab.link", { hasText: "Typed" }).waitFor();
    assert.equal(await page.locator(".tab.link").count(), 1);

    // From the filter box, ↓ and ↑ walk the rows showing and ↵ clicks the one
    // they are on, with the keys held. (The clicks are caught here, not acted on.)
    await page.evaluate(() => {
      window.clicks = [];
      document.addEventListener("click", (e) => { e.stopImmediatePropagation(); window.clicks.push([e.target.className, e.metaKey || e.ctrlKey]); }, true);
    });
    const pickedRow = () => page.locator(".picked").evaluateAll((els) => els.map((el) => el.className.replace(" picked", "") + ": " + el.querySelector(".name, .title").textContent));
    assert.deepEqual(await pickedRow(), []);
    await page.locator("#filter").press("ArrowDown");
    assert.deepEqual(await pickedRow(), ["ws open current: Home"]);
    await page.locator("#filter").press("ArrowDown");
    assert.deepEqual(await pickedRow(), ["tab link: Typed"]);
    await page.locator("#filter").press("ArrowDown");
    assert.deepEqual(await pickedRow(), ["tab link: Typed"], "it stops at the last row");
    await page.locator("#filter").press("Enter");
    await page.locator("#filter").press("ArrowUp");
    await page.locator("#filter").press("ControlOrMeta+Enter");
    assert.deepEqual(await page.evaluate(() => window.clicks), [["tab link picked", false], ["ws open current picked", true]]);
    assert.equal(await page.evaluate(() => document.activeElement.id), "filter", "typing can go on");
    // Typing starts over; then ↵ alone takes the first match.
    await page.locator("#filter").fill("type");
    assert.deepEqual(await pickedRow(), []);
    await page.locator("#filter").press("Enter");
    assert.deepEqual(await page.evaluate(() => window.clicks.at(-1)), ["ws open current", false]);
    // Out of the filter box the arrows work just the same, and → and ← open
    // and close the workspace they are on.
    await page.locator("#filter").fill("");
    await page.locator("#filter").blur();
    await page.keyboard.press("ArrowDown");
    const at = await pickedRow();
    assert.match(at[0], /^ws /);
    await page.keyboard.press("ArrowLeft"); // it was left open above
    const shut = await page.locator(".tab").count();
    await page.keyboard.press("ArrowRight");
    await until(async () => (await page.locator(".tab").count()) > shut, "the workspace to open");
    assert.deepEqual(await pickedRow(), at, "still on the workspace");
    await page.keyboard.press("ArrowDown");
    assert.match((await pickedRow())[0], /^tab/);
    await page.keyboard.press("ArrowLeft");
    assert.deepEqual(await pickedRow(), at, "← from a tab goes back to its workspace");
    await page.keyboard.press("ArrowLeft");
    assert.equal(await page.locator(".tab").count(), shut, "and ← again closes it");
    await page.keyboard.press("Enter");
    assert.deepEqual(await page.evaluate(() => window.clicks.at(-1)), [at[0].split(":")[0] + " picked", false]);
    await page.close();
  });

  await t.test("Open/Find finds a saved link", async () => {
    const page = await a.context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`chrome-extension://${EXTENSION_ID}/ui/palette.html?win=${winA.id}&stay=1`);
    await page.waitForSelector(".item");
    await page.keyboard.type("Third");
    const hit = page.locator(".item", { hasText: "Third" }).first();
    await hit.waitFor();
    assert.match(await hit.innerText(), /Home · Reading/);
    await page.keyboard.press("Enter");
    await until(async () => (await a.urls(winA.id)).includes(site.page("three")), "the link to open in the workspace");
    await until(async () => (await a.saved(home)).length === 4, "the new tab to be saved");
  });

  await t.test("links sync, and survive a tab change made elsewhere at the same time", async () => {
    assert.equal(await signIn(a, "Laptop"), null);
    assert.equal(await signIn(b, "Desktop"), null);
    assert.equal(await links(b, home), await links(a, home));

    // B edits links while A changes tabs; A syncs first.
    await b.call("addLink", { wsId: home, url: site.page("from-b"), title: "From B" });
    await a.openTab(winA.id, site.page("c"));
    await until(async () => (await a.saved(home)).length === 5, "A to save the new tab");
    await syncBoth();
    assert.match(await links(a, home), /From B/);
    assert.equal(await links(b, home), await links(a, home));
    assert.equal((await b.saved(home)).length, 5);

    // The other way round: B closes a tab, then A edits links.
    await b.call("removeTab", { wsId: home, index: 0 });
    await a.call("addLink", { wsId: home, url: site.page("from-a"), title: "From A" });
    await syncBoth();
    assert.match(await links(b, home), /From A/);
    await until(async () => (await a.urls(winA.id)).length === 4, "A's window to lose the tab B closed");
    assert.deepEqual(await a.saved(home), await b.saved(home));
  });

  await t.test("archiving closes the workspace, keeps its contents and syncs", async () => {
    const before = { tabs: await a.saved(home), links: await links(a, home) };
    await a.call("archiveWorkspace", { wsId: home });
    let state = await a.state(winA.id);
    assert.equal(state.workspaces[home].archived, true);
    assert.equal(state.currentWorkspace, null, "not open in any window");
    assert.deepEqual(await a.urls(winA.id), [], "the last window is emptied, not closed");
    assert.ok(!state.layout.sections.some((s) => s.workspaces.includes(home)), "out of its section");
    assert.deepEqual({ tabs: await a.saved(home), links: await links(a, home) }, before);

    await syncBoth();
    assert.equal((await ws(b, home)).archived, true);

    const page = await b.context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`chrome-extension://${EXTENSION_ID}/ui/panel.html`);
    const head = page.locator(".archived-list .section-head");
    await head.waitFor();
    assert.equal(await page.locator(".ws").count(), 0, "archived workspaces are tucked away");
    await head.click();
    const row = page.locator(".archived-list .ws", { hasText: "Home" });
    await row.hover();
    await row.locator(".more").click();
    await page.locator(".menu button", { hasText: /^Restore$/ }).click();
    await until(async () => !(await ws(b, home)).archived, "restore to be saved");
    await page.close();

    await syncBoth();
    state = await a.state(winA.id);
    assert.equal(state.workspaces[home].archived, false);
    assert.ok(state.layout.sections[0].workspaces.includes(home), "back in its section");
  });

  await t.test("a workspace archived elsewhere lets go of its window here; opening one restores it", async () => {
    const [first] = await b.windows();
    const winB = await b.call("open", { wsId: home, windowId: first.id });
    await until(async () => (await b.urls(winB)).length === 4, "B to open the workspace");
    await a.call("archiveWorkspace", { wsId: home });
    await syncBoth();
    const state = await b.state(winB);
    assert.equal(state.workspaces[home].archived, true);
    assert.notEqual(state.currentWorkspace, home); // none, or by now an unsaved one
    assert.equal((await b.urls(winB)).length, 4, "the tabs stay as an ordinary window");

    await a.call("open", { wsId: home, windowId: winA.id });
    await until(async () => (await a.urls(winA.id)).length === 4, "A to open it again");
    assert.equal((await ws(a, home)).archived, false);
    assert.equal((await a.state(winA.id)).currentWorkspace, home);
  });

  await t.test("a Workona export is imported from the settings page, once", async () => {
    const file = { name: "userData.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(workonaExport(site.page))) };
    const page = await a.context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`chrome-extension://${EXTENSION_ID}/ui/options.html`);
    const tabsBefore = (await a.evaluate(() => chrome.tabs.query({}))).length;
    await page.locator("#import-file").setInputFiles(file);
    await page.locator("#import-result", { hasText: "Added 2 workspaces and 2 archived, with 3 tabs and 6 saved links. Skipped 1 that already exist." }).waitFor();

    const state = await a.state();
    const byName = Object.fromEntries(Object.values(state.workspaces).map((w) => [w.name, w]));
    assert.deepEqual(
      state.layout.sections.map((s) => [s.name, s.workspaces.map((id) => state.workspaces[id].name)]),
      [
        ["Workspaces", ["Home"]],
        ["Personal", ["House"]],
        ["Work", ["Toolbox"]],
      ]
    );
    assert.equal(byName["House"].icon, "🏠", "the emoji in front of a Workona name becomes the icon");
    assert.deepEqual(byName["House"].tabs.map((x) => x.url), [site.page("h1"), site.page("h2")]);
    assert.deepEqual(byName["House"].links.map((g) => [g.name, g.items.map((l) => l.title)]), [
      ["Suppliers", ["Res s1", "Res s2"]],
      ["Manuals", ["Res m1"]],
    ]);
    assert.equal(byName["Old trip"].archived, true);
    assert.equal(byName["Empty one"].archived, true);
    assert.equal(byName["Home"].id, home, "the existing workspace of the same name is left alone");
    assert.equal((await a.evaluate(() => chrome.tabs.query({}))).length, tabsBefore, "nothing is opened");
    assert.ok(!JSON.stringify(await a.call("exportData")).includes("private@example.org"));

    await page.locator("#import-file").setInputFiles(file);
    await page.locator("#import-result", { hasText: "Nothing to add: all 5 workspaces in the file already exist." }).waitFor();
    const saved = (st) => Object.values(st.workspaces).filter((w) => !w.unsaved); // windows left without a workspace get one of their own
    assert.equal(saved(await a.state()).length, saved(state).length);
    await page.close();

    await syncBoth();
    const other = await b.state();
    assert.deepEqual(saved(other).map((w) => w.name).sort(), saved(state).map((w) => w.name).sort());
    assert.deepEqual(other.layout.sections.map((s) => s.name), ["Workspaces", "Personal", "Work"]);

    // An imported workspace opens like any other.
    await a.call("open", { wsId: byName["House"].id, windowId: winA.id });
    await until(async () => (await a.urls(winA.id)).join() === [site.page("h1"), site.page("h2")].join(), "the imported tabs to open");
  });

  await t.test("no page errors", () => assert.deepEqual(errors, []));
});

test("new tab page", async (t) => {
  const site = await startSite();
  const b = await launch();
  t.after(async () => {
    await b.close();
    site.stop();
  });
  const [win] = await b.windows();
  const errors = [];
  let one, two, page;

  await t.test("replaces the browser's new tab and lists recent workspaces", async () => {
    await b.openTab(win.id, site.page("a"));
    await b.openTab(win.id, site.page("b"));
    await until(async () => (await b.state(win.id)).unsavedTabs === 2, "tabs to open");
    one = await b.call("adoptWindow", { windowId: win.id, name: "One" });
    two = await b.call("createWorkspace", { name: "Two", open: false });
    await b.call("addLink", { wsId: two, url: site.page("saved"), title: "Saved page" });
    await b.call("archiveWorkspace", { wsId: await b.call("createWorkspace", { name: "Put away", open: false }) });

    page = await b.context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("chrome://newtab");
    await page.locator(".card").first().waitFor();
    assert.match(page.url(), /newtab/);
    assert.ok(await page.evaluate(() => !!document.getElementById("scene") && location.protocol === "chrome-extension:"), "our page is the new tab");

    const cards = await page.locator(".card").evaluateAll((els) => els.map((el) => [...el.children].map((c) => c.textContent)));
    assert.deepEqual(cards, [
      ["One", "2 tabs open", "Open in this window"],
      ["Two", "0 tabs · 1 saved link", "Workspaces"],
    ]);
    assert.deepEqual(await b.saved(one), [site.page("a"), site.page("b")], "the new tab page is not saved as a tab");
  });

  await t.test("the sky follows the time of day", async () => {
    const sky = await b.context.newPage();
    sky.on("pageerror", (e) => errors.push(e.message));
    const at = async (when, tz) => {
      await sky.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${when}&tz=${tz}`);
      await sky.locator("#scene path").first().waitFor();
      return sky.evaluate(() => ({
        name: document.documentElement.dataset.sky,
        stars: document.querySelectorAll("#stars circle").length,
        sun: document.querySelector("#sun") && { x: +document.querySelector("#sun").getAttribute("cx") / innerWidth, y: +document.querySelector("#sun").getAttribute("cy") / innerHeight },
        moon: !!document.querySelector("#moon"),
        background: document.body.style.background,
      }));
    };
    const noon = await at("2026-06-22T13:00", "America/New_York");
    assert.equal(noon.name, "day");
    assert.equal(noon.stars, 0);
    assert.ok(noon.sun.y < 0.25 && Math.abs(noon.sun.x - 0.5) < 0.08, "the midsummer noon sun is high in the middle");

    const morning = await at("2026-06-22T08:00", "America/New_York");
    const evening = await at("2026-06-22T18:30", "America/New_York");
    assert.ok(morning.sun.x < 0.35 && evening.sun.x > 0.65, "it rises on the left and sets on the right");
    assert.ok(morning.sun.y > noon.sun.y && evening.sun.y > noon.sun.y);
    const sydney = await at("2026-12-21T08:00", "Australia/Sydney");
    assert.ok(sydney.sun.x > 0.65, "south of the equator you look north, so the morning sun is on the right");

    const night = await at("2026-12-23T23:30", "Europe/Paris"); // a full moon
    assert.equal(night.name, "night");
    assert.ok(night.stars > 50 && night.sun === null && night.moon);
    assert.notEqual(night.background, noon.background);
    await sky.close();
    assert.deepEqual(errors, []);
  });

  await t.test("New Year's Eve: party hats, the year on the barn, the countdown, fireworks and the rancher's horn", async () => {
    const page = await b.context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    const go = async (when, extra = "") => {
      await page.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${when}&tz=America/New_York${extra}`);
      await until(async () => page.evaluate(() => globalThis.farm && farm.animals.length >= 4 && farm.animals.every((a) => a.state !== "fall")), "the animals to land");
    };
    const looks = () =>
      page.evaluate(() => ({
        party: document.getElementById("animals").classList.contains("party-time"),
        hats: farm.animals.every((a) => getComputedStyle(a.el.querySelector(".party")).display !== "none"),
        woolly: farm.animals.some((a) => getComputedStyle(a.el.querySelector(".woolhat")).display !== "none"),
        pennants: document.querySelector("#scene .pennants")?.textContent.trim() || null,
        confetti: !!document.querySelector("#scene .aftermath"),
      }));

    await go("2026-12-30T21:00");
    assert.deepEqual(await looks(), { party: false, hats: false, woolly: false, pennants: null, confetti: false }, "not yet");

    // In the cold the party hat goes on instead of the woolly one; the scarf stays.
    await go("2026-12-31T13:00", "&weather=0&temp=-5");
    assert.deepEqual(await looks(), { party: true, hats: true, woolly: false, pennants: "2027", confetti: false });
    assert.ok(await page.evaluate(() => farm.animals.every((a) => getComputedStyle(a.el.querySelector(".winter:not(.woolhat)")).display !== "none")), "scarves on");

    // Double-click the barn: he blows the horn, then goes after them.
    await dblclickBarn(page);
    await until(async () => page.evaluate(() => farm.rancher?.state === "toot"), "the horn");
    assert.equal(await page.evaluate(() => farm.rancher.bubble.textContent), "happy 2027!");
    assert.ok(await page.evaluate(() => getComputedStyle(farm.rancher.el.querySelector(".horn")).display !== "none"));
    await until(async () => page.evaluate(() => farm.rancher?.state === "chase"), "the chase after it");

    // Midnight: they look up, a volley goes off, and he comes out to blow it.
    await go("2026-12-31T23:59:51");
    await until(async () => page.evaluate(() => farm.animals.filter((a) => a.state === "look" && a.skyward).length >= 3), "them to look up", 15_000);
    const before = await page.evaluate(() => fireworks.bursts);
    await until(async () => page.evaluate(() => farm.rancher?.state === "toot"), "the rancher at midnight", 25_000);
    assert.ok((await page.evaluate(() => fireworks.bursts)) - before >= 8, "the volley");
    assert.equal(await page.evaluate(() => farm.rancher.bubble.textContent), "happy 2027!");
    await until(async () => page.evaluate(() => farm.rancher === null), "him to go back in", 20_000);
    assert.deepEqual(await looks(), { party: true, hats: true, woolly: false, pennants: "2027", confetti: true }, "the morning after has begun");
    assert.ok(await page.evaluate(() => fireworks.flying > 0 || fireworks.bursts > 12), "the show goes on");

    await go("2027-01-02T09:00");
    assert.deepEqual(await looks(), { party: false, hats: false, woolly: false, pennants: null, confetti: false }, "all put away");
    await page.close();
    assert.deepEqual(errors, []);
  });

  await t.test("Settings turns the holidays off, or shows one whatever the date, and ‹ › go round them", async () => {
    const options = await b.context.newPage();
    const farmPage = await b.context.newPage();
    options.on("pageerror", (e) => errors.push(e.message));
    farmPage.on("pageerror", (e) => errors.push(e.message));
    await options.goto(`chrome-extension://${EXTENSION_ID}/ui/options.html`);
    const looks = () =>
      farmPage.evaluate(() => ({
        party: document.getElementById("animals").classList.contains("party-time"),
        pennants: document.querySelector("#scene .pennants")?.textContent.trim() || null,
        confetti: !!document.querySelector("#scene .aftermath"),
      }));
    const becomes = (want, what) => until(async () => JSON.stringify(await looks()) === JSON.stringify(want), what);
    const shown = () => options.evaluate(() => document.getElementById("holiday-show").value);

    assert.equal(await options.isChecked("#holidays-on"), true, "on unless turned off");
    assert.equal(await shown(), "", "by the calendar");
    const about = () => options.evaluate(() => { const el = document.getElementById("holiday-about"); return el.hidden ? "" : el.textContent; });
    assert.equal(await about(), "", "nothing to describe by the calendar");

    await farmPage.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=2026-12-31T13:00&tz=America/New_York`);
    await becomes({ party: true, pennants: "2027", confetti: false }, "New Year's Eve by the calendar");
    await options.uncheck("#holidays-on");
    await becomes({ party: false, pennants: null, confetti: false }, "the holidays off, on a page already open");
    assert.ok(await options.isHidden("#holiday-show"));
    await options.check("#holidays-on");
    await becomes({ party: true, pennants: "2027", confetti: false }, "back on");

    // In June: › goes through each one, then back to today.
    await farmPage.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=2026-06-10T13:00&tz=America/New_York`);
    await becomes({ party: false, pennants: null, confetti: false }, "nothing in June");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "new-years-eve", "the eve chosen");
    await becomes({ party: true, pennants: "2027", confetti: false }, "the eve in June");
    assert.equal(await farmPage.evaluate(() => document.documentElement.dataset.sky), "day", "the eve at the time it is");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "new-years-eve@23:59:45", "the countdown chosen");
    await until(async () => (await farmPage.evaluate(() => document.documentElement.dataset.sky)) === "night", "the page to jump to midnight");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "new-years-day", "the day chosen");
    await becomes({ party: true, pennants: "2027", confetti: true }, "the morning after, in June");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "groundhog-day", "Groundhog Day chosen");
    await until(async () => (await about()).startsWith("A burrow on the front field."), "what to expect, under the choice");
    await becomes({ party: false, pennants: null, confetti: false }, "no party on Groundhog Day");
    await until(async () => (await farmPage.evaluate(() => document.querySelector("#scene .burrow")?.textContent.replace(/\s+/g, " ").trim())) === "6 MORE WEEKS OF WINTER", "its forecast, out since the morning");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "groundhog-day@forecast", "the forecast chosen");
    await until(async () => (await farmPage.evaluate(() => document.querySelector("#scene .burrow")?.textContent.replace(/\s+/g, " ").trim())) === "GROUNDHOG DAY", "the morning, before it comes out");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "valentines-day", "Valentine's Day chosen");
    await until(async () => farmPage.evaluate(() => !!document.querySelector("#scene .valentine-decor")), "hearts on the barn");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "valentines-day@noon", "the rancher's valentine chosen");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "presidents-day", "Presidents' Day chosen");
    await until(async () => farmPage.evaluate(() => !!document.querySelector("#scene .presidents-decor") && document.querySelectorAll("#scene .stone-face").length === 4), "a sale on at the barn, and the faces on the mountain");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "presidents-day@noon", "the unveiling chosen");
    for (const next of ["lunar-new-years-eve", "lunar-new-years-eve@midnight", "lunar-new-year", "lunar-new-year@parade", "lantern-festival", "lantern-festival@dusk"]) {
      await options.click("#holiday-next");
      await until(async () => (await shown()) === next, next);
    }
    await until(async () => farmPage.evaluate(() => !!document.querySelector("#scene .lunar-decor")), "the barn dressed for it");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "st-patricks-day", "St. Patrick's Day chosen");
    await until(async () => farmPage.evaluate(() => !!document.querySelector("#scene .gold-pot") && !!document.querySelector("#scene .four-leaf") && !document.querySelector("#scene .lunar-decor")), "a pot of gold, and clover in the grass");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "st-patricks-day@dance", "the dance chosen");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "april-fools-day", "April Fools' Day chosen");
    await until(async () => farmPage.evaluate(() => document.querySelectorAll("#scene [data-wrong]").length === 5 && !document.querySelector("#scene .clover")), "five things wrong on the farm");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "april-fools-day@visitors", "the visitors chosen");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "easter", "Easter chosen");
    await until(async () => farmPage.evaluate(() => document.querySelectorAll("#scene [data-egg]").length === 12 && !!document.querySelector("#scene .daffodils") && !document.querySelector("#scene [data-wrong]")), "a dozen eggs, and daffodils");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "easter@rabbit", "the rabbit chosen");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "easter@roll", "the egg roll chosen");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "mothers-day", "Mother's Day chosen");
    await until(async () => farmPage.evaluate(() => !!document.querySelector("#scene .mothers-decor") && document.querySelectorAll("#scene .duck-family .paddle").length === 7 && !document.querySelector("#scene [data-egg], #scene .daffodils")), "a banner, and ducklings");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "mothers-day@portrait", "the portrait chosen");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "memorial-day", "Memorial Day chosen");
    await until(async () => farmPage.evaluate(() => document.querySelectorAll("#scene [data-poppy]").length > 60 && !!document.querySelector("#scene .flagpole") && !document.querySelector("#scene .mothers-decor, #scene [data-flower], .animal.little")), "poppies, and a flagpole");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "memorial-day@noon", "the flag at noon chosen");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "memorial-day@remembrance", "the minute at three chosen");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "fathers-day", "Father's Day chosen");
    await until(async () => farmPage.evaluate(() => !!document.querySelector(".grill") && document.querySelectorAll("#scene [data-fix], .props [data-fix]").length > 6 && !document.querySelector("#scene .poppies, #scene .flagpole")), "a grill, and things to fix");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "fathers-day@cookout", "the cookout chosen");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "independence-day", "Independence Day chosen");
    await until(async () => farmPage.evaluate(() => !!document.querySelector("#scene .firecracker") && document.querySelectorAll("#scene [data-slice]").length === 11 && !document.querySelector(".grill, #scene [data-fix]")), "a firecracker, and melon");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "independence-day@fireworks", "the fireworks chosen");
    await until(async () => farmPage.evaluate(() => july.into > -31 && july.into < 0 && july.muffs), "half a minute before them");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "independence-day@finale", "the finale chosen");
    await until(async () => farmPage.evaluate(() => july.into >= 240 && july.into < 252), "just before it");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "columbus-day", "Columbus Day chosen");
    await until(async () => farmPage.evaluate(() => !!document.querySelector("#props-mid .fleet") && !!document.querySelector(".sea-map") && !document.querySelector("#scene .firecracker, #scene [data-slice]")), "three ships, and a map");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "columbus-day@voyage", "the voyage chosen");
    await until(async () => farmPage.evaluate(() => columbus.into > -26 && columbus.into < 0), "just before it");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "halloween", "Halloween chosen");
    await until(async () => farmPage.evaluate(() => document.querySelectorAll('#scene [data-pumpkin]:not([data-face=""])').length > 3 && !!document.querySelector("#scene .swan") && !document.querySelector(".fleet, .sea-map")), "pumpkins, and a swan of sorts");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "halloween@treats", "dusk chosen");
    await until(async () => farmPage.evaluate(() => halloween.into.treats > -15 && halloween.into.treats < -3), "just before it");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "halloween@scare", "10:31 chosen");
    await until(async () => farmPage.evaluate(() => halloween.into.scare > -11 && halloween.into.scare < 0), "just before that");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "veterans-day", "Veterans Day chosen");
    await until(async () => farmPage.evaluate(() => !!document.querySelector("#scene .flagpole") && !!document.querySelector('#scene [data-mail="box"]') && !!document.querySelector(".veterans-time") && !document.querySelector("#scene .pumpkin")), "a flag, a mailbox and caps");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "veterans-day@eleven", "eleven chosen");
    await until(async () => farmPage.evaluate(() => veterans.into.eleven > -23 && veterans.into.eleven < -8), "just before it");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "veterans-day@campfire", "the campfire chosen");
    await until(async () => farmPage.evaluate(() => veterans.into.fire > -15 && veterans.into.fire < 0), "just before that");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "thanksgiving", "Thanksgiving chosen");
    await until(async () => farmPage.evaluate(() => !!document.querySelector("#scene .harvest") && !!thanksgiving.turkey && !thanksgiving.table && !document.querySelector(".veterans-time, .camp, #scene [data-mail]")), "the harvest, and a turkey");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "thanksgiving@chase", "the chase chosen");
    await until(async () => farmPage.evaluate(() => thanksgiving.duty?.name === "chase"), "him after the turkey", 14_000);
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "thanksgiving@dinner", "dinner chosen");
    await until(async () => farmPage.evaluate(() => thanksgiving.duty?.name === "dinner" && !thanksgiving.duty.seated), "the table being laid", 12_000);
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "thanksgiving@leftovers", "Friday chosen");
    await until(async () => farmPage.evaluate(() => !thanksgiving.duty && thanksgiving.turkey?.pose === "sleep" && !!thanksgiving.table), "it asleep on the table");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "hanukkah", "Hanukkah chosen");
    await until(async () => farmPage.evaluate(() => !!document.querySelector("#scene .menorah") && !!document.querySelector(".hanukkah-time .dreidel.toy") && !document.querySelector(".thanks-time, .feast, .turkey")), "a menorah, and a dreidel");
    for (const [night, many] of [["first", 0], ["fifth", 4], ["eighth", 7]]) {
      await options.click("#holiday-next");
      await until(async () => (await shown()) === `hanukkah@${night}`, `the ${night} night chosen`);
      await until(async () => farmPage.evaluate((many) => hanukkah.now?.day === many && hanukkah.into > -9 && hanukkah.into < 4, many), "just before the lamps are lit", 6000);
    }
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "christmas-tree", "the tree chosen");
    await until(async () => farmPage.evaluate(() => christmas.now?.day === 12 && document.querySelectorAll(".xm-tree .xm-orn").length === 8 && !!document.querySelector("#scene .xm-lights") && !!document.querySelector(".xm-snowman")), "a tree with a few left to hang");
    for (const [moment, name] of [["christmas-tree@lights", "lights"], ["christmas-eve", null], ["christmas-eve@lists", "lists"], ["christmas-eve@sleigh", "sleigh"], ["christmas-eve@midnight", "midnight"], ["christmas-day", null], ["christmas-day@presents", null]]) {
      await options.click("#holiday-next");
      await until(async () => (await shown()) === moment, `${moment} chosen`);
      if (name) await until(async () => farmPage.evaluate((name) => christmas.into(name) > -30 && christmas.into(name) < 4, name), "just before it", 6000);
      else await until(async () => farmPage.evaluate((day) => christmas.now?.day === day && document.querySelectorAll(".xm-tree .xm-orn").length === 24, moment.startsWith("christmas-day") ? 25 : 24), "the tree full");
    }
    await until(async () => farmPage.evaluate(() => document.querySelectorAll(".xm-gift:not(.open)").length === 9), "nine presents");
    assert.equal(await farmPage.evaluate(() => localStorage.getItem("tabstead.christmas")), null, "nothing kept of it");
    await options.click("#holiday-next");
    await until(async () => (await shown()) === "", "round to today");
    assert.equal(await about(), "", "and nothing to describe");
    await becomes({ party: false, pennants: null, confetti: false }, "June again");
    await until(async () => farmPage.evaluate(() => !document.querySelector(".xm-time, .xm-hats, .xm-day, .xm-tree, .xm-gift, .xm-globe, .xm-snowman, .xm-deer, .xm-sleigh, .xm-over-barn, #scene .xm-lights, #scene .xm-wreath, .hanukkah-time, .old-lantern, .dreidel, .ladder, #scene .menorah, #scene .gelt, .thanks-time, .feast, .turkey, .drifting, .invitation, #scene .harvest, .veterans-time, .camp, .pickup, .buddy, #scene [data-mail], .halloween-time, .strawman, .lights-out, .eyes, #scene .pumpkin, #scene .papered, #scene .swan, #scene .bare-post, .fleet, .sea-map, .voyage, .planted, #scene .burrow, #scene .lunar-decor, #scene .valentine-decor, #scene .presidents-decor, #scene .rushmore, #scene .gold-pot, #scene .clover, #scene [data-wrong], #scene [data-egg], #scene .daffodils, #scene .mothers-decor, #scene .duck-family, #scene [data-flower], .animal.little, #scene .poppies, #scene .flagpole, .grill, #scene [data-fix], #scene .firecracker, #scene .landed, #scene [data-slice], .rack, .cord")), "all put away");
    await options.click("#holiday-back");
    await until(async () => (await shown()) === "christmas-day@presents", "‹ goes round the other way");
    await options.selectOption("#holiday-show", "new-years-day");

    // A page opened now shows it too; then it is put back as it was.
    await farmPage.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=2026-06-10T13:00&tz=America/New_York`);
    await becomes({ party: true, pennants: "2027", confetti: true }, "a new page shows the chosen one");
    await options.selectOption("#holiday-show", "");
    await becomes({ party: false, pennants: null, confetti: false }, "put back");
    await farmPage.close();
    await options.close();
    assert.deepEqual(errors, []);
  });

  await t.test("Groundhog Day: they gather, the rancher knocks, it sees its shadow or not, and the sign says so", async () => {
    const page = await b.context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    const go = async (when, extra = "") => {
      await page.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${when}&tz=America/New_York${extra}`);
      await until(async () => page.evaluate(() => globalThis.farm && farm.animals.length >= 4 && farm.animals.every((a) => a.state !== "fall")), "the animals to land");
    };
    const sign = () => page.evaluate(() => document.querySelector("#scene .burrow")?.textContent.replace(/\s+/g, " ").trim() || null);
    const pose = () => page.evaluate(() => document.querySelector(".groundhog-pit .groundhog")?.dataset.pose);

    await go("2027-02-01T12:00");
    assert.equal(await sign(), null, "not the day before");

    // Before dawn it sleeps.
    await go("2027-02-02T05:00");
    assert.equal(await sign(), "GROUNDHOG DAY");
    assert.equal(await pose(), "asleep");
    assert.equal(await page.evaluate(() => document.querySelector(".groundhog-zzz").hidden), false);

    // The rancher can't say yet.
    let barn = await page.evaluate(() => barnAt);
    await dblclickBarn(page);
    await until(async () => page.evaluate(() => farm.rancher?.state === "read"), "him to read");
    assert.deepEqual(await page.evaluate(() => [farm.rancher.bubble.textContent, farm.rancher.el.classList.contains("dressed"), getComputedStyle(farm.rancher.el.querySelector(".scroll")).display]), ["not yet!", true, "inline"]);

    // With the weather off the sky is clear: a shadow, and six more weeks.
    await go("2027-02-02T07:24:25");
    await until(async () => page.evaluate(() => farm.animals.filter((a) => a.state === "watch").length >= 3), "them to gather round", 40_000);
    const round = await page.evaluate(() => farm.animals.filter((a) => a.state === "watch").map((a) => Math.abs(a.x - innerWidth * 0.6)));
    assert.ok(round.every((d) => d < 320), "round the burrow");
    await until(async () => page.evaluate(() => farm.rancher?.state === "wait"), "the rancher at the burrow", 30_000);
    assert.equal(await page.evaluate(() => farm.rancher.el.classList.contains("dressed")), true, "in his top hat");
    await until(async () => page.evaluate(() => farm.rancher?.state === "knock"), "a knock", 40_000);
    await until(async () => (await pose()) === "up", "it to come up", 10_000);
    assert.equal(await page.evaluate(() => document.querySelector(".groundhog-shadow").hidden), false, "its shadow");
    await until(async () => (await pose()) === "in", "it to dive back in", 10_000);
    await until(async () => page.evaluate(() => farm.rancher?.state === "read"), "the forecast", 10_000);
    assert.equal(await page.evaluate(() => farm.rancher.bubble.textContent), "six more weeks of winter!");
    assert.ok(await page.evaluate(() => farm.animals.some((a) => a.state === "droop")), "they droop");
    assert.equal(await sign(), "6 MORE WEEKS OF WINTER");
    await until(async () => page.evaluate(() => !farm.gathering && farm.animals.every((a) => a.state !== "watch")), "them to go about their day", 15_000);
    await until(async () => page.evaluate(() => farm.rancher === null), "him to go back in", 20_000);

    // Under cloud it climbs out, and it is an early spring.
    await go("2027-02-02T07:24:50", "&weather=3");
    await until(async () => (await pose()) === "climb", "it to climb out", 30_000);
    assert.equal(await page.evaluate(() => document.querySelector(".groundhog-shadow").hidden), true, "no shadow under cloud");
    await until(async () => page.evaluate(() => farm.animals.some((a) => a.says !== undefined || a.state === "fall")), "a cheer", 10_000);
    assert.equal(await sign(), "EARLY SPRING!");
    assert.equal(await page.evaluate(() => document.querySelector(".groundhog.walker").hidden), false, "out and about");
    barn = await page.evaluate(() => barnAt);
    await dblclickBarn(page);
    await until(async () => page.evaluate(() => farm.rancher?.state === "read"), "him to read it again", 20_000);
    assert.equal(await page.evaluate(() => farm.rancher.bubble.textContent), "an early spring!");
    await until(async () => page.evaluate(() => farm.rancher?.state === "chase"), "the chase after it", 10_000);
    await until(async () => page.evaluate(() => document.querySelector(".groundhog.walker").hidden), "it to hide from him", 10_000);

    await go("2027-02-03T08:00");
    assert.equal(await sign(), null, "all put away");
    assert.equal(await page.evaluate(() => document.querySelector(".groundhog-pit")), null);
    await page.close();
    assert.deepEqual(errors, []);
  });

  await t.test("Lunar New Year: lanterns and 福 on the barn, firecrackers at midnight, a parade, and sky lanterns on the 15th", async () => {
    const page = await b.context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    const go = async (when, extra = "") => {
      await page.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${when}&tz=America/New_York${extra}`);
      await until(async () => page.evaluate(() => globalThis.farm && farm.animals.length >= 4 && farm.animals.every((a) => a.state !== "fall")), "the animals to land");
    };
    const looks = () =>
      page.evaluate(() => ({
        decor: !!document.querySelector("#scene .lunar-decor"),
        fu: document.querySelector("#scene .lunar-decor text")?.textContent || null,
        lit: document.querySelectorAll("#scene .lunar-decor .lantern.lit").length,
        honour: document.getElementById("animals").dataset.honour,
        paper: !!document.querySelector("#scene .red-paper"),
        fence: document.querySelectorAll("#scene .lantern").length - document.querySelectorAll("#scene .lunar-decor .lantern").length,
      }));

    await go("2027-02-04T12:00");
    assert.deepEqual(await looks(), { decor: false, fu: null, lit: 0, honour: "", paper: false, fence: 0 }, "not yet");

    // The Eve: dressed by day; at midnight, firecrackers and fireworks.
    await go("2027-02-05T13:00");
    assert.deepEqual(await looks(), { decor: true, fu: "福", lit: 0, honour: "goat sheep", paper: false, fence: 0 });
    await go("2027-02-05T23:59:52");
    assert.equal((await looks()).lit, 4, "the lanterns lit at night");
    await until(async () => page.evaluate(() => farm.rancher?.state === "crackers"), "the firecrackers", 25_000);
    assert.equal(await page.evaluate(() => farm.rancher.bubble.textContent), "happy new year!");
    assert.equal(await page.evaluate(() => getComputedStyle(farm.rancher.el.querySelector(".crackers")).display), "inline");
    await until(async () => page.evaluate(() => fireworks.bursts >= 8), "red and gold fireworks", 10_000);
    await until(async () => (await looks()).paper, "red paper in the grass after", 25_000);

    // New Year's Day: the parade, with the year's animal in front.
    await go("2027-02-06T10:09:50");
    await until(async () => page.evaluate(() => farm.rancher?.state === "lead"), "the parade", 40_000);
    assert.deepEqual(await page.evaluate(() => [farm.rancher.el.classList.contains("carrying"), farm.rancher.el.querySelector(".pole .sign").textContent]), [true, "🐐"]);
    await until(async () => page.evaluate(() => farm.animals.filter((a) => a.slot && a.state === "hurry").length >= 3), "them to fall in", 15_000);
    await until(async () => page.evaluate(() => farm.animals.some((a) => ["goat", "sheep"].includes(a.kind) && a.slot && farm.gathering.slots[0].who === a)), "the year's animal in front", 15_000);
    await until(async () => page.evaluate(() => farm.rancher?.state === "hail"), "the end of the parade", 45_000);
    assert.equal(await page.evaluate(() => farm.rancher.bubble.textContent), "year of the goat!");
    await until(async () => page.evaluate(() => !farm.gathering), "them to go about their day", 10_000);

    // Any day of it, double-click the barn: firecrackers, then after them.
    await go("2027-02-09T15:00");
    await dblclickBarn(page);
    await until(async () => page.evaluate(() => farm.rancher?.state === "crackers"), "the firecrackers", 20_000);
    await until(async () => page.evaluate(() => farm.rancher?.state === "chase"), "the chase after", 10_000);

    // The Lantern Festival: lanterns on the fence, and at dusk sky lanterns.
    await go("2027-02-20T17:37:40");
    assert.ok((await looks()).fence >= 4, "lanterns on the fence");
    await until(async () => page.evaluate(() => document.querySelectorAll(".sky-lantern").length >= 2), "sky lanterns", 40_000);

    await go("2027-02-21T12:00");
    assert.deepEqual(await looks(), { decor: false, fu: null, lit: 0, honour: "", paper: false, fence: 0 }, "all put away");
    await page.close();
    assert.deepEqual(errors, []);
  });

  await t.test("Valentine's Day: bows and hearts, animals that meet nuzzle, sweethearts walk together, two ducks, and the scarecrow's flower", async () => {
    const page = await b.context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    const go = async (when, on = page) => {
      await on.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${when}&tz=America/New_York`);
      await until(async () => on.evaluate(() => globalThis.farm && farm.animals.length >= 4 && farm.animals.every((a) => a.state !== "fall")), "the animals to land");
    };
    const looks = (on = page) =>
      on.evaluate(() => ({
        dressed: document.getElementById("animals").classList.contains("valentine-time"),
        barn: !!document.querySelector("#scene .valentine-decor"),
        ducks: !!document.querySelector("#scene .duck-pair"),
        rose: !!document.querySelector("#scene .scarecrow-rose"),
      }));
    // Two on the front field, the left one walking up to the other (or, sweethearts, going to find it).
    // try: which pair of them, as now and then two just pass each other.
    const meet = (sweet, attempt = 0) =>
      page.evaluate(([sweet, attempt]) => {
        const ground = farm.animals.filter((x) => x.grown >= 1 && x.state !== "held");
        const a = ground[attempt % ground.length];
        const b = ground[(attempt + 1 + Math.floor(attempt / ground.length)) % ground.length];
        for (const x of farm.animals) x.sweet = null;
        if (sweet) [a.sweet, b.sweet] = [b, a];
        const set = (x, at, dir, state, seconds) => {
          // Down on the front field, wherever it was.
          Object.assign(x, { plane: 2, x: at, dir, state, loveAt: 0, until: x.clock + seconds, perch: null, onGround: true, vx: 0, vy: 0 });
          x.el.dataset.dir = dir > 0 ? "right" : "left";
          x.el.dataset.state = state;
        };
        set(a, 300, 1, sweet ? "seek" : "walk", 14);
        set(b, sweet ? 760 : 420, -1, sweet ? "graze" : "walk", 20);
        return [a.id, b.id];
      }, [sweet, attempt]);
    const states = (ids) => page.evaluate((ids) => ids.map((id) => farm.animals.find((a) => a.id === id)?.state), ids);

    await go("2027-02-13T12:00");
    assert.deepEqual(await looks(), { dressed: false, barn: false, ducks: false, rose: false }, "not yet");

    await go("2027-02-14T10:30");
    assert.deepEqual(await looks(), { dressed: true, barn: true, ducks: true, rose: false }, "bows, hearts on the barn and a second duck");
    assert.equal(await page.evaluate(() => getComputedStyle(farm.animals[0].el.querySelector(".valentine")).display), "inline");
    assert.ok(!(await page.evaluate(() => !!document.querySelector("#scene .lunar-decor"))), "the 9th day of Lunar New Year leaves the barn to Valentine's Day");
    await until(async () => page.evaluate(() => farm.animals.filter((a) => a.sweet?.sweet === a).length >= 2), "sweethearts");

    // Two that meet nuzzle under a heart, then go on their way.
    let ids;
    for (let attempt = 0; ; attempt++) {
      ids = await meet(false, attempt);
      const met = await until(async () => (await states(ids)).every((s) => s === "nuzzle"), "a nuzzle", 4000).then(() => true, () => false);
      if (met) break;
      assert.ok(attempt < 7, "a nuzzle, of eight pairs that met");
    }
    await until(async () => page.evaluate(() => document.querySelectorAll(".love").length >= 1), "a heart", 5000);
    await until(async () => (await states(ids)).every((s) => s === "walk"), "on their way", 10_000);

    // A sweetheart goes looking for the other; they nuzzle, and walk off together.
    ids = await meet(true);
    await until(async () => (await states(ids)).every((s) => s === "nuzzle"), "sweethearts meeting", 20_000);
    await until(async () => page.evaluate(() => !!document.querySelector(".love.big")), "a big heart", 5000);
    await until(async () => (await states(ids)).every((s) => s === "pair"), "off together", 10_000);

    // At noon the rancher takes the scarecrow a flower, and it keeps it.
    await go("2027-02-14T11:59:50");
    await until(async () => page.evaluate(() => farm.rancher?.state === "offer"), "the rancher's valentine", 45_000);
    assert.deepEqual(await page.evaluate(() => [farm.rancher.bubble.textContent, farm.rancher.el.classList.contains("courting")]), ["be mine?", true]);
    await until(async () => page.evaluate(() => !!document.querySelector(".love.big")), "a heart over them", 5000);
    await until(async () => (await looks()).rose, "the scarecrow holding it", 10_000);

    // Double-click the barn: the flower, then after the animals.
    await go("2027-02-14T15:00");
    assert.ok((await looks()).rose, "still holding it in the afternoon");
    await dblclickBarn(page);
    await until(async () => page.evaluate(() => farm.rancher?.state === "offer"), "the flower", 45_000);
    await until(async () => page.evaluate(() => farm.rancher?.state === "chase"), "the chase after", 10_000);

    // With nothing moving: two pairs face to face under a still heart.
    const still = await b.context.newPage();
    still.on("pageerror", (e) => errors.push(e.message));
    await still.emulateMedia({ reducedMotion: "reduce" });
    await go("2027-02-14T20:30", still);
    await until(async () => still.evaluate(() => document.querySelectorAll(".love.held").length === 2 && farm.animals.filter((a) => a.state === "nuzzle").length === 4), "two pairs, still");
    await still.close();

    await go("2027-02-15T09:00");
    assert.deepEqual(await looks(), { dressed: false, barn: false, ducks: false, rose: false }, "all put away");
    assert.equal(await page.evaluate(() => farm.animals.filter((a) => a.sweet).length), 0, "no sweethearts");
    await page.close();
    assert.deepEqual(errors, []);
  });

  await t.test("Presidents' Day: hats and wigs, a sale at the barn, and at noon the cloth comes off the animals' mountain", async () => {
    const page = await b.context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    const go = async (when, on = page) => {
      await on.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${when}&tz=America/New_York`);
      await until(async () => on.evaluate(() => globalThis.farm && farm.animals.length >= 4 && farm.animals.every((a) => a.state !== "fall")), "the animals to land");
    };
    const looks = (on = page) =>
      on.evaluate(() => ({
        dressed: document.getElementById("animals").classList.contains("presidents-time"),
        barn: !!document.querySelector("#scene .presidents-decor"),
        bunting: !!document.querySelector("#scene .bunting"),
        sale: document.querySelectorAll("#scene .sale-sign, #scene .price-tag").length,
        mountain: !!document.querySelector("#scene .rushmore"),
        cloth: !!document.querySelector("#scene .unveil-cloth"),
        faces: [...document.querySelectorAll("#scene .stone-face")].map((f) => f.classList[1]),
      }));
    const none = { dressed: false, barn: false, bunting: false, sale: 0, mountain: false, cloth: false, faces: [] };

    await go("2027-02-14T12:00");
    assert.deepEqual(await looks(), none, "not yet");

    // The morning: hats on, a sale on, and the mountain under its cloth.
    await go("2027-02-15T10:30");
    assert.deepEqual(await looks(), { dressed: true, barn: true, bunting: true, sale: 3, mountain: true, cloth: true, faces: [] });
    assert.ok(!(await page.evaluate(() => !!document.querySelector("#scene .lunar-decor"))), "the 10th day of Lunar New Year leaves the barn to Presidents' Day");
    const hats = await page.evaluate(() => {
      farm.bring("goat");
      return farm.animals.map((a) => ({ kind: a.kind, hat: a.el.querySelector(".president").classList[1], shown: getComputedStyle(a.el.querySelector(".president")).display }));
    });
    assert.ok(hats.every((h) => ["stovepipe", "tricorn", "wig"].includes(h.hat) && h.shown === "inline"), "a hat or a wig on every one");
    assert.ok(hats.filter((h) => h.kind === "goat").every((h) => h.hat === "stovepipe"), "the goat in the stovepipe");

    // Noon: the rancher comes out to watch, the cloth drops, he claps and they look up.
    await go("2027-02-15T11:59:30");
    await until(async () => page.evaluate(() => farm.rancher?.state === "watch" && farm.rancher.el.classList.contains("dressed")), "the rancher watching, in his hat", 30_000);
    await until(async () => page.evaluate(() => !!document.querySelector("#scene .unveil-cloth.drop")), "the cloth falling", 15_000);
    const kinds = await page.evaluate(() => farm.kinds()); // who is carved is settled as it falls
    await until(async () => page.evaluate(() => farm.rancher?.state === "clap"), "him clapping", 5000);
    assert.equal(await page.evaluate(() => farm.rancher.bubble.textContent), "ta-da!");
    assert.ok(await page.evaluate(() => farm.animals.some((a) => a.state === "look")), "the animals looking up");
    await until(async () => !(await looks()).cloth, "the cloth gone", 5000);
    const { faces } = await looks();
    assert.equal(faces.length, 4);
    assert.ok(faces.filter((k) => kinds.includes(k)).length >= Math.min(4, new Set(kinds).size), `the farm's own on the mountain: ${faces} of ${kinds}`);
    await until(async () => page.evaluate(() => !farm.rancher), "him back in", 45_000);

    // Double-click the barn: he salutes the mountain, then after the animals.
    await go("2027-02-15T15:00");
    assert.equal((await looks()).faces.length, 4, "the faces there all afternoon");
    await dblclickBarn(page);
    await until(async () => page.evaluate(() => farm.rancher?.state === "salute"), "a salute", 15_000);
    assert.equal(await page.evaluate(() => farm.rancher.bubble.textContent), "magnificent!");
    await until(async () => page.evaluate(() => farm.rancher?.state === "chase"), "the chase after", 10_000);

    // With nothing moving: no cloth, no rancher, just the mountain and the hats.
    const still = await b.context.newPage();
    still.on("pageerror", (e) => errors.push(e.message));
    await still.emulateMedia({ reducedMotion: "reduce" });
    await go("2027-02-15T09:00", still);
    const quiet = await looks(still);
    assert.deepEqual([quiet.dressed, quiet.cloth, quiet.faces.length], [true, false, 4]);
    await still.close();

    await go("2027-02-16T09:00");
    assert.deepEqual(await looks(), none, "all put away");
    await page.close();
    assert.deepEqual(errors, []);
  });

  await t.test("St. Patrick's Day: green on all but one, who is pinched for it until noon, gold nobody gets, a four-leaf clover, and a dance", async () => {
    const page = await b.context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    const go = async (when, on = page, more = "") => {
      await on.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${when}&tz=America/New_York${more}`);
      await until(async () => on.evaluate(() => globalThis.farm && farm.animals.length >= 4 && farm.animals.every((a) => a.state !== "fall")), "the animals to land");
    };
    const looks = (on = page) =>
      on.evaluate(() => {
        const seen = (el, what) => getComputedStyle(el.querySelector(what)).display === "inline";
        return {
          dressed: document.getElementById("animals").classList.contains("lucky-time"),
          pots: document.querySelectorAll("#scene .gold-pot").length,
          rainbows: document.querySelectorAll("#scene .rainbow").length,
          clover: document.querySelectorAll("#scene .clover").length,
          fourLeaf: document.querySelectorAll("#scene .four-leaf").length,
          inGreen: farm.animals.filter((a) => seen(a.el, ".lucky")).length,
          huge: farm.animals.filter((a) => seen(a.el, ".hugehat")).length,
          of: farm.animals.length,
        };
      });
    const click = (x, y) => page.evaluate(([x, y]) => void document.getElementById("scene").dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: x, clientY: y })), [x, y]);
    const potX = () => page.evaluate(() => { const b = document.querySelector("#scene .gold-pot.coming")?.getBoundingClientRect(); return b ? [b.x + b.width / 2, b.y + b.height / 2] : null; });

    await go("2027-03-16T12:00");
    const before = await looks();
    assert.deepEqual({ ...before, of: 0 }, { dressed: false, pots: 0, rainbows: 0, clover: 0, fourLeaf: 0, inGreen: 0, huge: 0, of: 0 }, "not yet");

    // The morning: everyone in green but one.
    await go("2027-03-17T11:59:15");
    await until(async () => (await looks()).pots === 1, "the pot of gold", 20_000);
    const morning = await looks();
    assert.deepEqual([morning.dressed, morning.rainbows, morning.clover, morning.fourLeaf, morning.huge], [true, 1, 3, 1, 0]);
    assert.equal(morning.inGreen, morning.of - 1, "one has forgotten");

    // Another walks up to it, and pinches it.
    await page.evaluate(() => {
      const other = farm.animals.find((a) => a !== farm.odd);
      for (const [a, x] of [[farm.odd, 640], [other, 585]]) {
        Object.assign(a, { plane: 2, x, perch: null, onGround: true, vx: 0, vy: 0, dir: 1, until: a.clock + 15, soreUntil: 0, pinchedAt: -1e9, state: "walk" });
        a.el.dataset.state = "walk";
      }
    });
    await until(async () => page.evaluate(() => farm.animals.some((a) => a.state === "pinch" && a.bubble.textContent === "pinch!")), "a pinch", 5000);
    await until(async () => page.evaluate(() => farm.odd.bubble.textContent === "ow!"), "an ow", 5000);

    // Nobody gets the gold: a click on it and it is off, to turn up somewhere else.
    const spot = await until(potX, "a pot to click", 25_000);
    const under = ([x, y]) => page.evaluate(([x, y]) => [...document.querySelectorAll(".card")].some((el) => { const c = el.getBoundingClientRect(); return x > c.left && x < c.right && y > c.top && y < c.bottom; }), [x, y]);
    assert.ok(!(await under(spot)), "not behind a workspace card");
    await click(...spot);
    await until(async () => (await looks()).pots === 0, "the pot gone", 5000);
    assert.equal((await looks()).rainbows, 0, "and its rainbow with it");
    const other = await until(potX, "it to come back", 25_000);
    assert.ok(Math.abs(other[0] - spot[0]) > 20, "somewhere else");

    // Noon: the one who forgot turns up in the biggest hat of all.
    await until(async () => (await looks()).huge === 1, "the big hat", 60_000);
    const noon = await looks();
    assert.equal(noon.inGreen, noon.of - 1, "worn instead of the rest");
    assert.ok(await page.evaluate(() => ["ta-da!", ""].includes(farm.odd.bubble.textContent) || farm.odd.state !== "fall"));

    // The four-leaf clover.
    const leaf = await page.evaluate(() => { const m = document.querySelector("#scene .four-leaf").getCTM(); return [m.e, m.f]; });
    await click(...leaf);
    assert.ok(await page.evaluate(() => !!document.querySelector("#scene .four-leaf.found")), "found");
    await until(async () => page.evaluate(() => farm.animals.some((a) => a.bubble.textContent === "lucky!")), "them to cheer", 5000);

    // 3:17: they line up, the rancher plays, they dance and bow.
    await go("2027-03-17T15:16:42");
    await until(async () => page.evaluate(() => farm.rancher?.state === "fiddle" && farm.animals.filter((a) => a.state === "dance").length >= 3), "the dance", 45_000);
    const steps = await page.evaluate(() => {
      const a = farm.animals.find((x) => x.state === "dance");
      const moves = (what) => getComputedStyle(a.el.querySelector(what)).animationName;
      const row = farm.animals.filter((x) => x.state === "dance");
      return { legs: [moves(".l1"), moves(".l2")], body: moves(".whole"), dirs: new Set(row.map((x) => x.dir)).size, field: new Set(row.map((x) => x.plane)).size };
    });
    assert.deepEqual(steps, { legs: ["jig-tap", "jig-kick"], body: "none", dirs: 1, field: 1 }, "hooves going, bodies still, all in a row and facing the same way");
    await until(async () => page.evaluate(() => !!document.querySelector("#animals .note")), "notes from the fiddle", 5000);
    await page.evaluate(() => (farm.rancher.until = farm.rancher.clock + 0.5)); // the end of the tune
    await until(async () => page.evaluate(() => farm.rancher?.state === "bow" && farm.animals.some((a) => a.state === "bow")), "a bow", 5000);
    await until(async () => page.evaluate(() => !farm.gathering && farm.animals.every((a) => a.state !== "dance")), "them to go about their day", 10_000);

    // Double-click the barn: he goes for the gold and gets a handful of clover.
    await go("2027-03-17T16:30");
    await dblclickBarn(page);
    await until(async () => page.evaluate(() => farm.rancher?.state === "dive"), "him to dive for it", 20_000);
    await until(async () => page.evaluate(() => farm.rancher?.state === "handful"), "him to get up", 8000);
    assert.deepEqual(await page.evaluate(() => [farm.rancher.bubble.textContent, getComputedStyle(farm.rancher.el.querySelector(".handful")).display, document.querySelectorAll("#scene .gold-pot").length]), ["every time…", "inline", 0]);
    await until(async () => page.evaluate(() => farm.rancher?.state === "chase"), "the chase after", 8000);

    // Real rain makes it a double rainbow; at night there is only the pot.
    await go("2027-03-17T13:00", page, "&weather=63&temp=9");
    const bands = () => page.evaluate(() => document.querySelectorAll("#scene .rainbow path").length);
    await until(async () => (await bands()) === 12, "a double rainbow", 20_000);
    await go("2027-03-17T22:00");
    await until(async () => (await looks()).pots === 1, "the pot after dark", 20_000);
    assert.equal((await looks()).rainbows, 0, "no rainbow at night");

    // With nothing moving: everyone in green, the pot staying put.
    const still = await b.context.newPage();
    still.on("pageerror", (e) => errors.push(e.message));
    await still.emulateMedia({ reducedMotion: "reduce" });
    await go("2027-03-17T10:00", still);
    await until(async () => (await looks(still)).pots === 1, "the pot", 5000);
    const quiet = await looks(still);
    assert.deepEqual([quiet.rainbows, quiet.huge, quiet.inGreen], [1, 1, quiet.of - 1]);
    assert.equal(await still.evaluate(() => getComputedStyle(document.querySelector("#scene .rainbow")).animationName), "none");
    await still.close();
    await page.close();
    assert.deepEqual(errors, []);
  });

  await t.test("Easter: the rabbit hides a dozen eggs, each hatches a chick, their mother fetches them, the rancher is a rabbit, and the eggs are rolled", async () => {
    const page = await b.context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    const go = async (when, on = page, more = "", settled = true) => {
      await on.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${when}&tz=America/New_York${more}`);
      if (settled) await until(async () => on.evaluate(() => globalThis.farm && farm.animals.length >= 4 && farm.animals.every((a) => a.state !== "fall")), "the animals to land");
    };
    const eggs = (on = page) => on.evaluate(() => [...document.querySelectorAll("#scene [data-egg]")].map((el) => el.dataset.egg).sort());
    const worn = (on = page) =>
      on.evaluate(() => {
        const seen = (el, what) => getComputedStyle(el.querySelector(what)).display === "inline";
        const count = (what) => farm.animals.filter((a) => seen(a.el, what)).length;
        return { spring: count(".easter"), woolly: count(".woolhat"), straw: count(".fools-hat"), of: farm.animals.length };
      });
    // A click in the middle of one, as the page would get it.
    const click = (key, on = page) =>
      on.evaluate((key) => {
        const box = document.querySelector(`#scene [data-egg="${key}"]`).getBoundingClientRect();
        document.getElementById("scene").dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 }));
        return [...document.querySelectorAll(".put-right")].at(-1)?.textContent;
      }, key);
    const chicks = (on = page) => on.evaluate(() => document.querySelectorAll(".chick:not([hidden])").length);

    // Saturday evening: there are none, until it has been.
    await go("2027-03-27T12:00");
    await page.evaluate(() => localStorage.removeItem("tabstead.easter"));
    assert.deepEqual(await eggs(), []);
    assert.equal((await worn()).spring, 0, "not yet");
    const comes = await page.evaluate(async () => {
      const { rabbitComes, wallClock } = await import("../lib/holidays.js");
      const t = wallClock(new Date(rabbitComes(2027, "America/New_York") - 1500), "America/New_York");
      return [t.hour, t.minute, t.second].map((n) => String(n).padStart(2, "0")).join(":");
    });
    await go(`2027-03-27T${comes}`, page, "", false);
    await until(async () => page.evaluate(() => !!document.querySelector(".rabbit")), "the rabbit", 8000);
    await until(async () => page.evaluate(() => document.querySelector(".rabbit")?.dataset.pose === "freeze"), "it to be caught in the act", 25_000);
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector(".rabbit .hidden-egg")).display), "inline", "an egg behind its back");
    assert.equal((await eggs()).length, 1, "the first is hidden");
    await until(async () => (await eggs()).length === 3 && (await page.evaluate(() => !document.querySelector(".rabbit, .tossed-egg"))), "three hidden, and it gone", 30_000);
    assert.equal(await click((await eggs())[0]), "not till tomorrow!");
    assert.equal((await eggs()).length, 3);
    await go("2027-03-27T23:00");
    await until(async () => (await eggs()).length === 12, "all twelve by night");

    // Sunday. In the cold the ears and bonnets go on instead of the woolly hats.
    await go("2027-03-28T09:00", page, "&weather=0&temp=-5");
    const dressed = await worn();
    assert.deepEqual([dressed.spring, dressed.woolly], [dressed.of, 0]);
    assert.equal(await page.evaluate(() => document.querySelectorAll("#bar [data-egg], #grid [data-egg], #weather [data-egg]").length), 0, "only on the farm");

    // Each hatches a chick; a new tab carries on.
    await go("2027-03-28T10:00");
    await until(async () => (await eggs()).length === 12, "a dozen eggs");
    const dozen = await eggs();
    assert.equal(await click(dozen[0]), "1 of 12");
    assert.equal(await click(dozen[1]), "2 of 12");
    await until(async () => (await chicks()) === 2 && (await eggs()).length === 10, "two chicks out", 4000);
    await until(async () => page.evaluate(() => [...document.querySelectorAll(".chick .says")].some((el) => el.textContent === "peep!")), "a peep", 4000);
    await go("2027-03-28T10:05");
    await until(async () => (await eggs()).join() === dozen.slice(2).join() && (await chicks()) === 2, "the ten that are left, and two chicks");
    for (const key of dozen.slice(2, 11)) await click(key);
    assert.equal(await click(dozen[11]), "all twelve!");
    await until(async () => (await chicks()) === 12, "all of them out", 5000);
    await until(async () => page.evaluate(() => document.querySelector(".hen .says")?.textContent === "cluck cluck!"), "their mother", 20_000);
    await until(async () => page.evaluate(() => document.querySelector(".hen .says")?.textContent === "all twelve!"), "her to have counted them", 30_000);
    await until(async () => page.evaluate(() => !document.querySelector(".hen, .chick")), "them all to be in the barn", 30_000);

    // Double-click the barn: a rabbit, he thinks. The real one has a look.
    await go("2027-03-28T10:10");
    await until(async () => (await eggs()).length === 12, "a new round");
    await dblclickBarn(page);
    await until(async () => page.evaluate(() => farm.rancher?.state === "bunny"), "the rancher as a rabbit", 10_000);
    assert.equal(await page.evaluate(() => getComputedStyle(farm.rancher.el.querySelector(".suit")).display), "inline");
    await until(async () => page.evaluate(() => document.querySelector(".rabbit.visiting .says")?.textContent === "…"), "the look it gives him", 6000);
    await until(async () => page.evaluate(() => !document.querySelector(".rabbit") && farm.rancher?.state === "chase"), "it to leave, and him to go after them", 10_000);

    // 3:28: the egg roll.
    await go("2027-03-28T15:27:32", page, "", false);
    await until(async () => page.evaluate(() => farm?.rancher?.state === "marks" && farm.animals.filter((a) => a.state === "watch" && a.plane === 0).length >= 3), "them on their marks", 40_000);
    await until(async () => page.evaluate(() => farm.animals.filter((a) => a.state === "roll").length >= 3), "the start", 30_000);
    assert.ok(await page.evaluate(() => farm.animals.filter((a) => a.state === "roll").every((a) => getComputedStyle(a.el.querySelector(".rolled-egg")).display === "inline")), "an egg each");
    assert.ok(await page.evaluate(() => farm.animals.filter((a) => a.state === "roll").every((a) => getComputedStyle(a.el).pointerEvents === "none")), "clicks go through them to the cards");
    await until(async () => page.evaluate(() => document.querySelectorAll(".animal.champ").length === 1), "a winner", 20_000);
    assert.ok(await page.evaluate(() => { const a = farm.animals.find((a) => a.el.classList.contains("champ")); return a.plane === 2 && getComputedStyle(a.el.querySelector(".rosette")).display === "inline"; }), "on the nearest field, with a rosette");
    await until(async () => page.evaluate(() => farm.rancher === null && !farm.gathering && farm.animals.every((a) => a.state !== "roll")), "it all to be over", 25_000);

    // April 1st, 2029: the hats are Easter's, the moustaches and the five things April's.
    await page.evaluate(() => { localStorage.removeItem("tabstead.easter"); localStorage.removeItem("tabstead.fools"); });
    await go("2029-04-01T10:00");
    await until(async () => (await eggs()).length === 12 && (await page.evaluate(() => document.querySelectorAll("#scene [data-wrong]").length)) === 5, "eggs, and five things wrong");
    const both = await worn();
    assert.deepEqual([both.spring, both.straw], [both.of, 0]);
    assert.equal(await page.evaluate(() => farm.animals.filter((a) => getComputedStyle(a.el.querySelector(".fools")).display === "inline").length), both.of, "moustaches too");
    assert.equal(await click((await eggs())[0]), "1 of 12");
    assert.equal(await page.evaluate(() => document.querySelectorAll("#scene [data-wrong]").length), 5, "one click finds one thing");

    // With nothing moving: eggs, and chicks that stand still.
    const still = await b.context.newPage();
    still.on("pageerror", (e) => errors.push(e.message));
    await still.emulateMedia({ reducedMotion: "reduce" });
    await go("2027-03-28T15:27:50", still);
    await still.evaluate(() => localStorage.removeItem("tabstead.easter"));
    await until(async () => (await eggs(still)).length === 12, "a dozen eggs");
    assert.equal(await click((await eggs(still))[0], still), "1 of 12");
    assert.deepEqual([await chicks(still), (await eggs(still)).length], [1, 11]);
    await still.waitForTimeout(1200);
    assert.equal(await still.evaluate(() => farm.rancher || farm.gathering || document.querySelector(".rabbit, .hen")), null, "no egg roll");
    await still.evaluate(() => localStorage.removeItem("tabstead.easter"));
    await still.close();
    await page.close();
    assert.deepEqual(errors, []);
  });

  await t.test("Mother's Day: little ones follow their mothers and fetch flowers for crowns, the rancher's mother takes him home, and the family portrait hangs on the barn", async () => {
    const page = await b.context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    const go = async (when, on = page, more = "", settled = true) => {
      await on.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${when}&tz=America/New_York${more}`);
      if (settled) await until(async () => on.evaluate(() => globalThis.farm && farm.animals.length >= 4 && farm.animals.every((a) => a.state !== "fall")), "the animals to land");
    };
    const young = (on = page) => on.evaluate(() => document.querySelectorAll(".animal.little").length);
    const kept = (on = page) => on.evaluate(() => JSON.parse(localStorage.getItem("tabstead.mothers")));
    const flowers = (on = page) => on.evaluate(() => [...document.querySelectorAll("#scene [data-flower]")].map((el) => el.dataset.flower));
    const click = (key, on = page) =>
      on.evaluate((key) => {
        const box = document.querySelector(`#scene [data-flower="${key}"]`).getBoundingClientRect();
        document.getElementById("scene").dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 }));
      }, key);
    // Of the crowns on show: how many flowers in each, and whether a hat is on too.
    const worn = (on = page) =>
      on.evaluate(() => {
        const on = (el) => getComputedStyle(el).display === "inline";
        return farm.animals.filter((a) => on(a.el.querySelector(".crown"))).map((a) => ({ flowers: [...a.el.querySelectorAll(".crown .fl")].filter(on).length, hat: [...a.el.querySelectorAll(".woolhat, .on-head")].some(on) }));
      });

    // Not the day before.
    await go("2027-05-08T12:00");
    await page.evaluate(() => localStorage.removeItem("tabstead.mothers"));
    assert.deepEqual([await young(), (await flowers()).length, await page.evaluate(() => !!document.querySelector("#scene .mothers-decor"))], [0, 0, false]);

    // Families: never a bull's, no more animals for it, and clicks go through them.
    await go("2027-05-09T11:00", page, "&weather=0&temp=-5");
    await until(async () => (await young()) >= 5, "the little ones");
    assert.ok(await page.evaluate(() => {
      const little = [...document.querySelectorAll(".animal.little")];
      return little.every((el) => !el.classList.contains("bull") && getComputedStyle(el).pointerEvents === "none" && !farm.animals.some((a) => a.el === el) && farm.animals.some((a) => el.classList.contains(a.kind)));
    }), "each of a kind that is there");
    assert.equal(await page.evaluate(() => document.querySelectorAll("#scene .duck-family .paddle").length), 7, "the duck and six ducklings");

    // One flower is fetched; then enough for a crown, which replaces a woolly hat.
    const key = (await flowers())[0];
    await click(key);
    assert.ok(await page.evaluate((key) => !!document.querySelector(`#scene [data-flower="${key}"] .wanted`), key), "it wiggles");
    await until(async () => page.evaluate(() => [...document.querySelectorAll(".little.carrying")].some((el) => getComputedStyle(el.querySelector(".posy")).display === "inline")), "it to be picked", 20_000);
    assert.ok(!(await flowers()).includes(key), "gone from the field");
    await until(async () => (await worn()).some((w) => w.flowers === 1), "it to be in a crown", 25_000);
    for (const other of (await flowers()).slice(0, 17)) await click(other);
    await until(async () => (await kept()).crowns.some((c) => c.length >= 5), "a whole crown", 60_000);
    await until(async () => (await page.evaluate(() => document.querySelectorAll(".wanted, .carrying").length)) === 0, "all of them fetched", 60_000);
    assert.ok((await worn()).every((w) => !w.hat));
    // A new tab carries on.
    const before = await kept();
    assert.equal(before.picked.length, 18);
    await go("2027-05-09T11:05");
    await until(async () => (await worn()).length === before.crowns.filter((c) => c.length).length, "the crowns again", 20_000);
    assert.deepEqual((await worn()).map((w) => w.flowers).sort(), before.crowns.filter((c) => c.length).map((c) => c.length).sort());
    assert.ok(!(await flowers()).some((k) => before.picked.includes(k)));

    // Double-click the barn: his mother comes out after him.
    await dblclickBarn(page);
    await until(async () => page.evaluate(() => document.querySelector(".mama .says")?.textContent === "young man!"), "her", 20_000);
    await until(async () => page.evaluate(() => farm.rancher?.state === "caught"), "him to stop", 6000);
    await until(async () => page.evaluate(() => document.querySelector(".mama")?.dataset.pose === "wipe"), "her to wipe his face", 15_000);
    await until(async () => page.evaluate(() => farm.rancher?.state === "led" && document.querySelector(".mama")?.dataset.pose === "ear"), "her to take him by the ear", 8000);
    await until(async () => page.evaluate(() => farm.rancher === null && !document.querySelector(".mama")), "them to be in", 40_000);

    // 5:09: the family portrait.
    await go("2027-05-09T17:08:30", page, "", false);
    await until(async () => page.evaluate(() => globalThis.farm?.rancher?.state === "duck"), "him under the cloth", 60_000);
    assert.ok(await page.evaluate(() => getComputedStyle(farm.rancher.el.querySelector(".cloth")).display === "inline" && document.querySelectorAll(".animal.little").length > 0));
    assert.ok(await page.evaluate(() => farm.animals.filter((a) => a.state === "watch").every((a) => getComputedStyle(a.el).pointerEvents === "none") && getComputedStyle(farm.rancher.el).pointerEvents === "none"), "clicks go through them to the cards");
    await until(async () => page.evaluate(() => !!document.querySelector(".held-portrait")), "the photograph", 10_000);
    await until(async () => page.evaluate(() => !document.querySelector(".held-portrait") && !!document.querySelector("#scene .hung-portrait")), "it to hang on the barn", 12_000);
    const { shot } = await kept();
    assert.ok(shot.who.length >= 2);
    assert.equal(shot.who.flatMap((a) => a.young).filter((y) => y.blur).length, 1, "one wouldn't stand still");
    await until(async () => page.evaluate(() => farm.rancher === null && !farm.gathering && !document.querySelector(".sitting")), "it all to be over", 25_000);
    // There on a new tab, and to be looked at.
    await go("2027-05-09T19:00");
    const frame = await page.evaluate(() => { const r = document.querySelector("#scene .hung-portrait").getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    await page.mouse.click(...frame);
    await until(async () => page.evaluate(() => !!document.querySelector(".held-portrait")), "it held up again", 3000);

    // Midnight.
    await go("2027-05-09T23:59:50");
    await until(async () => (await young()) > 0, "the little ones");
    await until(async () => (await young()) === 0 && (await page.evaluate(() => !document.querySelector("#scene .mothers-decor, #scene .hung-portrait, .crowned"))), "all gone at midnight", 20_000);

    // With nothing moving: a clicked flower is in the crown at once.
    const still = await b.context.newPage();
    still.on("pageerror", (e) => errors.push(e.message));
    await still.emulateMedia({ reducedMotion: "reduce" });
    await still.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=2026-06-10T13:00`);
    await still.evaluate(() => localStorage.removeItem("tabstead.mothers"));
    await go("2027-05-09T17:08:50", still);
    await until(async () => (await young(still)) > 0, "the little ones");
    await click((await flowers(still))[0], still);
    assert.deepEqual((await worn(still)).map((w) => w.flowers), [1]);
    await still.waitForTimeout(1200);
    assert.equal(await still.evaluate(() => farm.rancher || farm.gathering || document.querySelector(".mama, .held-portrait")), null, "no portrait");
    await still.evaluate(() => localStorage.removeItem("tabstead.mothers"));
    await still.close();
    await page.close();
    assert.deepEqual(errors, []);
  });

  await t.test("Memorial Day: poppies, the flag at half-staff, a quiet farm, and poppies laid at the flagpole", async () => {
    const { page, go, poppies, kept, laid, height, click, rancher, done } = await memorialPage(b.context, errors);

    // Not the day before.
    await go("2027-05-30T12:00");
    await page.evaluate(() => localStorage.removeItem("tabstead.memorial"));
    assert.deepEqual([(await poppies()).length, await page.evaluate(() => !!document.querySelector("#scene .flagpole"))], [0, false]);

    // The morning: poppies on every field, most on the furthest, the flag at half-staff, and a quiet farm.
    await go("2027-05-31T10:00");
    const all = await poppies();
    const on = (field) => all.filter((k) => k.startsWith(`${field}-`));
    assert.ok(on(1).length > 15 && on(2).length > 15 && on(0).length > on(1).length + on(2).length, `${on(0).length} ${on(1).length} ${on(2).length}`);
    assert.equal(await height(), 0.5);
    const noises = await page.evaluate(
      () =>
        new Promise((done) => {
          let words = 0;
          const watch = new MutationObserver((list) => (words += list.filter((m) => m.target.closest?.(".animal:not(.rancher) .says") && m.target.textContent).length));
          watch.observe(document.getElementById("animals"), { subtree: true, childList: true });
          const poke = setInterval(() => { for (const a of farm.animals) if (["walk", "look", "graze", "nap"].includes(a.state)) a.until = a.clock; }, 60);
          setTimeout(() => (clearInterval(poke), watch.disconnect(), done(words)), 4000);
        })
    );
    assert.equal(noises, 0, "nobody says a word");

    // Click two: animals pick them, carry them over and lay them down.
    for (const key of [on(0)[40], on(2)[5]]) await click(key);
    await until(async () => page.evaluate(() => { const a = farm.animals.find((a) => a.el.classList.contains("with-poppy")); return !!a && getComputedStyle(a.el.querySelector(".mouthful")).display === "inline"; }), "one to carry a poppy", 45_000);
    await until(async () => (await laid()) === 2, "both at the foot of the flagpole", 60_000);
    assert.deepEqual([(await kept()).picked.sort(), (await kept()).laid], [[on(0)[40], on(2)[5]].sort(), 2]);
    assert.equal((await poppies()).length, all.length - 2);

    // Double-click the barn: he lays one too, and runs after nobody.
    const herd = await page.evaluate(() => farm.animals.length);
    await dblclickBarn(page);
    await until(async () => rancher("with-poppy"), "the rancher with a poppy", 5000);
    await until(async () => (await laid()) === 3, "his with the others", 15_000);
    await until(async () => rancher("bareheaded"), "his hat to come off", 5000);
    await until(async () => page.evaluate(() => farm.rancher === null), "him to go in", 25_000);
    assert.equal(await page.evaluate(() => farm.fled.length), 0);
    assert.ok((await page.evaluate(() => farm.animals.length)) >= herd - 1, "nobody ran off");

    // A new tab has them as well.
    await go("2027-05-31T10:05");
    await until(async () => (await laid()) === 3, "the poppies from before");
    await page.evaluate(() => localStorage.removeItem("tabstead.memorial"));

    // With nothing moving: the flag where it should be, and a clicked poppy is laid at once.
    const still = await b.context.newPage();
    still.on("pageerror", (e) => errors.push(e.message));
    await still.emulateMedia({ reducedMotion: "reduce" });
    await still.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=2026-06-10T13:00`);
    await still.evaluate(() => localStorage.removeItem("tabstead.memorial"));
    await go("2027-05-31T15:00:10", still);
    assert.equal(await height(still), 1);
    await click((await poppies(still))[30], still);
    assert.equal(await laid(still), 1);
    await still.waitForTimeout(1200);
    assert.ok(await still.evaluate(() => farm.rancher === null && farm.animals.every((a) => a.state !== "hush") && !document.querySelector("#scene .flagpole animate")));
    await still.evaluate(() => localStorage.removeItem("tabstead.memorial"));
    await still.close();
    await done();
  });

  await t.test("Memorial Day at noon: the rancher raises the flag to the top", async () => {
    const { page, go, laid, height, rancher, start, done } = await memorialPage(b.context, errors);
    await start(3);
    await go("2027-05-31T11:59:46", page, false);
    await until(async () => (await laid()) === 3, "the poppies from before");
    assert.equal(await height(), 0.5);
    await until(async () => rancher("bareheaded"), "the rancher at the pole, his hat off", 14_000);
    await until(async () => rancher("haul"), "his hands on the rope", 16_000);
    await until(async () => (await height()) > 0.55 && (await height()) < 0.95, "the flag on its way", 16_000);
    await until(async () => (await height()) === 1, "it at the top", 25_000);
    await until(async () => page.evaluate(() => farm.rancher === null), "him to go in", 25_000);
    await done();
  });

  await t.test("Memorial Day at three: a minute's silence", async () => {
    const { page, go, poppies, kept, laid, click, rancher, start, done } = await memorialPage(b.context, errors);
    await start(3);
    // Everyone stops where they are and faces the flag.
    await go("2027-05-31T14:59:47", page, false);
    await until(async () => page.evaluate(() => farm.animals.length >= 4 && farm.animals.every((a) => a.state === "hush")), "silence", 30_000);
    assert.ok(await rancher("bareheaded"), "he is there, his hat over his heart");
    const spots = () => page.evaluate(() => farm.animals.map((a) => Math.round(a.x)));
    const birds = () => page.evaluate(() => roost.all.filter((b) => b.state === "in").length);
    const before = await spots();
    assert.ok(await page.evaluate(() => {
      const pole = document.querySelector("#scene .flagpole path").getBoundingClientRect().x;
      return farm.animals.every((a) => Math.abs(a.x - pole) < 12 || Math.sign(pole - a.x) === a.dir);
    }), "facing the flag");
    await until(async () => (await birds()) === 0, "birds on their way to have landed", 8000);
    await click((await poppies())[30]);
    await page.waitForTimeout(3000);
    assert.deepEqual([await spots(), await birds(), (await kept()).laid], [before, 0, 3], "nobody moved");
    await page.fill("#query", "a");
    await until(async () => page.evaluate(() => !document.getElementById("panel").hidden), "the search box works as ever");
    // The end of it. The clicked poppy is fetched after that.
    await go("2027-05-31T15:00:50", page, false);
    await until(async () => page.evaluate(() => farm.animals.some((a) => a.state === "hush")), "the last of it", 8000);
    await until(async () => page.evaluate(() => farm.animals.length >= 4 && farm.animals.every((a) => a.state !== "hush")), "life to go on", 25_000);
    await click((await poppies())[30]);
    await until(async () => (await laid()) === 4, "one more", 60_000);
    // If the holidays are turned off meanwhile the rancher doesn't stay
    // standing there, nor if he was still on his way.
    for (const [what, when] of [["at the pole", (r) => r?.state === "honour"], ["on his way", (r) => ["out", "stroll"].includes(r?.state)]]) {
      await go("2027-05-31T14:59:35", page, false);
      await until(async () => page.evaluate(`globalThis.farm && (${when})(farm.rancher)`), `him ${what}`, 30_000);
      await b.call("setHolidaySettings", { patch: { on: false } });
      await until(async () => page.evaluate(() => farm.rancher === null && farm.animals.every((a) => a.state !== "hush")), `him to go in, ${what}`, 25_000);
      await b.call("setHolidaySettings", { patch: { on: true } });
    }
    await done();
  });

  await t.test("Memorial Day at sunset: the flag is taken in, and at midnight it is all gone", async () => {
    const { page, go, poppies, height, rancher, start, done } = await memorialPage(b.context, errors);
    await start(3);
    // At sunset he takes the flag in.
    await go("2027-05-31T20:19:45", page, false);
    await until(async () => rancher("haul"), "him at the rope", 25_000);
    await until(async () => (await height()) === null && (await rancher("folded")), "the flag down and folded", 35_000);

    // The day after there is nothing of it.
    await go("2027-05-31T23:59:52");
    await until(async () => (await poppies()).length === 0 && page.evaluate(() => !document.querySelector("#scene .flagpole, .memorial-time")), "midnight", 20_000);
    await done();
  });

  await t.test("Father's Day: neckties, socks and sandals, always two bulls, and dad jokes", async () => {
    const { page, go, click, tap, kept, done } = await fathersPage(b.context, errors);
    const looks = (on = page) =>
      on.evaluate(() => {
        const seen = (el, what) => { const it = el.querySelector(what); return !!it && getComputedStyle(it).display !== "none"; };
        const bulls = farm.animals.filter((a) => a.kind === "bull");
        return { bulls: bulls.length, dads: bulls.filter((a) => seen(a.el, ".dads")).length, ties: farm.animals.filter((a) => seen(a.el, ".dads.tie")).length, others: farm.animals.length - bulls.length };
      });
    // Not the day before.
    await go("2027-06-19T12:00");
    let seen = await looks();
    assert.deepEqual([seen.dads, seen.ties, await page.evaluate(() => !!document.querySelector(".grill, #scene [data-fix]"))], [0, 0, false]);

    await go("2027-06-20T10:00");
    await until(async () => (await looks()).bulls >= 2, "two bulls", 10_000);
    seen = await looks();
    assert.deepEqual([seen.dads, seen.ties], [seen.bulls, seen.others], "each dressed for it");
    assert.ok(await page.evaluate(() => document.querySelector(".grill").dataset.stage === "covered"));
    // The grill isn't in front of a card: it moves along, or stays away until the cookout.
    const inTheWay = () =>
      page.evaluate(() => {
        const box = document.querySelector(".grill .cover").getBoundingClientRect();
        return box.width > 0 && [...document.querySelectorAll(".card")].some((el) => { const c = el.getBoundingClientRect(); return c.right > box.left && c.left < box.right && c.bottom > box.top && c.top < box.bottom; });
      });
    const shape = page.viewportSize();
    for (const [width, height] of [[1280, 800], [1280, 560], [900, 620], [shape.width, shape.height]]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(600);
      assert.equal(await inTheWay(), false, `${width} × ${height}`);
    }

    // Click one: the question, too long a wait, then the answer, and nobody else laughs.
    await tap();
    await until(async () => page.evaluate(() => /[?…]$/.test(document.querySelector(".joke:not(.punch)")?.textContent || "")), "the question", 8000);
    const setup = await page.textContent(".joke");
    await until(async () => page.evaluate(() => !!document.querySelector(".joke.punch")), "the answer", 9000);
    assert.notEqual(await page.textContent(".joke"), setup);
    await until(async () => page.evaluate(() => farm.animals.some((a) => a.state === "chuckle")), "him to laugh", 5000);
    await until(async () => page.evaluate(() => !document.querySelector(".joke")), "the end of it", 8000);
    assert.equal((await kept()).told.length, 1);

    // With nothing moving: the outfits and the jokes, and what is clicked is fixed at once.
    const still = await b.context.newPage();
    still.on("pageerror", (e) => errors.push(e.message));
    await still.emulateMedia({ reducedMotion: "reduce" });
    await go("2027-06-20T18:19:50", still);
    await until(async () => (await looks(still)).dads >= 2, "two bulls standing there", 10_000);
    await click("scarecrow", still);
    assert.equal((await kept(still)).fixed.scarecrow, true);
    await tap(still);
    await until(async () => still.evaluate(() => !!document.querySelector(".joke.punch")), "a joke", 12_000);
    assert.deepEqual(await still.evaluate(() => [document.querySelector(".grill").dataset.stage, farm.animals.every((a) => !a.job), fathers.call(), farm.rancher]), ["covered", true, false, null], "no cookout, no mowing");
    await still.close();

    // All gone at midnight.
    await go("2027-06-20T23:59:53");
    await until(async () => page.evaluate(() => !document.querySelector(".grill, .fathers-time, #scene [data-fix], #scene .mown")), "midnight", 20_000);
    seen = await looks();
    assert.deepEqual([seen.dads, seen.ties], [0, 0]);
    await done();
  });

  await t.test("Father's Day: whatever you click gets fixed, worse, and stays that way", async () => {
    const { page, go, click, kept, bulls, done } = await fathersPage(b.context, errors);
    await go("2027-06-20T10:00");
    await until(async () => (await bulls()).length >= 2, "two bulls", 10_000);
    const drawn = (key) => page.evaluate((key) => document.querySelector(`#scene [data-fix="${key}"], .props [data-fix="${key}"]`).innerHTML.length, key);
    const [crow, silo] = [await drawn("scarecrow"), await drawn("silo")];
    // Two things at once; there are two of them.
    await click("scarecrow");
    await click("silo");
    await until(async () => page.evaluate(() => farm.animals.some((a) => a.kind === "bull" && a.el.classList.contains("with-toolbox"))), "one with a toolbox", 10_000);
    await until(async () => (await bulls()).includes("hammer"), "hammering", 30_000);
    await until(async () => (await bulls()).includes("slap"), "a slap", 15_000);
    await until(async () => { const f = (await kept()).fixed; return f.scarecrow && f.silo; }, "both done", 40_000);
    assert.ok((await drawn("scarecrow")) > crow + 300 && (await drawn("silo")) > silo + 300, "planks and tape");
    await until(async () => page.evaluate(() => farm.animals.every((a) => !a.job && !a.el.classList.contains("with-toolbox"))), "them to go about their day", 15_000);

    // One that is picked up on the way isn't let off: it is done all the same.
    await click("bale");
    await until(async () => page.evaluate(() => farm.animals.some((a) => a.state === "trudge")), "one on his way", 10_000);
    await page.evaluate(() => {
      const a = farm.animals.find((a) => a.state === "trudge");
      const box = a.el.getBoundingClientRect();
      const at = { bubbles: true, pointerId: 1, button: 0, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 };
      a.el.setPointerCapture = () => {};
      a.el.dispatchEvent(new PointerEvent("pointerdown", at));
      a.el.dispatchEvent(new PointerEvent("pointermove", { ...at, clientY: at.clientY - 80 }));
      a.el.dispatchEvent(new PointerEvent("pointerup", { ...at, clientY: at.clientY - 80 }));
    });
    assert.ok(await page.evaluate(() => farm.animals.some((a) => a.kind === "bull" && a.state === "fall")), "let go of in the air");
    await until(async () => (await kept()).fixed.bale, "the bale done", 60_000);

    // A new tab has it all, and has nothing more to do about them.
    await go("2027-06-20T10:10");
    await until(async () => (await drawn("scarecrow")) > crow + 300, "as it was left");
    await click("scarecrow");
    await page.waitForTimeout(1200);
    assert.ok(await page.evaluate(() => farm.animals.every((a) => !a.el.classList.contains("with-toolbox"))));
    // But not the year after.
    await go("2028-06-18T10:00");
    assert.deepEqual(await page.evaluate(() => fathers.state.fixed), {});
    await done();
  });

  await t.test("Father's Day: the rancher mows the lawn, and one of them walks on it", async () => {
    const { page, go, kept, done } = await fathersPage(b.context, errors);
    await go("2027-06-20T10:00");
    const herd = await page.evaluate(() => farm.animals.length);
    await dblclickBarn(page);
    await until(async () => page.evaluate(() => farm.rancher?.state === "mow"), "him to begin", 15_000);
    await until(async () => page.evaluate(() => document.querySelectorAll("#scene .mown > path").length === 2), "two rows", 25_000);
    await until(async () => (await kept())?.rows === 4, "all four", 25_000);
    await until(async () => page.evaluate(() => farm.rancher?.state === "yell"), "one to walk on it", 25_000);
    await until(async () => (await kept()).prints, "hoofprints", 20_000);
    await until(async () => page.evaluate(() => farm.rancher === null && !document.querySelector(".mowing-now") && farm.animals.every((a) => !a.job)), "him to go in", 25_000);
    assert.deepEqual([(await kept()).fixed, await page.evaluate(() => farm.fled.length)], [{}, 0], "nobody chased, and the door left as it was");
    assert.ok((await page.evaluate(() => farm.animals.length)) >= herd - 1);
    await go("2027-06-20T10:10");
    assert.deepEqual(await page.evaluate(() => [document.querySelectorAll("#scene .mown > path").length, !!document.querySelector("#scene .hoofprints")]), [4, true], "in a new tab too");
    await done();
  });

  await t.test("Father's Day at 6:20 pm: the cookout, a flare-up, and corn for everyone", async () => {
    const { page, go, bulls, done } = await fathersPage(b.context, errors);
    const stage = () => page.evaluate(() => document.querySelector(".grill")?.dataset.stage);
    const chef = (what) => page.evaluate((what) => farm.animals.some((a) => a.el.classList.contains("chef") && (a.state === what || a.el.classList.contains(what))), what);
    await go("2027-06-20T18:19:30", page, false);
    await until(async () => (await stage()) === "lit", "the grill lit", 30_000);
    await until(async () => chef("tongs"), "one with the tongs", 5000);
    await until(async () => (await bulls()).filter((s) => s === "nodding").length >= 2, "the others round it", 20_000);
    await until(async () => (await stage()) === "flare", "it to flare up", 30_000);
    assert.equal(await chef("browless"), false);
    await until(async () => (await stage()) === "smoke" && chef("browless"), "his eyebrows gone", 8000);
    await until(async () => page.evaluate(() => farm.animals.some((a) => a.kind !== "bull" && a.state === "feast")), "corn for the others", 40_000);
    await until(async () => (await stage()) === "after", "the end of it", 50_000);
    await until(async () => page.evaluate(() => farm.gathering === null && farm.animals.every((a) => !a.job && !a.el.classList.contains("chef"))), "everyone to go", 10_000);
    assert.equal(await chef("browless"), false);

    // Sent away in the middle of it, or the holidays turned off: nobody is left standing there.
    for (const [what, stop, back] of [
      ["animals hidden", () => page.click("#toggle-animals"), () => page.click("#toggle-animals")],
      ["holidays off", () => b.call("setHolidaySettings", { patch: { on: false } }), () => b.call("setHolidaySettings", { patch: { on: true } })],
    ]) {
      await go("2027-06-20T18:19:30", page, false);
      await until(async () => (await stage()) === "lit", `the grill lit, ${what}`, 30_000);
      await stop();
      await until(async () => page.evaluate(() => !document.querySelector(".grill") && !fathers.cooking && (!globalThis.farm || farm.animals.every((a) => !a.job))), what, 10_000);
      await back();
    }
    await done();
  });

  await t.test("Independence Day: bunting and a firecracker from the 1st, hats and melon on the 4th, ear defenders after dark", async () => {
    const { page, go, click, done } = await julyPage(b.context, errors);
    const looks = (on = page) =>
      on.evaluate(() => {
        const seen = (what) => farm.animals.filter((a) => [...a.el.querySelectorAll(what)].some((el) => el.getBoundingClientRect().width > 0)).length;
        return {
          fans: !!document.querySelector("#scene .july-fans"), bunting: !!document.querySelector("#scene .bunting"), silo: !!document.querySelector("#scene .firecracker"),
          melons: document.querySelectorAll("#scene [data-slice]").length, rack: !!document.querySelector(".rack"),
          dressed: seen(".boater, .starry") === farm.animals.length, defenders: seen(".defenders"),
        };
      });
    const plain = { fans: false, bunting: false, silo: false, melons: 0, rack: false, dressed: false, defenders: 0 };
    await go("2027-06-30T12:00");
    assert.deepEqual(await looks(), plain, "not yet");
    await go("2027-07-01T12:00");
    assert.deepEqual(await looks(), { ...plain, fans: true, bunting: true, silo: true }, "the farm is ready early");
    const bursts = () => page.evaluate(() => fireworks.bursts);
    await click([250, 120]);
    await page.waitForTimeout(1500);
    assert.equal(await bursts(), 0, "only on the 4th");
    await go("2027-07-04T12:00");
    const day = { fans: true, bunting: true, silo: true, melons: 11, rack: true, dressed: true, defenders: 0 };
    assert.deepEqual(await looks(), day);

    // By day a click on the sky is a bang and a puff; the hills are not the sky.
    const farY = await page.evaluate(() => innerHeight * 0.9);
    await click([500, farY]);
    await click([250, 120]);
    await until(async () => (await bursts()) === 1, "a bang", 4000);
    assert.equal(await page.evaluate(() => farm.rancher), null);

    await go("2027-07-04T22:10");
    const night = await looks();
    assert.equal(night.defenders, await page.evaluate(() => farm.animals.length), "all of them");
    assert.ok(await page.evaluate(() => [...document.querySelectorAll(".animal .boater")].every((el) => !el.getBoundingClientRect().width)), "instead of the hats");
    const before = await bursts();
    await click([250, 120]);
    await until(async () => (await bursts()) > before, "one right there", 4000);

    // Midnight.
    await go("2027-07-04T23:59:55");
    await until(async () => JSON.stringify(await looks()) === JSON.stringify(plain), "all of it gone", 15_000);
    await done();
  });

  await t.test("Independence Day: they spit melon seeds, and a flag marks the record", async () => {
    const { page, go, click, kept, done } = await julyPage(b.context, errors);
    await go("2027-07-04T11:00");
    // A good one, then a poor one.
    await page.evaluate(() => { globalThis.random = Math.random; Math.random = () => 0.6; });
    await click('#scene [data-slice="h"]');
    await until(async () => page.evaluate(() => farm.animals.some((a) => a.state === "munch")), "one to eat it", 20_000);
    await until(async () => page.evaluate(() => !!document.querySelector('#scene [data-slice="h"].rind')), "a rind left", 8000);
    await until(async () => (await kept())?.record, "a record", 10_000);
    const first = await kept();
    assert.deepEqual([first.year, first.eaten, first.record.feet > 20, first.record.field], [2027, ["h"], true, 2]);
    assert.equal(await page.evaluate(() => document.querySelector("#scene .seed-record text").textContent), `${first.record.feet} ft`);
    await until(async () => page.evaluate(() => farm.animals.every((a) => !a.job)), "it to go about its business", 8000);
    await page.evaluate(() => (Math.random = () => 0.2));
    await click('#scene [data-slice="j"]');
    await until(async () => (await kept()).eaten.length === 2, "another eaten", 20_000);
    await until(async () => page.evaluate(() => farm.animals.every((a) => !a.job) && !document.querySelector(".seed")), "that seed to land", 12_000);
    assert.deepEqual((await kept()).record, first.record, "no record");
    await page.evaluate(() => (Math.random = globalThis.random));
    await go("2027-07-04T11:10");
    assert.deepEqual(await page.evaluate(() => [document.querySelectorAll("#scene .rind").length, !!document.querySelector("#scene .seed-record")]), [2, true], "in a new tab too");

    // The box of fireworks is not for now.
    await click(".rack rect");
    await until(async () => page.evaluate(() => farm.animals.some((a) => a.bubble.textContent === "not till it's dark.")), "to be told so", 4000);

    // The last one there is to see: they grow back.
    await page.evaluate(() => localStorage.setItem("tabstead.july", JSON.stringify({ year: 2027, eaten: ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"], record: null })));
    await go("2027-07-04T11:20");
    await click('#scene [data-slice="k"]');
    await until(async () => (await kept()).eaten.join() === "k", "more melon", 20_000);
    await go("2028-07-04T11:00");
    assert.equal(await page.evaluate(() => document.querySelectorAll("#scene .rind").length), 0, "a new year, a new melon");
    await done();
  });

  await t.test("Independence Day: the rancher reads out a declaration, and they all sign it", async () => {
    const { page, go, rancher, done } = await julyPage(b.context, errors);
    await go("2027-07-04T10:00");
    await dblclickBarn(page);
    await until(async () => (await rancher())?.state === "declaim", "him to begin", 12_000);
    assert.ok(await page.evaluate(() => farm.rancher.el.querySelector(".tricorn").getBoundingClientRect().width > 0));
    await until(async () => page.evaluate(() => farm.animals.filter((a) => a.state === "nap").length >= 2), "some to nod off", 30_000);
    await until(async () => (await rancher())?.says === "SIGN HERE!", "the end of it", 30_000);
    await until(async () => page.evaluate(() => !!document.querySelector(".declaration .big-print")), "the last signature", 60_000);
    assert.ok(await page.evaluate(() => document.querySelectorAll(".declaration .print").length >= 3), "after the others'");
    await until(async () => page.evaluate(() => !document.querySelector(".declaration") && !july.reading && farm.animals.every((a) => !a.job)), "it rolled up", 12_000);
    await until(async () => (await rancher()) === null, "him to go in", 15_000);
    assert.equal(await page.evaluate(() => farm.fled.length), 0, "nobody chased");

    // Not with the show about to begin; and hidden halfway, nothing is left of it.
    await go("2027-07-04T10:00");
    await dblclickBarn(page);
    await until(async () => page.evaluate(() => !!document.querySelector(".declaration > *")), "it unrolled", 15_000);
    await page.click("#toggle-animals");
    await until(async () => page.evaluate(() => !document.querySelector(".declaration") && !july.reading), "put away", 4000);
    await page.click("#toggle-animals");
    await go("2027-07-04T21:03:00");
    assert.equal(await page.evaluate(() => [july.call(), farm.rancher].join()), "false,");
    await done();
  });

  await t.test("Independence Day after dark: the first one is a dud, and the next ones aren't", async () => {
    const { page, go, rancher, into, done } = await julyPage(b.context, errors);
    await go("2027-07-04T21:03:30", page, false);
    const early = await into();
    assert.ok(early < -20 && early > -40, `the show is at 9:04 (${early})`);
    await until(async () => page.evaluate(() => !!document.querySelector(".rocket.spent")), "the first", 45_000);
    assert.equal(await page.evaluate(() => fireworks.bursts), 0, "it didn't go off");
    assert.ok(await page.evaluate(() => farm.rancher.el.classList.contains("showman") && farm.rancher.plane === 2), "he is out there by then");
    await until(async () => (await rancher())?.state === "puzzled", "him to wonder", 5000);
    await until(async () => page.evaluate(() => fireworks.bursts >= 1), "one that works", 12_000);
    await until(async () => page.evaluate(() => fireworks.bursts >= 3), "more", 25_000);
    assert.equal(await page.evaluate(() => !!document.querySelector("#scene .firecracker")), true, "the silo where it was");

    // With the animals hidden it goes on without him; with holidays off it doesn't.
    await page.click("#toggle-animals");
    const had = await page.evaluate(() => fireworks.bursts);
    await until(async () => page.evaluate((had) => fireworks.bursts > had, had), "another without him", 20_000);
    await page.click("#toggle-animals");
    await until(async () => (await rancher())?.state === "show", "him to come back out", 25_000);
    await b.call("setHolidaySettings", { patch: { on: false } });
    await until(async () => page.evaluate(() => farm.rancher === null && !document.querySelector(".rack, .cord, #scene .firecracker")), "all of it gone", 12_000);
    await b.call("setHolidaySettings", { patch: { on: true } });
    await done();
  });

  await t.test("Independence Day: the finale takes the silo with it, and it comes down crooked", async () => {
    const { page, go, rancher, done } = await julyPage(b.context, errors);
    const silo = () => page.evaluate(() => [july.state.silo, !!document.querySelector("#scene .firecracker"), !!document.querySelector("#scene .landed"), !!document.querySelector(".silo-flight")]);
    // The box stands clear of the cards, on a page opened in the middle of the show too.
    const rack = () => page.evaluate(() => document.querySelector(".rack")?.style.transform);
    await go("2027-07-04T12:00");
    const stands = await rack();
    await go("2027-07-04T21:08:00", page, false);
    await until(async () => (await rancher())?.state === "show", "him to come out", 15_000);
    assert.equal(await rack(), stands);
    assert.deepEqual(await silo(), ["up", true, false, false]);
    await until(async () => page.evaluate(() => !!document.querySelector(".cord.burning")), "the last fuse", 25_000);
    await until(async () => (await rancher())?.state === "aghast", "him to see where it goes", 10_000);
    await until(async () => (await silo())[0] === "away", "lift-off", 8000);
    assert.deepEqual(await silo(), ["away", false, false, true]);
    const before = await page.evaluate(() => fireworks.bursts);
    await until(async () => page.evaluate((n) => fireworks.bursts >= n + 10, before), "it to burst over the farm", 10_000);
    await until(async () => page.evaluate(() => !!document.querySelector(".silo-flight.hanging")), "the parachute", 5000);
    await until(async () => (await silo())[0] === "down", "it to come down", 15_000);
    assert.deepEqual(await silo(), ["down", false, true, false]);
    await until(async () => (await rancher())?.says === "…meant to do that.", "him to explain", 5000);
    await until(async () => (await rancher()) === null, "him to go in", 20_000);
    // Opened later that evening it is down already; the next day it is a silo again.
    await go("2027-07-04T22:00", page, false);
    await until(async () => (await silo())[0] === "down", "still down", 3000);
    assert.deepEqual(await page.evaluate(() => [farm.rancher, !!document.querySelector(".cord.burnt")]), [null, true]);
    await go("2027-07-05T09:00", page, false);
    assert.deepEqual(await page.evaluate(() => [july.state, !!document.querySelector("#scene .landed, #scene .firecracker")]), [null, false]);

    // For those who would rather nothing moved: a few drawn still, and the silo stays.
    const still = await b.context.newPage();
    still.on("pageerror", (e) => errors.push(e.message));
    await still.emulateMedia({ reducedMotion: "reduce" });
    await go("2027-07-04T21:30", still, false);
    await still.waitForTimeout(1500);
    assert.deepEqual(
      await still.evaluate(() => {
        const canvas = document.getElementById("fireworks");
        const drawn = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data.some((v) => v);
        return [drawn, fireworks.bursts, farm.rancher, july.state.silo, july.call()];
      }),
      [true, 0, null, "up", false]
    );
    await go("2027-07-04T11:00", still, false);
    await still.evaluate(() => {
      const box = document.querySelector('#scene [data-slice="h"]').getBoundingClientRect();
      document.getElementById("scene").dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 }));
    });
    assert.deepEqual(await still.evaluate(() => [!!document.querySelector("#scene .rind"), !!document.querySelector("#scene .seed-record")]), [true, true], "eaten and measured at once");
    await still.close();
    await done();
  });

  await t.test("Columbus Day: sailors, three ships on the pond, and stars that join up", async () => {
    const { page, go, click, done } = await columbusPage(b.context, errors);
    const looks = (on = page) =>
      on.evaluate(() => {
        const shown = (sel) => [...document.querySelectorAll(sel)].some((el) => el.getBoundingClientRect().width > 0);
        return { sailors: farm.animals.length > 0 && farm.animals.every((a) => a.el.querySelector(".sailor .cap").getBoundingClientRect().width > 0), anySailor: shown(".animal .sailor"), ships: document.querySelectorAll("#props-mid .fleet .riding, #props-mid .fleet > g > g:not(.riding)").length, banner: shown("#scene .barn-flag"), planted: shown("#scene .planted"), map: shown(".sea-map"), telescope: shown(".telescope") };
      });
    const plain = { sailors: false, anySailor: false, ships: 0, banner: false, planted: false, map: false, telescope: false };
    await go("2027-10-10T13:00");
    assert.deepEqual(await looks(), plain, "the day before");
    await go("2027-10-11T09:00");
    assert.deepEqual(await looks(), { ...plain, sailors: true, anySailor: true, ships: 3, banner: true, map: true }, "in the morning");
    // By day the sky is only the sky.
    await click([240, 330]);
    assert.equal(await page.evaluate(() => document.querySelectorAll(".constellation").length), 0);

    // At night, with the banner he planted that morning.
    await go("2027-10-11T21:30");
    const night = await looks();
    assert.deepEqual([night.ships, night.planted], [3, true]);
    await click([240, 330]);
    await click([1100, 330]);
    const names = await page.evaluate(() => [...document.querySelectorAll(".constellation text")].map((el) => el.textContent));
    assert.equal(new Set(names).size, 2, `two different ones: ${names}`);
    assert.deepEqual(
      await page.evaluate(() => {
        const boxes = [...document.querySelectorAll(".sea-map, #logo, #bar, #grid .card")].map((el) => el.getBoundingClientRect()).filter((b) => b.width);
        return [...document.querySelectorAll(".constellation circle")].filter((el) => {
          const c = el.getBoundingClientRect();
          return boxes.some((b) => c.right > b.left && c.left < b.right && c.bottom > b.top && c.top < b.bottom);
        }).length;
      }),
      0,
      "none of their stars behind anything"
    );
    await go("2027-10-11T21:30&weather=65");
    await click([240, 330]);
    await until(async () => page.evaluate(() => farm.animals.some((a) => a.el.querySelector(".says").textContent === "too cloudy to steer by.")), "somebody to say so", 3000);
    assert.equal(await page.evaluate(() => document.querySelectorAll(".constellation").length), 0);

    // Midnight.
    await go("2027-10-11T23:59:55");
    await until(async () => JSON.stringify(await looks()) === JSON.stringify(plain), "all of it gone", 15_000);
    await done();
  });

  await t.test("Columbus Day: what they explore is drawn on the map", async () => {
    const { page, go, click, done } = await columbusPage(b.context, errors);
    const map = () => page.evaluate(() => [...document.querySelectorAll(".sea-map .place text")].map((el) => el.textContent));
    await go("2027-10-11T13:00");
    assert.deepEqual(await map(), []);
    assert.ok(await page.evaluate(() => !!document.querySelector(".sea-map .unknown")), "nothing known yet");
    await click('#scene [data-chart="barn"]');
    await until(async () => page.evaluate(() => farm.animals.some((a) => a.state === "spy" && a.el.querySelector(".telescope").getBoundingClientRect().width > 0)), "one to look at it", 20_000);
    await until(async () => (await map()).length === 1, "it drawn", 5000);
    assert.deepEqual(await map(), ["Barn Harbor"]);
    assert.ok(await page.evaluate(() => farm.animals.some((a) => a.el.querySelector(".says").textContent === "Barn Harbor!")), "and named");
    // Twice the same place is still one, and it is there on the next page.
    await click('#scene [data-chart="barn"]');
    await go("2027-10-11T13:30");
    assert.deepEqual(await map(), ["Barn Harbor"]);
    assert.equal(await page.evaluate(() => farm.animals.filter((a) => a.job).length), 0);

    // The last one finishes it.
    await page.evaluate(() => localStorage.setItem("tabstead.columbus", JSON.stringify({ year: 2027, charted: ["silo", "tree", "hay", "rock", "tulips", "fence", "pond", "scarecrow", "mushrooms"], done: false })));
    await go("2027-10-11T14:00");
    assert.equal((await map()).length, 9);
    await click('#scene [data-chart="barn"]');
    await until(async () => page.evaluate(() => columbus.charted.done), "the map finished", 20_000);
    assert.equal((await map()).length, 10);
    assert.equal(await page.evaluate(() => document.querySelectorAll(".sea-map .finished").length), 2, "a compass and a serpent");
    await until(async () => page.evaluate(() => farm.animals.some((a) => ["the map is finished!", "hooray!", "we did it!"].includes(a.el.querySelector(".says").textContent))), "a cheer", 5000);
    // Next year there is a new one.
    await go("2028-10-09T13:00");
    assert.deepEqual(await map(), []);
    await done();
  });

  await t.test("Columbus Day: the captain asks who sails with him, and talks one of them into it", async () => {
    const { page, go, rancher, done } = await columbusPage(b.context, errors);
    await go("2027-10-11T15:00");
    await dblclickBarn(page);
    await until(async () => (await rancher())?.state === "scan", "him to look out", 15_000);
    assert.deepEqual(
      await page.evaluate(() => [".captain", ".barrel", ".spyglass", ".strawhat"].map((sel) => farm.rancher.el.querySelector(sel).getBoundingClientRect().width > 0)),
      [true, true, true, false]
    );
    await until(async () => (await rancher())?.says === "who sails with me?", "the question", 6000);
    await until(async () => page.evaluate(() => farm.animals.filter((a) => a.state === "aye").length >= 2), "some to salute", 15_000);
    await until(async () => page.evaluate(() => columbus.muster?.shy?.state === "cower"), "one behind the hay", 10_000);
    await until(async () => (await rancher())?.says === "…and you, behind the hay?", "him to notice", 12_000);
    assert.equal(await page.evaluate(() => farm.rancher.el.dataset.dir), "left", "it is over there");
    await until(async () => page.evaluate(() => columbus.muster?.shy?.state === "aye"), "it to step up", 15_000);
    await until(async () => (await rancher())?.says === "westward!", "them to be off", 12_000);
    await until(async () => (await rancher()) === null, "him to go in", 20_000);
    assert.deepEqual(await page.evaluate(() => [columbus.muster, farm.fled.length, farm.animals.filter((a) => a.job).length]), [null, 0, 0], "nobody chased, and all free again");

    // Not with the voyage about to begin; and hidden halfway, nothing is left of it.
    await dblclickBarn(page);
    await until(async () => (await rancher())?.state === "scan", "him again", 15_000);
    await page.click("#toggle-animals");
    await until(async () => page.evaluate(() => columbus.muster === null), "it called off", 4000);
    await page.click("#toggle-animals");
    await go("2027-10-11T10:11:10");
    assert.equal(await page.evaluate(() => columbus.call()), false);
    await done();
  });

  await t.test("Columbus Day at 10:12: the farm turns into the ocean, and they sail into a storm", async () => {
    const { page, go, rancher, said, done } = await columbusPage(b.context, errors);
    await go("2027-10-11T10:11:34");
    await until(async () => (await rancher())?.says === "all hands on deck!", "the captain", 20_000);
    assert.equal(await page.evaluate(() => columbus.trip), null);
    await until(async () => page.evaluate(() => !!columbus.trip), "the sea", 20_000);
    await until(async () => page.evaluate(() => columbus.into > 4.5), "it to be all the way up", 10_000);
    const sea = await page.evaluate(() => {
      const top = document.querySelector("#scene .ashore").getBoundingClientRect().top;
      const at = (sel) => { const b = document.querySelector(sel).getBoundingClientRect(); return document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.closest(sel) !== null; };
      return { waves: document.querySelectorAll(".voyage .wave").length, ships: document.querySelectorAll(".voyage .ship").length, moored: !!document.querySelector("#props-mid .fleet"), sunk: top > innerHeight * 0.7, ashore: farm.animals.filter((a) => !a.perch && a.state !== "fall" && a.el.getBoundingClientRect().top < innerHeight * 0.9).length, bar: at("#bar"), clip: getComputedStyle(document.querySelector(".voyage")).clipPath.startsWith("path(evenodd") };
    });
    assert.deepEqual(sea, { waves: 5, ships: 3, moored: false, sunk: true, ashore: 0, bar: true, clip: true });
    assert.ok(await page.evaluate(() => document.querySelectorAll(".voyage .hand:not(.rancher)").length >= 4 && !!document.querySelector(".voyage .hand.rancher .captain")), "crewed");
    const x = () => page.evaluate(() => document.querySelector(".voyage .hand.rancher").getBoundingClientRect().x);
    const from = await x();
    await until(async () => (await x()) > from + 200, "her to sail", 15_000);
    await until(async () => page.evaluate(() => columbus.squall && +document.querySelector(".squall").style.opacity > 0.9), "the storm", 15_000);
    await until(async () => (await said()).includes("three more days!"), "the captain to hold on", 20_000);
    assert.match(await page.evaluate(() => document.querySelector(".voyage .log").textContent), /^Day 3[23]/);

    // With holidays off, the farm is back at once.
    await b.call("setHolidaySettings", { patch: { on: false } });
    await until(async () => page.evaluate(() => !columbus.trip && !columbus.squall && !document.querySelector(".voyage, .squall, .calls, .sea-map, #scene .fleet") && !document.documentElement.classList.contains("at-sea")), "dry land", 5000);
    await b.call("setHolidaySettings", { patch: { on: true } });
    await done();
  });

  await t.test("Columbus Day: land, a banner on the shore, and home again", async () => {
    const { page, go, rancher, said, done } = await columbusPage(b.context, errors);
    await go("2027-10-11T10:12:41", page, false);
    await until(async () => (await said()).includes("TIERRA!"), "somebody to see it", 15_000);
    assert.ok(await page.evaluate(() => document.querySelectorAll(".voyage .hand:not(.rancher)").length >= 4), "crewed, on a page opened in the middle of it too");
    await until(async () => page.evaluate(() => !!document.querySelector(".voyage > .hand.ashore")), "him to jump", 20_000);
    await until(async () => page.evaluate(() => !!document.querySelector(".voyage.claimed")), "the banner", 5000);
    await until(async () => (await said()).includes("a new world!"), "him to say so", 4000);
    await until(async () => page.evaluate(() => !columbus.trip && !document.querySelector(".voyage, .calls")), "the sea to go", 20_000);
    assert.deepEqual(await page.evaluate(() => [columbus.state.fleet, !!document.querySelector("#props-mid .fleet"), !!document.querySelector("#scene .planted")]), [true, true, true]);
    assert.ok(await page.evaluate(() => !!farm.rancher && Math.abs(farm.rancher.x - columbus.state.landed) < 60), "he stands by the banner");
    await until(async () => (await rancher()) === null, "him to go in", 20_000);
    assert.ok(await page.evaluate(() => farm.animals.every((a) => !a.job)));

    // For those who would rather nothing moved: the ships and the map, and no voyage.
    const still = await b.context.newPage();
    still.on("pageerror", (e) => errors.push(e.message));
    await still.emulateMedia({ reducedMotion: "reduce" });
    await go("2027-10-11T10:12:20", still, false);
    await still.waitForTimeout(1500);
    assert.deepEqual(await still.evaluate(() => [columbus.trip, !!document.querySelector(".voyage"), !!document.querySelector("#props-mid .fleet"), !!document.querySelector("#scene .planted"), columbus.call()]), [null, false, true, false, false]);
    await still.evaluate(() => {
      const b = document.querySelector('#scene [data-chart="barn"]').getBoundingClientRect();
      document.getElementById("scene").dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: b.x + b.width / 2, clientY: b.y + b.height / 2 }));
    });
    assert.deepEqual(await still.evaluate(() => columbus.charted.places), ["barn"], "drawn at once");
    await still.close();
    await done();
  });

  await t.test("Halloween: pumpkins to carve from the 24th, and the ones you leave the animals do", async () => {
    const { page, go, click, called, pumpkins, done } = await halloweenPage(b.context, errors);
    const OWN = ["cyclops", "sideways", "frown", "hoof", "many"]; // the animals' work
    await go("2027-10-23T13:00");
    assert.deepEqual(await pumpkins(), {}, "too early");
    await go("2027-10-24T13:00");
    const whole = await pumpkins();
    assert.ok(Object.keys(whole).length >= 6 && "big" in whole && "barn" in whole);
    assert.ok(Object.values(whole).every((p) => p.face === "" && !p.lit), "all whole");
    assert.equal(await page.evaluate(() => [...document.querySelectorAll(".costume, #scene .swan, #scene .bare-post")].filter((el) => el.getBoundingClientRect().width).length), 0, "nobody in costume yet");
    await click('#scene [data-pumpkin="big"]');
    await click('#scene [data-pumpkin="small"]');
    const cut = await pumpkins();
    assert.ok(cut.big.face && cut.small.face && cut.big.face !== cut.small.face, "two different faces");
    assert.equal(Object.values(cut).filter((p) => p.face).length, 2);
    // One with a face keeps it, and answers back.
    await click('#scene [data-pumpkin="big"]');
    assert.equal((await called()).length, 1);
    // It is drawn in two layers, and wobbles in both, or the one behind shows.
    const wobble = await page.evaluate(() => {
      const both = [...document.querySelectorAll('[data-pumpkin="big"] .squish')];
      const moves = both.map((el) => el.getAnimations().find((a) => a.animationName === "wobble"));
      return { layers: both.length, moving: moves.filter(Boolean).length, together: new Set(moves.map((a) => a?.startTime)).size === 1 };
    });
    assert.deepEqual(wobble, { layers: 2, moving: 2, together: true });

    // They glow after dark; the whole ones don't.
    await go("2027-10-25T20:00");
    const night = await pumpkins();
    assert.deepEqual([night.big, night.small], [{ face: cut.big.face, lit: true }, { face: cut.small.face, lit: true }]);
    assert.ok(Object.entries(night).every(([key, p]) => p.lit === ["big", "small"].includes(key)));

    await go("2027-10-31T13:00");
    const day = await pumpkins();
    assert.deepEqual([day.big.face, day.small.face], [cut.big.face, cut.small.face], "yours are still yours");
    assert.ok(Object.entries(day).every(([key, p]) => ["big", "small"].includes(key) || OWN.includes(p.face)), JSON.stringify(day));
    // Not too late to do one properly.
    await click('#scene [data-pumpkin="barn"]');
    assert.ok(!OWN.includes((await pumpkins()).barn.face));
    await go("2028-10-24T13:00");
    assert.ok(Object.values(await pumpkins()).every((p) => !p.face), "new ones next year");
    await done();
  });

  await t.test("Halloween: everyone in costume, and a scarecrow that has moved", async () => {
    const { page, go, done } = await halloweenPage(b.context, errors);
    const looks = () =>
      page.evaluate(() => {
        const seen = (el) => !!el && el.getBoundingClientRect().width > 0;
        return { costumes: farm.animals.length > 0 && farm.animals.every((a) => seen(a.el.querySelector(".costume"))), any: [...document.querySelectorAll(".costume, .pail, .bedsheet")].some(seen), swan: !!document.querySelector("#scene .swan"), pumpkins: !!document.querySelector("#scene .pumpkin"), paper: !!document.querySelector("#scene .papered"), scarecrows: document.querySelectorAll("#scene .roaming").length };
      });
    const plain = { costumes: false, any: false, swan: false, pumpkins: false, paper: false, scarecrows: 0 };
    const spots = [];
    for (const time of ["09:00", "11:00", "13:00", "15:00"]) {
      await go(`2027-10-31T${time}`);
      assert.deepEqual(await looks(), { ...plain, costumes: true, any: true, swan: true, pumpkins: true, scarecrows: 1 }, time);
      const at = await page.evaluate(() => {
        const { x, y, k, pose, onPost } = halloween.state.crow;
        const box = document.querySelector("#scene .roaming").getBoundingClientRect();
        return { spot: `${Math.round(x)} ${pose}`, onPost: !!onPost, bare: !!document.querySelector("#scene .bare-post"), over: document.elementsFromPoint(box.x + box.width / 2, y - 70 * k).some((el) => el.closest("#bar, .card, #panel, #weather")) };
      });
      assert.equal(at.bare, !at.onPost, "a post with nobody on it, when he isn't");
      assert.ok(at.onPost || !at.over, "never where you can't see him");
      spots.push(at.spot);
    }
    assert.equal(new Set(spots).size, 4, `somewhere else each time: ${spots}`);
    // He never moves while you look.
    const still = await page.evaluate(() => JSON.stringify(halloween.state.crow));
    await page.waitForTimeout(2000);
    assert.equal(await page.evaluate(() => JSON.stringify(halloween.state.crow)), still);
    // They speak in character.
    const words = await page.evaluate(async () => (await import("./costumes.js")).IN_CHARACTER);
    await until(async () => page.evaluate((words) => farm.animals.some((a) => words[a.kind].includes(a.el.querySelector(".says").textContent)), words), "somebody to say something", 40_000);

    await go("2027-10-31T23:00");
    assert.equal((await looks()).paper, true, "the barn, that evening");
    await go("2027-10-31T23:59:55");
    await until(async () => JSON.stringify(await looks()) === JSON.stringify(plain), "all of it gone", 15_000);
    await done();
  });

  await t.test("Halloween: double-clicking the barn is meant to be frightening", async () => {
    const { page, go, rancher, said, done } = await halloweenPage(b.context, errors);
    await go("2027-10-31T15:00");
    await dblclickBarn(page);
    await until(async () => (await rancher())?.says === "BOO!", "a ghost", 15_000);
    assert.deepEqual(
      await page.evaluate(() => [".bedsheet", ".bedsheet .wings", ".head"].map((sel) => farm.rancher.el.querySelector(sel).getBoundingClientRect().width > 0)),
      [true, true, false]
    );
    await until(async () => (await said()).includes("hi, boss."), "somebody to know him", 6000);
    await until(async () => (await rancher())?.says === "…how did you know?", "him to wonder", 8000);
    await until(async () => (await said()).includes("the hat."), "the answer", 6000);
    await until(async () => (await rancher()) === null, "him to go in", 25_000);
    await until(async () => page.evaluate(() => halloween.ghost === null), "that to be the end of it", 4000);
    assert.equal(await page.evaluate(() => farm.fled.length), 0, "nobody ran");

    // Hidden halfway, nothing is left of it; and not when there is something else on.
    await dblclickBarn(page);
    await until(async () => page.evaluate(() => !!halloween.ghost), "him again");
    await page.click("#toggle-animals");
    await until(async () => page.evaluate(() => halloween.ghost === null), "it called off", 4000);
    await page.click("#toggle-animals");
    await go("2027-10-31T22:30:30");
    assert.equal(await page.evaluate(() => halloween.call()), false);
    await done();
  });

  await t.test("Halloween at dusk: from door to door with their pails, turnips at the last one, and paper on the barn", async () => {
    const { page, go, rancher, said, called, done } = await halloweenPage(b.context, errors);
    await go("2027-10-31T18:11:44");
    await until(async () => page.evaluate(() => halloween.bats > 8), "bats", 15_000);
    await until(async () => page.evaluate(() => halloween.out?.who.length >= 3), "them to get their pails", 15_000);
    assert.ok(await page.evaluate(() => halloween.out.who.every((a) => a.el.querySelector(".pail").getBoundingClientRect().width > 0)));
    const doors = await page.evaluate(() => halloween.out.houses.length);
    assert.equal(doors, await page.evaluate(() => [...document.querySelectorAll("#grid .card")].filter((el) => el.getBoundingClientRect().top > 40).length + 1), "every workspace, and the search box");
    await until(async () => page.evaluate(() => !!document.querySelector(".porch")), "a light to go on", 20_000);
    await until(async () => page.evaluate(() => halloween.out.who.some((a) => a.el.classList.contains("treated"))), "something in a pail", 8000);
    await until(async () => (await rancher())?.says === "trick-or-treaters!", "the last house", 15_000 + doors * 2000);
    assert.ok(await page.evaluate(() => farm.rancher.el.querySelector(".crate").getBoundingClientRect().width > 0));
    await until(async () => (await said()).includes("it's a turnip."), "disappointment", 30_000);
    assert.equal(await page.evaluate(() => document.querySelectorAll("#scene .papered").length), 0);
    await until(async () => page.evaluate(() => halloween.state.paper === 5), "the barn done", 30_000);
    assert.equal(await page.evaluate(() => document.querySelectorAll("#scene .papered > g").length), 5);
    await until(async () => (await called()).includes("not the barn!"), "him to notice", 8000);
    await until(async () => page.evaluate(() => !halloween.out), "it over", 12_000);
    assert.deepEqual(await page.evaluate(() => [farm.animals.filter((a) => a.job).length, document.querySelectorAll(".with-pail, .tossed").length]), [0, 0]);
    // It stays like that.
    await go("2027-10-31T21:00");
    assert.equal(await page.evaluate(() => document.querySelectorAll("#scene .papered > g").length), 5);

    // Called off in the middle, they come down from wherever they are.
    await go("2027-10-31T18:11:52");
    await until(async () => page.evaluate(() => halloween.out?.who.some((a) => a.aloft)), "one up there", 25_000);
    await b.call("setHolidaySettings", { patch: { on: false } });
    await until(async () => page.evaluate(() => !halloween.out && !document.querySelector(".with-pail, .halloween-time, #scene .pumpkin") && farm.animals.every((a) => !a.job && !a.aloft && a.state !== "fall")), "an ordinary evening", 8000);
    await b.call("setHolidaySettings", { patch: { on: true } });
    await done();
  });

  await t.test("Halloween at dusk: every workspace gets a visit, though things change in them meanwhile", async () => {
    const { page, go, done } = await halloweenPage(b.context, errors);
    const made = [];
    for (const name of ["Barn", "Coop", "Dairy", "Mill"]) made.push(await b.call("createWorkspace", { name }));
    await go("2027-10-31T18:11:44");
    await until(async () => page.evaluate(() => document.querySelectorAll("#grid .card").length >= 4), "the cards");
    // Where a light goes on: the workspace whose card is there, or the search box.
    await page.evaluate(() => {
      globalThis.visited = new Set();
      new MutationObserver((all) => {
        for (const el of all.flatMap((m) => [...m.addedNodes]).filter((el) => el.className === "porch")) {
          const at = el.getBoundingClientRect();
          const near = (el) => Math.hypot(el.getBoundingClientRect().x - at.x, el.getBoundingClientRect().y - at.y) < 3;
          visited.add([...document.querySelectorAll("#grid .cell")].find((cell) => near(cell.querySelector(".card")))?.dataset.ws ?? (near(document.getElementById("bar")) ? "bar" : "?"));
        }
      }).observe(document.getElementById("animals"), { childList: true });
      globalThis.firstCard = document.querySelector("#grid .card");
    });
    await until(async () => page.evaluate(() => halloween.out?.who.length >= 3), "them to get their pails", 15_000);
    let n = 0;
    await until(async () => {
      await b.call("renameWorkspace", { wsId: made[n++ % made.length], name: `Barn ${n}` });
      await page.waitForTimeout(500);
      return page.evaluate(() => visited.has("bar"));
    }, "the last house but one", 45_000);
    assert.ok(n > 5 && (await page.evaluate(() => /Barn \d/.test(document.getElementById("grid").textContent))), "the cards show the new names");
    assert.equal(await page.evaluate(() => firstCard.isConnected), true, "a workspace keeps its card");
    assert.deepEqual(await page.evaluate(() => [...visited].sort()), await page.evaluate(() => ["bar", ...[...document.querySelectorAll("#grid .cell")].map((el) => el.dataset.ws)].sort()));
    for (const wsId of made) await b.call("deleteWorkspace", { wsId });
    await done();
  });

  await t.test("Halloween at 10:31: the lights go out, and somebody taps the rancher on the shoulder", async () => {
    const { page, go, rancher, called, pumpkins, done } = await halloweenPage(b.context, errors);
    await go("2027-10-31T22:30:52");
    assert.ok(Object.values(await pumpkins()).every((p) => p.lit));
    // How many are lit, each time that changes.
    await page.evaluate(() => {
      globalThis.lights = [];
      setInterval(() => {
        const many = document.querySelectorAll('#scene [data-lit="true"]').length;
        if (lights.at(-1) !== many) lights.push(many);
      }, 50);
    });
    await until(async () => page.evaluate(() => !!document.querySelector(".eyes.open")), "eyes", 10_000);
    assert.deepEqual(await page.evaluate(() => [halloween.state.crow, !!document.querySelector("#scene .bare-post"), document.querySelectorAll("#scene .roaming").length]), [null, true, 0], "the post is empty");
    assert.ok(Object.values(await pumpkins()).every((p) => !p.lit));
    const lights = await page.evaluate(() => globalThis.lights);
    assert.ok(lights.length > 4 && lights.at(-1) === 0 && lights.every((n, i) => !i || n < lights[i - 1]), `one by one: ${lights}`);
    assert.ok(await page.evaluate(() => { const b = document.querySelector("#bar").getBoundingClientRect(); return !!document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.closest("#bar"); }), "you can still search");
    await until(async () => (await rancher())?.says === "who's there?", "him", 8000);
    assert.ok(await page.evaluate(() => farm.rancher.el.querySelector(".held-lantern").getBoundingClientRect().width > 0));
    await until(async () => (await rancher())?.says === "where's my scarecrow?", "him at the post", 25_000);
    const near = () =>
      page.evaluate(() => {
        const box = document.querySelector(".strawman").getBoundingClientRect();
        return Math.abs(box.x + box.width / 2 - farm.rancher.x) < 90 && farm.rancher.state === "peer";
      });
    await until(near, "somebody right behind him", 10_000);
    await until(async () => (await called()).includes("boo."), "boo", 10_000);
    await until(async () => (await rancher())?.says === "AAAAAAH!", "him to jump", 4000);
    await until(async () => Object.values(await pumpkins()).every((p) => p.lit), "the lights", 6000);
    await until(async () => page.evaluate(() => !!document.querySelector(".strawman.bowing")), "a bow", 8000);
    await until(async () => page.evaluate(() => !halloween.scare && !document.querySelector(".strawman, .lights-out, .eyes")), "it over", 15_000);
    assert.deepEqual(await page.evaluate(() => [halloween.state.crow.onPost, halloween.state.crow.hat, farm.animals.filter((a) => a.job).length]), [true, "rancher's", 0], "back on his post, with a new hat");
    await until(async () => (await rancher()) === null, "him indoors", 15_000);

    // For those who would rather nothing moved: costumes and pumpkins, and nobody jumps out.
    const still = await b.context.newPage();
    still.on("pageerror", (e) => errors.push(e.message));
    await still.emulateMedia({ reducedMotion: "reduce" });
    await go("2027-10-31T22:30:58", still, false);
    await still.waitForTimeout(4000);
    assert.deepEqual(
      await still.evaluate(() => [halloween.scare, halloween.bats, !!document.querySelector(".lights-out"), farm.animals.every((a) => a.el.querySelector(".costume").getBoundingClientRect().width > 0), document.querySelectorAll('#scene [data-lit="true"]').length > 5, halloween.call()]),
      [null, 0, false, true, true, false]
    );
    await still.close();
    await done();
  });

  await t.test("Veterans Day: caps and a uniform, a flag, and thank-you letters to post and to read", async () => {
    const { page, go, click, kept, done } = await veteransPage(b.context, errors);
    await go("2027-11-10T13:00");
    assert.equal(await page.evaluate(() => !!document.querySelector('#scene [data-mail], #scene .flagpole, .veterans-time')), false, "not yet");
    await go("2027-11-11T13:00");
    const seen = await page.evaluate(() => ({
      caps: farm.animals.every((a) => a.el.querySelector(".side-cap").getBoundingClientRect().width > 0),
      flag: veterans.state.flag.height,
      letters: veterans.state.letters,
      pile: !!document.querySelector('#scene [data-mail="pile"]'),
    }));
    assert.deepEqual(seen, { caps: true, flag: 1, letters: 6, pile: true });
    await click('#scene [data-mail="box"]');
    await until(async () => page.evaluate(() => farm.animals.some((a) => a.el.classList.contains("with-letter") && a.el.querySelector(".envelope").getBoundingClientRect().width > 0)), "somebody with a letter", 3000);
    await until(async () => page.evaluate(() => veterans.state.letters === 7), "it posted", 25_000);
    assert.equal((await kept()).posted, 1);
    // What it has to say can be read: it doesn't drop back behind the barn.
    const talker = () => page.evaluate(() => {
      const a = farm.animals.find((a) => !a.job && ["posted!", "don't tell him.", "first class!", "he'll love it."].includes(a.el.querySelector(".says").textContent));
      return a && { z: Number(a.el.style.zIndex), barn: Number(getComputedStyle(document.getElementById(["props-far", "props-mid", "props-front"][a.plane])).zIndex), first: !!(a.el.compareDocumentPosition(document.getElementById("props-far")) & Node.DOCUMENT_POSITION_PRECEDING) };
    });
    const spoke = await until(talker, "it to say so", 4000);
    assert.ok(spoke.z > spoke.barn || (spoke.z === spoke.barn && spoke.first), JSON.stringify(spoke));
    await until(async () => page.evaluate(() => farm.animals.every((a) => !a.job && !a.el.classList.contains("with-letter"))), "back to grazing", 4000);

    // The pile: another each time, then round again; anywhere else puts it down.
    const read = [];
    for (let i = 0; i < 8; i++) {
      await click('#scene [data-mail="pile"]');
      read.push(await page.evaluate(() => veterans.reading));
      await page.evaluate(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
    }
    assert.equal(new Set(read.slice(0, 7)).size, 7, `${read}`);
    assert.equal(read[7], read[0]);
    await click('#scene [data-mail="pile"]');
    await page.click(".letter");
    assert.notEqual(await page.evaluate(() => veterans.reading), read[1], "clicking one turns to the next");
    assert.ok(await page.evaluate(() => { const box = document.querySelector(".letter").getBoundingClientRect(); return box.x >= 0 && box.y >= 0 && box.right <= innerWidth && box.bottom <= innerHeight; }));
    await click([5, 5]);
    assert.equal(await page.evaluate(() => veterans.reading), null);

    // What was posted is still there in another tab that day, and not the next year.
    await go("2027-11-11T13:05");
    assert.equal(await page.evaluate(() => veterans.state.letters), 7);
    await go("2028-11-11T13:05");
    assert.equal(await page.evaluate(() => veterans.state.letters), 6);

    // With nothing to move: him by the flag, and a letter goes straight in.
    const still = await b.context.newPage();
    still.on("pageerror", (e) => errors.push(e.message));
    await still.emulateMedia({ reducedMotion: "reduce" });
    await go("2028-11-11T10:59:50", still, false);
    await until(async () => still.evaluate(() => !!document.querySelector(".rancher.posed")), "him saluting", 5000);
    await click('#scene [data-mail="box"]', still);
    assert.deepEqual(await kept(still), { year: 2028, posted: 1, read: 0 }, "the first one that year");
    await still.waitForTimeout(3000);
    assert.deepEqual(await still.evaluate(() => [veterans.duty, veterans.call()]), [null, false]);
    await still.close();
    await done();
  });

  await t.test("Veterans Day at eleven: an inspection, a medal and a flyover", async () => {
    const { page, go, rancher, said, done } = await veteransPage(b.context, errors);
    await go("2027-11-11T10:59:38");
    await until(async () => (await rancher())?.says === "morning, every—", "him, with a bucket", 30_000);
    assert.equal(await page.evaluate(() => document.getElementById("animals").classList.contains("decorated")), false);
    await until(async () => (await said()).includes("ten-HUT!"), "attention", 6000);
    await until(async () => page.evaluate(() => farm.animals.length >= 4 && farm.animals.every((a) => a.state === "salute")), "everyone to salute", 4000);
    assert.equal(await page.evaluate(() => veterans.skyTaken), true);
    await until(async () => (await said()).includes("for you."), "a present", 25_000);
    await until(async () => (await rancher())?.says === "thank you.", "him to find the words", 18_000);
    assert.equal(await page.evaluate(() => document.getElementById("animals").classList.contains("decorated")), true);
    await until(async () => page.evaluate(() => document.querySelectorAll(".tossed").length >= 4), "caps in the air", 8000);
    await until(async () => page.evaluate(() => document.querySelectorAll(".straggler").length === 1), "nine geese, and one more", 15_000);
    await until(async () => page.evaluate(() => !veterans.duty && !farm.rancher && farm.animals.every((a) => !a.job) && !document.querySelector(".capless, .tossed, .squared, .with-lid")), "back to work", 30_000);
    // He wears it all day.
    await go("2027-11-11T15:00");
    assert.equal(await page.evaluate(() => document.getElementById("animals").classList.contains("decorated")), true);
    await done();
  });

  await t.test("Veterans Day: double-click the barn and he marches them across the hill", async () => {
    const { page, go, rancher, said, done } = await veteransPage(b.context, errors);
    await go("2027-11-11T14:00");
    await dblclickBarn(page);
    await until(async () => (await rancher())?.says === "fall in!", "him", 5000);
    assert.equal(await page.evaluate(() => veterans.call()), false, "one at a time");
    await until(async () => (await rancher())?.says === "I don't know but I've been told…", "the call", 20_000);
    await until(async () => (await said()).includes("this here grass is mighty old!"), "the response", 6000);
    const order = await page.evaluate(() => veterans.duty.who.map((a) => Math.round(farm.rancher.x - a.x)));
    assert.ok(order.length >= 3 && order.every((dx, i) => dx > (i ? order[i - 1] : 0) + 40), `one behind another: ${order}`);
    await until(async () => (await rancher())?.says === "…other way, private.", "one going the wrong way", 30_000);
    await until(async () => (await said()).includes("…oh."), "it to notice", 5000);
    await until(async () => (await rancher())?.says === "dismissed!", "the end", 20_000);
    await until(async () => page.evaluate(() => !veterans.duty && farm.animals.every((a) => !a.job) && farm.fled.length === 0), "them to graze", 8000);
    await until(async () => (await rancher()) === null, "him indoors", 25_000);

    // Hidden halfway, nothing is left of it; and not when something else is about to begin.
    await dblclickBarn(page);
    await until(async () => page.evaluate(() => veterans.duty?.name === "march"), "again");
    await page.click("#toggle-animals");
    await until(async () => page.evaluate(() => veterans.duty === null), "it called off", 4000);
    await page.click("#toggle-animals");
    await go("2027-11-11T10:59:20");
    assert.equal(await page.evaluate(() => veterans.call()), false);
    await done();
  });

  await t.test("Veterans Day at sunset: the flag comes down, and two of them help him fold it", async () => {
    const { page, go, rancher, said, done } = await veteransPage(b.context, errors);
    await go("2027-11-11T16:41:36");
    await until(async () => page.evaluate(() => veterans.duty?.name === "retreat" && farm.rancher?.state === "haul"), "him at the pole", 40_000);
    await until(async () => (await rancher())?.says === "easy, now. corner to corner.", "it down", 30_000);
    assert.equal(await page.evaluate(() => veterans.state.flag), null);
    assert.equal(await page.evaluate(() => document.querySelector(".folding").dataset.shape), "flag");
    // Never on the ground.
    assert.ok(await page.evaluate(() => document.querySelector(".folding .spread").getBoundingClientRect().bottom < Math.min(...veterans.duty.who.map((a) => a.y)) - 2));
    for (const [shape, words] of [["laundry", "that's laundry."], ["boat", "that's a boat."], ["folded", "now THAT'S a flag."]]) {
      await until(async () => page.evaluate(([shape, words]) => farm.rancher?.bubble.textContent === words && document.querySelector(".folding").dataset.shape === shape, [shape, words]), words, 9000);
    }
    assert.ok((await said()).includes("it's a GOOD boat."));
    await until(async () => (await rancher())?.says === "thank you both.", "thanks", 9000);
    await until(async () => page.evaluate(() => !veterans.duty && !document.querySelector(".folding") && farm.animals.every((a) => !a.job)), "that done", 8000);
    await done();
  });

  await t.test("Veterans Day after dark: a fire, an old friend in a pickup, stories, and everyone asleep", async () => {
    const { page, go, rancher, said, called, done } = await veteransPage(b.context, errors);
    const fire = () => page.evaluate(() => document.querySelector(".camp")?.dataset.fire ?? null);
    const friend = () => page.evaluate(() => { const el = document.querySelector(".rancher.buddy"); return el && !el.hidden ? el.querySelector(".says").textContent : null; });
    await go("2027-11-11T16:59:44");
    assert.equal(await fire(), "set");
    await until(async () => (await rancher())?.says === "there we go.", "him with a match", 45_000);
    await until(async () => (await fire()) === "lit", "it to catch", 2000);
    await until(async () => (await called()).includes("honk honk!"), "a horn", 6000);
    await until(async () => (await friend()) === "you got old.", "a friend", 15_000);
    await until(async () => (await rancher())?.says === "you got here first.", "an answer", 5000);
    await until(async () => page.evaluate(() => farm.rancher?.state === "sit" && document.querySelector(".buddy").dataset.state === "sit" && veterans.duty.who.filter((a) => a.state === "posted").length >= 3), "everybody round the fire", 25_000);
    // Hiding him doesn't take the colour out of everybody else.
    assert.equal(await page.evaluate(() => { const el = document.querySelector(".rancher.buddy"); el.hidden = true; const { display, visibility } = getComputedStyle(el); el.hidden = false; return `${display} ${visibility}`; }), "block hidden");
    assert.deepEqual(await page.evaluate(() => [veterans.call(), farm.rancher.bubble.textContent]), [true, "barn's fine. sit down."], "he stays where he is");

    // Opened just after, there is a story at once: nobody is asleep yet, they are on their way over.
    await go("2027-11-11T17:01:30");
    await until(async () => (await rancher())?.state === "sit" && ((await rancher()).says || (await friend())), "somebody to begin", 15_000);
    const first = [(await rancher()).says, await friend()].join(" ");
    assert.ok(!/psst|good bunch|thanks for driving|jar lid/.test(first), first);

    // Later on they have been there a while, and have been listening to it.
    await go("2027-11-11T20:30");
    await until(async () => page.evaluate(() => farm.animals.length >= 4 && farm.animals.every((a) => a.state === "nap" && a.job)), "every last one asleep", 25_000);
    // At ten he goes home.
    await go("2027-11-11T21:59:36");
    await until(async () => (await friend()) === "same time next year?", "goodnight", 40_000);
    assert.equal(await fire(), "embers");
    await until(async () => (await rancher())?.says === "wouldn't miss it.", "him to say yes", 6000);
    await until(async () => page.evaluate(() => !veterans.duty && !document.querySelector(".pickup, .buddy") && farm.animals.every((a) => !a.job)), "him gone", 25_000);

    // Called off in the middle.
    await go("2027-11-11T19:00");
    await until(async () => (await friend()) !== null, "him again", 15_000);
    await b.call("setHolidaySettings", { patch: { on: false } });
    await until(async () => page.evaluate(() => !veterans.duty && !document.querySelector(".pickup, .buddy, .camp, .veterans-time, #scene [data-mail], #scene .flagpole") && farm.animals.every((a) => !a.job)), "an ordinary evening", 8000);
    await b.call("setHolidaySettings", { patch: { on: true } });
    await done();
  });

  await t.test("Thanksgiving: the harvest all week, and on the day a turkey, paper feathers and a net", async () => {
    const { page, go, rancher, tried, turkey, tap, duty, says, over, done } = await thanksgivingPage(b.context, errors);
    const farmyard = () => page.evaluate(() => ({
      harvest: document.querySelectorAll("#scene .harvest").length === 3,
      leaves: document.querySelectorAll(".drifting i").length > 5,
      turkey: !!thanksgiving.turkey,
      feathers: farm.animals.filter((a) => a.el.querySelector(".paper-tail").getBoundingClientRect().width > 0).length === farm.animals.length,
      table: !!document.querySelector(".feast"),
    }));
    await go("2027-11-21T13:00");
    assert.deepEqual(await farmyard(), { harvest: false, leaves: false, turkey: false, feathers: false, table: false }, "not yet");
    await go("2027-11-23T13:00");
    assert.deepEqual(await farmyard(), { harvest: true, leaves: true, turkey: false, feathers: false, table: false }, "that week");
    await go("2027-11-25T13:00");
    assert.deepEqual(await farmyard(), { harvest: true, leaves: true, turkey: true, feathers: true, table: false }, "the day");

    // It only gets out of the way at the last moment, and he catches himself.
    await tried(1);
    await go("2027-11-25T13:05");
    await tap();
    assert.equal(await page.evaluate(() => thanksgiving.duty.scheme), "net");
    assert.equal(await page.evaluate(() => thanksgiving.chase()), false, "one at a time");
    await tap();
    assert.equal((await turkey()).says, "gobble!");
    await until(async () => page.evaluate(() => farm.rancher?.el.classList.contains("with-net") && farm.rancher.el.querySelector(".net").getBoundingClientRect().width > 0), "him, with a net", 4000);
    await says("got it! …it's dark.", 25);
    assert.ok(await page.evaluate(() => !!document.querySelector(".dropped-card") && farm.rancher.el.classList.contains("netted")), "what he dropped");
    await says("not till four o'clock!");
    await over();
    assert.equal(await page.evaluate(() => thanksgiving.tries), 2);
    assert.deepEqual((await turkey()).wears, []);
    await until(async () => (await rancher()) === null, "him indoors", 25_000);

    // Hidden halfway, nothing is left of it.
    await tap();
    await until(async () => (await duty()) === "chase", "again", 2000);
    await page.click("#toggle-animals");
    await until(async () => page.evaluate(() => !thanksgiving.duty && !document.querySelector(".turkey")), "it called off", 4000);
    await page.click("#toggle-animals");
    await until(async () => (await turkey())?.wears.length === 0, "it back", 4000);

    // By himself at half past; and not at night.
    await go("2027-11-25T10:29:54");
    await until(async () => (await duty()) === "chase", "him after it by himself", 10_000);
    await go("2027-11-25T05:30");
    await until(async () => (await turkey()).pose === "sleep", "it asleep", 3000);
    await tap();
    assert.deepEqual([await duty(), (await turkey()).says], [null, "zzz…"]);
    await done();
  });

  await t.test("Thanksgiving: a haystack with feet, somebody's back, and two scarecrows", async () => {
    const { page, go, tried, turkey, tap, said, says, over, done } = await thanksgivingPage(b.context, errors);
    const scheme = () => page.evaluate(() => thanksgiving.duty?.scheme);
    await tried(2);
    await go("2027-11-25T13:05");
    await tap();
    assert.equal(await scheme(), "hay");
    await says("…was that always there?", 30);
    assert.deepEqual((await turkey()).wears, ["in-hay"]);
    await says("oof.");
    await says("I've been had by a haystack.");
    await over();

    await go("2027-11-25T13:05");
    await tap();
    assert.equal(await scheme(), "ride");
    await until(async () => (await said()).includes("behind you!"), "a warning", 30_000);
    const on = await page.evaluate(() => { const t = thanksgiving.turkey, a = thanksgiving.duty.mount; return { dx: Math.abs(t.x - a.x), up: a.y - t.y, z: t.z > Number(a.el.style.zIndex) }; });
    assert.ok(on.dx < 20 && on.up > 20 && on.z, JSON.stringify(on));
    await until(async () => (await turkey()).pose === "flat", "it to lie low", 4000);
    await says("HEY!", 14);
    await says("you were in on it!");
    await over();

    await go("2027-11-25T13:05");
    await tap();
    assert.equal(await scheme(), "crow");
    await says("…were there always two of you?", 25);
    assert.deepEqual((await turkey()).wears, ["as-crow"]);
    await says("much obliged.");
    await says("it had a MOUSTACHE and everything!", 14);
    await over();
    // And then from the beginning.
    await go("2027-11-25T13:05");
    await tap();
    assert.equal(await scheme(), "net");
    await done();
  });

  await t.test("Thanksgiving: double-click the barn for a parade, and the balloon gets away", async () => {
    const { page, go, rancher, duty, said, says, over, done } = await thanksgivingPage(b.context, errors);
    await go("2027-11-24T14:00");
    await dblclickBarn(page);
    await page.waitForTimeout(800);
    assert.equal(await duty(), null, "not the day before");
    await go("2027-11-25T14:00");
    await dblclickBarn(page);
    await says("it's parade time!", 5);
    assert.equal(await page.evaluate(() => thanksgiving.call()), false, "one at a time");
    await until(async () => (await said()).includes("that's ME!"), "one to see itself", 25_000);
    await says("and… march!");
    const float = await page.evaluate(() => {
      const box = document.querySelector(".balloon").getBoundingClientRect();
      return { wide: box.width, over: box.bottom < Math.min(...thanksgiving.duty.who.map((a) => a.y - 30)), ropes: document.querySelectorAll(".ropes path").length === thanksgiving.duty.who.length, feathers: !!document.querySelector(".balloon .paper-tail") };
    });
    assert.ok(float.wide > 140 && float.over && float.ropes, JSON.stringify(float));
    await says("hold on tight!", 20);
    await until(async () => page.evaluate(() => farm.animals.some((a) => a.state === "dangle")), "one off its feet", 5000);
    await says("LET GO!", 5);
    await until(async () => page.evaluate(() => !farm.animals.some((a) => a.state === "dangle")), "it to", 5000);
    await says("there it goes. same as last year.", 6);
    await until(async () => page.evaluate(() => document.querySelector(".balloon").getBoundingClientRect().bottom < 0), "it gone", 6000);
    await over();
    await until(async () => page.evaluate(() => farm.fled.length === 0 && farm.animals.length >= 4), "nobody lost", 2000);
    await until(async () => (await rancher()) === null, "him indoors", 25_000);

    // Not when he is about to run after the turkey.
    await go("2027-11-25T14:29:20");
    assert.equal(await page.evaluate(() => thanksgiving.call()), false);
    await done();
  });

  await t.test("Thanksgiving at four: a table, an invitation, a seat for the turkey, and what they are thankful for", async () => {
    const { page, go, turkey, duty, said, says, done } = await thanksgivingPage(b.context, errors);
    await go("2027-11-25T15:59:28");
    assert.equal(await page.evaluate(() => thanksgiving.table), null);
    await until(async () => (await duty()) === "dinner", "dinner", 12_000);
    assert.ok(await page.evaluate(() => !!document.querySelector(".feast.laying")));
    await says("turkey! hold on!", 25);
    // Everyone at a place of their own, and one place left.
    const seats = await page.evaluate(() => thanksgiving.duty.who.map((a) => a.job.seat));
    assert.ok(seats.length >= 4 && new Set(seats).size === seats.length, `${seats}`);
    assert.equal((await turkey()).wears.length, 0);
    await until(async () => page.evaluate(() => !!document.querySelector(".invitation")), "the invitation", 15_000);
    assert.match(await page.textContent(".invitation"), /you're invited/);
    assert.ok(await page.evaluate(() => { const box = document.querySelector(".invitation").getBoundingClientRect(); return box.x >= 0 && box.y >= 0 && box.right <= innerWidth && box.bottom <= innerHeight; }));
    await until(async () => (await turkey()).says === "…oh.", "it to understand", 10_000);
    await until(async () => (await turkey()).pose === "dine", "it to sit down", 5000);
    assert.deepEqual((await turkey()).wears, ["napkined"]);
    assert.equal(await page.evaluate(() => !!document.querySelector(".invitation")), false);
    await says("what's everybody thankful for?");
    assert.deepEqual(await page.evaluate(() => [thanksgiving.call(), farm.rancher.bubble.textContent]), [true, "barn's fine. pass the corn."], "he stays where he is");

    // Each has something to say; and one of them is thankful for your tabs.
    await go("2027-11-25T16:20");
    await says("what's everybody thankful for?", 25);
    const many = await page.evaluate(() => [...document.querySelectorAll(".card")].reduce((sum, el) => sum + Number(/(\d+) tabs?/.exec(el.textContent)?.[1] ?? 0), 0));
    const yours = many === 0 ? "no tabs open. so tidy." : many === 1 ? "your one tab." : many === 2 ? "both of your tabs." : `all ${many} of your tabs.`;
    const heard = new Set();
    await until(async () => ((await said()).forEach((words) => heard.add(words)), heard.has(yours)), `"${yours}"`, 40_000);
    assert.ok(["grass.", "also grass.", "nobody wearing red.", "long legs, short winters.", "YOU! and YOU! and YOU!", "seconds.", "the tablecloth. delicious."].filter((words) => heard.has(words)).length >= 2, [...heard].join(" | "));
    await until(async () => page.evaluate(() => [...document.querySelectorAll(".calls .says")].some((el) => el.textContent === "quack. (nobody asked about the pie.)")), "the duck", 15_000);

    // Smaller, they move up.
    const before = page.viewportSize();
    await page.setViewportSize({ width: 860, height: 700 });
    await until(async () => page.evaluate(() => { const box = document.querySelector(".feast svg").getBoundingClientRect(); return box.x >= 0 && box.right <= innerWidth && thanksgiving.turkey.x < innerWidth - 20 && thanksgiving.duty.who.every((a) => a.x > 0 && a.x < innerWidth); }), "everyone on the page", 8000);
    if (before) await page.setViewportSize(before);

    // Called off in the middle.
    await b.call("setHolidaySettings", { patch: { on: false } });
    await until(async () => page.evaluate(() => !thanksgiving.duty && !document.querySelector(".feast, .turkey, .drifting, .thanks-time, .dining, .invitation, #scene .harvest") && farm.animals.every((a) => !a.job)), "an ordinary afternoon", 8000);
    await b.call("setHolidaySettings", { patch: { on: true } });
    await done();
  });

  await t.test("Thanksgiving after dark: everyone full and asleep, and on Friday the turkey has his hat", async () => {
    const { page, go, rancher, turkey, tap, duty, says, over, done } = await thanksgivingPage(b.context, errors);
    await go("2027-11-25T20:00");
    await until(async () => page.evaluate(() => thanksgiving.duty?.name === "dinner" && farm.animals.every((a) => a.state === "nap" && a.job)), "every last one asleep", 25_000);
    await until(async () => (await rancher())?.state === "nap" && (await turkey()).wears.includes("in-hat"), "him too, and his hat gone", 15_000);
    assert.ok(await page.evaluate(() => farm.rancher.el.classList.contains("hatless")));
    // At nine he goes to bed.
    await go("2027-11-25T20:59:30");
    await says("…did I come out with a hat?", 45);
    await over();
    const nest = { pose: "sleep", wears: ["in-hat"] };
    const abed = async () => { const { pose, wears } = await turkey(); return { pose, wears }; };
    assert.deepEqual(await abed(), nest);

    await go("2027-11-26T10:00");
    assert.deepEqual(await abed(), nest);
    const on = await page.evaluate(() => { const box = document.querySelector(".feast svg").getBoundingClientRect(); const t = thanksgiving.turkey; return { across: t.x > box.x && t.x < box.right, table: t.y > box.y && t.y < box.bottom, level: document.querySelector(".feast").dataset.level }; });
    assert.deepEqual(on, { across: true, table: true, level: "2" });
    await tap();
    assert.ok(["five more minutes.", "zzz… pie…", "zzz… gobble…"].includes((await turkey()).says));
    await dblclickBarn(page);
    await says("…it looks better on you.", 25);
    assert.ok(await page.evaluate(() => farm.rancher.el.classList.contains("hatless")));
    await over();
    assert.deepEqual(await abed(), nest);
    await go("2027-11-27T10:00");
    assert.deepEqual([await turkey(), await page.evaluate(() => !!document.querySelector(".feast"))], [null, false]);

    // With nothing to move they are all at the table, and nobody runs anywhere.
    const still = await b.context.newPage();
    still.on("pageerror", (e) => errors.push(e.message));
    await still.emulateMedia({ reducedMotion: "reduce" });
    await go("2027-11-25T13:00", still, false);
    await until(async () => (await turkey(still))?.pose === "stand", "it", 5000);
    await tap(still);
    assert.deepEqual([await duty(still), await still.evaluate(() => thanksgiving.call())], [null, false]);
    await go("2027-11-25T16:20", still, false);
    await until(async () => still.evaluate(() => !!document.querySelector(".feast") && document.querySelector(".rancher.posed")?.dataset.state === "told" && thanksgiving.turkey.pose === "dine"), "them at the table", 5000);
    assert.ok(await still.evaluate(() => { const box = document.querySelector(".feast").querySelector("svg").getBoundingClientRect(); return farm.animals.slice(0, thanksgiving.table.many).every((a) => a.x > box.x - 40 && a.x < box.right); }));
    await go("2027-11-25T19:00", still, false);
    await until(async () => still.evaluate(() => farm.animals.slice(0, thanksgiving.table.many).every((a) => a.state === "nap")), "them asleep", 5000);
    await still.close();
    await done();
  });

  await t.test("Hanukkah: a menorah, scarves and coins, one more light every night, and the barn's old lantern", async () => {
    const { page, go, state, ask, done } = await hanukkahPage(b.context, errors);
    const looks = (on = page) => on.evaluate(() => ({ on: !!document.querySelector(".hanukkah-time"), lit: hanukkah.state?.lit.length ?? null, helper: hanukkah.state?.helper ?? null, oil: document.querySelector(".old-lantern")?.dataset.oil ?? null, drawn: document.querySelectorAll("#scene .menorah .flicker").length, pond: document.querySelectorAll("#scene .reflected path").length, coins: !!document.querySelector("#scene .gelt"), toy: !!document.querySelector(".dreidel.toy") }));
    const gone = { on: false, lit: null, helper: null, oil: null, drawn: 0, pond: 0, coins: false, toy: false };
    const dark = (oil) => ({ on: true, lit: 0, helper: "out", oil, drawn: 0, pond: 0, coins: true, toy: true });
    const burns = (many, oil = "lit") => ({ on: true, lit: many, helper: "lit", oil, drawn: many + 1, pond: many + 1, coins: true, toy: true });
    await go("2027-12-23T12:00");
    assert.deepEqual(await looks(), gone, "the day before");
    await go("2027-12-24T12:00");
    assert.deepEqual(await looks(), dark("low"));
    assert.equal(await ask(), "about one night's worth in there.");
    assert.ok(await page.evaluate(() => farm.animals.every((a) => getComputedStyle(a.el.querySelector(".knit")).display === "inline")), "a scarf each");
    await go("2027-12-24T20:00");
    assert.deepEqual(await looks(), burns(1));
    assert.equal(await ask(), "tonight's the last of it.");
    assert.deepEqual((await state()).lit, [1], "the first on the right");
    assert.ok(await page.evaluate(async () => { const { lampAt } = await import("./menorah.js"); return [1, 2, 3, 4, 5, 6, 7].every((i) => lampAt(i).x > lampAt(i + 1).x) && lampAt(0).y < lampAt(1).y; }), "from right to left, and the helper above them");
    await go("2027-12-25T12:00");
    assert.deepEqual(await looks(), dark("lit"));
    assert.equal(await ask(), "still going, the next morning.");
    await go("2027-12-25T16:50");
    assert.equal((await looks()).lit, 0, "not before it is dark on a Saturday");
    await go("2027-12-28T20:00");
    assert.deepEqual(await looks(), burns(5));
    assert.equal(await ask(), "5 nights on one night's oil.");
    // They burn on past midnight, not till morning.
    await go("2027-12-29T00:30");
    assert.equal((await looks()).lit, 5);
    await go("2027-12-29T01:30");
    assert.equal((await looks()).lit, 0);
    await go("2027-12-31T20:00");
    assert.deepEqual(await looks(), burns(8, "dry"));
    await go("2028-01-01T12:00");
    assert.deepEqual(await looks(), dark("dry"), "the last day");
    assert.equal(await ask(), "bone dry. it did its bit.");
    await go("2028-01-01T17:30");
    assert.deepEqual(await looks(), gone, "over at sunset");

    // Beside the workspace cards where they come down as far, not behind them.
    const size = page.viewportSize();
    await page.setViewportSize({ width: 1280, height: 800 });
    await go("2027-12-28T20:00");
    const beside = await page.evaluate(() => {
      const grid = document.getElementById("grid");
      grid.style.height = "430px"; // as with two rows of them
      return new Promise((done) => setTimeout(() => {
        const [cards, lamps] = [grid, document.querySelector("#scene .menorah")].map((el) => el.getBoundingClientRect());
        done({ reach: cards.bottom > lamps.top, clear: Math.round(cards.left - 6 - (hanukkah.state.x + 104 * hanukkah.state.k)), left: hanukkah.state.x - 104 * hanukkah.state.k });
      }, 700));
    });
    assert.ok(beside.reach && beside.clear >= 0 && beside.left >= 0, JSON.stringify(beside));
    if (size) await page.setViewportSize(size);

    // Switched off, and on again.
    await go("2027-12-28T20:00");
    await b.call("setHolidaySettings", { patch: { on: false } });
    await until(async () => (await looks()).on === false, "it put away", 5000);
    assert.deepEqual(await looks(), gone);
    await b.call("setHolidaySettings", { patch: { on: true } });
    await until(async () => (await looks()).lit === 5, "it back", 5000);

    // With nothing to move: as many are lit, nobody climbs, and a click is a turn.
    const still = await b.context.newPage();
    still.on("pageerror", (e) => errors.push(e.message));
    await still.emulateMedia({ reducedMotion: "reduce" });
    await go("2027-12-28T20:00", still, false);
    await until(async () => (await looks(still)).toy, "the dreidel", 5000);
    assert.deepEqual(await looks(still), burns(5));
    assert.deepEqual(await still.evaluate(() => [hanukkah.call(), hanukkah.duty]), [false, null]);
    await still.evaluate(() => document.querySelector(".dreidel.toy").click());
    assert.match(await still.textContent(".verdict"), /^. (nun|gimel|hei|shin): .+\. you have \d+\.$/);
    await still.close();
    await done();
  });

  await t.test("Hanukkah at sundown: up a ladder, the newest light first, and a look at the old lantern", async () => {
    const { page, go, rancher, state, duty, said, says, over, done } = await hanukkahPage(b.context, errors);
    await go("2027-12-28T16:35:50", page, false); // the sun sets at 16:36
    await until(async () => (await duty()) === "lighting", "it to begin", 25_000);
    assert.equal(await page.evaluate(() => hanukkah.call()), false, "he has something else to do");
    assert.deepEqual((await state()).lit, []);
    await until(async () => page.evaluate(() => !!document.querySelector(".ladder")), "the ladder", 25_000);
    await until(async () => (await state()).helper === null && page.evaluate(() => farm.rancher?.el.matches(".up-ladder.with-lantern")), "him on it, with the helper in his hand", 25_000);
    const order = [];
    let high = 0;
    await until(async () => {
      const now = await page.evaluate(() => ({ lit: hanukkah.state.lit, helper: hanukkah.state.helper, up: innerHeight - farm.rancher.y }));
      if (now.lit.length > order.length) order.push(...now.lit.slice(order.length));
      high = Math.max(high, now.up);
      return now.helper === "lit";
    }, "all of them", 30_000);
    assert.deepEqual(order, [5, 4, 3, 2, 1]);
    assert.ok(high > 150, `up the ladder: ${high}`);
    await says("five.", 8);
    await says("let's see how much is in there.", 12);
    await says("…it's empty.");
    await until(async () => (await said()).includes("check again."), "somebody to say so", 8000);
    await says("still empty.");
    await says("happy Hanukkah.");
    await over();
    assert.deepEqual([(await state()).lit, (await state()).helper], [[1, 2, 3, 4, 5], "lit"]);
    await until(async () => (await rancher()) === null, "him indoors", 25_000);

    // Called off halfway up.
    await page.goto(page.url());
    await until(async () => page.evaluate(() => farm.rancher?.el.matches(".up-ladder")), "him up it again", 60_000);
    await b.call("setHolidaySettings", { patch: { on: false } });
    await until(async () => page.evaluate(() => !hanukkah.duty && !document.querySelector(".ladder, .up-ladder, .old-lantern, .dreidel, .hanukkah-time, #scene .menorah") && farm.animals.every((a) => !a.job)), "an ordinary evening", 8000);
    await b.call("setHolidaySettings", { patch: { on: true } });
    await done();
  });

  await t.test("Hanukkah, the eighth night: all of them lit, round in a circle, and the lantern has been dry since the first", async () => {
    const { page, go, state, says, said, over, done } = await hanukkahPage(b.context, errors);
    await go("2027-12-31T16:20:40", page, false);
    await until(async () => (await state())?.lit.length === 8 && (await state()).helper === "lit", "all eight", 75_000);
    await says("all eight.", 8);
    await says("a one, a two…", 20);
    await until(async () => page.evaluate(() => hanukkah.duty.who.filter((a) => a.round?.near).length >= 4), "a ring of them", 12_000);
    const wide = await page.evaluate(async () => {
      const seen = new Set();
      for (let i = 0; i < 20; i++) {
        for (const a of hanukkah.duty.who) seen.add(a.x < hanukkah.state.x ? "left" : "right");
        await new Promise((r) => setTimeout(r, 100));
      }
      return { both: seen.size === 2, on: hanukkah.duty.who.every((a) => a.x > -20) };
    });
    assert.deepEqual(wide, { both: true, on: true });
    await says("other way!", 15);
    assert.equal(await page.evaluate(() => document.querySelector(".old-lantern").dataset.oil), "lit", "it waits until they are done");
    await says("…bone dry.", 30);
    assert.equal(await page.evaluate(() => document.querySelector(".old-lantern").dataset.oil), "dry");
    await until(async () => (await said()).includes("since when?"), "the question", 6000);
    await says("…since the first night.", 8);
    await says("happy Hanukkah, everybody.", 12);
    await over();

    // At midnight it is the New Year's, with the lamps still burning.
    await go("2027-12-31T23:59:50");
    await page.waitForTimeout(12_000);
    assert.deepEqual([(await state()).lit.length, await page.evaluate(() => hanukkah.duty), await page.evaluate(() => hanukkah.oil)], [8, null, "dry"]);
    await done();
  });

  await t.test("Hanukkah: dreidel for chocolate coins, by the rules, and what the goat does with its own", async () => {
    const { page, go, duty, over, done } = await hanukkahPage(b.context, errors);
    const purse = () => page.evaluate(() => structuredClone(hanukkah.purse));
    const spin = () => page.evaluate(() => document.querySelector(".dreidel.toy").click());
    const verdict = () => page.evaluate(() => { const el = document.querySelector(".verdict"); return el?.classList.contains("show") ? el.textContent.trim() : ""; });
    await go("2027-12-28T11:00");
    await page.waitForTimeout(2500);
    await spin();
    assert.equal(await duty(), "dreidel");
    await until(async () => (await purse()).pot >= 3, "everybody to put one in", 12_000);
    const begun = await purse();
    assert.equal(begun.you, 9);
    assert.equal(begun.seats.length, 3);
    assert.ok(begun.seats.some((s) => s.kind === "goat"), "the goat always plays");
    const first = await until(async () => /(nun|gimel|hei|shin):/.exec(await verdict())?.[1], "your turn", 8000);
    const won = { nun: 0, gimel: begun.pot, hei: Math.ceil(begun.pot / 2), shin: -1 }[first];
    await until(async () => (await purse()).you === 9 + won, `${first}: ${won}`, 3000);
    await spin(); // not yours
    await until(async () => (await verdict()) === "your go", "round to you", 40_000);
    assert.ok(await page.evaluate(() => document.querySelectorAll(".pile").length === 5 && document.querySelector(".verdict").classList.contains("beckons")));
    // Nothing is lost, but down the goat.
    const total = ({ you, pot, seats }) => you + pot + seats.reduce((sum, s) => sum + s.coins, 0);
    const after = await purse();
    assert.ok(total(after) <= 40 && total(after) >= 30, JSON.stringify(after));

    // The coins are there the next day, and not next year.
    await go("2027-12-29T11:00");
    await page.waitForTimeout(2000);
    assert.deepEqual(await purse(), after);
    // A goat that wins eats it.
    await page.evaluate(() => { const old = JSON.parse(localStorage.getItem("tabstead.hanukkah")); localStorage.setItem("tabstead.hanukkah", JSON.stringify({ ...old, you: 1, pot: 6, seats: [{ kind: "goat", coins: 5 }, ...old.seats.filter((s) => s.kind !== "goat")] })); });
    await go("2027-12-29T11:00");
    await page.waitForTimeout(2000);
    await spin();
    let ate = null;
    for (let i = 0; i < 6 && !ate; i++) {
      await until(async () => {
        const at = await page.evaluate(() => ({ crunch: farm.animals.some((a) => a.kind === "goat" && a.el.querySelector(".says").textContent === "*crunch*"), yours: !!document.querySelector(".verdict.beckons") }));
        if (at.crunch) ate = await purse();
        return at.crunch || at.yours;
      }, "the goat's turn, or yours", 45_000);
      if (!ate) await spin();
    }
    if (ate) assert.ok(ate.seats[0].coins <= 5, JSON.stringify(ate));
    // Left alone, they go back to the grass.
    await until(async () => page.evaluate(() => !!document.querySelector(".verdict.beckons")), "your go", 45_000);
    await over(60);
    assert.ok(await page.evaluate(() => !document.querySelector(".pile, .verdict, .tossed") && !!document.querySelector(".dreidel.toy")));
    await go("2028-12-13T11:00", page, false);
    await until(async () => (await purse())?.year === 2028, "a new year", 5000);
    assert.deepEqual(await purse(), { year: 2028, you: 10, pot: 0, seats: [] });
    await done();
  });

  await t.test("Hanukkah: double-click the barn for the dreidel he carved, and he can't get off it", async () => {
    const { page, go, rancher, duty, says, over, done } = await hanukkahPage(b.context, errors);
    await go("2027-12-23T14:00");
    await dblclickBarn(page);
    await page.waitForTimeout(600);
    assert.equal(await duty(), null, "not the day before");
    await go("2027-12-28T14:00");
    await dblclickBarn(page);
    await says("wait till you see THIS.", 5);
    assert.deepEqual([await duty(), await page.evaluate(() => hanukkah.call())], ["giant", false], "one at a time");
    await says("carved it myself.", 20);
    await says("whoa—", 10);
    const ride = await page.evaluate(async () => {
      const xs = [];
      let over = true;
      await new Promise((r) => setTimeout(r, 900));
      for (let i = 0; i < 40; i++) {
        const box = document.querySelector(".dreidel.giant").getBoundingClientRect();
        xs.push(farm.rancher.x);
        over &&= farm.rancher.x > box.left - 20 && farm.rancher.x < box.right + 20 && farm.rancher.y < box.bottom - box.height * 0.6;
        await new Promise((r) => setTimeout(r, 100));
      }
      return { over, far: Math.max(...xs) - Math.min(...xs), on: xs.every((x) => x > 0 && x < innerWidth) };
    });
    assert.ok(ride.over && ride.on && ride.far > 200, JSON.stringify(ride));
    await says("oof.", 12);
    await until(async () => page.evaluate(() => /(nun|gimel|hei|shin): /.test(document.querySelector(".verdict.big")?.textContent)), "how it fell", 5000);
    await says("next year, a smaller one.", 10);
    await until(async () => (await rancher()) === null, "him indoors with it", 40_000);
    await over();
    assert.equal(await page.evaluate(() => document.querySelectorAll(".dreidel.giant, .tossed").length), 0);
    // Not when the lamps are about to be lit; and New Year's Eve has its own.
    await go("2027-12-28T16:35:30", page, false);
    await until(async () => page.evaluate(() => !!globalThis.farm && !!hanukkah.now), "the page", 5000);
    assert.equal(await page.evaluate(() => hanukkah.call()), false);
    await go("2027-12-31T14:00");
    await dblclickBarn(page);
    await page.waitForTimeout(800);
    assert.equal(await duty(), null);
    await done();
  });

  await t.test("Christmas: a tree from December 1st, an ornament a day, and lights once it is dark", async () => {
    const { page, go, as, kept, tap, card, done } = await christmasPage(b.context, errors);
    const looks = (on = page) => on.evaluate(() => ({
      on: !!document.querySelector(".xm-time"), hung: document.querySelectorAll(".xm-tree .xm-orn").length, star: !!document.querySelector(".xm-star"),
      lit: !!document.querySelector("#scene .xm-lights.on"), strung: document.querySelectorAll("#scene .xm-lights").length, gifts: document.querySelectorAll(".xm-gift").length,
      hats: farm.animals.filter((a) => [".santahat", ".xm-antlers", ".xm-goggles"].some((what) => { const el = a.el.querySelector(what); return el && getComputedStyle(el).display !== "none"; })).length,
      sheep: document.querySelectorAll(".xm-snowman .xm-stack").length, deer: !!document.querySelector(".xm-deer"), over: !!document.querySelector(".xm-over-barn"),
    }));
    const gone = { on: false, hung: 0, star: false, lit: false, strung: 0, gifts: 0, hats: 0, sheep: 0, deer: false, over: false };
    const advent = { ...gone, on: true, strung: 2, sheep: 2 };
    await go("2026-11-30T12:00");
    assert.deepEqual(await looks(), gone, "the day before");
    await go("2026-12-01T12:00");
    assert.deepEqual(await looks(), advent);
    await tap(".xm-tree");
    assert.equal(await card(), "a party hat");
    await tap(".xm-tree");
    assert.equal(await card(), "that's all for today", "one a day");
    assert.deepEqual([(await looks()).hung, (await kept()).hung], [1, 1]);

    // Four days later: the ones that were missed, and no more.
    await go("2026-12-05T12:00");
    assert.equal((await looks()).hung, 1, "kept");
    for (let i = 0; i < 6; i++) await tap(".xm-tree");
    assert.equal((await looks()).hung, 5);
    assert.equal(await card(), "that's all for today");
    await tap('.xm-tree [data-orn="1"]');
    assert.equal(await card(), "a party hat", "what is this one?");

    // Two sheep, until there is snow.
    await go("2026-12-05T12:00&weather=71");
    await until(async () => page.evaluate(() => !!document.querySelector(".xm-snowman > svg") && !document.querySelector(".xm-stack")), "a real one", 5000);
    assert.ok(await page.evaluate(() => /M/.test(document.querySelector(".xm-snowman").innerHTML)));

    await go("2026-12-05T19:00");
    assert.equal((await looks()).lit, true, "in the evening");
    await go("2026-12-05T06:00");
    assert.equal((await looks()).lit, true, "and before the sun is up");
    await go("2026-12-01T06:00");
    assert.equal((await looks()).lit, false, "but not before the first evening");

    // The 24th, before and after the sleigh; and the 25th.
    await as({ hung: 20 });
    await go("2026-12-24T12:00");
    const eve = await looks();
    assert.deepEqual([eve.hung, eve.gifts, eve.deer, eve.over], [20, 0, false, false]);
    assert.equal(eve.hats, await page.evaluate(() => farm.animals.length), "something on every head");
    await go("2026-12-24T20:00");
    const late = await looks();
    assert.deepEqual([late.gifts, late.deer, late.over, late.lit], [9, true, true, true]);
    assert.equal(await page.evaluate(() => farm.animals.some((a) => a.kind === "pig")), false, "the pig is up there");
    await tap(".xm-gift");
    assert.equal(await card(), "for the sheep");
    assert.match(await page.textContent(".xm-says"), /not till morning!/);
    await go("2026-12-25T12:00");
    const day = await looks();
    assert.deepEqual([day.hung, day.gifts, day.star, day.deer], [24, 9, false, false], "somebody has hung the rest");
    await tap(".xm-tree");
    assert.equal(await card(), "the star");
    assert.equal((await looks()).star, true);
    await go("2026-12-26T12:00");
    assert.deepEqual(await looks(), gone, "over");

    // Clear of the page's boxes at any size.
    const size = page.viewportSize();
    for (const [width, height] of [[1280, 800], [1000, 700], [1680, 950], [760, 640]]) {
      await page.setViewportSize({ width, height });
      await go("2026-12-20T12:00&weather=0");
      const hit = await page.evaluate(() => {
        document.getElementById("grid").style.minHeight = "";
        const boxes = [...document.querySelectorAll("#bar, #grid .card, #weather .board")].map((el) => el.getBoundingClientRect()).filter((b) => b.width);
        const tree = document.querySelector(".xm-tree").getBoundingClientRect();
        const top = { left: tree.x + tree.width * 0.4, right: tree.x + tree.width * 0.6 };
        return { over: boxes.some((b) => b.right > tree.left && b.left < tree.right && b.bottom > tree.top + 4 && b.top < tree.bottom && !(b.right < top.left || b.left > top.right)), on: tree.left > -8 && tree.right < innerWidth + 8 && tree.bottom <= innerHeight, tall: tree.height };
      });
      assert.deepEqual([hit.over, hit.on], [false, true], `${width}×${height}: ${JSON.stringify(hit)}`);
      assert.ok(hit.tall > 70, `${width}×${height}: ${hit.tall}`);
    }
    if (size) await page.setViewportSize(size);

    // Switched off, and on again.
    await go("2026-12-05T12:00");
    await b.call("setHolidaySettings", { patch: { on: false } });
    await until(async () => (await looks()).on === false, "it put away", 5000);
    assert.deepEqual(await looks(), gone);
    await b.call("setHolidaySettings", { patch: { on: true } });
    await until(async () => (await looks()).hung === 5, "it back", 5000);

    // With nothing to move: it is all there, and can be clicked, but nothing begins.
    const still = await b.context.newPage();
    still.on("pageerror", (e) => errors.push(e.message));
    await still.emulateMedia({ reducedMotion: "reduce" });
    await go("2026-12-25T10:00", still, false);
    await until(async () => (await looks(still)).gifts === 9, "the presents", 5000);
    assert.deepEqual(await still.evaluate(() => [christmas.call(), christmas.duty]), [false, null]);
    for (const [i, who] of [[0, "for the sheep"], [8, "for the rancher"], [4, "for you"]]) {
      await still.evaluate((i) => document.querySelectorAll(".xm-gift")[i].click(), i);
      await until(async () => (await card(still)) === who, who, 3000);
    }
    assert.equal(await still.evaluate(() => !!document.querySelector("#scene .xm-hung") && !!document.querySelector(".xm-globe") && document.querySelectorAll(".xm-gift.open").length), 2);
    await still.evaluate(() => document.querySelector(".xm-globe").click());
    await still.close();
    await done();
  });

  await t.test("Christmas: the lights won't come on, and it is the goat", async () => {
    const { page, go, duty, hears, says, over, done } = await christmasPage(b.context, errors);
    await go("2026-12-15T12:00", page, false);
    const start = await page.evaluate(() => -christmas.into("lights") + 12 * 3600 - 4); // four seconds before
    const clock = [start / 3600, (start / 60) % 60, start % 60].map((v) => String(Math.floor(v)).padStart(2, "0")).join(":");
    await go(`2026-12-15T${clock}`, page, false);
    await until(async () => (await duty()) === "lights", "it to begin", 25_000);
    const lit = () => page.evaluate(() => !!document.querySelector("#scene .xm-lights.on"));
    await says("ta-da!", 25);
    assert.equal(await lit(), false, "nothing");
    await hears("it's the goat.");
    await says("it's not ALWAYS the goat.");
    assert.ok(await page.evaluate(() => !!document.querySelector(".xm-wire path") && farm.animals.some((a) => a.kind === "goat" && a.state === "munch")), "it is, though");
    await says("give me that.");
    await until(lit, "the lights", 5000);
    await says("…every year.");
    await over();
    assert.equal(await lit(), true);
    await done();
  });

  await t.test("Christmas Eve: a wish list, and when pigs fly", async () => {
    const { page, go, duty, hears, says, over, done } = await christmasPage(b.context, errors);
    await go("2026-12-24T12:23:54", page, false);
    await until(async () => (await duty()) === "lists", "the letters", 15_000);
    await says("mail for Santa! last call!", 5);
    await says("…to fly.", 40);
    await hears("just the once.");
    await says("when pigs fly!");
    await hears("…so, soon?");
    await over(20);

    const start = await page.evaluate(() => { const p = christmas.now; return p.seconds - christmas.into("sleigh") - 5; });
    const clock = [start / 3600, (start / 60) % 60, start % 60].map((v) => String(Math.floor(v)).padStart(2, "0")).join(":");
    await go(`2026-12-24T${clock}`, page, false);
    await until(async () => (await duty()) === "sleigh", "the sleigh", 15_000);
    const lead = () => page.evaluate(() => { const el = document.querySelector(".xm-sleigh .lead"); return el && [el.classList.contains("pig"), getComputedStyle(el).opacity, !!el.querySelector(".xm-goggles")]; });
    assert.deepEqual([await lead(), await page.evaluate(() => document.querySelectorAll(".xm-gift, .xm-deer").length)], [[false, "1", false], 0], "a reindeer in front, and nothing left yet");
    await hears("so I'm one short. can anybody here fly?", 35);
    await hears("that's a PIG.");
    await hears("oink.", 25);
    assert.deepEqual(await lead(), [true, "1", true], "a pig, in goggles");
    assert.equal(await page.evaluate(() => !!document.querySelector(".xm-deer")), true, "and the one with the cold by the barn");
    await hears("aaaaAAAAAH!");
    const low = await page.evaluate(async () => { let low = 0; for (let i = 0; i < 40; i++) { low = Math.max(low, document.querySelector(".xm-sleigh")?.getBoundingClientRect().bottom ?? 0); await new Promise((r) => setTimeout(r, 40)); } return low / innerHeight; });
    assert.ok(low > 0.6, `down to the field first: ${low}`);
    await says("I was having my cocoa.", 30);
    await until(async () => page.evaluate(() => !!document.querySelector(".xm-item.falls") && !farm.rancher.el.classList.contains("with-cocoa")), "the mug to fall", 10_000);
    await until(async () => page.evaluate(() => document.querySelectorAll(".xm-gift").length === 9), "the presents", 8000);
    await says("…I did say.", 15);
    await over();
    assert.equal(await page.evaluate(() => farm.animals.some((a) => a.kind === "pig")), false);
    // They come over again.
    assert.ok(await page.evaluate(() => (christmas.pass(), !!document.querySelector(".xm-sleigh.far .lead.pig"))));
    await until(async () => page.evaluate(() => !document.querySelector(".xm-sleigh")), "it to pass", 12_000);

    // And bring it back, at ten to twelve.
    await go("2026-12-24T23:49:55", page, false);
    await until(async () => (await duty()) === "home", "them", 15_000);
    await hears("best. night. EVER.", 15);
    await over();
    assert.deepEqual(await page.evaluate(() => [farm.animals.filter((a) => a.kind === "pig").length, !!document.querySelector(".xm-deer")]), [1, false]);
    await done();
  });

  await t.test("Christmas Eve at midnight: for a minute they speak in sentences, until the door opens", async () => {
    const { page, go, duty, said, says, over, done } = await christmasPage(b.context, errors);
    await go("2026-12-24T23:59:31", page, false);
    await until(async () => (await duty()) === "midnight", "it to begin", 15_000);
    await until(async () => page.evaluate(() => christmas.now.part === "day" && farm.animals.filter((a) => a.state === "kneel").length >= 3 && !!document.querySelector(".xm-over-barn.bright")), "them to kneel, under the star", 40_000);
    const heard = new Set();
    await until(async () => {
      for (const words of await said()) if (/^[A-Z].{30,}\.$/.test(words)) heard.add(words);
      return heard.has("And he is good to us. We ought to tell him so more often.");
    }, "what they have to say", 60_000);
    assert.ok(heard.size >= 4, [...heard].join(" / "));
    assert.ok(await page.evaluate(() => farm.animals.every((a) => { const b = a.bubble.getBoundingClientRect(); return !a.bubble.classList.contains("show") || (b.left >= 0 && b.right <= innerWidth); })), "on the page");
    await says("who's out here?");
    await until(async () => (await said()).some((words) => /^…\w+\.$/.test(words)), "somebody to moo", 6000);
    await says("…thought I heard somebody.");
    await over();
    await done();
  });

  await t.test("Christmas morning: sweaters for all of them, a photograph for him, and a snow globe that shakes the farm", async () => {
    const { page, go, kept, duty, tap, card, hears, says, over, done } = await christmasPage(b.context, errors);
    await go("2026-12-25T05:30");
    await tap(".xm-gift");
    assert.match(await page.textContent(".xm-says"), /not till six/);
    await go("2026-12-25T09:00");
    const open = (who) => page.evaluate((who) => document.querySelectorAll(".xm-gift")[["sheep", "horse", "bull", "cow", "you", "dog", "goat", "pig", "rancher"].indexOf(who)].click(), who);
    const wears = (kind, what) => page.evaluate(([kind, what]) => farm.animals.some((a) => a.kind === kind && getComputedStyle(a.el.querySelector(what)).display !== "none"), [kind, what]);
    assert.equal(await wears("sheep", ".xm-sweater"), false);
    await open("sheep");
    await open("goat");
    await hears("…this is wool.", 40);
    await until(async () => (await kept()).opened.length === 2, "both of them", 30_000);
    assert.deepEqual(await page.evaluate(() => christmas.kept.opened.toSorted()), ["goat", "sheep"]);
    assert.equal(await wears("sheep", ".xm-sweater"), true);
    await hears("delicious. thank her for me.", 30);
    assert.equal(await wears("goat", ".xm-yarn"), true, "what is left of it");
    await over(20);

    await open("rancher");
    await until(async () => (await duty()) === "photo", "him");
    await says("…it's a good photograph.", 40);
    assert.ok(await page.evaluate(() => { const b = farm.rancher.bubble.getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth; }), "all of it on the page");
    await over(40);
    await until(async () => page.evaluate(() => !!document.querySelector("#scene .xm-hung")), "it on the barn", 5000);

    await open("you");
    await until(async () => page.evaluate(() => !!document.querySelector(".xm-globe")), "a snow globe", 5000);
    await until(async () => (await card()) === "for you", "its card", 5000);
    // As it starts and a quarter of the way through, whatever else the browser is busy with.
    const lurched = await page.evaluate(() => {
      document.querySelector(".xm-globe").click();
      const far = farm.animals.map(({ el }) => {
        const shake = el.getAnimations().find((a) => a.effect.composite === "add");
        if (!shake) return 0;
        const [from, to] = [0, 215].map((time) => ((shake.currentTime = time), el.getBoundingClientRect())).map((b) => [b.x + b.width / 2, b.y + b.height / 2]);
        return Math.hypot(to[0] - from[0], to[1] - from[1]);
      });
      return { least: Math.min(...far), most: Math.max(...far) };
    });
    assert.ok(lurched.least > 5 && lurched.most < 60, `every one of them, and not across the page: ${JSON.stringify(lurched)}`);

    // It is all still so on another page (one the sheep turns up on: not all of them do every time).
    for (let i = 0; i < 12; i++) {
      await go("2026-12-25T18:00");
      if (await page.evaluate(() => farm.animals.some((a) => a.kind === "sheep"))) break;
    }
    await until(async () => wears("sheep", ".xm-sweater"), "it still in its sweater", 5000);
    assert.deepEqual(await page.evaluate(() => [document.querySelectorAll(".xm-gift.open").length, document.querySelectorAll(".xm-gift").length, !!document.querySelector(".xm-globe")]), [3, 8, true]);
    await done();
  });

  await t.test("Christmas: double-click the barn for a carol, and the goat holds the last note", async () => {
    const { page, go, duty, hears, says, over, done } = await christmasPage(b.context, errors);
    const ask = () => page.evaluate(() => document.getElementById("scene").dispatchEvent(new MouseEvent("dblclick", { bubbles: true, clientX: (barnAt.left + barnAt.right) / 2, clientY: (barnAt.top + barnAt.bottom) / 2 })));
    await go("2026-12-15T19:00");
    await ask();
    assert.equal(await duty(), "carol");
    assert.equal(await page.evaluate(() => christmas.call()), false, "one at a time");
    await says("and a one, and a two…", 20);
    await until(async () => page.evaluate(() => /^deck the halls/.test(document.querySelector(".xm-lyric")?.textContent ?? "")), "the first line", 8000);
    await until(async () => page.evaluate(() => /^la{12,}$/.test(document.querySelector(".says.xm-held")?.textContent ?? "")), "a very long la", 40_000);
    await says("STOP.");
    await until(async () => page.evaluate(() => christmas.duty?.popped), "a bulb to go", 10_000);
    await until(async () => page.evaluate(() => !document.querySelector("#scene .xm-lights.on")), "the lights out", 3000);
    await hears("…la.");
    await hears("without the goat.");
    await over(20);
    assert.ok(await page.evaluate(() => !!document.querySelector("#scene .xm-lights.on")), "and on again");

    // At Hanukkah it is the dreidel's, but for the two days.
    await go("2026-12-08T11:00");
    await ask();
    assert.deepEqual(await page.evaluate(() => [hanukkah.duty?.name ?? null, christmas.duty]), ["giant", null]);
    await go("2027-12-25T11:00");
    await ask();
    assert.deepEqual(await page.evaluate(() => [hanukkah.duty, christmas.duty?.name ?? null]), [null, "carol"]);
    await done();
  });

  await t.test("April Fools' Day: moustaches and swapped voices, five things to put right, the rancher chased, and visitors on a string", async () => {
    const page = await b.context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    const go = async (when, on = page, more = "") => {
      await on.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${when}&tz=America/New_York${more}`);
      await until(async () => on.evaluate(() => globalThis.farm && farm.animals.length >= 4 && farm.animals.every((a) => a.state !== "fall")), "the animals to land");
    };
    const looks = (on = page) =>
      on.evaluate(() => {
        const seen = (el, what) => getComputedStyle(el.querySelector(what)).display === "inline";
        return { dressed: farm.animals.filter((a) => seen(a.el, ".fools")).length, woolly: farm.animals.filter((a) => seen(a.el, ".woolhat")).length, of: farm.animals.length };
      });
    const wrong = (on = page) => on.evaluate(() => [...document.querySelectorAll("#scene [data-wrong]")].map((el) => el.dataset.wrong).sort());
    // A click in the middle of one, as the page would get it.
    const putRight = (key, on = page) =>
      on.evaluate((key) => {
        const box = document.querySelector(`#scene [data-wrong="${key}"]`).getBoundingClientRect();
        document.getElementById("scene").dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 }));
        return [...document.querySelectorAll(".put-right")].at(-1)?.textContent;
      }, key);

    await go("2027-03-31T12:00");
    await page.evaluate(() => localStorage.removeItem("tabstead.fools"));
    assert.equal((await looks()).dressed, 0, "not yet");
    assert.deepEqual(await wrong(), []);

    // In the cold the straw hat goes on instead of the woolly one.
    await go("2027-04-01T09:00", page, "&weather=0&temp=-5");
    const dressed = await looks();
    assert.deepEqual([dressed.dressed, dressed.woolly], [dressed.of, 0]);

    // The search box and the cards are not in on it.
    assert.equal(await page.evaluate(() => document.querySelectorAll("#bar [data-wrong], #grid [data-wrong], #weather [data-wrong]").length), 0);

    // Voices: everyone has somebody else's.
    const said = await page.evaluate(() => {
      const own = { sheep: "baa", cow: "moo", bull: "hmph", horse: "neigh", dog: "woof", pig: "oink", goat: "meh" };
      const heard = new Set();
      const watch = new MutationObserver((list) => { for (const m of list) { const el = m.target.closest?.(".animal"); if (el && Object.values(own).includes(m.target.textContent)) heard.add(`${el.classList[1]}:${m.target.textContent}`); } });
      watch.observe(document.getElementById("animals"), { subtree: true, childList: true });
      return new Promise((done) => {
        const poke = setInterval(() => { for (const a of farm.animals) if (["walk", "look", "graze", "nap"].includes(a.state)) a.until = a.clock; }, 60);
        const start = performance.now();
        const enough = setInterval(() => {
          if (performance.now() - start < (heard.size >= 2 ? 6000 : 25_000)) return;
          for (const timer of [poke, enough]) clearInterval(timer);
          watch.disconnect();
          done([...heard].map((x) => { const [kind, word] = x.split(":"); return own[kind] === word; }));
        }, 100);
      });
    });
    assert.ok(said.length >= 2, "some of them spoke");
    assert.ok(said.every((its) => !its), "none in its own voice");

    // Five things wrong. Put two right, and the next new tab carries on.
    await go("2027-04-01T10:00");
    await until(async () => (await wrong()).length === 5, "five things wrong");
    const five = await wrong();
    assert.equal(await putRight(five[0]), "1 of 5");
    assert.equal(await putRight(five[1]), "2 of 5");
    assert.deepEqual(await wrong(), five.slice(2));
    await go("2027-04-01T10:05");
    await until(async () => (await wrong()).join() === five.slice(2).join(), "the three that are left");
    await putRight(five[2]);
    await putRight(five[3]);
    assert.equal(await putRight(five[4]), "all five!");
    assert.deepEqual(await wrong(), []);
    await until(async () => page.evaluate(() => farm.animals.some((a) => a.bubble.textContent === "you got us!")), "them to own up", 5000);
    await go("2027-04-01T10:10");
    await until(async () => (await wrong()).length === 5, "a new round");

    // Double-click the barn: he comes out after them, and it goes the other way.
    await dblclickBarn(page);
    await until(async () => page.evaluate(() => farm.rancher?.state === "stroll" && farm.animals.filter((a) => a.state === "stare").length >= 3), "them all to look at him", 15_000);
    assert.equal(await page.evaluate(() => farm.animals.filter((a) => a.state === "flee").length), 0, "nobody runs");
    assert.ok(await page.evaluate(() => farm.animals.filter((a) => a.state === "stare" && Math.abs(farm.rancher.x - a.x) > 40).every((a) => a.dir === Math.sign(farm.rancher.x - a.x))), "facing him");
    await until(async () => page.evaluate(() => farm.rancher?.state === "gulp" && farm.rancher.bubble.textContent === "uh-oh"), "uh-oh", 15_000);
    const chase = await until(
      async () => page.evaluate(() => {
        const after = farm.animals.filter((a) => a.state === "charge");
        return farm.rancher?.state === "bolt" && after.length ? { way: farm.rancher.dir, behind: after.every((a) => (farm.rancher.x - a.x) * farm.rancher.dir > 0 && a.dir === farm.rancher.dir) } : null;
      }),
      "the charge", 10_000
    );
    assert.ok(chase.behind, "all of them behind him");
    await until(async () => page.evaluate(() => farm.rancher?.state === "hide" && !farm.mob), "him gone off the page", 15_000);
    assert.equal(await page.evaluate(() => farm.fled.length), 0, "and none of them");
    await until(async () => page.evaluate(() => farm.rancher?.state === "tiptoe" && farm.rancher.plane === 0), "him to tiptoe back", 12_000);
    await page.evaluate(() => { farm.rancher.stops = []; farm.rancher.x = farm.rancher.reach; });
    await until(async () => page.evaluate(() => farm.rancher === null), "him to be in again", 8000);

    // 4:01: the visitors. A cow goes up; then there he is on the roof.
    await go("2027-04-01T16:00:55");
    // All of them near: a cow from the far side of the page can be too late,
    // and then whoever is nearest goes up instead.
    await page.evaluate(() => {
      if (!farm.animals.some((a) => a.kind === "cow")) farm.bring("cow");
      farm.animals.forEach((a, i) => (a.x = 130 + i * 60));
    });
    const stage = () => page.evaluate(() => document.querySelector(".visitors")?.dataset.stage);
    await until(async () => (await stage()) === "lift", "the cow to go up", 45_000);
    const lifted = await page.evaluate(() => farm.animals.filter((a) => a.state === "lifted").map((a) => a.kind));
    assert.deepEqual(lifted, ["cow"]);
    assert.ok(await page.evaluate(() => farm.animals.filter((a) => a.state === "watch").length >= 2), "the rest watching");
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector(".visitors")).pointerEvents), "none", "clicks go through it");
    const low = await page.evaluate(() => farm.animals.find((a) => a.state === "lifted").y);
    await dblclickBarn(page);
    assert.equal(await page.evaluate(() => farm.rancher), null, "there is only one of him");
    await until(async () => page.evaluate(() => document.querySelector(".on-roof .says")?.textContent === "april fools!"), "april fools!", 15_000);
    assert.ok((await page.evaluate(() => farm.animals.find((a) => a.state === "lifted")?.y)) < low - 20, "she went up");
    await until(async () => page.evaluate(() => !document.querySelector(".visitors, .visit-rod, .on-roof") && !farm.gathering && farm.animals.every((a) => a.state !== "lifted")), "it all to be put away", 15_000);

    // With nothing moving: the hats, and five things that can be put right.
    const still = await b.context.newPage();
    still.on("pageerror", (e) => errors.push(e.message));
    await still.emulateMedia({ reducedMotion: "reduce" });
    await go("2027-04-01T16:01:02", still);
    await until(async () => (await wrong(still)).length === 5, "five things wrong");
    const quiet = await looks(still);
    assert.equal(quiet.dressed, quiet.of);
    assert.equal(await putRight((await wrong(still))[0], still), "1 of 5");
    await still.waitForTimeout(1200);
    assert.equal(await still.evaluate(() => document.querySelector(".visitors")), null, "no visitors");
    await still.evaluate(() => localStorage.removeItem("tabstead.fools"));
    await still.close();
    await page.close();
    assert.deepEqual(errors, []);
  });

  await t.test("animals drop in, land and move about", async () => {
    // A fresh lot: by now those first there have wandered off, and who came instead is down to chance.
    await page.reload();
    await page.locator(".card").first().waitFor();
    // Looked at in the same moment: one may hop to another field in the next.
    const spots = await until(
      async () => page.evaluate(() => farm.animals.length >= 4 && farm.animals.every((a) => a.state !== "fall") && farm.animals.map((a) => ({ kind: a.kind, x: a.x, y: a.y, perched: !!a.perch, ground: a.onGround }))),
      "the animals to land"
    );
    assert.ok(spots.every((a) => a.perched || a.ground), "every animal stands on something");
    assert.ok(new Set(spots.map((a) => a.kind)).size >= 4, "a mix of species");
    await until(
      async () => {
        const now = await page.evaluate(() => farm.animals.map((a) => a.x));
        return now.some((x, i) => Math.abs(x - spots[i]?.x) > 8);
      },
      "an animal to walk"
    );

    // One standing on the search box is carried along and dropped when the box goes away.
    await page.evaluate(() => {
      const box = document.getElementById("bar").getBoundingClientRect();
      const a = farm.animals[0];
      Object.assign(a, { x: box.left + box.width / 2, y: box.top - 40, vx: 0, vy: 0, perch: null, onGround: false, state: "fall" });
    });
    await until(async () => page.evaluate(() => farm.animals[0].perch?.id === "bar"), "it to land on the search box");
    await page.evaluate(() => (document.getElementById("bar").style.display = "none"));
    await until(async () => page.evaluate(() => farm.animals[0].perch?.id !== "bar" && (farm.animals[0].onGround || !!farm.animals[0].perch)), "it to fall onto something below");
    await page.evaluate(() => (document.getElementById("bar").style.display = ""));

    // Double-clicking an animal makes a young one of its kind, which grows up.
    await until(async () => page.evaluate(() => farm.animals.every((a) => a.onGround || !!a.perch)), "the animals to settle");
    // One that stands clear of the others, so the clicks land on it.
    const parent = await until(
      () =>
        page.evaluate(() => {
          const a = farm.animals.find((x) => (x.onGround || x.perch) && farm.animals.every((y) => y === x || Math.hypot(y.x - x.x, y.y - x.y) > 110));
          if (!a) return null;
          a.el.id = "parent";
          // Nobody walks in front of it meanwhile.
          for (const y of farm.animals) Object.assign(y, { state: "graze", until: y.clock + 6 });
          return { kind: a.kind, skin: a.skin };
        }),
      "an animal standing on its own"
    );
    assert.match(parent.skin, /^[0-4]-(plain|socks|patch|saddle)-(nothing|bell|bow|flower|bandana|tag)$/);
    assert.equal(await page.locator("#parent").getAttribute("data-skin"), parent.skin);
    const youngOnes = () => page.evaluate(() => farm.animals.filter((a) => a.grown < 1).map((a) => ({ kind: a.kind, grown: a.grown, scale: a.scale, full: a.species.scale })));
    await page.locator("#parent").click({ force: true });
    await page.waitForTimeout(700);
    assert.equal((await youngOnes()).length, 0, "one click makes nothing");
    await page.locator("#parent").dblclick({ force: true });
    const [young] = await until(async () => {
      const list = await youngOnes();
      return list.length === 1 && list;
    }, "a young one to appear");
    assert.equal(young.kind, parent.kind);
    assert.ok(young.grown < 1 && young.scale < young.full, "it starts small");
    const later = await until(async () => {
      const [now] = await youngOnes();
      return now && now.grown > young.grown && now.grown;
    }, "it to grow");
    assert.ok(later <= 1);
    assert.equal(
      await page.evaluate(() => {
        while (farm.animals.length < 40) farm.breed(farm.animals[0]);
        return farm.breed(farm.animals[0]);
      }),
      null,
      "the herd stops at forty"
    );

    await page.locator("#toggle-animals").click();
    assert.equal(await page.locator(".animal").count(), 0);
    await page.locator("#toggle-animals").click();
    await page.locator(".animal").first().waitFor();
  });

  await t.test("animals stand on all three hills, smaller the further away", async () => {
    await until(async () => page.evaluate(() => farm.animals.length >= 3), "three animals to be about", 30_000);
    // Put one on each, by letting go of it just above that hill's line.
    const got = await page.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const lines = [0.66 - 0.05 * Math.sin(0.5 * Math.PI * 1.35 + 0.35), 0.785 - 0.03 * Math.sin(0.5 * Math.PI * 1.7 + 2.1)].map((f) => f * innerHeight);
      const out = [];
      for (const [i, plane] of [0, 1, 2].entries()) {
        const a = farm.animals[i];
        a.perch = null;
        a.onGround = false;
        a.plane = plane;
        a.x = innerWidth / 2 + (i - 1) * 90;
        a.y = (plane === 0 ? lines[0] : plane === 1 ? lines[1] : innerHeight - 100) - 40;
        a.vx = 0;
        a.vy = 0;
        a.state = a.el.dataset.state = "fall";
      }
      await wait(900);
      for (const a of farm.animals.slice(0, 3)) out.push({ plane: a.plane, ground: a.onGround, y: a.y, ratio: a.scale / (a.species.scale * a.grown), z: Number(a.el.style.zIndex) });
      return { out, lines };
    });
    assert.ok(got.out.every((a) => a.ground), "each landed on a hill");
    assert.ok(Math.abs(got.out[0].y - got.lines[0]) < 12 && Math.abs(got.out[1].y - got.lines[1]) < 12, "on the far and middle hills' lines");
    assert.ok(got.out[0].y < got.out[1].y && got.out[1].y < got.out[2].y);
    assert.ok(got.out[0].ratio < got.out[1].ratio && got.out[1].ratio < got.out[2].ratio, "further is smaller");
    assert.ok(Math.abs(got.out[2].ratio - 1.15) < 0.03);
    assert.deepEqual(got.out.map((a) => a.z), [1, 3, 5], "nearer ones are drawn in front");
  });

  await t.test("what stands on a hill is in front of that hill's animals; birds fly by", async () => {
    const layers = await page.evaluate(() =>
      ["props-far", "props-mid", "props-front"].map((id) => {
        const el = document.getElementById(id);
        return { z: Number(getComputedStyle(el).zIndex), drawn: el.childElementCount > 0, inLayer: el.parentElement.id === "animals", cut: el.style.clipPath.includes("evenodd") };
      })
    );
    // Animals are at 1, 3 and 5: each hill's things are one above its animals.
    assert.deepEqual(layers.map((l) => l.z), [2, 4, 6]);
    assert.ok(layers.every((l) => l.drawn && l.inLayer && l.cut), "drawn among the animals, and cut away over the cards");
    // The fence is drawn again there, so the rushes in the pond, nearer than it, are too.
    assert.ok(await page.evaluate(() => {
      const [there, again] = ["#scene .rushes", "#props-mid .rushes"].map((sel) => document.querySelector(sel).getBoundingClientRect());
      return again.width > 0 && Math.abs(there.x - again.x) < 1 && Math.abs(there.y - again.y) < 1;
    }), "and the rushes in front of the fence");
    const flock = await page.evaluate(() => {
      const el = flyBirds({ count: 3, seconds: 0.4 });
      el.dataset.test = "1"; // the page sends flocks of its own, which take longer
      return { birds: el.querySelectorAll(".bird").length, inSky: el.parentElement.id === "birds" };
    });
    assert.deepEqual(flock, { birds: 3, inSky: true });
    // Each lot its own way: songbirds, geese in a V behind the first, a crow alone.
    const lots = await page.evaluate(() =>
      ["songbirds", "geese", "crow"].map((way) => {
        const el = flyBirds({ way, fromLeft: way !== "geese", seconds: 0.5 });
        el.dataset.test = "1";
        const birds = [...el.children];
        const spots = birds.map((b) => ({ x: parseFloat(b.style.left), y: parseFloat(b.style.top) }));
        return {
          way,
          kinds: [...new Set(birds.map((b) => b.classList[1]))],
          many: birds.length,
          behind: spots.slice(1).every((p) => (way === "geese" ? p.x > spots[0].x : p.x < spots[0].x)),
          sides: [1, -1].every((s) => spots.some((p) => Math.sign(p.y - spots[0].y) === s)),
          turned: getComputedStyle(birds[0].firstElementChild).transform.startsWith("matrix(-1"),
          faces: birds.every((b) => b.querySelector(".head") && b.querySelectorAll(".wing").length === 2),
          beating: birds.every((b) => b.getAnimations({ subtree: true }).length === 3 && b.getAnimations({ subtree: true }).every((a) => a.effect.getKeyframes().length > 2)),
        };
      })
    );
    const [songbirds, geese, crow] = lots;
    assert.ok(lots.every((l) => l.faces && l.beating && l.behind), JSON.stringify(lots));
    assert.ok(songbirds.many >= 2 && songbirds.many <= 5 && songbirds.kinds.every((k) => ["bluebird", "robin", "goldfinch"].includes(k)) && !songbirds.turned);
    assert.ok(geese.many >= 5 && geese.many <= 9 && geese.kinds.join() === "goose" && geese.sides && geese.turned, "a V, facing the way it goes");
    assert.deepEqual([crow.many, crow.kinds], [1, ["crow"]]);
    await until(async () => page.evaluate(() => document.querySelectorAll("#birds .flock[data-test]").length === 0), "the birds to fly off");
    // Up with the sun, and asleep once it is down.
    const other = await b.context.newPage();
    const awake = [];
    for (const time of ["03:00", "12:00", "22:30"]) {
      await other.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=2026-06-22T${time}&tz=America/New_York`);
      awake.push(await other.evaluate(() => birdsAwake()));
    }
    await other.close();
    assert.deepEqual(awake, [false, true, false]);
  });

  await t.test("birds land on the fence, the barn and the search box, are shy of the pointer and of typing, and sleep at night", async () => {
    const bird = await b.context.newPage();
    bird.on("pageerror", (e) => errors.push(e.message));
    const go = (time, more = "") => bird.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=2026-06-22T${time}&tz=America/New_York${more}`);
    const all = () => bird.evaluate(() => roost.all.filter((b) => b.kind !== "owl").map((b) => ({ kind: b.kind, place: b.place, state: b.state, pose: b.c.el.dataset.pose, x: b.x, y: b.y, z: Number(b.c.el.style.zIndex) })));
    // Others come of their own accord meanwhile: only those there now.
    const mark = () => bird.evaluate(() => { for (const b of roost.all) b.c.el.dataset.mine = "1"; });
    const marked = (state) => bird.evaluate((state) => roost.all.filter((b) => b.c.el.dataset.mine && b.place === "fence").every((b) => b.state === state), state);
    const none = async (what) => until(async () => bird.evaluate(() => !document.querySelector(".visitor[data-mine]")), what, 12_000);
    // Nobody else about, so that only what the test does scares them.
    const alone = () => bird.evaluate(() => farm.stop());

    await go("12:00");
    await until(async () => bird.evaluate(() => !!globalThis.farm && !!globalThis.roost), "the farm");
    await alone();
    for (const [place, z] of [["fence", 4], ["roof", 2], ["box", 8]]) {
      assert.ok((await bird.evaluate((place) => roost.arrive(2, place), place)) >= 1, place);
      await until(async () => (await all()).filter((b) => b.place === place && b.state === "sat").length >= 1, `one on the ${place}`, 9000);
      const got = (await all()).find((b) => b.place === place && b.state === "sat");
      assert.equal(got.z, z, "in front of what it sits on");
      assert.ok(["bluebird", "robin", "goldfinch"].includes(got.kind));
    }
    const top = await bird.evaluate(() => document.getElementById("bar").getBoundingClientRect().top);
    assert.ok((await all()).filter((b) => b.place === "box" && b.state === "sat").every((b) => b.y <= top + 1.5));
    assert.equal(await bird.evaluate(() => getComputedStyle(document.querySelector(".visitor")).pointerEvents), "none", "clicks go through them");
    // Typing clears the search box, and only that; none come back to it while
    // there is something in it. (Then the results push the cards over the fence.)
    const typed = await bird.evaluate(() => {
      const query = document.getElementById("query");
      query.value = "a";
      query.dispatchEvent(new Event("input", { bubbles: true }));
      const of = (place) => roost.all.filter((b) => b.place === place).map((b) => b.state);
      return { box: of("box"), fence: of("fence"), more: roost.arrive(1, "box") };
    });
    assert.ok(typed.box.length && typed.box.every((s) => s === "out"));
    assert.ok(typed.fence.some((s) => s !== "out"));
    assert.equal(typed.more, 0);
    await bird.fill("#query", "");
    await until(async () => bird.evaluate(() => document.getElementById("panel").hidden), "the results to close");
    // The pointer: "!" and off.
    await until(async () => bird.evaluate(() => roost.all.some((b) => b.place === "fence" && b.state !== "out") || roost.arrive(2, "fence") > 0), "some on the fence");
    await mark();
    await until(async () => marked("sat"), "them all on the fence", 6000);
    // It and the ones beside it; any further along the fence may stay.
    const near = await bird.evaluate(() => {
      const mine = roost.all.filter((b) => b.c.el.dataset.mine && b.place === "fence");
      for (const b of mine) if (Math.abs(b.x - mine[0].x) > 90) delete b.c.el.dataset.mine;
      return { x: mine[0].x, y: mine[0].y };
    });
    await bird.mouse.move(near.x - 8, near.y - 10);
    await until(async () => marked("out"), "them to be off", 3000);
    await mark();
    await bird.evaluate(() => roost.scare());
    await none("all of them gone");

    // Hiding the animals keeps the birds off too, and so does rain.
    await bird.evaluate(() => roost.arrive(1, "fence"));
    await bird.click("#toggle-animals");
    await until(async () => (await all()).length === 0, "none with the animals hidden", 12_000);
    await bird.click("#toggle-animals");
    await go("23:00", "&weather=65&temp=12");
    await bird.waitForTimeout(1500);
    assert.deepEqual(await all(), []);

    // Asleep when the page opens at night; the pointer gets one to open an eye.
    await go("23:00");
    await until(async () => { const b = await all(); return b.length >= 2 && b.length <= 4 && b.every((o) => o.state === "sat" && o.pose === "sleep" && o.place !== "box"); }, "two to four asleep");
    const one = (await all())[0];
    await bird.mouse.move(one.x - 5, one.y - 8);
    await until(async () => (await all())[0].pose === "peek", "an eye open", 2000);
    await until(async () => (await all())[0].pose === "sleep", "it to sleep on", 6000);
    assert.equal((await all())[0].state, "sat");

    // Sunrise wakes them.
    await go(await beforeSunrise(bird));
    await until(async () => { const b = await all(); return b.length >= 2 && b.every((o) => o.pose === "sleep"); }, "them asleep before sunrise", 3000);
    await alone();
    await bird.waitForTimeout(4000);
    await bird.evaluate(() => dispatchEvent(new Event("resize"))); // the sky is looked at anew
    await until(async () => (await all()).every((b) => b.pose !== "sleep"), "them all awake", 9000);

    // With nothing moving, two sit there.
    await bird.emulateMedia({ reducedMotion: "reduce" });
    await go("12:00");
    await until(async () => (await all()).length === 2, "two of them");
    const still = await all();
    await bird.waitForTimeout(1500);
    assert.deepEqual(await all(), still);
    await bird.close();
    assert.deepEqual(errors, []);
  });

  await t.test("a bird rides on an animal's back while it stands, walks and hops, until it runs", async () => {
    const bird = await b.context.newPage();
    bird.on("pageerror", (e) => errors.push(e.message));
    const go = async (time) => {
      await bird.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=2026-06-22T${time}&tz=America/New_York`);
      await until(async () => bird.evaluate(() => !!globalThis.farm && !!globalThis.roost), "the farm");
    };
    // One comes to whichever animal it likes, which then stays there grazing.
    const mount = () =>
      until(async () => bird.evaluate(() => {
        if (!roost.arrive(1, "back")) return false;
        globalThis.rider = roost.all.at(-1);
        globalThis.mount = rider.on;
        mount.stays = true;
        doing("graze");
        return true;
      }), "one on its way to an animal", 20_000);
    const helpers = () => bird.evaluate(() => {
      globalThis.doing = (state) => { mount.state = mount.el.dataset.state = state; mount.until = Infinity; };
    });
    const now = () => bird.evaluate(() => ({ state: rider.state, pose: rider.c.el.dataset.pose, dx: rider.x - mount.x, dy: mount.y - rider.y, z: Number(rider.c.el.style.zIndex), on: Number(mount.el.style.zIndex), x: mount.x, dir: mount.dir, scale: mount.scale, kind: mount.kind }));

    await go("12:00");
    await helpers();
    await mount();
    await until(async () => (await now()).state === "sat", "it to be on its back", 9000);
    const there = await now();
    assert.notEqual(there.kind, "dog");
    assert.equal(there.z, there.on, "in among the animals of that field");
    assert.ok(Math.abs(there.dx + 10 * there.dir * there.scale) < 3 && there.dy > 30 * there.scale && there.dy < 48 * there.scale, JSON.stringify(there));
    assert.equal(await bird.evaluate(() => roost.all.filter((b) => b.on === mount).length), 1);

    // Along with it, whichever way it goes.
    await bird.evaluate(() => { doing("walk"); mount.dir = mount.x < innerWidth / 2 ? 1 : -1; mount.el.dataset.dir = mount.dir > 0 ? "right" : "left"; });
    await bird.waitForTimeout(1800);
    const along = await now();
    assert.ok(Math.abs(along.x - there.x) > 8, "it has walked");
    assert.equal(along.state, "sat");
    assert.ok(Math.abs(along.dx + 10 * along.dir * along.scale) < 4, JSON.stringify(along));

    // Over it while it hops, and down again.
    await bird.evaluate(() => { mount.vy = -330; mount.vx = 0; mount.perch = null; mount.onGround = false; doing("fall"); });
    await until(async () => (await now()).pose === "fly", "it to flutter", 2000);
    await until(async () => bird.evaluate(() => mount.state !== "fall" && (doing("graze"), true)), "the animal to land", 4000);
    await until(async () => { const b = await now(); return b.state === "sat" && !["fly", "land"].includes(b.pose); }, "it to settle again", 4000);

    // The rancher: the animal runs, and it is off.
    await bird.evaluate(() => farm.chase(barnAt.door));
    await until(async () => (await now()).state === "out", "it to be off", 15_000);

    // The pointer; and nobody rides at night, or with no animals.
    await go("12:00");
    await helpers();
    await mount();
    await until(async () => (await now()).state === "sat", "another on an animal", 9000);
    const at = await bird.evaluate(() => ({ x: rider.x, y: rider.y }));
    await bird.mouse.move(at.x - 6, at.y - 10);
    await until(async () => (await now()).state === "out", "it to shy at the pointer", 3000);
    assert.equal(await bird.evaluate(() => { farm.stop(); return roost.arrive(1, "back"); }), 0);
    await go("23:00");
    await until(async () => bird.evaluate(() => farm.animals.some((a) => ["graze", "look", "nap"].includes(a.state))), "one standing about at night", 20_000);
    assert.equal(await bird.evaluate(() => roost.arrive(1, "back")), 0);
    await bird.close();
    assert.deepEqual(errors, []);
  });

  await t.test("the crow sits on the scarecrow's hat and minds nobody, until the rancher has shooed it twice; then it is back", async () => {
    const bird = await b.context.newPage();
    bird.on("pageerror", (e) => errors.push(e.message));
    const go = async (at) => {
      await bird.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${at}&tz=America/New_York`);
      await until(async () => bird.evaluate(() => !!globalThis.farm && !!globalThis.roost), "the farm");
    };
    const crow = () => bird.evaluate(() => { const c = roost.all.find((b) => b.kind === "crow"); return c && { state: c.state, pose: c.c.el.dataset.pose, says: c.c.el.querySelector(".says").textContent, x: c.x, y: c.y, dir: c.dir, z: Number(c.c.el.style.zIndex), pest: !!roost.pest() }; });

    await go("2026-06-22T12:00");
    assert.equal(await bird.evaluate(() => roost.arrive(1, "hat")), 1);
    assert.equal(await bird.evaluate(() => roost.arrive(1, "hat")), 0, "there is only one");
    await until(async () => (await crow())?.state === "sat", "it on the hat", 9000);
    const there = await crow();
    assert.ok(Math.abs(there.x - (await bird.evaluate(() => innerWidth)) * 0.895) < 1);
    assert.equal(there.z, 6, "among what stands on the nearest field");
    // The pointer right beside it gets a look, and that is all.
    await bird.mouse.move(there.x - 20, there.y - 10);
    await until(async () => (await crow()).pose === "stare", "it to look", 2000);
    assert.equal((await crow()).dir, -1);
    await bird.waitForTimeout(1200);
    assert.equal((await crow()).state, "sat");

    // The field is cleared; then it is the crow's turn.
    await bird.evaluate(() => (roost.all.find((b) => b.kind === "crow").c.el.querySelector(".says").textContent = ""));
    await until(async () => bird.evaluate(() => { for (const a of farm.animals) a.el.remove(); farm.animals.length = 0; return farm.kinds().length === 0; }), "nobody left to drop in", 15_000);
    assert.equal(await bird.evaluate(() => farm.chase(barnAt.door)), true);
    const said = await bird.evaluate(() => new Promise((done, fail) => {
      const seen = [];
      const note = (who, what) => { const s = `${who}: ${what}`; if (what && !seen.includes(s)) seen.push(s); };
      const start = performance.now();
      const timer = setInterval(() => {
        const r = farm.rancher;
        const c = roost.all.find((b) => b.kind === "crow");
        if (r?.state === "shoo") note("he", r.bubble.textContent);
        if (r?.state === "shoo" && c) note("crow", `${c.c.el.querySelector(".says").textContent} ${c.state}`);
        if (r?.state === "tired") (clearInterval(timer), done(seen));
        if (performance.now() - start > 30_000) (clearInterval(timer), fail(new Error(`${r?.state} ${seen}`)));
      }, 20);
    }));
    const order = ["he: shoo!", "crow: caw? sat", "he: SHOO!", "crow: caw! out"].map((s) => said.indexOf(s));
    assert.ok(order.every((at, i) => at >= 0 && (!i || at > order[i - 1])), said.join(" / "));
    // Once he is back in the barn, so is the crow on the hat.
    await until(async () => bird.evaluate(() => farm.rancher === null), "him to go back in", 30_000);
    await until(async () => (await crow())?.state === "sat", "the crow to be back", 20_000);

    // Not at night.
    await go("2026-06-22T23:00");
    assert.equal(await bird.evaluate(() => roost.arrive(1, "hat")), 0);
    await bird.close();
    assert.deepEqual(errors, []);
  });

  await t.test("an owl is up on the barn at night, and birds go by the season", async () => {
    const bird = await b.context.newPage();
    bird.on("pageerror", (e) => errors.push(e.message));
    const go = async (at, more = "&tz=America/New_York") => {
      await bird.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=${at}${more}`);
      await until(async () => bird.evaluate(() => !!globalThis.farm && !!globalThis.roost), "the farm");
    };
    const owls = () => bird.evaluate(() => roost.all.filter((b) => b.kind === "owl").map((o) => ({ state: o.state, pose: o.c.el.dataset.pose, says: o.c.el.querySelector(".says").textContent, x: o.x, y: o.y, z: Number(o.c.el.style.zIndex), blinks: getComputedStyle(o.c.el.querySelector(".eye")).animationName })));
    // Where the barn's or the silo's top is as drawn.
    const top = (what) => bird.evaluate((what) => {
      const roof = [...document.querySelectorAll("#scene polygon")].find((p) => p.getAttribute("points") === "20,24 60,-2 100,24");
      const m = roof.getScreenCTM();
      const [x, y] = { barn: [60, -2], silo: [155, 12] }[what];
      return { x: m.a * x + m.e, y: m.d * y + m.f };
    }, what);
    const isOn = (o, at) => Math.abs(o.x - at.x) < 1 && Math.abs(o.y - at.y) < 1.5;

    // There when the page opens, awake, on the very top.
    await go("2026-06-22T23:00");
    await until(async () => (await owls()).length === 1, "the owl", 3000);
    const [there] = await owls();
    assert.ok(there.state === "sat" && there.z === 2 && there.blinks === "blink", JSON.stringify(there));
    assert.ok(isOn(there, await top("barn")), "on the ridge");
    assert.equal(await bird.evaluate(() => roost.arrive(1, "peak")), 0, "there is only one");
    // Its head follows the pointer; it stays when that is close.
    await bird.mouse.move(there.x + 160, there.y - 20);
    await until(async () => (await owls())[0].pose === "right", "it to look right", 2000);
    await bird.mouse.move(there.x + 5, there.y - 20);
    await until(async () => (await owls())[0].says === "hoo?", "a hoo?", 2000);
    await bird.mouse.move(there.x - 75, there.y - 30);
    await until(async () => (await owls())[0].pose === "left", "it to look left", 2000);
    assert.equal((await owls())[0].state, "sat");

    // Off at sunrise, and not there by day, nor in the rain.
    await go(`2026-06-22T${await beforeSunrise(bird)}`);
    await until(async () => (await owls()).length === 1, "the owl before sunrise", 3000);
    await bird.waitForTimeout(4000);
    await bird.evaluate(() => dispatchEvent(new Event("resize"))); // the sky is looked at anew
    await until(async () => (await owls()).every((o) => o.state === "out"), "it to be off", 5000);
    assert.equal(await bird.evaluate(() => roost.arrive(1, "peak")), 0);
    await go("2026-06-22T23:00", "&tz=America/New_York&weather=65&temp=12");
    await bird.waitForTimeout(1500);
    assert.deepEqual((await owls()).filter((o) => o.state !== "out"), []);
    // A flag is on the barn: it takes the silo. With nothing moving, it sits there.
    await bird.emulateMedia({ reducedMotion: "reduce" });
    await go("2027-02-15T23:00");
    await until(async () => (await owls()).length === 1, "the owl on Presidents' Day", 5000);
    const [silo] = await owls();
    assert.ok(isOn(silo, await top("silo")) && silo.pose === "sit" && silo.blinks === "none", JSON.stringify(silo));
    await bird.emulateMedia({ reducedMotion: "no-preference" });

    // Geese: one way in autumn, back in spring, the other way round down under.
    // Robins: more of them in spring.
    const season = () => bird.evaluate(() => {
      const send = (way) => { const el = flyBirds({ way }); el.remove(); return el; };
      const geese = new Set(Array.from({ length: 12 }, () => send("geese").classList.contains("leftward")));
      const robins = Array.from({ length: 300 }, () => send("songbirds").firstElementChild.classList.contains("robin")).filter(Boolean).length / 300;
      return { geese: [...geese], many: robins > 0.47 };
    });
    await go("2026-10-10T12:00");
    assert.deepEqual(await season(), { geese: [false], many: false });
    await go("2027-04-10T12:00");
    assert.deepEqual(await season(), { geese: [true], many: true });
    await go("2027-04-10T12:00", "&tz=Australia/Sydney");
    assert.deepEqual(await season(), { geese: [false], many: false });
    await bird.close();
    assert.deepEqual(errors, []);
  });

  await t.test("double-clicking the barn brings out the rancher, who clears the field; then the animals come back", async () => {
    await until(
      async () => page.evaluate(() => farm.animals.length === Math.max(4, Math.min(8, Math.round(innerWidth / 240))) && farm.animals.every((a) => a.onGround || !!a.perch)),
      "all the animals to have dropped in",
      30_000
    );
    // None of them is to wander off meanwhile: another would come in its place.
    const herd = await page.evaluate(() => {
      for (const a of farm.animals) {
        a.stays = true;
        if (a.state === "leave") Object.assign(a, { state: "walk", until: a.clock + 5 });
      }
      return farm.animals.map((a) => `${a.kind} ${a.skin}`).sort();
    });
    // Anywhere else does nothing.
    await page.mouse.dblclick(5, 5);
    assert.equal(await page.evaluate(() => farm.rancher), null);
    await dblclickBarn(page);
    await page.locator(".rancher").waitFor();
    const start = await page.evaluate(() => ({ state: farm.rancher.state, scale: farm.rancher.scale, x: farm.rancher.x, door: barnAt.door }));
    assert.equal(start.state, "out");
    assert.ok(Math.abs(start.x - start.door.x) < 40, "he starts at the barn door");
    assert.equal(await page.evaluate(() => farm.chase(barnAt.door)), false, "there is only one of him");

    // An animal he is close to runs faster than one he is far from.
    const paces = await until(async () => {
      const list = await page.evaluate(() => farm.animals.filter((a) => a.state === "flee").map((a) => ({ near: Math.abs(a.x - farm.rancher?.x), pace: a.pace, extra: a.pace - Math.max(a.species.speed * 2.2, 70) })));
      return list.length && list;
    }, "an animal to bolt");
    for (const a of paces) assert.ok(Math.abs(a.extra - 300 * Math.max(0, 1 - a.near / 460)) < 60, "panic grows as he nears");

    await until(async () => page.evaluate(() => farm.animals.length === 0 && farm.rancher?.state !== "chase"), "the field to empty and the rancher to stop", 60_000);
    assert.equal(await page.evaluate(() => farm.fled.length), herd.length);
    await until(async () => page.evaluate(() => farm.rancher === null), "the rancher to go back in", 30_000);
    assert.equal(await page.locator(".rancher").count(), 0);
    await until(async () => page.evaluate(() => farm.animals.some((a) => a.state === "creep" || a.creepTo != null)), "an animal to creep back", 15_000);
    await until(async () => page.evaluate((n) => farm.animals.length === n && farm.animals.every((a) => a.creepTo == null), herd.length), "all of them to be back", 60_000);
    assert.deepEqual(await page.evaluate(() => farm.animals.map((a) => `${a.kind} ${a.skin}`).sort()), herd, "the same animals as before");
    assert.ok(await page.evaluate(() => farm.animals.every((a) => a.x > 0 && a.x < innerWidth)));
  });

  await t.test("the search box is the same finder, and results load in the tab", async () => {
    assert.equal(await page.locator("#panel").isVisible(), false);
    await page.locator("#query").fill("Saved pa");
    const hit = page.locator(".item", { hasText: "Saved page" }).first();
    await hit.waitFor();
    assert.match(await hit.innerText(), /Two/);
    await page.locator("#query").fill("");
    assert.equal(await page.locator("#panel").isVisible(), false);

    await page.locator("#query").fill("put aw");
    await page.locator(".item.archived-toggle").click();
    assert.match(await page.locator(".item", { hasText: "Put away" }).first().innerText(), /Archived/);

    await page.locator("#query").fill(site.page("typed"));
    await page.keyboard.press("Enter");
    await page.waitForURL(site.page("typed"));
    await until(async () => (await b.saved(one)).includes(site.page("typed")), "the page to join the workspace");
  });

  await t.test("Tab goes from the empty search box to the cards", async () => {
    const tab = await b.context.newPage();
    tab.on("pageerror", (e) => errors.push(e.message));
    await tab.setViewportSize({ width: 1280, height: 800 });
    await tab.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html`);
    await tab.locator(".card").nth(1).waitFor();
    assert.equal(await tab.locator("#bar .search-icon").isVisible(), true);
    const focused = () => tab.evaluate(() => document.activeElement.closest(".cell")?.querySelector(".name").textContent ?? document.activeElement.id);
    const names = await tab.locator(".card .name").allTextContents();
    await until(async () => (await focused()) === "query", "the search box to have the focus");
    await tab.keyboard.press("Tab");
    assert.equal(await focused(), names[0]);
    await tab.keyboard.press("Tab");
    assert.equal(await focused(), names[1]);
    // The cards are redrawn when anything changes; the focus stays put.
    await b.call("createWorkspace", { name: "Zulu", open: false });
    await until(async () => (await tab.locator(".card .name").allTextContents()).some((name) => name.includes("Zulu")), "the new one's card");
    assert.equal(await focused(), names[1]);
    await tab.keyboard.press("Shift+Tab");
    await tab.keyboard.press("Shift+Tab");
    assert.equal(await focused(), "query");
    // With something typed it still looks inside a workspace.
    await tab.keyboard.press("Tab");
    await tab.keyboard.type("Two");
    assert.equal(await tab.locator("#query").inputValue(), "Two", "typing on a card goes to the search box");
    await tab.locator(".item", { hasText: "Two" }).first().waitFor();
    await tab.keyboard.press("Tab");
    await tab.locator("#chip", { hasText: "Two" }).waitFor();
    await tab.close();
  });

  await t.test("an unsaved workspace says so, and can be saved on its card", async () => {
    const other = await b.evaluate((url) => chrome.windows.create({ url }).then((w) => w.id), site.page("loose"));
    const unsaved = await until(async () => Object.values((await b.state(other)).workspaces).find((w) => w.unsaved && w.tabs.length), "the new window to get an unsaved workspace");
    const places = await b.call("addSection", { name: "Places" });
    const tab = await b.context.newPage();
    tab.on("pageerror", (e) => errors.push(e.message));
    await tab.setViewportSize({ width: 1280, height: 800 });
    await tab.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html`);
    const cell = tab.locator(`.cell[data-ws="${unsaved.id}"]`);
    await cell.waitFor();
    assert.match(await cell.locator(".info").innerText(), /^Not saved · /);
    assert.equal(await tab.locator(".cell .save").count(), 1, "only that one can be saved");
    if (process.env.SHOT_CARDS) await tab.screenshot({ path: `${process.env.SHOT_CARDS}-card.png` });

    await cell.locator(".save").click();
    const name = cell.locator("input");
    assert.equal(await name.inputValue(), unsaved.name);
    await tab.keyboard.type("Sea side");
    await b.call("createWorkspace", { name: "Another newcomer", open: false }); // something changes meanwhile
    await new Promise((r) => setTimeout(r, 700));
    assert.equal(await name.inputValue(), "Sea side", "what you typed stays");
    if (process.env.SHOT_CARDS) await tab.screenshot({ path: `${process.env.SHOT_CARDS}-form.png` });
    await tab.keyboard.press("Escape");
    assert.equal(await tab.locator("#grid form").count(), 0);
    assert.equal((await b.state(win.id)).workspaces[unsaved.id].unsaved, true, "Esc saves nothing");

    // All of it by keyboard.
    assert.ok(await cell.locator(".card").evaluate((el) => el === document.activeElement), "back on the card");
    await tab.keyboard.press("Tab");
    await tab.keyboard.press("Space");
    await tab.keyboard.type("Sea side");
    await cell.locator("select").selectOption({ label: "Places" });
    await name.press("Enter");
    await until(async () => !(await b.state(win.id)).workspaces[unsaved.id].unsaved, "it to be saved");
    await cell.locator(".name", { hasText: "Sea side" }).waitFor();
    assert.equal(await cell.locator(".save").count(), 0);
    const state = await b.state(win.id);
    assert.ok(state.layout.sections.find((s) => s.id === places).workspaces.includes(unsaved.id));
    await tab.close();
    await b.evaluate((id) => chrome.windows.remove(id), other);
  });

  await t.test("a card opens its workspace in place", async () => {
    const again = await b.context.newPage();
    again.on("pageerror", (e) => errors.push(e.message));
    await again.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html`);
    await again.locator(".card", { hasText: "Two" }).click();
    await until(async () => (await b.state(win.id)).currentWorkspace === two, "the window to switch to Two");
    assert.equal((await b.saved(one)).length, 3, "One keeps its tabs");
    assert.deepEqual(errors, []);
  });
});

test("weather on the new tab page", async (t) => {
  const b = await launch();
  t.after(() => b.close());
  const errors = [];
  const open = async (path) => {
    const page = await b.context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`chrome-extension://${EXTENSION_ID}/ui/${path}`);
    return page;
  };
  // The service, made up, so the tests stay off the internet.
  await b.evaluate(() => {
    self.asked = [];
    self.fetch = async (url) => {
      self.asked.push(String(url));
      const body = String(url).includes("geocoding")
        ? { results: [{ name: "Springfield", admin1: "Illinois", country: "United States", country_code: "US", latitude: 39.80172, longitude: -89.64371 }, { name: "Springfield", admin1: "Missouri", country: "United States", country_code: "US", latitude: 37.21533, longitude: -93.29824 }] }
        : {
            current: { temperature_2m: -3, weather_code: 73, cloud_cover: 100, wind_speed_10m: 30, wind_direction_10m: 270, snow_depth: 0.1 },
            daily: { time: ["2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"], weather_code: [73, 3, 61, 0], temperature_2m_max: [0, 2, 5, 6], temperature_2m_min: [-8, -4, 0, 1] },
          };
      return new Response(JSON.stringify(body));
    };
  });
  const asked = () => b.evaluate(() => self.asked);
  let tab;

  await t.test("off by default: no sign, and nobody is asked", async () => {
    tab = await open("newtab.html");
    await tab.locator("#scene path").first().waitFor();
    await tab.waitForTimeout(500);
    assert.equal(await tab.locator("#weather").isVisible(), false);
    assert.equal(await tab.locator("#fall > *").count(), 0);
    assert.equal(await tab.locator(".cloud").count(), 5);
    assert.deepEqual(await asked(), []);
  });

  await t.test("turning it on and choosing a city brings the weather to pages already open", async () => {
    const options = await open("options.html");
    assert.equal(await options.locator("#weather-options").isVisible(), false);
    await options.locator("#weather-on").check();
    await options.locator("#weather-city").fill("Springfield");
    assert.deepEqual(await asked(), [], "not before you look for a city");
    await options.locator("#weather-city").press("Enter");
    await options.locator("#weather-found button", { hasText: "Illinois" }).click();
    await options.locator("#weather-result", { hasText: "Showing the weather in Springfield, Illinois, United States." }).waitFor();
    assert.equal(await options.locator("#weather-units").inputValue(), "f", "as they count there");

    await tab.locator("#weather .board").waitFor();
    assert.equal(await tab.locator("#weather .temp").innerText(), "27°");
    assert.equal(await tab.locator("#weather .what").innerText(), "Snow");
    assert.match(await tab.locator("#weather .place").innerText(), /Springfield/);
    assert.equal(await tab.locator("#weather .day").count(), 3);
    assert.equal(await tab.locator("#weather .credit").getAttribute("href"), "https://open-meteo.com/");
    assert.ok((await tab.locator("#fall .sheet.snow").count()) >= 2, "it snows");
    assert.ok((await tab.locator(".cloud").count()) > 10, "the sky is covered");
    assert.deepEqual(await tab.evaluate(() => sky.place), { lat: 39.8, lon: -89.6 }, "the sky is that city's, its place rounded");
    const urls = await asked();
    assert.ok(urls.at(-1).includes("latitude=39.8&longitude=-89.6&"), "no closer than about 10 km");

    await options.locator("#weather-units").selectOption("c");
    await until(async () => (await tab.locator("#weather .temp").innerText()) === "-3°", "the sign to change units");
    const again = await open("newtab.html");
    await again.locator("#weather .board").waitFor();
    assert.equal((await asked()).length, urls.length, "the same forecast serves every page for a while");
    await again.close();

    await options.locator("#weather-on").uncheck();
    await tab.locator("#weather .board").waitFor({ state: "detached" });
    assert.equal(await tab.locator("#fall > *").count(), 0, "turned off, it is all gone");
    assert.equal(await tab.locator(".cloud").count(), 5);
    assert.equal(await b.evaluate(() => chrome.storage.local.get("weather").then((x) => x.weather)), undefined);
    await options.close();
  });

  await t.test("the animals dress for it and feel it", async () => {
    // Have them all think again until every one of `states` was seen.
    const see = async (query, states) => {
      const page = await open(`newtab.html?${query}`);
      await until(async () => page.evaluate(() => farm.animals.length >= 4 && farm.animals.some((a) => a.state !== "fall")), "animals to land");
      const seen = new Set();
      const weathered = ["shiver", "shake", "swelter"];
      await until(
        async () => {
          (await page.evaluate(() => {
            const now = farm.animals.map((a) => a.state);
            for (const a of farm.animals) if (["walk", "look", "graze", "nap"].includes(a.state)) a.until = 0;
            return now;
          })).forEach((s) => weathered.includes(s) && seen.add(s));
          return states.every((s) => seen.has(s)) && (states.length || seen.size === 0);
        },
        `the animals to ${states.join(" and ")}`,
        40_000
      );
      assert.deepEqual([...seen].sort(), [...states].sort(), query);
      const dressed = await page.evaluate(() => farm.animals.every((a) => [...a.el.querySelectorAll(".winter")].length === 2 && [...a.el.querySelectorAll(".winter")].every((el) => getComputedStyle(el).display !== "none")));
      return { page, dressed };
    };
    const snow = await see("weather=73", ["shiver", "shake"]);
    assert.equal(snow.dressed, true, "hats and scarves in the snow");
    await snow.page.close();
    const frost = await see("weather=0&temp=-5", ["shiver"]);
    assert.equal(frost.dressed, true, "and in hard frost under a clear sky");
    await frost.page.close();
    const hot = await see("weather=0&temp=34", ["swelter"]);
    assert.equal(hot.dressed, false);
    await hot.page.close();
    const storm = await see("weather=95", ["shake"]);
    assert.equal(storm.dressed, false);
    await until(async () => storm.page.evaluate(() => farm.animals.filter((a) => a.state !== "fall").length >= 4), "them to stand");
    assert.ok(await storm.page.evaluate(() => {
      const calm = farm.animals.filter((a) => a.state !== "fall");
      for (let i = 0; i < 6; i++) farm.startle();
      return calm.some((a) => a.state === "fall" && a.vy < 0);
    }), "thunder makes them jump");
    await storm.page.close();
  });

  await t.test("a service that can't be reached leaves the page as it was", async () => {
    await b.evaluate(async () => {
      self.fetch = async () => {
        throw new TypeError("offline");
      };
      await self.tabstead.dispatch({ type: "setWeatherSettings", patch: { on: true, place: { name: "Elsewhere", lat: 1, lon: 2 } } });
    });
    const page = await open("newtab.html");
    await page.locator("#scene path").first().waitFor();
    await page.waitForTimeout(500);
    assert.equal(await page.locator("#weather").isVisible(), false);
    assert.equal(await page.locator(".cloud").count(), 5);
    assert.deepEqual(errors, []);
  });
});

test("icons, bookmarks and sleeping tabs", async (t) => {
  const site = await startSite();
  const b = await launch();
  t.after(async () => {
    await b.close();
    site.stop();
  });
  const [win] = await b.windows();
  const errors = [];
  let docs, house, finderPage;

  await t.test("a workspace has an emoji icon, typed with the name or picked", async () => {
    await b.openTab(win.id, site.page("a"));
    await until(async () => (await b.state(win.id)).unsavedTabs === 1, "tab to open");
    docs = await b.call("adoptWindow", { windowId: win.id, name: "📚 Docs" });
    house = await b.call("createWorkspace", { name: "House", open: false });
    let state = await b.state();
    assert.deepEqual([state.workspaces[docs].icon, state.workspaces[docs].name], ["📚", "Docs"]);
    assert.equal(state.workspaces[house].icon, "");

    const page = await b.context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`chrome-extension://${EXTENSION_ID}/ui/panel.html`);
    assert.equal(await page.locator(".ws", { hasText: "Docs" }).locator(".ws-icon").innerText(), "📚");
    const row = page.locator(".ws", { hasText: "House" });
    await row.hover();
    await row.locator(".more").click();
    await page.locator(".menu button", { hasText: "Set an icon" }).click();
    await page.locator(".emoji-grid button", { hasText: "🏡" }).first().click();
    await until(async () => (await b.state()).workspaces[house].icon === "🏡", "the picked icon to be saved");
    await page.locator(".ws", { hasText: "House" }).locator(".ws-icon").click();
    await page.locator(".emoji-input").fill("🦄");
    await page.keyboard.press("Enter");
    await until(async () => (await b.state()).workspaces[house].icon === "🦄", "a typed emoji to be saved");
    // By name, from the keyboard.
    await page.locator(".ws", { hasText: "House" }).locator(".ws-icon").click();
    await page.keyboard.type("compass");
    await page.locator(".emoji-grid button.picked", { hasText: "🧭" }).waitFor();
    assert.equal(await page.locator(".emoji-caption").innerText(), "compass");
    await page.keyboard.press("Enter");
    await until(async () => (await b.state()).workspaces[house].icon === "🧭", "the icon found by name to be saved");
    await page.locator(".ws", { hasText: "House" }).locator(".ws-icon").click();
    await page.locator(".emoji-top .btn", { hasText: "No icon" }).click();
    await until(async () => (await b.state()).workspaces[house].icon === "", "the icon to be removed");
    await page.close();

    await b.call("renameWorkspace", { wsId: house, name: "🏠 Home" });
    state = await b.state();
    assert.deepEqual([state.workspaces[house].icon, state.workspaces[house].name], ["🏠", "Home"]);
  });

  await t.test("Open/Find sets, updates and removes the icon, and renames the workspace you are in", async () => {
    const at = async () => (await b.state()).workspaces[docs];
    const before = await at();
    await b.call("setWorkspaceIcon", { wsId: docs, icon: "" });
    const open = async (typed, expected) => {
      const page = await b.context.newPage();
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(`chrome-extension://${EXTENSION_ID}/ui/palette.html?win=${win.id}&stay=1`);
      await page.waitForSelector(".item");
      await page.locator("#query").fill(typed);
      await page.locator(".item.selected", { hasText: expected }).waitFor();
      await page.keyboard.press("Enter");
      return page;
    };
    let page = await open("set icon", "Set icon");
    await page.locator("#chip", { hasText: "Set icon › Docs" }).waitFor();
    await page.locator(".cell").nth(60).waitFor();
    assert.equal(await page.locator(".item", { hasText: "Remove icon" }).count(), 0, "there is none to remove");
    // The arrows go over the grid: along, and down to the row below.
    const picked = () => page.evaluate(() => [...document.querySelectorAll(".cell")].findIndex((x) => x.classList.contains("picked")));
    // In one go: the grid may be redrawn at any moment, as bookmarks come in.
    const box = () => page.evaluate(() => document.querySelector(".cell.picked").getBoundingClientRect().toJSON());
    await page.keyboard.press("ArrowRight");
    assert.equal(await picked(), 1);
    const first = await box();
    await page.keyboard.press("ArrowDown");
    const below = await box();
    assert.ok(below.y > first.y && Math.abs(below.x - first.x) < 2, "the one right below");
    await page.keyboard.press("ArrowUp");
    assert.equal(await picked(), 1);
    await page.locator("#query").fill("rocket");
    await page.locator(".cell.picked", { hasText: "🚀" }).waitFor();
    assert.match(await page.locator("#hints").innerText(), /rocket/);
    await page.keyboard.press("Enter").catch(() => {}); // it closes itself, maybe before the key is up
    await until(async () => (await at()).icon === "🚀", "the icon to be set");

    page = await open("set icon", "Update icon");
    await page.locator("#query").fill("remove");
    await page.locator(".item", { hasText: "Remove icon" }).click();
    await until(async () => (await at()).icon === "", "the icon to be removed");

    page = await open("rename", "Rename workspace");
    assert.equal(await page.locator("#query").inputValue(), "Docs", "starting from the name it has");
    assert.equal(await page.locator(".item").count(), 0, "nothing to do yet");
    await page.keyboard.type("🧪 Papers"); // the old name is selected, so this replaces it
    await page.locator(".item.selected", { hasText: "Rename to" }).waitFor();
    await page.keyboard.press("Enter");
    await until(async () => (await at()).name === "Papers", "the new name");
    assert.equal((await at()).icon, "🧪");
    await b.call("renameWorkspace", { wsId: docs, name: before.name });
    await b.call("setWorkspaceIcon", { wsId: docs, icon: before.icon });

    // On the new tab page you stay where you are.
    page = await b.context.newPage();
    await page.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html`);
    await page.waitForSelector(".card");
    await page.locator("#query").fill("update icon");
    await page.locator(".item.selected", { hasText: "Update icon" }).waitFor();
    await page.keyboard.press("Enter");
    await page.locator("#query").fill("books");
    await page.locator(".cell.picked", { hasText: "📚" }).waitFor();
    await page.keyboard.press("Enter");
    await page.locator("#panel").waitFor({ state: "hidden" });
    assert.equal(await page.locator("#chip").isHidden(), true);
    await until(async () => (await at()).icon === "📚", "the icon to be set from there");
    await page.close();
    assert.deepEqual(errors, []);
  });

  await t.test("names that carry an emoji from before are converted once", async () => {
    const old = await b.evaluate(async () => {
      const id = await self.tabstead.dispatch({ type: "createWorkspace", name: "Plain", open: false });
      const rec = await self.tabstead.store.getRec(id);
      const { icon, ...data } = rec.data;
      await self.tabstead.store.saveRec({ ...rec, data: { ...data, name: "💰 Finances" } });
      await self.tabstead.store.locked(() => self.tabstead.ws.adoptNameIcons());
      return id;
    });
    const state = await b.state();
    assert.deepEqual([state.workspaces[old].icon, state.workspaces[old].name], ["💰", "Finances"]);
    assert.equal(state.workspaces[house].icon, "🏠");
    await b.call("setWorkspaceIcon", { wsId: old, icon: "" });
    await b.evaluate(() => self.tabstead.store.locked(() => self.tabstead.ws.adoptNameIcons()));
    assert.equal((await b.state()).workspaces[old].icon, "", "a removed icon stays removed");

    // Asked for by hand in settings, a name that still starts with an emoji is converted.
    await b.evaluate(async (id) => {
      const rec = await self.tabstead.store.getRec(id);
      await self.tabstead.store.saveRec({ ...rec, data: { ...rec.data, name: "💰 Finances" } });
    }, old);
    const page = await b.context.newPage();
    await page.goto(`chrome-extension://${EXTENSION_ID}/ui/options.html`);
    await page.click("#name-icons");
    await page.waitForFunction(() => document.getElementById("name-icons-result").textContent.startsWith("Converted 1 workspace."));
    const after = (await b.state()).workspaces[old];
    assert.deepEqual([after.icon, after.name], ["💰", "Finances"]);
    assert.equal((await b.state()).workspaces[house].icon, "🏠", "a workspace that has an icon is untouched");
    await page.click("#name-icons");
    await page.waitForFunction(() => document.getElementById("name-icons-result").textContent.startsWith("Nothing to convert"));
    await page.close();
  });

  await t.test("Open/Find lists workspaces before anything else, bookmarks last", async () => {
    await b.evaluate(async (url) => {
      const folder = await chrome.bookmarks.create({ title: "Reference" });
      await chrome.bookmarks.create({ parentId: folder.id, title: "Docs style guide", url: url + "-bookmark" });
      await chrome.bookmarks.create({ title: "Unrelated recipe", url: url.replace("docs", "recipe") });
    }, site.page("docs"));
    await b.openTab(win.id, site.page("Docs-index"));
    await until(async () => (await b.saved(docs)).length === 2, "tab to be saved");

    const page = (finderPage = await b.context.newPage());
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`chrome-extension://${EXTENSION_ID}/ui/palette.html?win=${win.id}&stay=1`);
    await page.waitForSelector(".item");
    await page.keyboard.type("docs");
    await page.locator(".item", { hasText: "Docs style guide" }).waitFor();
    const titles = await page.locator(".item .title").allInnerTexts();
    assert.equal(titles[0], "Docs", "the workspace comes first");
    assert.equal(await page.locator(".item").first().locator(".glyph").innerText(), "📚");
    assert.ok(titles.indexOf("Docs style guide") > titles.indexOf("Page Docs-index"), "bookmarks come after tabs");
    const bookmark = page.locator(".item", { hasText: "Docs style guide" });
    assert.match(await bookmark.locator(".subtitle").innerText(), /^127\.0\.0\.1:\d+ · .*Reference/, "its site, then where it is");
    assert.match(await page.locator(".item", { hasText: "Page Docs-index" }).locator(".subtitle").innerText(), /^127\.0\.0\.1:\d+ · \S/, "a tab too");
    if (process.env.SHOT_SITES) await page.screenshot({ path: process.env.SHOT_SITES });
    assert.deepEqual(await bookmark.locator(".tag").allInnerTexts(), ["Bookmark"]);
    assert.deepEqual(await page.locator(".item", { hasText: "Page Docs-index" }).locator(".tag").allInnerTexts(), ["Open tab"]);
  });

  await t.test("pages that were closed are found, marked as such, unless they are still somewhere", async () => {
    const other = await b.evaluate(() => chrome.windows.create({}).then((w) => w.id));
    const names = ["zebra-gone", "zebra-marked", "zebra-open", "zebra-linked"];
    const ids = {};
    for (const name of names) ids[name] = await b.openTab(other, site.page(name));
    await until(async () => (await b.evaluate(() => chrome.history.search({ text: "zebra" }))).length === names.length, "the visits to be in the history");
    await b.evaluate((url) => chrome.bookmarks.create({ title: "Zebra bookmark", url }), site.page("zebra-marked"));
    await b.call("addLink", { wsId: docs, url: site.page("zebra-linked"), title: "Zebra link" });
    for (const name of names) if (name !== "zebra-open") await b.evaluate((id) => chrome.tabs.remove(id), ids[name]);

    const page = await b.context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`chrome-extension://${EXTENSION_ID}/ui/palette.html?win=${win.id}&stay=1`);
    await page.waitForSelector(".item");
    await page.locator("#query").fill("zebra");
    const gone = page.locator(".item.closed");
    await gone.waitFor();
    assert.deepEqual(await gone.locator(".title").allInnerTexts(), ["Page zebra-gone"], "only the one that is nowhere else");
    assert.equal(await gone.locator(".tag").innerText(), "RECENTLY CLOSED");
    assert.match(await gone.locator(".subtitle").innerText(), /zebra-gone · just now$/);
    assert.equal(await gone.locator(".title").evaluate((el) => getComputedStyle(el).fontStyle), "italic");
    assert.ok((await gone.locator(".text").evaluate((el) => Number(getComputedStyle(el).opacity))) < 1);
    const tagsOf = (text) => page.locator(".item", { hasText: text }).locator(".tag").allInnerTexts();
    assert.deepEqual(await tagsOf("Zebra bookmark"), ["Bookmark"]);
    assert.deepEqual(await tagsOf("Page zebra-open"), ["Open tab"]);
    assert.ok((await tagsOf("Zebra link")).includes("Saved link"));
    const order = await page.locator(".item .title").allInnerTexts();
    assert.ok(order.indexOf("Page zebra-gone") > order.findIndex((x) => /^Search /.test(x)), "below the web search");
    if (process.env.SHOT) await page.setViewportSize({ width: 760, height: 532 }).then(() => page.screenshot({ path: process.env.SHOT }));
    // Choosing it opens the page again.
    await gone.click();
    await until(async () => (await b.evaluate(() => chrome.tabs.query({}))).some((x) => (x.pendingUrl || x.url).endsWith("/zebra-gone")), "the page to open again");
    await b.evaluate(async ([id, url]) => {
      for (const x of await chrome.tabs.query({})) if ((x.pendingUrl || x.url) === url) await chrome.tabs.remove(x.id);
      await chrome.windows.remove(id).catch(() => {});
    }, [other, site.page("zebra-gone")]);
    // Leave things as they were for the tests below.
    const group = (await b.state()).workspaces[docs].links.find((g) => g.items.some((l) => l.title === "Zebra link"));
    await b.call("removeLinkGroup", { wsId: docs, groupId: group.id });
    await b.evaluate(async () => {
      for (const x of await chrome.bookmarks.search({ title: "Zebra bookmark" })) await chrome.bookmarks.remove(x.id);
    });
    await page.close().catch(() => {});
  });

  await t.test("typing “bookm” and Tab searches bookmarks only", async () => {
    const page = finderPage;
    await b.call("addLink", { wsId: docs, url: "https://kept.example.com/handbook", title: "Docs handbook" });
    await page.reload();
    await page.waitForSelector(".item");
    // The bookmarks filter is a result like any other: found by any part of
    // its name, and ranked among tabs and the rest (workspaces still first).
    await b.call("createWorkspace", { name: "Bookkeeping", open: false });
    await b.openTab(win.id, site.page("Book-club"));
    await until(async () => (await b.urls(win.id)).includes(site.page("Book-club")), "the tab to open");
    await page.reload();
    await page.waitForSelector(".item");
    const filter = page.locator(".item", { hasText: "Search bookmarks and saved links" });
    assert.equal(await filter.count(), 1, "listed before anything is typed");
    await page.locator("#query").fill("book");
    await filter.waitFor();
    const order = await page.locator(".item .title").allInnerTexts();
    assert.equal(order[0], "Bookkeeping", "a workspace still comes first");
    assert.ok(order.includes("Page Book-club") && order.includes("Bookmarks"), order.join(" | "));
    for (const typed of ["marks", "bookmarks"]) {
      await page.locator("#query").fill(typed);
      await filter.waitFor();
    }
    await page.locator("#query").fill("zebra");
    await until(async () => (await filter.count()) === 0, "the filter to go when it doesn't match");

    // Enter on it goes in, as Tab does.
    await page.locator("#query").fill("bookmarks");
    await filter.waitFor();
    await filter.hover();
    await page.keyboard.press("Enter");
    assert.equal(await page.locator("#chip").innerText(), "Bookmarks");
    await page.keyboard.press("Backspace");
    await until(async () => !(await page.locator("#chip").isVisible()), "the filter to be left");

    await page.locator("#query").fill("bookm");
    await filter.waitFor();
    await page.keyboard.press("Tab");
    assert.equal(await page.locator("#chip").innerText(), "Bookmarks");
    await page.locator(".item", { hasText: "Unrelated recipe" }).waitFor();
    // Links saved in workspaces are searched too; open tabs and workspaces are not.
    await page.keyboard.type("docs");
    await until(async () => (await page.locator(".item").count()) === 2, "the matching bookmark and saved link");
    assert.deepEqual((await page.locator(".item .title").allInnerTexts()).sort(), ["Docs handbook", "Docs style guide"]);
    assert.deepEqual(await page.locator(".item", { hasText: "Docs handbook" }).locator(".tag").allInnerTexts(), ["Saved link"]);
    await page.locator("#query").fill("style");
    await until(async () => (await page.locator(".item").count()) === 1, "only the matching bookmark");
    await page.keyboard.press("Enter");
    await until(async () => (await b.urls(win.id)).includes(site.page("docs") + "-bookmark"), "the bookmark to open");
  });

  await t.test("⌘/Ctrl+Enter opens a workspace in a new window, or switches to it if it is open", async () => {
    const target = await b.call("createWorkspace", { name: "Quarterly", open: false });
    // The finder closes itself once something is chosen, so each go gets its own.
    const choose = async () => {
      const page = await b.context.newPage();
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(`chrome-extension://${EXTENSION_ID}/ui/palette.html?win=${win.id}&stay=1`);
      await page.waitForSelector(".item");
      await page.locator("#query").fill("Quarterly");
      await page.locator(".item.selected", { hasText: "Quarterly" }).waitFor();
      await page.keyboard.press(`${mod}+Enter`);
    };
    const windowsBefore = (await b.windows()).length;
    const boundTo = async (wsId) => Object.entries((await b.state()).bindings).filter(([, id]) => id === wsId).map(([w]) => Number(w));
    const mod = process.platform === "darwin" ? "Meta" : "Control";

    await choose();
    await until(async () => (await boundTo(target)).length === 1, "the workspace to open");
    const [opened] = await boundTo(target);
    assert.notEqual(opened, win.id, "it got a window of its own");
    assert.deepEqual(await boundTo(docs), [win.id], "the window you were in keeps its workspace");
    assert.equal((await b.windows()).length, windowsBefore + 1);

    // Again, now that it is open: no second window.
    await choose();
    await new Promise((r) => setTimeout(r, 600));
    assert.equal((await b.windows()).length, windowsBefore + 1);
    assert.deepEqual(await boundTo(target), [opened]);
    await b.evaluate((id) => chrome.windows.remove(id), opened);
  });

  await t.test("Open/Find matches addresses too, and shows the address it matched", async () => {
    await b.evaluate(() => chrome.bookmarks.create({ title: "Weekly numbers", url: "https://sheets.example.com/zebra-report" }));
    const page = await b.context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`chrome-extension://${EXTENSION_ID}/ui/palette.html?win=${win.id}&stay=1`);
    await page.waitForSelector(".item");
    // an open tab, by a word that is only in its address
    await page.locator("#query").fill("127.0.0.1");
    const tab = page.locator(".item", { hasText: "Page Docs-index" });
    await tab.waitFor();
    assert.match(await tab.locator(".subtitle").innerText(), /127\.0\.0\.1:\d+\/Docs-index/);
    // a bookmark, by its address alone and by words spread over title and address
    for (const query of ["zebra", "weekly sheets"]) {
      await page.locator("#query").fill(query);
      const row = page.locator(".item", { hasText: "Weekly numbers" });
      await row.waitFor();
      assert.match(await row.locator(".subtitle").innerText(), /sheets\.example\.com\/zebra-report/);
    }
    // and in bookmarks-only search
    await page.locator("#query").fill("bookm");
    await page.locator(".item", { hasText: "Search bookmarks" }).waitFor();
    await page.keyboard.press("Tab");
    await page.keyboard.type("zebra");
    await until(async () => (await page.locator(".item").count()) === 1, "only the matching bookmark");
    assert.deepEqual(await page.locator(".item .title").allInnerTexts(), ["Weekly numbers"]);
    await page.close();
  });

  await t.test("a page that is open and bookmarked is one row with both labels", async () => {
    const before = (await b.urls(win.id)).length;
    const page = await b.context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`chrome-extension://${EXTENSION_ID}/ui/palette.html?win=${win.id}&stay=1`);
    await page.waitForSelector(".item");
    await page.keyboard.type("style guide");
    const row = page.locator(".item").filter({ has: page.locator(".tag.open") });
    await until(async () => (await row.locator(".tag").allInnerTexts()).join() === "Open tab,Bookmark", "both labels on the open tab");
    assert.equal(await page.locator(".item .tag", { hasText: "Bookmark" }).count(), 1, "no second row for the bookmark");
    await row.click();
    await new Promise((r) => setTimeout(r, 500));
    assert.equal((await b.urls(win.id)).length, before, "it goes to the open tab instead of opening another");
  });

  await t.test("switching to a workspace starts its tabs asleep, all but the one you land on", async () => {
    const wsId = await b.call("createWorkspace", { name: "Heavy", open: false });
    const urls = ["heavy-1", "heavy-2", "heavy-3"].map(site.page);
    await b.evaluate(
      async ([wsId, urls]) => {
        const rec = await self.tabstead.store.getRec(wsId);
        const tabs = urls.map((url, i) => ({ url, title: `Saved title ${i + 1}` }));
        await self.tabstead.store.saveRec({ ...rec, data: { ...rec.data, tabs, activeUrl: urls[1] } });
      },
      [wsId, urls]
    );
    await b.call("open", { wsId, windowId: win.id, newWindow: true });
    const heavy = async () => {
      const windowId = Number(Object.entries((await b.state()).bindings).find(([, id]) => id === wsId)[0]);
      return (await b.evaluate((id) => chrome.tabs.query({ windowId: id }), windowId)).sort((x, y) => x.index - y.index);
    };
    const started = Date.now();
    await until(async () => (await heavy()).filter((x) => x.discarded).length === 2, "the other tabs to be asleep");
    assert.ok(Date.now() - started < 1100, "asleep before their pages finished arriving");
    await until(async () => (await heavy())[1].status === "complete" && site.hits.includes("script-of-heavy-2"), "the tab you land on to load");
    const tabs = await heavy();
    assert.deepEqual(tabs.map((x) => [x.active, x.discarded]), [[false, true], [true, false], [false, true]]);
    assert.deepEqual(tabs.map((x) => x.url), urls);
    assert.deepEqual(tabs.map((x) => x.title), ["Saved title 1", "Page heavy-2", "Saved title 3"]);
    for (const i of [0, 2]) assert.match(tabs[i].favIconUrl || "", /^data:image\/png;base64,/, "a sleeping icon");
    assert.ok(site.hits.includes("script-of-heavy-2"), "the tab you land on loads fully");
    await new Promise((r) => setTimeout(r, 1500));
    assert.ok(!site.hits.includes("script-of-heavy-1") && !site.hits.includes("script-of-heavy-3"), "the others never ran their page");
    await until(async () => (await b.state()).workspaces[wsId].tabs[1].title === "Page heavy-2", "the loaded tab's title to be saved");
    assert.deepEqual((await b.state()).workspaces[wsId].tabs.map((x) => [x.url, x.title]), urls.map((url, i) => [url, i === 1 ? "Page heavy-2" : `Saved title ${i + 1}`]), "saved titles are kept");

    await b.evaluate((id) => chrome.tabs.update(id, { active: true }), tabs[0].id);
    await until(async () => (await heavy())[0].title === "Page heavy-1" && site.hits.includes("script-of-heavy-1"), "the tab to load when you go to it");
    await until(async () => !/^data:image\/png;base64,/.test((await heavy())[0].favIconUrl || "") || (await heavy())[0].favIconUrl !== tabs[0].favIconUrl, "the sleeping icon to go away");
    await b.evaluate((id) => chrome.windows.remove(id), tabs[0].windowId);
    assert.deepEqual(errors, []);
  });

  await t.test("tabs that are sent on to another page as they open still end up asleep", async () => {
    const wsId = await b.call("createWorkspace", { name: "Hops", open: false });
    const urls = ["plain-first", "hop-1", "hop-2", "hop-3"].map(site.page);
    await b.evaluate(
      async ([wsId, urls]) => {
        const rec = await self.tabstead.store.getRec(wsId);
        const tabs = urls.map((url, i) => ({ url, title: `Kept title ${i}` }));
        await self.tabstead.store.saveRec({ ...rec, data: { ...rec.data, tabs, activeUrl: urls[0] } });
      },
      [wsId, urls]
    );
    await b.call("open", { wsId, windowId: win.id, newWindow: true });
    const hops = async () => {
      const windowId = Number(Object.entries((await b.state()).bindings).find(([, id]) => id === wsId)[0]);
      return (await b.evaluate((id) => chrome.tabs.query({ windowId: id }), windowId)).sort((x, y) => x.index - y.index);
    };
    await until(async () => (await hops()).filter((x) => x.discarded).length === 3, "all three to be asleep", 12_000);
    const tabs = await hops();
    for (const tab of tabs.slice(1)) {
      assert.match(tab.favIconUrl || "", /^data:image\/png;base64,|icons\/asleep\.png$/, `a sleeping icon on ${tab.url}`);
      assert.equal(tab.title.startsWith("Kept title"), true, `the kept title on ${tab.url}, not “${tab.title}”`);
    }
    await new Promise((r) => setTimeout(r, 1500));
    assert.deepEqual(site.hits.filter((x) => x.startsWith("script-of-heavy-after-hop")), [], "the pages they were sent to never ran");
    assert.deepEqual((await b.state()).workspaces[wsId].tabs.map((x) => x.url), urls, "and the saved addresses are unchanged");
    await b.evaluate((id) => chrome.windows.remove(id), tabs[0].windowId);
  });

  await t.test("a tab that is put to sleep gets a sleeping favicon, and its own back when woken", async () => {
    await until(async () => {
      const tabs = await b.evaluate((id) => chrome.tabs.query({ windowId: id, active: false }), win.id);
      return tabs.filter((x) => x.url.startsWith("http")).every((x) => x.status === "complete");
    }, "tabs to load");
    assert.ok((await b.call("suspendOthers")) >= 1);
    const asleep = (await b.evaluate((id) => chrome.tabs.query({ windowId: id, discarded: true }), win.id)).filter((x) => x.url.startsWith("http"));
    assert.ok(asleep.length >= 1);
    for (const tab of asleep) assert.match(tab.favIconUrl || "", /^data:image\/png;base64,/, `sleeping icon on ${tab.url}`);

    const woken = await b.evaluate(async (id) => {
      await chrome.tabs.update(id, { active: true });
      for (let i = 0; i < 50; i++) {
        const tab = await chrome.tabs.get(id);
        if (!tab.discarded && tab.status === "complete") return tab;
        await new Promise((r) => setTimeout(r, 100));
      }
      return chrome.tabs.get(id);
    }, asleep[0].id);
    assert.equal(woken.discarded, false);
    const sleeping = asleep[0].favIconUrl;
    await until(async () => (await b.evaluate((id) => chrome.tabs.get(id), woken.id)).favIconUrl !== sleeping, "the sleeping icon to go away");
    assert.deepEqual(errors, []);
  });

  await t.test("a tab that is still loading is not unloaded until it has finished", async () => {
    // TABSTEAD-ASLEEP-LOADING
    const url = site.page("heavy-wait");
    const id = await b.evaluate(([windowId, url]) => chrome.tabs.create({ windowId, url, active: false }).then((x) => x.id), [win.id, url]);
    await until(async () => (await b.evaluate((id) => chrome.tabs.get(id), id)).url === url, "the page to start arriving");
    assert.equal((await b.evaluate((id) => chrome.tabs.get(id), id)).status, "loading");
    assert.ok((await b.call("suspendOthers")) >= 1);
    assert.ok(site.hits.includes("script-of-heavy-wait"), "it was allowed to finish loading first");
    const [tab] = (await b.evaluate((windowId) => chrome.tabs.query({ windowId }), win.id)).filter((x) => x.url === url);
    assert.equal(tab.discarded, true);
    assert.match(tab.favIconUrl || "", /^data:image\/png;base64,|icons\/asleep\.png$/, "and shows the sleeping icon");
    await b.evaluate((id) => chrome.tabs.remove(id), tab.id);
  });

  await t.test("a tab that never finishes loading is unloaded all the same, with the moon", async () => {
    const url = site.page("stuck-forever");
    const id = await b.evaluate(([windowId, url]) => chrome.tabs.create({ windowId, url, active: false }).then((x) => x.id), [win.id, url]);
    await until(async () => (await b.evaluate((id) => chrome.tabs.get(id), id)).url === url, "the page to start arriving");
    assert.ok((await b.call("suspendOthers")) >= 1);
    const [tab] = (await b.evaluate((windowId) => chrome.tabs.query({ windowId }), win.id)).filter((x) => x.url === url);
    assert.equal(tab.discarded, true, "not left spinning");
    assert.equal(tab.title, "Page stuck-forever");
    assert.match(tab.favIconUrl || "", /^data:image\/png;base64,|icons\/asleep\.png$/);
    const log = await b.call("sleepLog");
    assert.ok(log.some((x) => x.path === "suspend others, still loading" && x.outcome.startsWith("asleep with moon")), JSON.stringify(log.slice(-3)));
    await b.evaluate((id) => chrome.tabs.remove(id), tab.id);
  });
});

test("open tabs that are saved links wear a bookmark", async (t) => {
  const svg = (colour) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="${colour}"/></svg>`;
  const heads = {
    svg: `<link rel="icon" type="image/svg+xml" href="/blue.svg">`,
    two: `<link rel="icon" type="image/svg+xml" href="/blue.svg"><link rel="shortcut icon" href="/teal.svg">`,
    strict: `<link rel="icon" type="image/svg+xml" href="/blue.svg">`,
    bare: "",
    // Keeps hold of its <link>, as mail and chat pages do for unread counts.
    counter: `<link rel="icon" type="image/svg+xml" href="/blue.svg"><script>const mine = document.querySelector("link"); addEventListener("unread", () => (mine.href = "/teal.svg"))</script>`,
  };
  const server = http.createServer((req, res) => {
    const name = new URL(req.url, "http://x").pathname.slice(1);
    if (name.endsWith(".svg")) return res.writeHead(200, { "content-type": "image/svg+xml" }).end(svg(name === "teal.svg" ? "#0a9a8a" : "#2060e0"));
    if (!(name in heads)) return res.writeHead(404).end();
    res.writeHead(200, { "content-type": "text/html", ...(name === "strict" ? { "content-security-policy": "img-src 'self'" } : {}) });
    res.end(`<!doctype html><head><title>Page ${name}</title>${heads[name]}</head><h1>${name}</h1>`);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const page = (name) => `${origin}/${name}`;
  const b = await launch();
  t.after(async () => {
    await b.close();
    server.close();
  });
  const [win] = await b.windows();
  const ids = {};
  const tab = (name) => b.evaluate((id) => chrome.tabs.get(id), ids[name]);
  const icon = async (name) => (await tab(name)).favIconUrl || "";
  const MARK = /^data:image\/png;base64,.*#tabstead-saved$/;
  const marked = (name) => until(async () => MARK.test(await icon(name)), `the bookmark on ${name}`);
  const own = (name, file) => until(async () => (await icon(name)) === page(file), `${name} to show its own icon`);
  // Colour at a spot of the icon the tab shows, on a 64 × 64 grid.
  const colour = async (name, x, y) =>
    b.evaluate(
      async ([url, x, y]) => {
        const ctx = new OffscreenCanvas(64, 64).getContext("2d");
        ctx.drawImage(await createImageBitmap(await (await fetch(url)).blob()), 0, 0, 64, 64);
        return [...ctx.getImageData(x, y, 1, 1).data];
      },
      [await icon(name), x, y]
    );
  const near = (a, want) => a.every((v, i) => Math.abs(v - want[i]) < 12);
  const BLUE = [0x20, 0x60, 0xe0, 255];
  const TEAL = [0x0a, 0x9a, 0x8a, 255];
  const AMBER = [0xff, 0xb2, 0x3e, 255];
  let wsId;
  const linkId = async (name) => (await b.state()).workspaces[wsId].links.flatMap((g) => g.items).find((l) => l.url === page(name))?.id;
  const save = (name) => b.call("addLink", { wsId, url: page(name), title: name });

  await t.test("it appears when the page is saved, over the page's own icon", async () => {
    for (const name of Object.keys(heads)) ids[name] = await b.openTab(win.id, page(name));
    await until(async () => (await Promise.all(Object.keys(heads).map(tab))).every((x) => x.status === "complete"), "the pages to load");
    wsId = await b.call("adoptWindow", { windowId: win.id, name: "Kept" });
    await own("svg", "blue.svg");
    await save("svg");
    await marked("svg");
    assert.ok(near(await colour("svg", 16, 16), BLUE), "its own icon is still there");
    assert.ok(near(await colour("svg", 45, 40), AMBER), "with the bookmark in the corner");
    assert.ok(!MARK.test(await icon("two")), "a page that isn't saved has none");
    await save("two");
    await marked("two");
    await save("bare");
    await marked("bare");
    assert.ok(near(await colour("bare", 45, 40), AMBER));
    if (process.env.SHOT_MARK) for (const name of ["svg", "bare"]) fs.writeFileSync(`${process.env.SHOT_MARK}-${name}.png`, Buffer.from((await icon(name)).split(",")[1], "base64"));
  });

  await t.test("a page that changes its icon keeps the bookmark, on the new icon", async () => {
    await save("counter");
    await marked("counter");
    const before = await icon("counter");
    const p = b.context.pages().find((x) => x.url() === page("counter"));
    await p.evaluate(() => dispatchEvent(new Event("unread")));
    await until(async () => {
      const now = await icon("counter"); // read once: for a moment the page's own new icon shows, unmarked
      return MARK.test(now) && now !== before;
    }, "the new icon to be marked");
    assert.ok(near(await colour("counter", 16, 16), TEAL));
  });

  await t.test("a site that refuses icons made on the spot keeps its own", async () => {
    await save("strict");
    await new Promise((r) => setTimeout(r, 4000));
    await own("strict", "blue.svg");
  });

  await t.test("it survives a reload and follows the address within a page", async () => {
    await b.evaluate((id) => chrome.tabs.reload(id), ids.svg);
    await new Promise((r) => setTimeout(r, 1200));
    await marked("svg");
    const p = b.context.pages().find((x) => x.url() === page("svg"));
    await p.evaluate(() => history.pushState(null, "", "/elsewhere"));
    await own("svg", "blue.svg");
    await p.evaluate(() => history.back());
    await marked("svg");
  });

  await t.test("asleep it wears the moon instead, and the bookmark again when woken", async () => {
    await b.evaluate((id) => chrome.tabs.update(id, { active: true }), ids.bare);
    await b.call("suspendOthers");
    const find = (name) => b.evaluate(async (url) => (await chrome.tabs.query({})).find((x) => x.url === url), page(name));
    for (const name of ["svg", "two", "counter"]) {
      const x = await find(name);
      ids[name] = x.id;
      assert.equal(x.discarded, true);
      assert.match(x.favIconUrl, /^data:image\/png;base64,[^#]*$/, `the moon on ${name}`);
    }
    assert.ok(near(await colour("svg", 51, 40), [28, 14, 36, 255]), "nothing of the bookmark shows under the moon");
    if (process.env.SHOT_MARK) fs.writeFileSync(`${process.env.SHOT_MARK}-asleep.png`, Buffer.from((await icon("svg")).split(",")[1], "base64"));
    await b.evaluate((id) => chrome.tabs.update(id, { active: true }), ids.svg);
    await marked("svg");
    assert.ok(near(await colour("svg", 16, 16), BLUE), "in full colour");
  });

  await t.test("it goes when the link is removed or its workspace archived", async () => {
    await b.call("removeLink", { wsId, linkId: await linkId("svg") });
    await own("svg", "blue.svg");
    await b.call("removeLink", { wsId, linkId: await linkId("bare") });
    await until(async () => !MARK.test(await icon("bare")), "the bookmark to go from a page without an icon");
    const other = await b.call("createWorkspace", { name: "Other", open: false });
    await b.call("addLink", { wsId: other, url: page("svg"), title: "svg" });
    await marked("svg"); // saved in any workspace counts
    await b.call("archiveWorkspace", { wsId: other });
    await own("svg", "blue.svg");
  });
});

test("tabs keep running while their workspace is closed", async (t) => {
  const site = await startSite();
  const b = await launch();
  t.after(async () => {
    await b.close();
    site.stop();
  });
  const [win] = await b.windows();
  let one, two;
  const tabsOf = async (windowId) => (await b.evaluate((id) => chrome.tabs.query({ windowId: id }), windowId)).sort((x, y) => x.index - y.index);
  const tabAt = async (name) => (await b.evaluate(() => chrome.tabs.query({}))).find((x) => x.url === site.page(name));
  const inPage = (id, func, ...args) => b.evaluate(async ([id, src, args]) => (await chrome.scripting.executeScript({ target: { tabId: id }, func: (src, args) => (0, eval)(`(${src})`)(...args), args: [src, args], world: "MAIN" }))[0].result, [id, func.toString(), args]);
  // Something only a page that was never reloaded still has.
  const mark = (id, text) => inPage(id, (text) => void (window.typed = text), text);
  const marked = (id) => inPage(id, () => window.typed ?? null);
  const parkedUrls = async () => ((await b.parked())?.tabs || []).map((x) => x.url).filter((u) => u.startsWith("http"));
  const switchTo = (wsId, extra = {}) => b.call("open", { wsId, windowId: win.id, ...extra });
  const ids = {};

  await t.test("switching away and back finds the same tabs, with pins, groups, splits and order", async () => {
    for (const name of ["pin", "g1", "g2", "s1", "s2", "last"]) ids[name] = await b.openTab(win.id, site.page(name));
    await until(async () => (await tabsOf(win.id)).filter((x) => x.url.startsWith("http")).every((x) => x.status === "complete"), "the pages to load");
    await b.evaluate((id) => chrome.tabs.update(id, { pinned: true }), ids.pin);
    await b.group(win.id, [site.page("g1"), site.page("g2")], { title: "Pair", color: "red" });
    const splits = await b.evaluate(async ([a, c]) => !!chrome.tabs.createSplit && chrome.tabs.createSplit([a, c]).then(() => true), [ids.s1, ids.s2]);
    for (const [name, id] of Object.entries(ids)) await mark(id, `text in ${name}`);
    await b.evaluate((id) => chrome.tabs.update(id, { active: true }), ids.g2);
    one = await b.call("adoptWindow", { windowId: win.id, name: "One" });
    const before = (await b.state()).workspaces[one];

    two = await b.call("createWorkspace", { name: "Two", windowId: win.id });
    assert.deepEqual(await b.urls(win.id), [], "they left the window");
    assert.equal((await parkedUrls()).length, 6);
    await until(async () => (await b.parked()).state === "minimized", "the window they wait in to be minimized");
    await b.openTab(win.id, site.page("x"));
    await until(async () => (await b.saved(two)).length === 1, "a tab in Two");
    await new Promise((r) => setTimeout(r, 2000));
    const st = await b.state();
    assert.equal(Object.values(st.workspaces).length, 2, "the parking window isn't taken for a workspace");
    assert.deepEqual(Object.keys(st.bindings), [String(win.id)]);

    await switchTo(one);
    const back = (await tabsOf(win.id)).filter((x) => x.url.startsWith("http"));
    assert.deepEqual(back.map((x) => x.id), Object.values(ids), "the very same tabs, in order");
    for (const [name, id] of Object.entries(ids)) assert.equal(await marked(id), `text in ${name}`);
    assert.equal(back.find((x) => x.active).id, ids.g2);
    assert.equal(back[0].pinned, true);
    assert.deepEqual(await b.groups(win.id), [{ title: "Pair", color: "red", collapsed: false, urls: [site.page("g1"), site.page("g2")] }]);
    if (splits) assert.ok(back[3].splitViewId > -1 && back[3].splitViewId === back[4].splitViewId, "the split view is back");
    assert.deepEqual(await parkedUrls(), [site.page("x")]);
    await new Promise((r) => setTimeout(r, 2000));
    const after = (await b.state()).workspaces[one];
    assert.deepEqual(after.tabs.map((x) => [x.url, !!x.pinned, x.group]), before.tabs.map((x) => [x.url, !!x.pinned, x.group]), "and the saved workspace is unchanged");
  });

  await t.test("moving a tab to a closed workspace keeps it running, with or without going there", async () => {
    await b.call("moveTabTo", { tabId: ids.last, wsId: two });
    assert.ok((await parkedUrls()).includes(site.page("last")));
    assert.deepEqual(await b.saved(two), [site.page("x"), site.page("last")]);
    assert.ok(!(await b.saved(one)).includes(site.page("last")));
    await switchTo(two, { url: site.page("last") });
    const now = (await tabsOf(win.id)).find((x) => x.active);
    assert.equal(now.id, ids.last);
    assert.equal(await marked(ids.last), "text in last");

    const three = await b.call("moveTabTo", { tabId: ids.last, newWorkspace: "Three", groupName: "Fresh" });
    await switchTo(three);
    assert.equal(await marked(ids.last), "text in last");
    assert.deepEqual((await b.groups(win.id)).map((g) => [g.title, g.urls]), [["Fresh", [site.page("last")]]]);
    await switchTo(two);
    await b.call("deleteWorkspace", { wsId: three });
    await until(async () => !(await parkedUrls()).includes(site.page("last")), "a deleted workspace's tabs to be closed");
  });

  await t.test("a page that moved on while it waited is still found and comes back", async () => {
    await inPage(ids.g1, () => (history.pushState(null, "", "/moved-on"), (document.title = "Now playing: zither")));
    await until(() => tabAt("moved-on"), "the address to change");
    const page = await b.context.newPage();
    await page.goto(`chrome-extension://${EXTENSION_ID}/ui/palette.html?win=${win.id}&stay=1`);
    await page.waitForSelector(".item");
    await page.locator("#query").fill("zither");
    const row = page.locator(".item.selected", { hasText: "Now playing: zither" });
    await row.waitFor();
    assert.match(await row.innerText(), /One/);
    assert.deepEqual(await row.locator(".tag").allInnerTexts(), ["Running"]);
    await page.locator("#query").fill("one");
    const ws = page.locator(".item", { hasText: "One" }).first();
    assert.equal(await ws.locator(".dot.open").count(), 0, "its workspace doesn't count as open");
    await page.locator("#query").fill("zither");
    await row.waitFor();
    await page.keyboard.press("Enter");
    await until(async () => (await b.state(win.id)).currentWorkspace === one, "its workspace to open");
    const now = (await tabsOf(win.id)).find((x) => x.active);
    assert.equal(now.id, ids.g1);
    assert.equal(await marked(ids.g1), "text in g1");
    await until(async () => (await b.saved(one)).includes(site.page("moved-on")), "the new address to be saved");
    await page.close().catch(() => {});
  });

  await t.test("a tab removed from the closed workspace's list is closed", async () => {
    await switchTo(two);
    const at = (await b.saved(one)).indexOf(site.page("g2"));
    await b.call("removeTab", { wsId: one, index: at });
    await until(async () => !(await parkedUrls()).includes(site.page("g2")), "the parked tab to close");
    assert.ok((await parkedUrls()).includes(site.page("s1")), "the others stay");
  });

  await t.test("it carries on after the extension loses its session, and sorts out a restored window", async () => {
    await b.evaluate(() => chrome.storage.session.remove("parking"));
    await b.evaluate(() => self.tabstead.store.locked(() => self.tabstead.parking.recoverParking()));
    await switchTo(one, { url: site.page("s1") });
    assert.equal(await marked(ids.s1), "text in s1");
    // A second parking window, as after a restart.
    await b.evaluate((url) => chrome.windows.create({ url: [chrome.runtime.getURL("ui/parking.html"), url] }), site.page("stale"));
    await until(async () => (await b.allWindows()).length === 2 && !(await tabAt("stale")), "the restored one to be closed");
    assert.equal(Object.values((await b.state()).workspaces).some((w) => w.unsaved), false);
  });

  await t.test("closing the window they wait in loses nothing but the running pages", async () => {
    await switchTo(two);
    const saved = await b.saved(one);
    await b.evaluate((ids) => chrome.tabs.remove(ids), (await b.parked()).tabs.map((x) => x.id)); // Brave asks before closing a window with several
    await until(async () => !(await b.parked()), "it to close");
    await new Promise((r) => setTimeout(r, 1500));
    assert.deepEqual(await b.saved(one), saved);
    await switchTo(one);
    await until(async () => (await b.urls(win.id)).length === saved.length, "the tabs to open anew");
    assert.deepEqual(await b.urls(win.id), saved);
  });

  await t.test("turned off in Settings, the window goes and switching opens tabs anew", async () => {
    assert.ok(await b.parked(), "Two waits");
    const page = await b.context.newPage();
    await page.goto(`chrome-extension://${EXTENSION_ID}/ui/options.html`);
    await page.locator("#keep-alive:checked").uncheck();
    await until(async () => !(await b.parked()), "the window to close");
    await page.close();
    await switchTo(two);
    assert.equal(await b.parked(), undefined);
    await switchTo(one);
    assert.equal(await b.parked(), undefined);
    await b.call("saveSettings", { patch: { keepAlive: true } });
    await switchTo(two);
    assert.ok(await b.parked(), "and on again");
  });

  await t.test("it doesn't outlive the last ordinary window", async () => {
    await b.evaluate(() => chrome.windows.create({ type: "popup", url: "about:blank" })); // keeps the test's browser alive
    await b.evaluate((ids) => chrome.tabs.remove(ids), (await tabsOf(win.id)).map((x) => x.id));
    await until(async () => (await b.allWindows()).length === 0, "the parking window to close too");
  });
});

test("what Open/Find lists before you type", async (t) => {
  const site = await startSite();
  const b = await launch();
  t.after(async () => {
    await b.close();
    site.stop();
  });
  const [win] = await b.windows();
  const errors = [];
  const open = async (windowId = win.id) => {
    const page = await b.context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setViewportSize({ width: 760, height: 532 });
    await page.goto(`chrome-extension://${EXTENSION_ID}/ui/palette.html?win=${windowId}&stay=1`);
    await page.waitForSelector(".item");
    return page;
  };
  // { heading: [titles] }
  const sections = (page) =>
    page.evaluate(() => {
      const out = {};
      let head = "";
      for (const el of document.querySelector("#results").children) {
        if (el.className === "group") out[(head = el.textContent)] = [];
        else (out[head] ||= []).push(el.querySelector(".title").textContent);
      }
      return out;
    });
  const picked = (page) => page.locator(".item.selected .title").innerText();
  const look = (id) => b.evaluate(async (id) => (await chrome.tabs.update(id, { active: true }), new Promise((r) => setTimeout(r, 60))), id);
  const ids = {};
  const made = {};

  await t.test("the open workspace you are in, then 3 recent ones; ↵ starts on the last one you used", async () => {
    for (const name of ["Alpha", "Beta", "Gamma", "Delta", "Epsilon"]) {
      made[name] = await b.call("createWorkspace", { name, windowId: win.id });
      ids[name] = await b.openTab(win.id, site.page(name));
      await until(async () => (await b.saved(made[name])).length === 1 && (await b.evaluate((id) => chrome.tabs.get(id), ids[name])).status === "complete", "its tab to be saved");
    }
    const page = await open();
    const list = await until(async () => {
      const now = await sections(page);
      return now.Tabs && now;
    }, "tabs to be listed");
    assert.deepEqual(Object.keys(list), ["Open", "Recent", "Tabs", "Commands"]);
    assert.deepEqual(list.Open, ["Epsilon"]);
    assert.deepEqual(list.Recent, ["Delta", "Gamma", "Beta"], "the latest three; Alpha is left out");
    assert.equal(await picked(page), "Delta", "not the one you are in");
    assert.deepEqual(list.Tabs.slice(0, 4), ["Page Delta", "Page Gamma", "Page Beta", "Page Alpha"], "tabs that kept running, latest first, without the one you are on");
    assert.ok(list.Commands.includes("Move tab") && list.Commands.includes("Settings"));
    await page.locator("#query").fill("alpha");
    await page.locator(".item.selected", { hasText: "Alpha" }).waitFor();
    assert.equal(await page.locator(".group").count(), 0, "no headings once you type");
    // Typing the name of the one you are in does pick it.
    await page.locator("#query").fill("epsilon");
    await page.locator(".item.selected", { hasText: "Epsilon" }).waitFor();
    assert.equal(await page.locator(".item").first().getAttribute("class"), "item selected");
    await page.locator("#query").fill("");
    await until(async () => (await picked(page)) === "Delta", "to start over when emptied");
    await page.keyboard.press("Enter");
    await until(async () => (await b.state(win.id)).currentWorkspace === made.Delta, "the switch");
    await page.close().catch(() => {});
  });

  await t.test("playing tabs show moving bars, and so do their workspaces, open or closed", async () => {
    // The workspace in this window, and two that are closed, one with a tab that plays on.
    const hereId = (await b.state()).bindings[win.id];
    const here = Object.keys(made).find((n) => made[n] === hereId);
    const [loud, quiet] = Object.keys(made).reverse().filter((n) => n !== here); // the latest are listed
    const tunes = [await b.openTab(win.id, site.page("tune")), await b.openTab(win.id, site.page("tune2"))];
    await look((await b.evaluate((url) => chrome.tabs.query({ url }), site.page(here)))[0].id); // not on one of them
    await until(async () => (await b.saved(hereId)).includes(site.page("tune2")), "the tabs to be saved");
    const beta = (await b.evaluate((url) => chrome.tabs.query({ url }), site.page(loud)))[0].id; // running while its workspace is closed
    const stopPretending = await pretendPlaying(b, [...tunes, beta]);
    t.after(stopPretending);

    const page = await open();
    const list = await until(async () => {
      const now = await sections(page);
      return now.Tabs?.length && now;
    }, "tabs to be listed");
    assert.deepEqual(list.Tabs.slice(0, 3).sort(), [`Page ${loud}`, "Page tune", "Page tune2"].sort(), "playing tabs come first");
    const row = (title) => page.locator(".item", { has: page.locator(".title", { hasText: new RegExp(`^${title}$`) }) }).first();
    assert.equal(await row(here).locator(".eq").getAttribute("aria-label"), "2 tabs playing");
    assert.equal(await row(here).locator(".eq b").innerText(), "2");
    assert.equal(await row(loud).locator(".eq").getAttribute("aria-label"), "Playing", "a closed workspace whose tab plays on");
    assert.equal(await row(quiet).locator(".eq").count(), 0);
    assert.equal(await row(`Page ${loud}`).locator(".eq").count(), 1);
    assert.deepEqual(await row(`Page ${loud}`).locator(".tag").allInnerTexts(), ["Running"], "the bars, not the word");
    assert.deepEqual(await row("Page tune").locator(".tag").allInnerTexts(), ["Open tab"]);
    if (process.env.SHOT_PLAYING) await page.screenshot({ path: process.env.SHOT_PLAYING });

    // The word still finds them.
    await page.locator("#query").fill("playing");
    await until(async () => (await page.locator(".item .title").allInnerTexts()).filter((x) => [`Page ${loud}`, "Page tune", "Page tune2"].includes(x)).length === 3, "playing tabs to be found");
    assert.ok((await page.locator(".item .title").allInnerTexts()).includes(here), "and their workspaces");

    // Muted while the list is open: the bars go grey, and still.
    await page.locator("#query").fill("");
    await b.evaluate((ids) => Promise.all(ids.map((id) => chrome.tabs.update(id, { muted: true }))), tunes);
    await row(here).locator(".eq.muted").waitFor();
    assert.equal(await row(here).locator(".eq").getAttribute("aria-label"), "2 tabs playing, muted");
    assert.equal(await row("Page tune").locator(".eq.muted").count(), 1);
    assert.equal(await row("Page tune").locator(".eq i").first().evaluate((el) => getComputedStyle(el).animationName), "none");
    assert.notEqual(await row(loud).locator(".eq i").first().evaluate((el) => getComputedStyle(el).animationName), "none", "the others move");
    if (process.env.SHOT_MUTED) await page.screenshot({ path: process.env.SHOT_MUTED });

    await stopPretending();
    await b.evaluate((ids) => chrome.tabs.remove(ids), tunes);
    await until(async () => !(await b.saved(hereId)).includes(site.page("tune")), "the tabs to go");
    await page.close();
    assert.deepEqual(errors, []);
  });

  await t.test("what plays: the song under the row, and ⌘P pauses it and plays it again", async () => {
    const hereId = (await b.state()).bindings[win.id];
    const here = Object.keys(made).find((n) => made[n] === hereId);
    const song = await b.openTab(win.id, site.page("song"));
    const plain = await b.openTab(win.id, site.page("song-plain"));
    await look((await b.evaluate((url) => chrome.tabs.query({ url }), site.page(here)))[0].id);
    const audio = (id) => b.evaluate(async (id) => (await chrome.scripting.executeScript({ target: { tabId: id }, func: () => ({ paused: document.querySelector("video").paused, at: document.querySelector("video").currentTime }) }))[0].result, id);
    await until(async () => (await audio(song)).at > 0 && (await audio(plain)).at > 0, "the pages to play");
    const stopPretending = await pretendPlaying(b, [song, plain]);
    t.after(stopPretending);

    const page = await open();
    const key = (await page.evaluate(() => /Mac/.test(navigator.platform))) ? "Meta+p" : "Control+Shift+P";
    const row = (title) => page.locator(".item", { has: page.locator(".title", { hasText: new RegExp(`^${title}$`) }) }).first();
    await row("Page song").locator(".about.song").waitFor();
    assert.equal(await row("Page song").locator(".about.song").innerText(), "♪ So What · Miles Davis");
    assert.equal(await row(here).locator(".about.song").innerText(), "♪ So What · Miles Davis", "and its workspace");
    assert.equal(await row("Page song-plain").locator(".about.song").count(), 0, "a page that doesn't say keeps just the bars");
    assert.equal(await row("Page song-plain").locator(".eq").count(), 1);

    // Found by who it is by; the row you are on has the pause button.
    await page.locator("#query").fill("miles davis");
    const on = page.locator(".item.selected", { hasText: "Page song" });
    await on.waitFor();
    assert.ok(await on.locator(".play-pause:not(.play)").isVisible(), "a pause button");
    assert.ok(await on.locator(".play-key").isVisible());
    if (process.env.SHOT_SONG) await page.locator("#query").fill(""), await row("Page song").hover(), await page.screenshot({ path: process.env.SHOT_SONG }), await page.locator("#query").fill("miles davis"), await on.waitFor();
    await page.keyboard.press(key);
    await until(async () => (await audio(song)).paused, "the song to pause");
    await on.locator(".about.song", { hasText: "Paused · So What · Miles Davis" }).waitFor();
    assert.equal(await on.locator(".eq").count(), 0, "no bars");
    assert.equal(await on.locator(".play-pause.play").count(), 1, "a play button");
    assert.equal((await audio(plain)).paused, false, "the other plays on");
    await page.close();

    // Paused, it isn't heard any more, but it stays in the list.
    await stopPretending();
    const again = await open();
    const row2 = (title) => again.locator(".item", { has: again.locator(".title", { hasText: new RegExp(`^${title}$`) }) }).first();
    await row2("Page song").locator(".about.song", { hasText: "Paused · So What · Miles Davis" }).waitFor();
    if (process.env.SHOT_PAUSED) await again.screenshot({ path: process.env.SHOT_PAUSED });
    await row2("Page song").locator(".play-pause.play").click();
    await until(async () => !(await audio(song)).paused, "the song to play again");
    await row2("Page song").locator(".about.song", { hasText: "♪ So What · Miles Davis" }).waitFor();
    assert.equal(await row2("Page song").locator(".eq").count(), 1, "bars again");

    // A page that doesn't say what it plays can still be paused.
    await pretendPlaying(b, [plain]);
    await again.close();
    const third = await open();
    await third.locator("#query").fill("song-plain");
    await third.locator(".item.selected", { hasText: "Page song-plain" }).waitFor();
    await third.keyboard.press(key);
    await until(async () => (await audio(plain)).paused, "the plain one to pause");
    await third.locator(".item.selected .about.song", { hasText: /^Paused$/ }).waitFor();
    await third.close();

    await stopPretending();
    await b.evaluate((ids) => chrome.tabs.remove(ids), [song, plain]);
    await until(async () => !(await b.saved(hereId)).includes(site.page("song")), "the tabs to go");
    assert.deepEqual(errors, []);
  });

  await t.test("Open new window: an empty window on the same screen", async () => {
    const page = await open();
    const before = (await b.windows()).map((w) => w.id);
    await page.locator("#query").fill("new window");
    const row = page.locator(".item.selected", { hasText: "Open new window" });
    await row.waitFor();
    if (process.env.SHOT_WINDOW) await page.screenshot({ path: process.env.SHOT_WINDOW });
    const screen = await page.evaluate(() => ({ left: window.screen.availLeft, top: window.screen.availTop, width: window.screen.availWidth, height: window.screen.availHeight }));
    await page.keyboard.press("Enter").catch(() => {});
    const made = await until(async () => (await b.windows()).find((w) => !before.includes(w.id) && w.type === "normal"), "a new window");
    // The size is left to the unit test: here the browser pretends about both screens and sizes.
    assert.ok(made.left >= screen.left && made.top >= screen.top && made.left < screen.left + screen.width && made.top < screen.top + screen.height, "on the screen it was asked for from");
    await b.evaluate((id) => chrome.windows.remove(id), made.id);
    await page.close().catch(() => {});
  });

  await t.test("several open workspaces, at most 5 open tabs and 3 closed ones", async () => {
    const second = await b.call("open", { wsId: made.Alpha, newWindow: true });
    for (const name of ["t1", "t2", "t3", "t4", "t5", "t6"]) ids[name] = await b.openTab(second, site.page(name));
    for (const name of ["z1", "z2", "z3", "z4"]) {
      const id = await b.openTab(second, site.page(name));
      await until(async () => (await b.evaluate((url) => chrome.history.search({ text: url }), site.page(name))).length, "the visit to be in the history");
      await b.evaluate((id) => chrome.tabs.remove(id), id);
    }
    for (const name of ["t2", "t6", "t4"]) await look(ids[name]);
    await b.evaluate((url) => chrome.bookmarks.create({ title: "Kept", url }), site.page("z4"));
    await until(async () => (await b.saved(made.Alpha)).length === 7, "its tabs to be saved");
    const page = await open();
    const list = await until(async () => {
      const now = await sections(page);
      return now.Tabs?.length === 8 && now;
    }, "open and closed tabs");
    assert.deepEqual(list.Open, ["Alpha", "Delta"], "the one you are in last");
    assert.equal(list.Recent.length, 3);
    assert.equal(await picked(page), "Alpha");
    assert.deepEqual(list.Tabs.slice(0, 3), ["Page t4", "Page t6", "Page t2"]);
    assert.deepEqual(list.Tabs.slice(5), ["Page z4", "Page z3", "Page z2"], "closed ones after the open ones, bookmarked or not");
    if (process.env.SHOT_HOME) await page.screenshot({ path: process.env.SHOT_HOME });
    // With the arrows past the top and back, the first heading is in view again.
    for (let i = 0; i < 14; i++) await page.keyboard.press("ArrowDown");
    assert.ok((await page.evaluate(() => document.querySelector("#results").scrollTop)) > 0);
    for (let i = 0; i < 14; i++) await page.keyboard.press("ArrowUp");
    assert.equal(await page.evaluate(() => document.querySelector("#results").scrollTop), 0);
    assert.deepEqual(errors, []);
  });

  await t.test("⌘/Ctrl+C or L copies the link of the highlighted row", async () => {
    const mod = process.platform === "darwin" ? "Meta" : "Control";
    const page = await open();
    // Headless browsers have no clipboard to speak of, so catch what is written.
    await page.evaluate(() => (navigator.clipboard.writeText = async (text) => void (window.copied = text)));
    const copy = async (typed, row, key) => {
      await page.locator("#query").fill(typed);
      await page.locator(".item.selected", { hasText: row }).waitFor();
      await page.evaluate(() => ((window.copied = null), document.querySelector(".toast")?.remove()));
      await page.keyboard.press(`${mod}+${key}`);
      await page.locator(".toast").waitFor();
      return [await page.evaluate(() => window.copied), await page.locator(".toast").innerText()];
    };
    for (const key of ["c", "l"]) {
      const [url, toast] = await copy("page t4", "Page t4", key);
      assert.equal(url, site.page("t4"));
      assert.match(toast, /Link copied/);
    }
    if (process.env.SHOT_COPY) await page.screenshot({ path: process.env.SHOT_COPY });
    assert.equal((await copy("page z3", "Page z3", "c"))[0], null, "the web search comes first there");
    await page.locator(".item.closed").hover();
    await page.keyboard.press(`${mod}+c`);
    await until(async () => (await page.evaluate(() => window.copied)) === site.page("z3"), "a closed page's link");
    const [none, why] = await copy("alpha", "Alpha", "c");
    assert.equal(none, null);
    assert.match(why, /No link to copy/);
    // With text selected in the box, copying is about that text.
    await page.evaluate(() => document.querySelector(".toast")?.remove());
    await page.keyboard.press(`${mod}+a`);
    await page.keyboard.press(`${mod}+c`);
    await new Promise((r) => setTimeout(r, 200));
    assert.equal(await page.locator(".toast").count(), 0);
    // A running page that moved on gives the address it shows now.
    await b.evaluate(async (url) => {
      const [tab] = (await chrome.tabs.query({})).filter((x) => x.url === url);
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => history.pushState(null, "", "/gamma-later") });
    }, site.page("Gamma"));
    await page.reload();
    await page.waitForSelector(".item");
    await page.evaluate(() => (navigator.clipboard.writeText = async (text) => void (window.copied = text)));
    assert.equal((await copy("page gamma", "Page Gamma", "c"))[0], site.page("gamma-later"));
    assert.deepEqual(errors, []);
  });

  await t.test("animals walk along its title bar", async () => {
    const page = await open();
    const title = () => b.evaluate(async () => (await chrome.tabs.query({})).find((x) => x.url.includes("/ui/palette.html"))?.title);
    const seen = new Set();
    await until(async () => {
      const now = await title();
      if (/\p{Extended_Pictographic}/u.test(now)) seen.add(now);
      return seen.size >= 4;
    }, "an animal to come and walk");
    for (const now of seen) assert.match(now, /^TabStead \u2002*\p{Extended_Pictographic}.*\u2800$/u, "the browser keeps the spaces");
    await page.close();
    await page.context().newPage().then(async (still) => {
      await still.emulateMedia({ reducedMotion: "reduce" });
      await still.goto(`chrome-extension://${EXTENSION_ID}/ui/palette.html?win=${win.id}&stay=1`);
      await new Promise((r) => setTimeout(r, 1500));
      assert.equal(await still.title(), "TabStead", "not if you asked for less motion");
      await still.close();
    });
  });
});

test("descriptions of pages", async (t) => {
  const texts = {
    boats: "A slow guide to repairing wooden boats, with plans for a small dinghy, the tools you need for it, and a glossary of knots",
    bread: "Sourdough for people with no patience",
    plain: "",
    og: "Told through Open Graph: a lighthouse on the moor",
    mine: "The page's own words about quokkas",
    spa: "One description for a whole quince application",
    dup: "More about sourdough",
  };
  const server = http.createServer((req, res) => {
    const name = new URL(req.url, "http://x").pathname.slice(1);
    if (!(name in texts)) return res.writeHead(404).end();
    res.writeHead(200, { "content-type": "text/html" });
    const meta = !texts[name] ? "" : name === "og" ? `<meta property="og:description" content="${texts[name]}">` : `<meta name="Description" content="${texts[name]}">`;
    res.end(`<!doctype html><head><title>Page ${name}</title>${meta}</head>`);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const url = (name) => `http://127.0.0.1:${server.address().port}/${name}`;
  const b = await launch();
  t.after(async () => {
    await b.close();
    server.close();
  });
  const [win] = await b.windows();
  const errors = [];
  const about = () => b.evaluate(async () => (await chrome.storage.local.get("about")).about || {});
  const open = async (file) => {
    const page = await b.context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`chrome-extension://${EXTENSION_ID}/ui/${file}`);
    return page;
  };
  const row = (page, text) => page.locator(".item", { hasText: text });
  let wsId;
  const link = async (name) => (await b.state()).workspaces[wsId].links.flatMap((g) => g.items).find((l) => l.url === url(name));

  await t.test("they are read from pages, and go with a link that is saved", async () => {
    for (const name of Object.keys(texts)) await b.openTab(win.id, url(name));
    await until(async () => Object.keys(await about()).length === 6, "the descriptions to be read");
    const known = await about();
    assert.equal(known[url("boats")], texts.boats);
    assert.equal(known[url("og")], texts.og);
    assert.equal(url("plain") in known, false);
    wsId = await b.call("adoptWindow", { windowId: win.id, name: "Shelf" });
    await b.call("addLink", { wsId, url: url("mine"), title: "Marsupials" });
    assert.equal((await link("mine")).about, texts.mine);
    // A link added before its page was ever read gets it on the first visit.
    await b.call("addLink", { wsId, url: url("late"), title: "Late" });
    assert.equal((await link("late")).about, undefined);
    texts.late = "Better late than never: persimmons";
    const before = await b.evaluate((id) => self.tabstead.store.getRec(id), wsId);
    const id = await b.openTab(win.id, url("late"));
    await until(async () => (await link("late")).about === texts.late, "the link to get its description");
    const after = await b.evaluate((id) => self.tabstead.store.getRec(id), wsId);
    assert.equal(after.data.linksAt, before.data.linksAt, "not counted as an edit of yours");
    await b.evaluate((id) => chrome.tabs.remove(id), id);
  });

  await t.test("a page that changes address but not its words doesn't pass them on", async () => {
    const p = b.context.pages().find((x) => x.url() === url("spa"));
    await p.evaluate(() => history.pushState(null, "", "/spa-inner"));
    await new Promise((r) => setTimeout(r, 2500));
    assert.equal(url("spa-inner") in (await about()), false);
    await p.evaluate(() => ((document.querySelector("meta").content = "Inner rooms"), history.pushState(null, "", "/spa-inner-2")));
    await until(async () => (await about())[url("spa-inner-2")] === "Inner rooms", "the new one to be read");
  });

  await t.test("Open/Find searches them, and shows a line in the first three results", async () => {
    const page = await open(`palette.html?win=${win.id}&stay=1`);
    await page.setViewportSize({ width: 760, height: 532 });
    await page.waitForSelector(".item");
    assert.equal(await page.locator(".about").count(), 0, "none before you type");
    await page.locator("#query").fill("dinghy");
    await row(page, "Page boats").waitFor();
    assert.match(await page.locator(".item.selected").innerText(), /^Search /, "↵ still searches the web");
    assert.match(await row(page, "Page boats").locator(".about").innerText(), /^….*small dinghy/);
    if (process.env.SHOT_ABOUT) await page.screenshot({ path: process.env.SHOT_ABOUT });
    // Found by title: first, and its description shows all the same.
    await page.locator("#query").fill("bread");
    await page.locator(".item.selected", { hasText: "Page bread" }).waitFor();
    assert.equal(await page.locator(".item.selected .about").innerText(), texts.bread);
    // Only the first three rows are two lines tall; below, what matched is on the row itself.
    await page.locator("#query").fill("page");
    await until(async () => (await page.locator(".item").count()) > 6, "many results");
    assert.ok((await page.locator(".about").count()) <= 3);
    const rows = await page.locator(".item").evaluateAll((els) => els.map((el) => !!el.querySelector(".about")));
    assert.equal(rows.slice(3).some(Boolean), false);
    await page.locator("#query").fill("ughy");
    await until(async () => (await row(page, "Page boats").count()) === 0, "no match inside a word");
    await page.close();
  });

  await t.test("a link's own description is written in the side panel, and searched there", async () => {
    const page = await open("panel.html");
    await page.setViewportSize({ width: 360, height: 640 });
    await page.locator(".ws", { hasText: "Shelf" }).locator(".chev").click();
    const item = page.locator(".tab.link", { hasText: "Marsupials" });
    const edit = async (label, type) => {
      await item.hover();
      await item.locator(".icon-btn").click();
      await page.locator(".menu button", { hasText: label }).click();
      assert.equal(await page.locator("textarea").getAttribute("placeholder"), texts.mine, "the page's own words show through");
      await page.locator("textarea").fill(type);
      if (process.env.SHOT_ABOUT && type) await page.screenshot({ path: process.env.SHOT_ABOUT.replace(".png", "-edit.png") });
      await page.locator("textarea").press("Enter");
    };
    await edit("Add a description", "Holiday idea: Rottnest");
    await until(async () => (await link("mine")).note === "Holiday idea: Rottnest", "it to be saved");
    await page.locator("#filter").fill("rottnest");
    await page.locator(".tab.link .about", { hasText: "Holiday idea: Rottnest" }).waitFor();
    await page.locator("#filter").fill("page");
    await until(async () => (await page.locator(".tab").count()) > 5, "many rows");
    assert.ok((await page.locator(".about").count()) <= 3);
    await page.locator("#filter").fill("sourdough");
    await until(async () => (await page.locator(".tab .about").count()) === 2, "tabs to be found by theirs");
    if (process.env.SHOT_ABOUT) await page.screenshot({ path: process.env.SHOT_ABOUT.replace(".png", "-panel.png") });
    await page.locator("#filter").fill("");

    // Yours counts for the open tab of that page too.
    const finder = await open(`palette.html?win=${win.id}&stay=1`);
    await finder.waitForSelector(".item");
    await finder.locator("#query").fill("rottnest");
    await finder.locator(".item", { hasText: "Marsupials" }).waitFor();
    assert.ok((await finder.locator(".item", { hasText: "Holiday idea" }).count()) >= 2);
    await finder.close();
    await page.bringToFront(); // a box that loses the window's focus is done with

    await edit("Edit description", "");
    await until(async () => (await link("mine")).note === undefined, "it to be gone");
    assert.equal((await link("mine")).about, texts.mine);
    await page.locator("#filter").fill("quokkas");
    await page.locator(".tab.link .about", { hasText: "quokkas" }).waitFor();
    await page.close();
    assert.deepEqual(errors, []);
  });

  await t.test("what is no longer open or kept is forgotten", async () => {
    const tabs = await b.evaluate(() => chrome.tabs.query({}));
    await b.evaluate((id) => chrome.tabs.remove(id), tabs.find((x) => x.url === url("bread")).id);
    await until(async () => !(await b.saved(wsId)).includes(url("bread")), "the tab to leave the workspace");
    texts.next = "Something else to read";
    await b.openTab(win.id, url("next"));
    await until(async () => (await about())[url("next")], "another page to be read");
    assert.equal(url("bread") in (await about()), false);
  });
});

test("split view from Open / Find", async (t) => {
  const site = await startSite();
  const b = await launch();
  t.after(async () => {
    await b.close();
    site.stop();
  });
  const errors = [];
  const [win] = await b.windows();
  const url = site.page;
  // The window's split views as lists of addresses, left to right.
  const splits = (windowId) =>
    b.evaluate(async (id) => {
      const tabs = (await chrome.tabs.query({ windowId: id })).sort((x, y) => x.index - y.index);
      const out = new Map();
      for (const tab of tabs) {
        if (tab.splitViewId === undefined || tab.splitViewId === chrome.tabs.SPLIT_VIEW_ID_NONE) continue;
        if (!out.has(tab.splitViewId)) out.set(tab.splitViewId, []);
        out.get(tab.splitViewId).push(tab.pendingUrl || tab.url);
      }
      return [...out.values()];
    }, windowId);
  const active = (windowId) => b.evaluate(async (id) => ((await chrome.tabs.query({ windowId: id, active: true }))[0] || {}).url, windowId);
  const activate = (address) =>
    b.evaluate(async (u) => {
      const tab = (await chrome.tabs.query({})).find((x) => (x.pendingUrl || x.url) === u);
      await chrome.tabs.update(tab.id, { active: true });
    }, address);
  // Open / Find for `win`, in a window of its own as it is for real.
  const finder = async () => {
    const page = await b.context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`chrome-extension://${EXTENSION_ID}/ui/palette.html?win=${win.id}&stay=1`);
    const tabId = await page.evaluate(async () => (await chrome.tabs.getCurrent()).id);
    await b.evaluate((id) => chrome.windows.create({ tabId: id, type: "popup" }), tabId);
    await page.waitForSelector(".item");
    return page;
  };
  const pick = async (page, query, title) => {
    await page.locator("#query").fill(query);
    await page.locator(".item.selected", { hasText: title }).waitFor();
  };

  for (const name of ["alpha", "bravo", "charlie"]) await b.openTab(win.id, url(name));
  await until(async () => (await b.urls(win.id)).includes(url("charlie")), "the tabs to open");

  await t.test("⇧↵ puts an open tab on the right of the tab you are on", async () => {
    await activate(url("alpha"));
    const page = await finder();
    assert.match(await page.locator("#hints").innerText(), /⇧↵ split right/);
    await pick(page, "charlie", "Page charlie");
    await page.keyboard.press("Shift+Enter");
    await until(async () => JSON.stringify(await splits(win.id)) === JSON.stringify([[url("alpha"), url("charlie")]]), "alpha and charlie side by side");
    assert.equal(await active(win.id), url("charlie"), "it is the one you are on");
    assert.ok(page.isClosed(), "Open / Find is done");
  });

  await t.test("⇧⇥ then ↵ puts it on the left, and a split tab trades its partner", async () => {
    // charlie is the one you are on, split with alpha.
    const page = await finder();
    await pick(page, url("delta"), url("delta").replace(/^http:\/\//, ""));
    assert.equal(await page.locator(".item.selected .split-to").isVisible(), false);
    await page.keyboard.press("Shift+Tab");
    assert.equal(await page.locator(".item.selected .split-to").innerText(), "Left side");
    assert.match(await page.locator("#hints").innerText(), /on the left/);
    // ⇧⇥ again: never mind.
    await page.keyboard.press("Shift+Tab");
    assert.equal(await page.locator(".item.selected .split-to").isVisible(), false);
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Enter");
    await until(async () => JSON.stringify(await splits(win.id)) === JSON.stringify([[url("delta"), url("charlie")]]), "a new tab for delta on the left of charlie");
    const urls = await b.urls(win.id);
    assert.equal(urls.indexOf(url("delta")) + 1, urls.indexOf(url("charlie")), urls.join(" "));
    assert.ok(urls.includes(url("alpha")), "alpha stays, on its own");
  });

  await t.test("a tab from another window is brought over, and its window stays", async () => {
    const other = await b.evaluate((urls) => chrome.windows.create({ url: urls }).then((w) => w.id), [url("xray"), url("yankee")]);
    await until(async () => (await b.urls(other)).length === 2, "the other window's tabs");
    await activate(url("bravo"));
    const page = await finder();
    await pick(page, "xray", "Page xray");
    await page.keyboard.press("Shift+Enter");
    await until(async () => (await splits(win.id)).some((s) => JSON.stringify(s) === JSON.stringify([url("bravo"), url("xray")])), "bravo and xray side by side");
    assert.deepEqual(await b.urls(other), [url("yankee")]);
    await b.evaluate((id) => chrome.windows.remove(id), other);
  });

  await t.test("on the new tab page, the new tab page is the other half", async () => {
    const [ntp] = await Promise.all([b.context.waitForEvent("page"), b.openTab(win.id, "chrome://newtab")]);
    ntp.on("pageerror", (e) => errors.push(e.message));
    await ntp.waitForSelector("#query");
    await pick(ntp, "alpha", "Page alpha");
    await ntp.keyboard.press("Shift+Enter");
    await until(async () => (await splits(win.id)).some((s) => s[1] === url("alpha") && /newtab/.test(s[0])), "the new tab page and alpha side by side");
    assert.equal(ntp.isClosed(), false, "the new tab page stays");
    assert.equal(await ntp.locator("#query").inputValue(), "");
    assert.deepEqual(errors, []);
  });
});

test("Open tabs (⌘⇧A): the tabs of the open windows, to switch to or close", async (t) => {
  const site = await startSite();
  const b = await launch();
  t.after(async () => {
    await b.close();
    site.stop();
  });
  const errors = [];
  const [win] = await b.windows();
  const url = site.page;
  for (const name of ["a1", "a2", "a3"]) await b.openTab(win.id, url(name));
  const other = await b.evaluate((urls) => chrome.windows.create({ url: urls }).then((w) => w.id), [url("c1")]);
  const used = await b.evaluate((urls) => chrome.windows.create({ url: urls }).then((w) => w.id), [url("b1"), url("b2")]);
  const away = await b.evaluate((urls) => chrome.windows.create({ url: urls }).then((w) => w.id), [url("m1")]);
  // The test browser doesn't really minimize windows: the extension is told this one is.
  await b.evaluate((id) => {
    self.realGetAll ||= chrome.windows.getAll;
    chrome.windows.getAll = async (...a) => (await self.realGetAll.apply(chrome.windows, a)).map((w) => (w.id === id ? { ...w, state: "minimized" } : w));
  }, away);
  t.after(() => b.evaluate(() => self.realGetAll && (chrome.windows.getAll = self.realGetAll)).catch(() => {}));
  for (const id of [other, used, win.id]) await b.evaluate((id) => chrome.windows.update(id, { focused: true }), id);
  await until(async () => (await b.urls(win.id)).includes(url("a3")) && (await b.urls(used)).includes(url("b2")), "the tabs to open");
  // Every window is a workspace, saved or not.
  await until(async () => Object.keys((await b.state()).bindings).length >= 4, "the windows to be tracked");

  const page = await b.context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`chrome-extension://${EXTENSION_ID}/ui/palette.html?win=${win.id}&mode=tabs&stay=1`);
  const tabId = await page.evaluate(async () => (await chrome.tabs.getCurrent()).id);
  await b.evaluate((id) => chrome.windows.create({ tabId: id, type: "popup" }), tabId);
  await page.waitForSelector(".item");
  const mac = await page.evaluate(() => /Mac/.test(navigator.platform));
  const titles = () => page.locator(".item .title").allInnerTexts();

  await t.test("the window you are in first, in its order; then the one used last", async () => {
    assert.equal(await page.locator("#query").getAttribute("placeholder"), "Find an open tab");
    const heads = await page.locator(".group").allInnerTexts();
    assert.equal(heads.length, 3, "three windows: the minimized one is left out");
    assert.match(heads[0], /this window/i);
    if (process.env.SHOT_TABS) await page.setViewportSize({ width: 760, height: 560 }), await page.screenshot({ path: process.env.SHOT_TABS });
    assert.deepEqual(await titles(), ["Page a1", "Page a2", "Page a3", "Page b1", "Page b2", "Page c1"]);
    assert.match(await page.locator(".item").first().locator(".subtitle").innerText(), /^127\.0\.0\.1:\d+$/, "the site: the heading says where");
    assert.match(await page.locator("#hints").innerText(), mac ? /⌘⌫ close tab/ : /Ctrl\+Backspace close tab/);
  });

  await t.test("typing filters them, and nothing else is listed", async () => {
    await page.locator("#query").fill("b2");
    await until(async () => JSON.stringify(await titles()) === JSON.stringify(["Page b2"]), "just b2");
    await page.locator("#query").fill("");
    await until(async () => (await titles()).length === 6, "all of them again");
  });

  await t.test("⌘⌫ closes the tab you are on, and the next one is picked; so does Delete", async () => {
    await page.keyboard.press("ArrowDown");
    await page.locator(".item.selected", { hasText: "Page a2" }).waitFor();
    await page.keyboard.press(mac ? "Meta+Backspace" : "Control+Backspace");
    await page.locator(".item.selected", { hasText: "Page a3" }).waitFor();
    await until(async () => !(await b.urls(win.id)).includes(url("a2")), "a2 to be closed");
    await page.keyboard.press("Delete");
    await page.locator(".item.selected", { hasText: "Page b1" }).waitFor();
    await until(async () => !(await b.urls(win.id)).includes(url("a3")), "a3 to be closed");
    assert.deepEqual(await titles(), ["Page a1", "Page b1", "Page b2", "Page c1"]);
    assert.equal(page.isClosed(), false, "it stays open for more");
  });

  await t.test("↵ goes to the tab", async () => {
    assert.equal((await b.evaluate((id) => chrome.tabs.query({ windowId: id, active: true }), used))[0]?.url, url("b1"));
    await page.locator("#query").fill("b2");
    await page.locator(".item.selected", { hasText: "Page b2" }).waitFor();
    await page.keyboard.press("Enter").catch(() => {});
    await until(async () => (await b.evaluate((id) => chrome.tabs.query({ windowId: id, active: true }), used))[0]?.url === url("b2"), "b2 to be the tab you are on");
    assert.deepEqual(errors, []);
  });
});

test("closing tabs and workspaces from Open / Find, and ⌘Z", async (t) => {
  const site = await startSite();
  const b = await launch();
  t.after(async () => {
    await b.close();
    site.stop();
  });
  const errors = [];
  const [win] = await b.windows();
  const url = site.page;
  for (const name of ["h1", "h2", "h3"]) await b.openTab(win.id, url(name));
  await until(async () => (await b.urls(win.id)).length === 3, "the tabs to open");
  const home = await b.call("adoptWindow", { windowId: win.id, name: "Home" });
  const tabIdOf = async (windowId, u) => (await b.evaluate((id) => chrome.tabs.query({ windowId: id }), windowId)).find((x) => (x.pendingUrl || x.url) === u)?.id;
  const activate = async (windowId, u) => b.evaluate((id) => chrome.tabs.update(id, { active: true }), await tabIdOf(windowId, u));
  const windowOf = async (wsId) => Number(Object.entries((await b.state()).bindings).find(([, id]) => id === wsId)?.[0]) || null;

  // Open / Find in a window of its own, beside this one, as it really is.
  const page = await b.context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`chrome-extension://${EXTENSION_ID}/ui/palette.html?win=${win.id}&stay=1`);
  const tabId = await page.evaluate(async () => (await chrome.tabs.getCurrent()).id);
  await b.evaluate((id) => chrome.windows.create({ tabId: id, type: "popup" }), tabId);
  await page.waitForSelector(".item");
  const mac = await page.evaluate(() => /Mac/.test(navigator.platform));
  const CLOSE = mac ? "Meta+Backspace" : "Control+Backspace";
  const UNDO = mac ? "Meta+z" : "Control+z";
  const hints = () => page.locator("#hints").innerText();
  const toast = (text) => page.locator(".toast", { hasText: text }).waitFor();
  const pick = async (typed, expected) => {
    await page.locator("#query").fill(typed);
    await page.locator(".item.selected", { hasText: expected }).first().waitFor();
  };
  const fresh = async () => {
    // What the window was opened with is old news after a change from outside.
    await page.reload();
    await page.waitForSelector(".item");
  };

  await t.test("⌘⌫ on an open tab closes it, and ⌘Z brings it back where it was", async () => {
    await pick("Page h2", "Page h2");
    assert.match(await hints(), mac ? /⌘⌫ close tab/ : /Ctrl\+Backspace close tab/);
    await page.keyboard.press(CLOSE);
    await until(async () => !(await b.urls(win.id)).includes(url("h2")), "h2 to close");
    await toast("Closed “Page h2”");
    assert.equal(await page.locator("#query").inputValue(), "Page h2", "what was typed stays");
    assert.match(await hints(), mac ? /⌘Z undo/ : /Ctrl\+Z undo/);
    await page.keyboard.press(UNDO);
    await until(async () => (await b.urls(win.id)).join() === [url("h1"), url("h2"), url("h3")].join(), "h2 back in its place");
    await toast("Brought back");
    assert.equal(await page.locator("#query").inputValue(), "Page h2", "⌘Z undid the closing, not the typing");
  });

  let other;
  await t.test("⌘⌫ on an open workspace closes its window, saved; ⌘Z opens it again", async () => {
    const otherWin = await b.evaluate((urls) => chrome.windows.create({ url: urls }).then((w) => w.id), [url("o1")]);
    await until(async () => (await b.urls(otherWin)).length === 1, "its tab");
    other = await b.call("adoptWindow", { windowId: otherWin, name: "Other" });
    await fresh();
    await pick("Other", "Other");
    assert.match(await hints(), /close workspace/);
    await page.keyboard.press(CLOSE);
    await until(async () => !(await b.windows()).some((w) => w.id === otherWin), "its window to close");
    await toast("Closed “Other”");
    assert.deepEqual(await b.saved(other), [url("o1")], "kept, with its tab");
    await page.locator(".item", { hasText: "Other" }).locator(".dot:not(.open)").first().waitFor();
    await page.keyboard.press(UNDO);
    const back = await until(() => windowOf(other), "it to open again");
    await until(async () => (await b.urls(back)).join() === url("o1"), "with its tab");
  });

  await t.test("an unsaved window takes a second ⌘⌫: its tabs aren't kept", async () => {
    const loose = await b.evaluate((urls) => chrome.windows.create({ url: urls }).then((w) => w.id), [url("u1"), url("u2")]);
    const wsId = await until(async () => (await b.state()).bindings[loose], "it to get an unsaved workspace");
    const name = (await b.state()).workspaces[wsId].name;
    await fresh();
    await pick(name, name);
    assert.match(await hints(), /close window/);
    await page.keyboard.press(CLOSE);
    await toast("aren't saved");
    assert.match(await hints(), /again to close/);
    if (process.env.SHOT_CONFIRM) await page.setViewportSize({ width: 760, height: 532 }), await page.screenshot({ path: process.env.SHOT_CONFIRM });
    await new Promise((r) => setTimeout(r, 300));
    assert.ok((await b.windows()).some((w) => w.id === loose), "not yet");
    await page.keyboard.press(CLOSE);
    await until(async () => !(await b.windows()).some((w) => w.id === loose), "the window to close");
    await until(async () => !(await b.state()).workspaces[wsId], "its workspace to go with it");
    await page.keyboard.press(UNDO);
    await until(async () => {
      for (const w of await b.windows()) if ((await b.urls(w.id)).join() === [url("u1"), url("u2")].join()) return true;
    }, "the window to come back, from the browser's recently closed");
  });

  await t.test("a saved link: ⌘⌫ removes it, ⌘Z puts it back in its place", async () => {
    await b.call("addLink", { wsId: home, url: url("L1"), title: "Link one" });
    await b.call("addLink", { wsId: home, url: url("L2"), title: "Link two" });
    const links = async () => (await b.state()).workspaces[home].links.flatMap((g) => g.items.map((l) => l.url));
    await fresh();
    // Looking inside the workspace.
    await pick("Home", "Home");
    await page.keyboard.press("Tab");
    await pick("Link one", "Link one");
    assert.match(await hints(), /remove link/);
    await page.keyboard.press(CLOSE);
    await until(async () => (await links()).join() === url("L2"), "the link to go");
    await toast("Removed “Link one”");
    await page.keyboard.press(UNDO);
    await until(async () => (await links()).join() === [url("L1"), url("L2")].join(), "the link back, first");
  });

  await t.test("Close other tabs: all but this one and pinned ones; ⌘Z", async () => {
    await activate(win.id, url("h1"));
    await b.evaluate((id) => chrome.tabs.update(id, { pinned: true }), await tabIdOf(win.id, url("h3")));
    await fresh();
    await pick("close other tabs", "Close other tabs");
    // h2, and the empty tab the window started with.
    await page.locator(".item.selected", { hasText: /\d+ tabs? in this window; pinned ones stay/ }).waitFor();
    await page.keyboard.press("Enter");
    await until(async () => (await b.urls(win.id)).join() === [url("h3"), url("h1")].join(), "h2 to close");
    await toast("Closed");
    assert.equal(page.isClosed(), false, "Open / Find stays, for ⌘Z");
    assert.equal(await page.locator("#query").inputValue(), "", "and starts over");
    await page.keyboard.press(UNDO);
    await until(async () => (await b.urls(win.id)).includes(url("h2")), "h2 back");
    await b.evaluate((id) => chrome.tabs.update(id, { pinned: false }), await tabIdOf(win.id, url("h3")));
  });

  await t.test("Close duplicate tabs, here or in every window", async () => {
    const there = await windowOf(other);
    for (const u of [url("h1"), url("h2")]) await b.openTab(win.id, u);
    await b.openTab(there, url("h1"));
    await activate(win.id, url("h1"));
    await until(async () => (await b.urls(win.id)).length === 5 && (await b.urls(there)).length === 2, "the copies to open");
    const copies = async (windowId, u) => (await b.urls(windowId)).filter((x) => x === u).length;
    await fresh();
    await pick("close duplicate tabs", "Close duplicate tabs");
    await page.locator(".item.selected", { hasText: /2 tabs in this window/ }).waitFor();
    await page.keyboard.press("Enter");
    await until(async () => (await copies(win.id, url("h1"))) === 1 && (await copies(win.id, url("h2"))) === 1, "one of each here");
    assert.equal(await copies(there, url("h1")), 1, "the other window keeps its copy");
    await toast("Closed 2 tabs");
    await pick("close duplicate tabs in every window", "Close duplicate tabs in every window");
    await page.keyboard.press("Enter");
    await until(async () => (await copies(there, url("h1"))) === 0, "the copy in the other window to close");
    assert.equal(await copies(win.id, url("h1")), 1, "the one here, where you are, stays");
    await page.keyboard.press(UNDO);
    await until(async () => (await copies(there, url("h1"))) === 1, "⌘Z brings it back");
  });

  await t.test("close <site>: every tab of a site; Close tabs from a site… lists them", async () => {
    await fresh();
    await pick("close", "Close");
    if (process.env.SHOT_CLOSE) await page.screenshot({ path: process.env.SHOT_CLOSE });
    await pick("close tabs from a site", "Close tabs from a site");
    await page.keyboard.press("Enter");
    await page.locator(".item.selected", { hasText: "127.0.0.1" }).waitFor();
    assert.equal(await page.locator("#query").getAttribute("placeholder"), "Which site? Its tabs close");
    await page.keyboard.press("Backspace");
    const everywhere = async () => {
      let n = 0;
      for (const w of await b.windows()) n += (await b.urls(w.id)).length;
      return n;
    };
    const before = await everywhere();
    await pick("close 127.0.0.1", `Close ${before} tabs from 127.0.0.1`);
    await page.keyboard.press("Enter");
    await until(async () => (await b.urls(win.id)).length === 0, "this window's to close");
    assert.ok((await b.windows()).some((w) => w.id === win.id), "the window stays, with an empty tab");
    await page.keyboard.press(UNDO);
    await until(async () => (await everywhere()) === before, "all of them back");
  });

  await t.test("Close other workspaces: unsaved windows only if you say so", async () => {
    const loose = await b.evaluate((urls) => chrome.windows.create({ url: urls }).then((w) => w.id), [url("v1")]);
    await until(async () => (await b.state()).bindings[loose], "it to get an unsaved workspace");
    const otherWin = await windowOf(other);
    await fresh();
    await pick("close other workspaces", "Close other workspaces");
    await page.locator(".item.selected", { hasText: /of them not saved: you'll be asked/ }).waitFor();
    await page.keyboard.press("Enter");
    await page.locator(".item.selected", { hasText: "Keep unsaved windows open" }).waitFor();
    if (process.env.SHOT_OTHERS) await page.screenshot({ path: process.env.SHOT_OTHERS });
    assert.equal(await page.locator("#query").getAttribute("placeholder"), "Close the unsaved windows too?");
    await page.keyboard.press("Enter");
    await until(async () => !(await b.windows()).some((w) => w.id === otherWin), "Other to close");
    assert.ok((await b.windows()).some((w) => w.id === loose), "the unsaved one stays");
    assert.equal(await windowOf(home), win.id, "and so does the one you are in");
    await page.keyboard.press(UNDO);
    await until(() => windowOf(other), "Other to open again");
    await fresh();
    await pick("close other workspaces", "Close other workspaces");
    await page.keyboard.press("Enter");
    await pick("too", "Close unsaved windows too");
    await page.keyboard.press("Enter");
    await until(async () => !(await b.windows()).some((w) => w.id === loose) && !(await windowOf(other)), "both to close");
    assert.equal(await windowOf(home), win.id);
  });

  await t.test("Archive workspace…, and ⌘Z restores it", async () => {
    await fresh();
    await pick("archive workspace", "Archive workspace");
    await page.keyboard.press("Enter");
    await pick("Other", "Other");
    await page.keyboard.press("Enter");
    await until(async () => (await b.state()).workspaces[other]?.archived, "it to be archived");
    await toast("Archived “Other”");
    await page.keyboard.press(UNDO);
    await until(async () => (await b.state()).workspaces[other]?.archived === false, "it to be back");
    assert.equal(await windowOf(other), null, "closed, as it was");
    assert.deepEqual(errors, []);
  });
});
