// Takes the README's screenshots and GIFs (those need ffmpeg): the real extension in Chromium, with made-up
// workspaces and made-up sites (every request goes to a proxy here that makes the page up; none goes out).
// Run: node scripts/screenshots.mjs [output-dir]     (default: docs/screenshots)
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

const out = path.resolve(process.argv[2] || path.resolve(import.meta.dirname, "../docs/screenshots"));
fs.mkdirSync(out, { recursive: true });
const ext = path.resolve(import.meta.dirname, "../extension");
const id = "nnokkfdjmiihpmepiimledkljdhkfagd";
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tabstead-shots-"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- the made-up web: address → title, and a coloured letter for an icon ----
const SITES = {
  "http://mail.example.com/": ["Mail", "M", "#d9485f"],
  "http://calendar.example.com/week": ["Calendar: this week", "C", "#3b82c4"],
  "http://docs.example.com/acme/brief": ["Acme design brief", "D", "#4a7fd6"],
  "http://staging.acme.example/": ["Acme staging", "A", "#e07a2f"],
  "http://git.example.com/acme/pulls": ["Pull requests · acme/site", "G", "#5b4b8a"],
  "http://board.example.com/acme": ["Acme sprint board", "B", "#2f9e77"],
  "http://brand.acme.example/guidelines": ["Brand guidelines", "A", "#e07a2f"],
  "http://design.example.com/acme": ["Homepage mockups", "H", "#b04fb5"],
  "http://docs.example.com/acme/contract": ["Signed contract", "D", "#4a7fd6"],
  "http://trains.example.com/lisbon-porto": ["Trains from Lisbon to Porto", "T", "#2f9e77"],
  "http://stay.example.com/porto": ["Places to stay in Porto", "S", "#d9485f"],
  "http://blog.example.com/tabs": ["Why we keep so many tabs open", "W", "#8a6d3b"],
  "http://recipes.example.com/sourdough": ["Sourdough for beginners", "R", "#c98a1b"],
  "http://garden.example.com/tomatoes": ["Growing tomatoes from seed", "G", "#4f9a3c"],
  "http://news.example.com/acme-launch": ["Acme launches a new store", "N", "#444b5d"],
  "http://support.acme.example/returns": ["Acme help: returns", "A", "#e07a2f"],
  "http://radio.example.com/fields": ["Fields FM", "F", "#c2410c"],
  "http://ebay.example/search?q=desk+lamp": ["desk lamp for sale", "e", "#e53238"], // a search done there, so the engine has an icon
};
// The radio plays: a silent loop (muted, so it may start by itself) that tells
// the media controls what it is.
const RADIO = "http://radio.example.com/fields";
const SILENCE = (() => {
  const rate = 8000;
  const wav = Buffer.alloc(44 + rate, 128);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + rate, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate, 28);
  wav.writeUInt16LE(1, 32);
  wav.writeUInt16LE(8, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(rate, 40);
  return "data:audio/wav;base64," + wav.toString("base64");
})();
const proxy = http.createServer((req, res) => {
  const url = req.url; // through a proxy, the whole address
  const [title, letter, colour] = SITES[url] || ["Example", "E", "#777777"];
  const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="${colour}"/><text x="16" y="23" font-family="Arial" font-weight="bold" font-size="20" fill="white" text-anchor="middle">${letter}</text></svg>`;
  const plays = url === RADIO ? `<video muted loop autoplay src="${SILENCE}"></video><script>navigator.mediaSession.metadata = new MediaMetadata({ title: "Morning Fields", artist: "The Hay Bales" });</script>` : "";
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(`<!doctype html><meta charset="utf-8"><title>${title}</title><link rel="icon" href="data:image/svg+xml,${encodeURIComponent(icon)}"><h1>${title}</h1>${plays}`);
});
proxy.on("connect", (_req, socket) => socket.destroy()); // https: nothing to see
await new Promise((resolve) => proxy.listen(0, "127.0.0.1", resolve));

const ctx = await chromium.launchPersistentContext(dir, {
  channel: "chromium",
  headless: true,
  colorScheme: "light",
  deviceScaleFactor: 2,
  proxy: { server: `http://127.0.0.1:${proxy.address().port}` },
  args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`, "--disable-features=HttpsUpgrades,HttpsFirstBalancedModeAutoEnable"],
});
const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent("serviceworker"));
await sleep(800);
const call = (type, a = {}) => sw.evaluate(([t, a]) => self.tabstead.dispatch({ type: t, ...a }), [type, a]);
const T = (url) => ({ url, title: SITES[url][0] });

// Visit everything once, so the browser knows the icons, and some pages are only history.
const visitor = await ctx.newPage();
for (const url of Object.keys(SITES).filter((u) => u !== RADIO)) {
  await visitor.goto(url);
  await sleep(250);
}
await visitor.goto("about:blank");
const [win] = await sw.evaluate(() => chrome.windows.getAll());

// ---- sample data ----
const make = async (name, sectionId, urls = [], extra = {}) => {
  const wsId = await call("createWorkspace", { name, sectionId, open: false });
  await sw.evaluate(
    async ([wsId, data]) => {
      const rec = await self.tabstead.store.getRec(wsId);
      await self.tabstead.store.saveRec({ ...rec, data: { ...rec.data, ...data } });
    },
    [wsId, { tabs: urls.map(T), ...extra }]
  );
  return wsId;
};
const clients = await call("addSection", { name: "Clients" });
const home = await call("addSection", { name: "Home" });
const inbox = await make("📥 Inbox & admin", "default", ["http://mail.example.com/", "http://calendar.example.com/week"]);
const reading = await make("📚 Reading list", "default", ["http://blog.example.com/tabs"]);
const acme = await make("🎨 Acme redesign", clients, ["http://docs.example.com/acme/brief", "http://staging.acme.example/", "http://git.example.com/acme/pulls", "http://board.example.com/acme"]);
const globex = await make("🔍 Globex audit", clients, ["http://docs.example.com/acme/contract"]);
const trip = await make("🚆 Portugal trip", home, ["http://trains.example.com/lisbon-porto", "http://stay.example.com/porto"]);
const garden = await make("🌱 Garden", home, ["http://garden.example.com/tomatoes"]);
for (const [name, urls] of [
  ["Design", ["http://brand.acme.example/guidelines", "http://design.example.com/acme"]],
  ["Contracts", ["http://docs.example.com/acme/contract"]],
]) {
  await call("addLinkGroup", { wsId: acme, name });
  const groupId = await sw.evaluate(async ([wsId, name]) => (await self.tabstead.store.getRec(wsId)).data.links.find((g) => g.name === name).id, [acme, name]);
  for (const url of urls) await call("addLink", { wsId: acme, groupId, url, title: SITES[url][0] });
}
// eBay searches the made-up web, where a search was done before.
const settings = await sw.evaluate(() => self.tabstead.store.getSettings());
await call("saveSettings", { patch: { engines: settings.engines.map((e) => (e.id === "ebay" ? { ...e, url: "http://ebay.example/search?q=%s" } : e)) } });
await call("archiveWorkspace", { wsId: await make("Acme 2025 campaign", clients, ["http://news.example.com/acme-launch"]) });
await sw.evaluate(() => chrome.bookmarks.create({ title: "Acme help: returns", url: "http://support.acme.example/returns" }));
await sw.evaluate(
  (order) => self.tabstead.store.setCfg((c) => ({ recent: { ...c.recent, ...Object.fromEntries(order.map((id, i) => [id, Date.now() - (i + 1) * 60_000])) } })),
  [trip, reading, globex, garden]
);
await call("open", { wsId: inbox, windowId: win.id });
await sleep(1500);
for (const w of Object.values((await call("state", {})).workspaces)) if (w.unsaved) await call("deleteWorkspace", { wsId: w.id }); // the visitor's
await call("open", { wsId: acme, windowId: win.id, newWindow: true });
await sleep(2500);
// The radio plays in the inbox's window. This browser has no sound, so the
// extension is told that tab is audible.
const radio = await sw.evaluate(([url, windowId]) => chrome.tabs.create({ url, windowId, active: false }).then((t) => t.id), [RADIO, win.id]);
await sleep(1500);
await sw.evaluate((id) => {
  const real = { query: chrome.tabs.query, get: chrome.tabs.get, getAll: chrome.windows.getAll };
  const fix = (t) => (t && t.id === id ? { ...t, audible: true } : t);
  chrome.tabs.query = async (filter = {}, ...a) => {
    if (!filter.audible) return (await real.query.call(chrome.tabs, filter, ...a)).map(fix);
    const { audible, ...rest } = filter;
    return (await real.query.call(chrome.tabs, rest, ...a)).filter((t) => t.id === id || t.audible).map(fix);
  };
  chrome.tabs.get = async (...a) => fix(await real.get.apply(chrome.tabs, a));
  chrome.windows.getAll = async (...a) => (await real.getAll.apply(chrome.windows, a)).map((w) => ({ ...w, tabs: w.tabs?.map(fix) }));
}, radio);
const windowOf = async (wsId) => Number(Object.entries(await sw.evaluate(() => self.tabstead.store.getCfg().then((c) => c.bindings || {}))).find(([, ws]) => ws === wsId)?.[0] || 0);
const here = (await windowOf(acme)) || (await sw.evaluate(() => chrome.windows.getAll({ populate: true }).then((all) => all.find((w) => w.tabs.some((t) => /acme/.test(t.pendingUrl || t.url))).id)));

// Open/Find goes in a popup window, as it does for real. The side panel can't
// be opened from here, so its page is shown as a tab of the window it is for.
async function opened(file, how) {
  const before = new Set(ctx.pages());
  await how(`chrome-extension://${id}/ui/${file}`);
  for (let i = 0; i < 80; i++) {
    const page = ctx.pages().find((p) => !before.has(p) && p.url().includes(file.split("?")[0]));
    if (page) return page;
    await sleep(100);
  }
  throw new Error(`${file} did not open`);
}
const size = (page, width, height) => page.setViewportSize({ width, height });
const shoot = async (page, name, options) => {
  await page.screenshot({ path: `${out}/${name}.png`, ...options });
  console.log(`${name}.png`);
};

// A GIF from pictures of the page, each shown for a while. `frames`: [file, seconds]
function gif(name, frames, width) {
  const list = path.join(dir, `${name}.txt`);
  const last = frames.at(-1)[0];
  fs.writeFileSync(list, frames.map(([file, s]) => `file '${file}'\nduration ${s}\n`).join("") + `file '${last}'\n`);
  const filter = `scale=${width}:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`;
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list, "-vf", filter, "-fps_mode", "vfr", `${out}/${name}.gif`]);
  console.log(`${name}.gif`);
}
function recorder(page, name, width, options = {}) {
  const frames = [];
  const snap = async (seconds) => {
    const file = path.join(dir, `${name}-${frames.length}.png`);
    await page.screenshot({ path: file, ...options });
    frames.push([file, seconds]);
  };
  return {
    snap,
    key: async (key, seconds = 1) => {
      await page.keyboard.press(key);
      await sleep(250);
      await snap(seconds);
    },
    type: async (text, hold = 1) => {
      for (const [i, c] of [...text].entries()) {
        await page.keyboard.type(c);
        await sleep(120);
        await snap(i === text.length - 1 ? hold : 0.12);
      }
    },
    done: () => gif(name, frames, width),
  };
}

