// Renders the extension's pages with sample data. Run: node scripts/screenshots.mjs <output-dir>
import { chromium } from "playwright";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const out = process.argv[2] || ".";
const ext = path.resolve(import.meta.dirname, "../extension");
const id = "nnokkfdjmiihpmepiimledkljdhkfagd";
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tabstead-shots-"));
const ctx = await chromium.launchPersistentContext(dir, {
  channel: "chromium",
  headless: true,
  colorScheme: process.argv[3] === "dark" ? "dark" : "light",
  args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
});
const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent("serviceworker"));
await new Promise((r) => setTimeout(r, 500));
const call = (type, a = {}) => sw.evaluate(([t, a]) => self.tabstead.dispatch({ type: t, ...a }), [type, a]);
const make = async (name, sectionId, tabs) => {
  const wsId = await call("createWorkspace", { name, sectionId, open: false });
  await sw.evaluate(async ([wsId, tabs]) => {
    const rec = await self.tabstead.store.getRec(wsId);
    await self.tabstead.store.saveRec({ ...rec, data: { ...rec.data, tabs } });
  }, [wsId, tabs]);
  return wsId;
};
const T = (title, url) => ({ title, url });
const clients = await call("addSection", { name: "Clients" });
const inbox = await make("📥 Inbox & admin", "default", [T("Calendar", "https://calendar.example.com/"), T("Mail", "https://mail.example.com/")]);
await make("📚 Reading list", "default", [T("Long article about tabs", "https://blog.example.com/tabs")]);
await make("🎨 Acme redesign", clients, [T("Design brief", "https://docs.example.com/brief"), T("Acme staging", "https://staging.acme.example/"), T("Pull requests", "https://git.example.com/acme/pulls")]);
await make("🔍 Globex audit", clients, []);
const acme = Object.values((await call("state", {})).workspaces).find((w) => w.name === "Acme redesign").id;
await call("addLink", { wsId: acme, url: "https://brand.acme.example/guidelines", title: "Brand guidelines" });
await call("addLink", { wsId: acme, url: "https://figma.example.com/acme", title: "Design file" });
await call("archiveWorkspace", { wsId: await make("Initech migration", clients, [T("Runbook", "https://docs.example.com/runbook")]) });
const [win] = await sw.evaluate(() => chrome.windows.getAll());
await call("open", { wsId: inbox, windowId: win.id });

const panel = await ctx.newPage();
await panel.setViewportSize({ width: 340, height: 620 });
await panel.goto(`chrome-extension://${id}/ui/panel.html`);
await panel.waitForSelector(".ws");
await panel.locator(".ws", { hasText: "Acme" }).locator(".chev").click();
await panel.locator(".ws", { hasText: "Acme" }).hover();
await panel.waitForTimeout(400);
await panel.screenshot({ path: `${out}/panel.png` });

const palette = await ctx.newPage();
await palette.setViewportSize({ width: 760, height: 532 });
await palette.goto(`chrome-extension://${id}/ui/palette.html?win=${win.id}&stay=1`);
await palette.waitForSelector(".item");
await palette.keyboard.type("ac");
await palette.waitForTimeout(300);
await palette.screenshot({ path: `${out}/palette-find.png` });
await palette.locator("#query").fill("eBa");
await palette.keyboard.press("Tab");
await palette.keyboard.type("vintage lamp");
await palette.waitForTimeout(200);
await palette.screenshot({ path: `${out}/palette-engine.png` });

const options = await ctx.newPage();
await options.setViewportSize({ width: 860, height: 900 });
await options.goto(`chrome-extension://${id}/ui/options.html`);
await options.waitForSelector(".engine");
await options.waitForTimeout(300);
await options.screenshot({ path: `${out}/options.png`, fullPage: true });

const newtab = await ctx.newPage();
await newtab.setViewportSize({ width: 1280, height: 800 });
await newtab.goto(`chrome-extension://${id}/ui/newtab.html`);
await newtab.waitForSelector(".card");
await newtab.waitForTimeout(6000); // let a few animals drop in and settle
await newtab.screenshot({ path: `${out}/newtab.png` });

await ctx.close();
fs.rmSync(dir, { recursive: true, force: true });
