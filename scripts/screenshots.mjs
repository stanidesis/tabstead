// Takes the README's screenshots and GIFs (those need ffmpeg): the real extension in Chromium, with made-up
// workspaces and made-up sites (every request is answered here, none goes out).
// Run: node scripts/screenshots.mjs [output-dir]     (default: docs/screenshots)
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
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
  "https://mail.example.com/": ["Mail", "M", "#d9485f"],
  "https://calendar.example.com/week": ["Calendar: this week", "C", "#3b82c4"],
  "https://docs.example.com/acme/brief": ["Acme design brief", "D", "#4a7fd6"],
  "https://staging.acme.example/": ["Acme staging", "A", "#e07a2f"],
  "https://git.example.com/acme/pulls": ["Pull requests · acme/site", "G", "#5b4b8a"],
  "https://board.example.com/acme": ["Acme sprint board", "B", "#2f9e77"],
  "https://brand.acme.example/guidelines": ["Brand guidelines", "A", "#e07a2f"],
  "https://design.example.com/acme": ["Homepage mockups", "H", "#b04fb5"],
  "https://docs.example.com/acme/contract": ["Signed contract", "D", "#4a7fd6"],
  "https://trains.example.com/lisbon-porto": ["Trains from Lisbon to Porto", "T", "#2f9e77"],
  "https://stay.example.com/porto": ["Places to stay in Porto", "S", "#d9485f"],
  "https://blog.example.com/tabs": ["Why we keep so many tabs open", "W", "#8a6d3b"],
  "https://recipes.example.com/sourdough": ["Sourdough for beginners", "R", "#c98a1b"],
  "https://garden.example.com/tomatoes": ["Growing tomatoes from seed", "G", "#4f9a3c"],
  "https://news.example.com/acme-launch": ["Acme launches a new store", "N", "#444b5d"],
  "https://support.acme.example/returns": ["Acme help: returns", "A", "#e07a2f"],
};
const answer = (route) => {
  const [title, letter, colour] = SITES[route.request().url()] || ["Example", "E", "#777777"];
  const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="${colour}"/><text x="16" y="23" font-family="Arial" font-weight="bold" font-size="20" fill="white" text-anchor="middle">${letter}</text></svg>`;
  return route.fulfill({ contentType: "text/html", body: `<!doctype html><meta charset="utf-8"><title>${title}</title><link rel="icon" href="data:image/svg+xml,${encodeURIComponent(icon)}"><h1>${title}</h1>` });
};

const ctx = await chromium.launchPersistentContext(dir, {
  channel: "chromium",
  headless: true,
  colorScheme: "light",
  deviceScaleFactor: 2,
  args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
});
await ctx.route(/^https?:/, answer);
const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent("serviceworker"));
await sleep(800);
const call = (type, a = {}) => sw.evaluate(([t, a]) => self.tabstead.dispatch({ type: t, ...a }), [type, a]);
const T = (url) => ({ url, title: SITES[url][0] });

// Visit everything once, so the browser knows the icons, and some pages are only history.
const visitor = await ctx.newPage();
for (const url of Object.keys(SITES)) {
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
const inbox = await make("📥 Inbox & admin", "default", ["https://mail.example.com/", "https://calendar.example.com/week"]);
const reading = await make("📚 Reading list", "default", ["https://blog.example.com/tabs"]);
const acme = await make("🎨 Acme redesign", clients, ["https://docs.example.com/acme/brief", "https://staging.acme.example/", "https://git.example.com/acme/pulls", "https://board.example.com/acme"]);
const globex = await make("🔍 Globex audit", clients, ["https://docs.example.com/acme/contract"]);
const trip = await make("🚆 Portugal trip", home, ["https://trains.example.com/lisbon-porto", "https://stay.example.com/porto"]);
const garden = await make("🌱 Garden", home, ["https://garden.example.com/tomatoes"]);
for (const [name, urls] of [
  ["Design", ["https://brand.acme.example/guidelines", "https://design.example.com/acme"]],
  ["Contracts", ["https://docs.example.com/acme/contract"]],
]) {
  await call("addLinkGroup", { wsId: acme, name });
  const groupId = await sw.evaluate(async ([wsId, name]) => (await self.tabstead.store.getRec(wsId)).data.links.find((g) => g.name === name).id, [acme, name]);
  for (const url of urls) await call("addLink", { wsId: acme, groupId, url, title: SITES[url][0] });
}
await call("archiveWorkspace", { wsId: await make("Acme 2025 campaign", clients, ["https://news.example.com/acme-launch"]) });
await sw.evaluate(() => chrome.bookmarks.create({ title: "Acme help: returns", url: "https://support.acme.example/returns" }));
await sw.evaluate(
  (order) => self.tabstead.store.setCfg((c) => ({ recent: { ...c.recent, ...Object.fromEntries(order.map((id, i) => [id, Date.now() - (i + 1) * 60_000])) } })),
  [trip, reading, globex, garden]
);
await call("open", { wsId: inbox, windowId: win.id });
await sleep(1500);
for (const w of Object.values((await call("state", {})).workspaces)) if (w.unsaved) await call("deleteWorkspace", { wsId: w.id }); // the visitor's
await call("open", { wsId: acme, windowId: win.id, newWindow: true });
await sleep(2500);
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

await size(palette, 760, 532);
let film = recorder(palette, "find-workspace", 760);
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
const loose = await sw.evaluate((urls) => chrome.windows.create({ url: urls }).then((w) => w.id), ["https://recipes.example.com/sourdough", "https://blog.example.com/tabs"]);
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
await farm("at=2026-06-21T10:30");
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

await ctx.close();
fs.rmSync(dir, { recursive: true, force: true });