// ---- Open / Find ----
const palette = await opened(`palette.html?win=${here}&stay=1`, (url) => sw.evaluate((url) => chrome.windows.create({ url, type: "popup", width: 760, height: 532 }), url));
await palette.waitForSelector(".item");
const clear = async () => {
  await palette.locator("#query").fill("");
  for (let i = 0; i < 4; i++) await palette.keyboard.press("Backspace"); // out of any step
  await sleep(250);
};
await sleep(800);

await size(palette, 760, 760);
await palette.locator("#query").fill("acme");
await sleep(400);
await shoot(palette, "find");
await clear();

// Before you type: open workspaces, recent ones, the radio playing, commands.
await size(palette, 760, 640);
await sleep(600);
await shoot(palette, "find-home");

// ⌘⌫ closes the highlighted tab, ⌘Z brings it back; then the commands that close more.
const mac = await palette.evaluate(() => /Mac/.test(navigator.platform));
await size(palette, 760, 532);
let film = recorder(palette, "find-close", 760);
await film.snap(0.6);
await film.type("staging", 1.2);
await film.key(mac ? "Meta+Backspace" : "Control+Backspace", 1.8);
await palette.keyboard.press(mac ? "Meta+z" : "Control+z");
await sleep(900);
await film.snap(1.6);
await clear();
await sleep(4500); // the message goes
await film.type("close", 2.6);
film.done();
await clear();

