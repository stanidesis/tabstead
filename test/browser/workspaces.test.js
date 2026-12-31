import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { startServer } from "../helpers.js";
import { workonaExport } from "../fixtures/workona.js";
import { EXTENSION_ID, launch, startSite, until } from "./browser.js";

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
