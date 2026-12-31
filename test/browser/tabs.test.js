import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import { EXTENSION_ID, launch, startSite, until } from "./browser.js";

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
