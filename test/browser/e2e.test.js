// Loads the real extension into Chromium and drives it. Run: npm run test:browser
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright";
import { ROOT, startServer } from "../helpers.js";

const EXTENSION = path.join(ROOT, "extension");
const EXTENSION_ID = "nnokkfdjmiihpmepiimledkljdhkfagd";

// A tiny website so tests don't touch the internet.
function startSite() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const name = decodeURIComponent(new URL(req.url, "http://x").pathname.slice(1)) || "home";
      res.writeHead(200, { "content-type": "text/html" });
      res.end(`<!doctype html><title>Page ${name}</title><h1>${name}</h1>`);
    });
    server.listen(0, "127.0.0.1", () => {
      const origin = `http://127.0.0.1:${server.address().port}`;
      resolve({ page: (name) => `${origin}/${name}`, stop: () => server.close() });
    });
  });
}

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

async function launch() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tabstead-browser-"));
  const context = await chromium.launchPersistentContext(dir, {
    channel: "chromium",
    headless: true,
    args: [`--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`],
  });
  const worker = async () => context.serviceWorkers()[0] || (await context.waitForEvent("serviceworker"));
  await until(async () => (await worker()).evaluate(() => !!self.tabstead), "extension to start");

  const browser = {
    context,
    call: async (type, args = {}) => (await worker()).evaluate(([t, a]) => self.tabstead.dispatch({ type: t, ...a }), [type, args]),
    evaluate: async (fn, arg) => (await worker()).evaluate(fn, arg),
    windows: () => browser.evaluate(() => chrome.windows.getAll({ windowTypes: ["normal"], populate: true })),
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
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
  return browser;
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
    await until(async () => (await b.state(win.id)).unsavedTabs === 2, "two unsaved tabs");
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