await size(palette, 760, 532);
film = recorder(palette, "find-workspace", 760);
await film.snap(0.8);
await film.type("acme", 1.2);
await film.key("Tab", 1.6);
await film.type("brand", 2.2);
film.done();
await clear();

await size(palette, 760, 400);
film = recorder(palette, "find-engine", 760);
await film.snap(0.6);
await film.type("eba", 1.1);
await film.key("Tab", 0.9);
await film.type("vintage lamp", 2);
film.done();
await clear();

film = recorder(palette, "find-move", 760);
await film.snap(0.6);
await film.type("move", 1.4);
await film.key("Enter", 1.2);
await film.type("port", 1);
await film.key("Enter", 1.2);
await film.key("Enter", 1.4);
await film.key("ArrowDown", 2);
film.done();
await clear();

await size(palette, 760, 532);
film = recorder(palette, "find-icon", 760);
await film.snap(0.6);
await film.type("icon", 1.2);
await film.key("Enter", 1.8);
for (const key of ["ArrowDown", "ArrowRight", "ArrowRight", "ArrowDown"]) await film.key(key, 0.4);
await film.type("paint", 2.2);
film.done();
await palette.close();

// ---- Open tabs (⌘⇧A) ----
const tabs = await opened(`palette.html?win=${here}&mode=tabs&stay=1`, (url) => sw.evaluate((url) => chrome.windows.create({ url, type: "popup", width: 760, height: 820 }), url));
await tabs.waitForSelector(".item");
await size(tabs, 760, 600);
await sleep(800);
await shoot(tabs, "tabs");
await tabs.close();

// ---- side panel ----
const tabIn = (windowId) => (url) => sw.evaluate(([url, windowId]) => chrome.tabs.create({ url, windowId }), [url, windowId]);
const panel = await opened("panel.html", tabIn(here));
await size(panel, 340, 940);
await panel.waitForSelector(".ws");
const row = panel.locator(".ws", { hasText: "Acme redesign" });
await row.locator(".chev").click();
await panel.mouse.move(0, 0);
await sleep(600);
await shoot(panel, "panel");
await row.locator(".chev").click();

await size(panel, 340, 560);
await panel.evaluate(() => document.activeElement?.blur());
await panel.mouse.move(0, 0);
await sleep(300);
film = recorder(panel, "panel-keys", 510);
await film.snap(0.8);
for (let i = 0; i < 3; i++) await film.key("ArrowDown", 0.45);
await film.key("ArrowRight", 1);
for (let i = 0; i < 3; i++) await film.key("ArrowDown", 0.45);
await film.key("ArrowLeft", 0.7);
await film.key("ArrowLeft", 1);
await panel.locator("#filter").focus();
await film.type("port", 0.9);
await film.key("ArrowDown", 0.6);
await film.key("ArrowDown", 1.8);
film.done();
await panel.close();

// A window nobody has saved yet, and the form that saves it.
const loose = await sw.evaluate((urls) => chrome.windows.create({ url: urls }).then((w) => w.id), ["http://recipes.example.com/sourdough", "http://blog.example.com/tabs"]);
await sleep(3500);
const unsaved = await opened("panel.html", tabIn(loose));
await size(unsaved, 340, 420);
await unsaved.waitForSelector(".banner button");
await sleep(500);
await shoot(unsaved, "unsaved");
await unsaved.locator(".banner button").click();
await sleep(300);
await unsaved.locator(".save-form input").first().fill("🍞 Baking");
await unsaved.locator(".save-form select").selectOption({ label: "Home" });
await shoot(unsaved, "unsaved-save");
await sw.evaluate((w) => chrome.windows.remove(w), loose);
await sleep(6000); // closed by hand: it is thrown away

