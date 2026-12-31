import test from "node:test";
import assert from "node:assert/strict";
import { EXTENSION_ID, launch, startSite, until } from "./browser.js";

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

  await t.test("Zen mode: just the farm, until you type or press the button again", async () => {
    const open = async () => {
      const tab = await b.context.newPage();
      tab.on("pageerror", (e) => errors.push(e.message));
      await tab.setViewportSize({ width: 1280, height: 800 });
      await tab.goto(`chrome-extension://${EXTENSION_ID}/ui/newtab.html?at=2026-06-10T10:00&weather=63&temp=15`);
      await tab.locator(".card").first().waitFor({ state: "attached" });
      await tab.locator("#weather .board").waitFor({ state: "attached" });
      return tab;
    };
    const parts = ["#logo", "#bar", "#weather", "#grid .card >> nth=0", "#toggle-animals", "#open-settings"];
    const seen = (tab) => Promise.all(parts.map((p) => tab.locator(p).isVisible()));
    const all = (tab, on) => until(async () => (await seen(tab)).every((v) => v === on), on ? "it all to be back" : "it all to be gone");
    const boxAt = (tab) => tab.evaluate(() => JSON.stringify(document.getElementById("bar").getBoundingClientRect()));
    const holes = (tab) => tab.evaluate(() => (document.getElementById("fall").style.clipPath.match(/M/g) || []).length - 1);

    const tab = await open();
    await all(tab, true);
    const at = await boxAt(tab);
    await until(async () => (await holes(tab)) >= 3, "the rain to keep off the boxes");
    // Somebody is up on the search box.
    await until(() => tab.evaluate(() => farm.animals.length > 0), "an animal");
    await tab.evaluate(() => {
      const [a] = farm.animals;
      const box = document.getElementById("bar").getBoundingClientRect();
      Object.assign(a, { perch: document.getElementById("bar"), onGround: true, x: box.left + box.width / 2, y: box.top });
    });
    if (process.env.SHOT_ZEN) await tab.screenshot({ path: process.env.SHOT_ZEN + "-before.png" });
    await tab.locator("#toggle-zen").click();
    await tab.waitForTimeout(500);
    const faint = Number(await tab.locator("#logo").evaluate((el) => getComputedStyle(el).opacity));
    assert.ok(faint > 0 && faint < 1, `gently: ${faint}`);
    if (process.env.SHOT_ZEN) await tab.screenshot({ path: process.env.SHOT_ZEN + "-fading.png" });
    await all(tab, false);
    assert.equal(await tab.locator("#toggle-zen").innerText(), "Leave Zen mode");
    assert.equal(await tab.evaluate(() => farm.animals.filter((a) => a.perch).length), 0, "nobody stands on what isn't there");
    assert.equal(await holes(tab), 0, "it rains where the boxes were");
    if (process.env.SHOT_ZEN) await tab.mouse.move(400, 300), await tab.waitForTimeout(800), await tab.screenshot({ path: process.env.SHOT_ZEN + "-zen.png" });

    // Typing brings it back, first letter and all; the next tab is in Zen mode from the start.
    await tab.keyboard.type("two");
    assert.equal(await tab.locator("#query").inputValue(), "two");
    await tab.locator(".item", { hasText: "Two" }).first().waitFor();
    await all(tab, true);
    assert.equal(await boxAt(tab), at, "where it was");
    await tab.close();
    const next = await open();
    assert.ok((await seen(next)).every((v) => !v), "from the start");
    await next.locator("#toggle-zen").click();
    await all(next, true);
    assert.equal(await next.evaluate(() => document.activeElement.id), "query");
    assert.equal(await next.locator("#toggle-zen").innerText(), "Zen mode");
    await next.close();
    const last = await open();
    await all(last, true);
    await last.close();
    assert.deepEqual(errors, []);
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