// ---- new tab page ----
const page = await ctx.newPage();
await size(page, 1280, 800);
const farm = async (query, settle = 9000) => {
  await page.goto(`chrome-extension://${id}/ui/newtab.html?${query}&tz=Europe/Paris`);
  await page.waitForSelector(".card");
  await sleep(settle); // let the animals drop in and settle
};
await farm("at=2026-06-22T10:30");
await shoot(page, "newtab");
for (const [name, query] of [
  ["weather-snow", "at=2026-01-12T14:00&weather=73&temp=-4"],
  ["weather-storm", "at=2026-05-04T15:00&weather=95&temp=17"],
  ["weather-night", "at=2026-06-29T23:30&weather=0&temp=16"],
]) {
  await farm(query);
  await shoot(page, name, { scale: "css" });
}

// The animals moving: on the search box and the cards, dressed for the cold.
await farm("at=2026-01-12T14:00&weather=73&temp=-4", 7000);
const moving = [];
for (let i = 0; i < 80; i++) {
  // Now and then everyone decides afresh, so that a few seconds show a bit of everything.
  if (i % 20 === 5) await page.evaluate(() => globalThis.farm.animals.forEach((a) => (a.until = 0)));
  const file = path.join(dir, `animals-${i}.png`);
  const at = Date.now();
  await page.screenshot({ path: file, scale: "css", clip: { x: 190, y: 190, width: 840, height: 330 } });
  await sleep(Math.max(0, 100 - (Date.now() - at)));
  moving.push([file, ((Date.now() - at) / 1000).toFixed(3)]);
}
gif("animals", moving, 700);

// New Year's Eve: the countdown, the volley at midnight, and the rancher's horn.
await farm("at=2026-12-31T23:59:54", 5000);
const party = [];
for (let i = 0; i < 95; i++) {
  const file = path.join(dir, `newyear-${i}.png`);
  const at = Date.now();
  await page.screenshot({ path: file, scale: "css", clip: { x: 0, y: 0, width: 960, height: 600 } });
  await sleep(Math.max(0, 110 - (Date.now() - at)));
  party.push([file, ((Date.now() - at) / 1000).toFixed(3)]);
}
gif("newyear", party, 640);

// Groundhog Day: gathered round, the knock, its shadow, six more weeks.
const { emergence } = await import("../extension/lib/holidays.js");
const out_ = emergence(2027, "Europe/Paris");
const wall = new Date(out_ - 40_000 + 3_600_000).toISOString().slice(0, 19); // Paris is an hour ahead in February
const loaded = Date.now();
await farm(`at=${wall}`, 0);
await sleep(Math.max(0, 33_000 - (Date.now() - loaded))); // to 7 seconds before it comes out: gathered, and the rancher there
const reveal = [];
for (let i = 0; i < 100; i++) {
  const file = path.join(dir, `groundhog-${i}.png`);
  const at = Date.now();
  await page.screenshot({ path: file, scale: "css", clip: { x: 420, y: 520, width: 700, height: 260 } });
  await sleep(Math.max(0, 190 - (Date.now() - at)));
  reveal.push([file, ((Date.now() - at) / 1000).toFixed(3)]);
}
gif("groundhog", reveal, 700);

// Lunar New Year's Day: the parade across the front field, behind the
// rancher's lantern, the year's animal just ahead of him.
await farm("at=2027-02-06T10:09:50", 0); // ten seconds before it sets off
await page.waitForSelector(".rancher.carrying", { timeout: 30_000 });
await sleep(4000); // out of the barn and down to the field
const march = [];
for (let i = 0; i < 110; i++) {
  const file = path.join(dir, `lunar-${i}.png`);
  const at = Date.now();
  await page.screenshot({ path: file, scale: "css", clip: { x: 0, y: 500, width: 1280, height: 280 } });
  await sleep(Math.max(0, 230 - (Date.now() - at)));
  march.push([file, ((Date.now() - at) / 1000).toFixed(3)]);
}
gif("lunar", march, 900);

// Valentine's Day at noon: the rancher takes the scarecrow a flower, while
// a pair of sweethearts find each other on the same field.
await farm("at=2027-02-14T11:59:50", 0);
await page.waitForFunction(() => farm.rancher?.state === "stroll" && farm.rancher.x > 640, null, { timeout: 30_000 });
await page.evaluate(() => {
  const [a, b] = farm.animals.filter((x) => x.grown >= 1 && x.state !== "held" && x.kind !== "horse");
  for (const x of farm.animals) x.sweet = null;
  [a.sweet, b.sweet] = [b, a];
  const set = (x, at, dir, state, seconds) => {
    Object.assign(x, { plane: 2, x: at, dir, state, loveAt: 0, until: x.clock + seconds, perch: null, onGround: true, vx: 0, vy: 0 });
    x.el.dataset.dir = dir > 0 ? "right" : "left";
    x.el.dataset.state = state;
  };
  set(a, 560, 1, "seek", 14); // behind him, as he goes on to the scarecrow
  set(b, 860, 1, "graze", 20);
});
const noon = [];
for (let i = 0; i < 85; i++) {
  const file = path.join(dir, `valentine-${i}.png`);
  const at = Date.now();
  await page.screenshot({ path: file, scale: "css", clip: { x: 380, y: 500, width: 900, height: 280 } });
  await sleep(Math.max(0, 200 - (Date.now() - at)));
  noon.push([file, ((Date.now() - at) / 1000).toFixed(3)]);
}
gif("valentine", noon, 900);

// Presidents' Day at noon: the rancher in his stovepipe watching the
// mountain, the cloth sliding off it, the faces, and him clapping.
const unveiling = Date.now();
await farm("at=2027-02-15T11:59:30", 0); // he comes out at 24 seconds to noon
await page.waitForFunction(() => farm.rancher?.state === "watch", null, { timeout: 30_000 });
await sleep(Math.max(0, 26_500 - (Date.now() - unveiling))); // to a few seconds before noon
const unveil = [];
for (let i = 0; i < 55; i++) {
  const file = path.join(dir, `presidents-${i}.png`);
  const at = Date.now();
  await page.screenshot({ path: file, scale: "css", clip: { x: 660, y: 290, width: 620, height: 290 } });
  await sleep(Math.max(0, 200 - (Date.now() - at)));
  unveil.push([file, ((Date.now() - at) / 1000).toFixed(3)]);
}
gif("presidents", unveil, 620);

// St. Patrick's Day at 3:17: lined up under the rainbow, and off they go.
await farm("at=2027-03-17T15:16:42", 0);
await page.waitForFunction(() => farm.rancher?.state === "fiddle", null, { timeout: 45_000 });
const jig = [];
for (let i = 0; i < 90; i++) {
  if (i === 72) await page.evaluate(() => (farm.rancher.until = farm.rancher.clock)); // the bow, before its time
  const file = path.join(dir, `patrick-${i}.png`);
  const at = Date.now();
  await page.screenshot({ path: file, scale: "css", clip: { x: 0, y: 400, width: 1280, height: 360 } });
  await sleep(Math.max(0, 100 - (Date.now() - at)));
  jig.push([file, ((Date.now() - at) / 1000).toFixed(3)]);
}
gif("patrick", jig, 900);

// April Fools' Day at 4:01: the visitors, and how they do it.
await farm("at=2027-04-01T16:00:56", 0);
await page.waitForFunction(() => document.querySelector(".visitors")?.dataset.stage === "beam", null, { timeout: 45_000 });
const visit = [];
for (let i = 0; i < 140; i++) {
  const file = path.join(dir, `fools-${i}.png`);
  const at = Date.now();
  await page.screenshot({ path: file, scale: "css", clip: { x: 0, y: 290, width: 760, height: 430 } });
  await sleep(Math.max(0, 100 - (Date.now() - at)));
  visit.push([file, ((Date.now() - at) / 1000).toFixed(3)]);
  if (await page.evaluate(() => !document.querySelector(".visitors"))) break;
}
gif("fools", visit, 760);

// Easter: the egg roll, a few seconds before the start until the winner is in.
await farm("at=2027-03-28T15:27:33", 0);
await page.waitForFunction(() => farm.animals.some((a) => a.state === "roll"), null, { timeout: 50_000 });
const roll = [];
for (let i = 0; i < 110; i++) {
  const file = path.join(dir, `easter-${i}.png`);
  const at = Date.now();
  await page.screenshot({ path: file, scale: "css", clip: { x: 0, y: 385, width: 1280, height: 400 } });
  await sleep(Math.max(0, 100 - (Date.now() - at)));
  roll.push([file, ((Date.now() - at) / 1000).toFixed(3)]);
}
gif("easter", roll, 900);

// Mother's Day: the family portrait, from the last of the line-up until it
// hangs on the barn.
await farm("at=2027-05-09T17:08:30", 0);
await page.waitForFunction(() => farm.rancher?.state === "ready", null, { timeout: 50_000 });
await page.waitForFunction(() => farm.rancher?.state === "duck", null, { timeout: 50_000 });
const sitting = [];
for (let i = 0; i < 125; i++) {
  const file = path.join(dir, `mothers-${i}.png`);
  const at = Date.now();
  await page.screenshot({ path: file, scale: "css", clip: { x: 0, y: 365, width: 1280, height: 400 } });
  await sleep(Math.max(0, 100 - (Date.now() - at)));
  sitting.push([file, ((Date.now() - at) / 1000).toFixed(3)]);
}
gif("mothers", sitting, 900);

// Memorial Day at noon: an animal lays a poppy with those that are there
// already, and the rancher raises the flag from half-staff to the top.
await farm("at=2027-05-31T10:00", 0);
await page.evaluate(() => localStorage.setItem("tabstead.memorial", JSON.stringify({ year: 2027, picked: [], laid: 9 })));
await farm("at=2027-05-31T11:59:26", 6000);
await page.evaluate(() => {
  // The poppies nearest the pole that aren't under the cards.
  const pole = document.querySelector("#scene .flagpole").getBoundingClientRect();
  const near = [...document.querySelectorAll('#scene [data-poppy^="0-"]')].map((el) => el.getBoundingClientRect()).filter((b) => b.y < 565).sort((a, b) => Math.abs(a.x - pole.x) - Math.abs(b.x - pole.x));
  for (const b of near.slice(0, 4)) document.getElementById("scene").dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: b.x + b.width / 2, clientY: b.y + b.height * 0.3 }));
});
await page.waitForFunction(() => farm.animals.some((a) => a.state === "lay") || farm.rancher, null, { timeout: 40_000 });
const raising = [];
for (let i = 0; i < 230; i++) {
  const file = path.join(dir, `memorial-${i}.png`);
  const at = Date.now();
  await page.screenshot({ path: file, scale: "css", clip: { x: 0, y: 325, width: 760, height: 330 } });
  await sleep(Math.max(0, 160 - (Date.now() - at)));
  raising.push([file, ((Date.now() - at) / 1000).toFixed(3)]);
  if (await page.evaluate(() => farm.rancher?.state === "stroll" && document.querySelector("#scene .staff-flag")?.style.transform.includes("-149"))) break;
}
gif("memorial", raising, 760);

// Father's Day: the cookout, from the click of the tongs to the corn.
await farm("at=2027-06-20T18:19:32", 0);
await page.waitForFunction(() => document.querySelector(".grill")?.dataset.stage === "lit", null, { timeout: 40_000 });
await sleep(9000);
const across = await page.evaluate(() => Math.max(0, Math.min(innerWidth - 760, Math.round(document.querySelector(".grill").getBoundingClientRect().x) - 260)));
const cookout = [];
for (let i = 0; i < 260; i++) {
  const file = path.join(dir, `fathers-${i}.png`);
  const at = Date.now();
  await page.screenshot({ path: file, scale: "css", clip: { x: across, y: 455, width: 760, height: 260 } });
  await sleep(Math.max(0, 125 - (Date.now() - at)));
  cookout.push([file, ((Date.now() - at) / 1000).toFixed(3)]);
  if (await page.evaluate(() => document.querySelector(".grill").dataset.stage === "eaten")) break;
}
gif("fathers", cookout, 760);

// Independence Day: the finale, from the last fuse to the landing.
await farm("at=2027-07-04T22:34:02", 0); // the show is at half past ten there
await page.waitForFunction(() => july.into >= 254, null, { timeout: 40_000, polling: 50 });
const finale = [];
for (let i = 0; i < 300; i++) {
  const file = path.join(dir, `independence-${i}.png`);
  const at = Date.now();
  await page.screenshot({ path: file, scale: "css" });
  await sleep(Math.max(0, 125 - (Date.now() - at)));
  finale.push([file, ((Date.now() - at) / 1000).toFixed(3)]);
  if (await page.evaluate(() => july.into > 281)) break;
}
gif("independence", finale, 900);

// Columbus Day: the voyage, from "three more days!" in the storm, the first
// sight of land, and the banner on the shore.
await farm("at=2027-10-11T10:12:14", 0);
const voyage = [];
for (const [from, to] of [[29.6, 33.6], [47, 51], [57.5, 65.5]]) {
  await page.waitForFunction((from) => columbus.into >= from, from, { timeout: 60_000, polling: 50 });
  for (let i = 0; i < 300; i++) {
    const file = path.join(dir, `columbus-${from}-${i}.png`);
    const at = Date.now();
    await page.screenshot({ path: file, scale: "css" });
    await sleep(Math.max(0, 160 - (Date.now() - at)));
    voyage.push([file, ((Date.now() - at) / 1000).toFixed(3)]);
    if (await page.evaluate((to) => columbus.into > to, to)) break;
  }
}
gif("columbus", voyage, 760);

// Halloween: from door to door at dusk, the turnips and what comes of them; and
// 10:31, from the empty post to the bow.
const boo = [];
const haunted = async (what, until) => {
  await page.waitForFunction(what, null, { timeout: 90_000, polling: 50 });
  for (let i = 0; i < 300; i++) {
    const file = path.join(dir, `halloween-${boo.length}.png`);
    const at = Date.now();
    await page.screenshot({ path: file, scale: "css" });
    await sleep(Math.max(0, 160 - (Date.now() - at)));
    boo.push([file, ((Date.now() - at) / 1000).toFixed(3)]);
    if (await page.evaluate(until)) break;
  }
};
await farm("at=2027-10-31T17:52:46", 0); // dusk is at 17:53 there
await haunted(() => halloween.into.treats >= 5, () => halloween.into.treats > 10);
await haunted(() => farm.animals.some((a) => a.el.querySelector(".says").textContent === "…a turnip?"), () => farm.rancher?.bubble.textContent === "they're good for you!");
await haunted(() => halloween.state.paper >= 1, () => [...document.querySelectorAll(".calls .says")].some((el) => el.textContent === "not the barn!"));
await farm("at=2027-10-31T22:30:52", 0);
await haunted(() => farm.rancher?.bubble.textContent === "where's my scarecrow?", () => !!document.querySelector(".strawman.bowing"));
gif("halloween", boo, 760);

// Veterans Day: the inspection, the medal and the caps in the air; and the two of
// them by the fire. From one thing somebody says to the next.
const served = [];
const heard = (what) => [...document.querySelectorAll("#animals .says")].some((el) => el.textContent === what);
const parade = async (from, to, more = 0, into = served, name = "veterans") => {
  await page.waitForFunction(heard, from, { timeout: 90_000, polling: 50 });
  let ends = Infinity;
  for (let i = 0; i < 300 && Date.now() < ends; i++) {
    const file = path.join(dir, `${name}-${into.length}.png`);
    const at = Date.now();
    await page.screenshot({ path: file, scale: "css" });
    await sleep(Math.max(0, 160 - (Date.now() - at)));
    into.push([file, ((Date.now() - at) / 1000).toFixed(3)]);
    if (ends === Infinity && (await page.evaluate(heard, to))) ends = Date.now() + more;
  }
};
await farm("at=2027-11-11T10:59:38", 0);
await parade("morning, every—", "well, I'll be.", 1500);
await parade("it's a medal.", "it's a medal.", 2600);
await parade("thank you.", "at ease.", 3200);
await farm("at=2027-11-11T17:38", 0); // it is lit at 17:37 there
await page.waitForFunction(() => veterans.duty?.who.filter((a) => a.state === "posted").length > 2, null, { timeout: 40_000 });
await page.evaluate(() => (farm.rancher.bubble.textContent = ""));
await page.waitForFunction(() => farm.rancher.bubble.textContent, null, { timeout: 40_000, polling: 50 });
await parade(await page.evaluate(() => farm.rancher.bubble.textContent), await page.evaluate(() => farm.rancher.bubble.textContent), 8000);
gif("veterans", served, 760);

// Thanksgiving: he catches himself; the invitation, and a seat at the table; and
// late that evening, his hat.
const thanks = [];
const dines = (from, to, more) => parade(from, to, more, thanks, "thanksgiving");
await page.evaluate(() => localStorage.setItem("tabstead.thanksgiving", JSON.stringify({ year: 2027, tries: 1 })));
await farm("at=2027-11-25T13:05");
await page.evaluate(() => thanksgiving.chase());
await dines("…easy…", "got it! …it's dark.", 1600);
await farm("at=2027-11-25T15:59:28", 0);
await dines("I've been trying to give you this all day.", "I've been trying to give you this all day.", 2000);
await page.waitForFunction(() => document.querySelector(".invitation"), null, { timeout: 30_000, polling: 50 });
await sleep(2800);
await dines("I've been trying to give you this all day.", "…oh.", 3800);
await farm("at=2027-11-25T20:59:30", 0);
await dines("…whuh? what a dinner.", "…did I come out with a hat?", 2000);
await page.evaluate(() => localStorage.removeItem("tabstead.thanksgiving"));
gif("thanksgiving", thanks, 760);

// Hanukkah: the third night's lights; on top of the dreidel he carved; and the
// old lantern, on the eighth night.
const nights = [];
const shines = (from, to, more) => parade(from, to, more, nights, "hanukkah");
await farm("at=2027-12-26T16:58:50", 0); // they are lit at 16:59 there
await shines("coming through!", "three.", 1200);
await farm("at=2027-12-28T14:00");
await page.evaluate(() => hanukkah.call());
await shines("whoa—", "oof.", 1600);
await farm("at=2027-12-31T16:44:50", 0);
await shines("a one, a two…", "a one, a two…", 4500);
await shines("…bone dry.", "…since the first night.", 2600);
await page.evaluate(() => localStorage.removeItem("tabstead.hanukkah"));
gif("hanukkah", nights, 760);

// Christmas: the sleigh, with a pig in front, off the barn's roof; over the
// rancher and his cocoa; a word at midnight; and the presents.
const merry = [];
const jingles = (from, to, more) => parade(from, to, more, merry, "christmas");
await page.evaluate(() => localStorage.setItem("tabstead.christmas", JSON.stringify({ year: 2026, hung: 24, star: false, opened: [], pig: null })));
await farm("at=2026-12-24T18:01:52", 0); // it comes at 18:02 there
await jingles("on, Dasher! on, OINK!", "it's FLYING!", 0);
await jingles("HI, BOSS!", "HI, BOSS!", 3000);
await farm("at=2026-12-24T23:59:33", 1500);
await page.evaluate(() => farm.kinds().includes("dog") || farm.bring("dog")); // one of the seven may not be there
await jingles("I know that it is only a ball. I have always known. I love it regardless.", "I know that it is only a ball. I have always known. I love it regardless.", 2600);
await farm("at=2026-12-25T09:00");
await page.evaluate(() => ["sheep", "horse", "bull", "cow", "you", "dog", "goat", "pig", "rancher"].forEach((who, i) => ["cow", "goat"].includes(who) && document.querySelectorAll(".xm-gift")[i].click()));
await jingles("a sweater!", "delicious. thank her for me.", 1200);
await page.evaluate(() => localStorage.removeItem("tabstead.christmas"));
gif("christmas", merry, 760);

// Birds: some land on the fence, hop about, and are scared off.
for (let i = 0; i < 20; i++) {
  await farm("at=2026-06-22T10:30");
  const kinds = await page.evaluate(() => {
    farm.stop(); // only them
    roost.arrive(3, "fence");
    return new Set(roost.all.map((b) => b.kind)).size;
  });
  if (kinds === 3) break; // one of each
}
await page.waitForFunction(() => roost.all.some((b) => b.x > 730 && b.x < 1290 && b.y > 470), null, { timeout: 10_000, polling: 50 });
const birds = [];
let frightened = false;
for (let i = 0; i < 120; i++) {
  const file = path.join(dir, `birds-${i}.png`);
  const at = Date.now();
  await page.screenshot({ path: file, scale: "css", clip: { x: 740, y: 500, width: 540, height: 240 } });
  await sleep(Math.max(0, 100 - (Date.now() - at)));
  birds.push([file, ((Date.now() - at) / 1000).toFixed(3)]);
  if (i === 85) {
    const [x, y] = await page.evaluate(() => { const b = roost.all.find((b) => b.state === "sat"); return [b.x, b.y - 10]; });
    await page.mouse.move(x, y, { steps: 4 });
    frightened = true;
  }
  if (frightened && (await page.evaluate(() => roost.all.length === 0))) break;
}
gif("birds", birds, 700);

// One rides on a cow: it lands, the cow walks, hops, and the pointer comes.
await farm("at=2026-06-22T10:30");
await page.evaluate(() => {
  const cow = farm.animals.find((a) => a.kind === "cow") ?? farm.animals.find((a) => a.kind !== "dog");
  for (const a of [...farm.animals]) if (a !== cow) { a.el.remove(); farm.animals.splice(farm.animals.indexOf(a), 1); }
  globalThis.doing = (state) => { cow.state = cow.el.dataset.state = state; cow.until = Infinity; };
  Object.assign(cow, { plane: 2, perch: null, onGround: true, x: 930, dir: 1, stays: true });
  cow.el.dataset.dir = "right";
  doing("graze");
  globalThis.cow = cow;
});
for (let i = 0; i < 40; i++) {
  await sleep(250); // it has to take its place first
  const robin = await page.evaluate(() => {
    roost.arrive(1, "back");
    const b = roost.all.find((b) => b.on === cow);
    if (!b) return false;
    if (b.kind === "robin") return true;
    b.c.el.remove();
    roost.all.splice(roost.all.indexOf(b), 1);
    return false;
  });
  if (robin) break;
}
await page.waitForFunction(() => { const b = roost.all.find((b) => b.on === cow); return b && b.x > 730 && b.x < 1290 && b.y > 480; }, null, { timeout: 10_000, polling: 50 });
const ride = [];
for (let i = 0; i < 114; i++) {
  const file = path.join(dir, `ride-${i}.png`);
  const at = Date.now();
  await page.screenshot({ path: file, scale: "css", clip: { x: 740, y: 520, width: 540, height: 240 } });
  await sleep(Math.max(0, 100 - (Date.now() - at)));
  ride.push([file, ((Date.now() - at) / 1000).toFixed(3)]);
  if (i === 42) await page.evaluate(() => doing("walk"));
  if (i === 72) await page.evaluate(() => { Object.assign(cow, { vy: -330, vx: 30, onGround: false }); doing("fall"); });
  if (i === 80) await page.evaluate(() => doing("graze"));
  if (i === 100) {
    const [x, y] = await page.evaluate(() => { const b = roost.all.find((b) => b.on === cow); return [b.x - 10, b.y - 14]; });
    await page.mouse.move(x, y, { steps: 4 });
  }
}
gif("ride", ride, 700);

// The crow on the scarecrow's hat: the rancher shoos it off, and it comes back.
await farm("at=2026-06-22T10:30");
await page.evaluate(() => {
  for (const a of farm.animals) a.el.remove();
  farm.animals.length = 0; // he has seen them off already
  roost.arrive(1, "hat");
});
await page.waitForFunction(() => roost.pest(), null, { timeout: 15_000 });
await page.evaluate(() => farm.chase(barnAt.door));
const crow = [];
const follow = async (going, most) => {
  for (let i = 0; i < most && (await page.evaluate(going)); i++) {
    const file = path.join(dir, `crow-${crow.length}.png`);
    const at = Date.now();
    await page.screenshot({ path: file, scale: "css", clip: { x: 740, y: 520, width: 540, height: 240 } });
    await sleep(Math.max(0, 100 - (Date.now() - at)));
    crow.push([file, ((Date.now() - at) / 1000).toFixed(3)]);
  }
};
await page.waitForFunction(() => farm.rancher?.x > 700 && farm.rancher.plane === 2, null, { timeout: 20_000, polling: 50 });
await follow(() => farm.rancher.state !== "back" && farm.rancher.state !== "cross", 95);
await page.waitForFunction(() => { const b = roost.all.find((b) => b.kind === "crow" && b.state === "in"); return b && b.x > 760; }, null, { timeout: 40_000, polling: 50 });
await page.evaluate(() => { for (const b of roost.all) if (b.kind !== "crow") b.c.el.style.display = "none"; });
await follow(() => true, 38);
gif("crow", crow, 700);

// The owl on the barn at night: it looks about, turns its head all the way
// round, hoots, and watches the pointer go past.
await farm("at=2026-06-22T23:00", 3000);
const perch = await page.evaluate(() => {
  const o = roost.all.find((b) => b.kind === "owl");
  globalThis.owl = (pose, says) => { o.idle = 9; o.c.pose(pose); if (says) o.c.say(says); };
  owl("sit");
  return { x: o.x, y: o.y };
});
const owl = [];
const acts = { 6: ["left"], 16: ["right"], 26: ["sit"], 32: ["spin"], 57: ["sit", "hoo-hoo!"] };
for (let i = 0; i < 100; i++) {
  if (acts[i]) await page.evaluate((a) => globalThis.owl(...a), acts[i]);
  if (i >= 72 && i < 94) await page.mouse.move(perch.x - 110 + (i - 72) * 11, perch.y - 60); // over its head
  const file = path.join(dir, `owl-${i}.png`);
  const at = Date.now();
  await page.screenshot({ path: file, clip: { x: 0, y: perch.y - 78, width: 196, height: 128 } });
  await sleep(Math.max(0, 100 - (Date.now() - at)));
  owl.push([file, ((Date.now() - at) / 1000).toFixed(3)]);
}
gif("owl", owl, 392);

await ctx.close();
proxy.close();
fs.rmSync(dir, { recursive: true, force: true });
