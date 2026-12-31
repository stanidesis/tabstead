import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { EXTENSION_ID, launch, pretendPlaying, startSite, until } from "./browser.js";

// Every row is as tall as the next, whichever you are on, and holds all that is on it.
async function sameHeight(page) {
  const rows = page.locator(".item");
  const seen = new Set();
  for (let i = 0; i < (await rows.count()); i++) {
    await rows.nth(i).hover();
    await page.locator(".item.selected").waitFor();
    for (const [height, spill] of await page.evaluate(() => [...document.querySelectorAll(".item")].map((el) => [el.getBoundingClientRect().height, [...el.children].some((c) => c.getBoundingClientRect().height > el.clientHeight)]))) {
      seen.add(height);
      assert.equal(spill, false, "what is on a row fits it");
    }
  }
  assert.deepEqual([...seen], [44]);
}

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
    await row("Page song-plain").hover();
    assert.ok(await row("Page song-plain").locator(".play-pause").isVisible(), "a button on the row you are on");
    await sameHeight(page);
    const tabs = await b.context.newPage();
    await tabs.setViewportSize({ width: 760, height: 532 });
    await tabs.goto(`chrome-extension://${EXTENSION_ID}/ui/palette.html?win=${win.id}&stay=1&mode=tabs`);
    await tabs.locator(".item .eq").first().waitFor();
    await sameHeight(tabs);
    if (process.env.SHOT_HEIGHT) await tabs.locator(".item", { hasText: "Page song-plain" }).hover(), await tabs.screenshot({ path: process.env.SHOT_HEIGHT });
    await tabs.close();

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
  // The last window is where the test's own pages open, which would otherwise
  // count as visits to one of the others.
  for (const name of ["Barn", "Field", "Shed", "Porch"]) {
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
        else if (!/Porch/.test(el.textContent)) out[head].push(el.querySelector(".title").textContent);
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
    // A new window is one of the choices.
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

test("a click counts, though the list changes while the button is down", async (t) => {
  const site = await startSite();
  const b = await launch();
  t.after(async () => {
    await b.close();
    site.stop();
  });
  const [win] = await b.windows();
  const one = await b.openTab(win.id, site.page("one"));
  await b.openTab(win.id, site.page("two"));
  const page = await b.context.newPage();
  await page.goto(`chrome-extension://${EXTENSION_ID}/ui/palette.html?win=${win.id}&stay=1`);
  const row = page.locator(".item", { hasText: "Page one" }).first();
  await row.waitFor();
  const rename = (title) => b.evaluate(([id, title]) => chrome.scripting.executeScript({ target: { tabId: id }, args: [title], func: (title) => void (document.title = title) }), [one, title]);
  await rename("Page one, still loading");
  await row.filter({ hasText: "still loading" }).waitFor(); // the list follows
  await row.hover();
  await page.mouse.down();
  await rename("Page one, loaded");
  await page.waitForTimeout(700);
  assert.match(await row.innerText(), /still loading/, "not while the button is down");
  await page.mouse.up();
  await until(async () => page.isClosed(), "the click to be taken");
  assert.equal(await b.evaluate(async (id) => (await chrome.tabs.get(id)).active, one), true);
});

test("⌘↵ on a page asks where to open it, and on an open tab where to move it", async (t) => {
  const site = await startSite();
  const b = await launch();
  t.after(async () => {
    await b.close();
    site.stop();
  });
  const [win] = await b.windows();
  const mod = process.platform === "darwin" ? "Meta" : "Control";
  await b.openTab(win.id, site.page("home"));
  await b.call("adoptWindow", { windowId: win.id, name: "Home" });
  const other = async (name, ...pages) => {
    const { id } = await b.evaluate((url) => chrome.windows.create({ url }), pages.map((p) => site.page(p)));
    await until(async () => (await b.state()).bindings[id] && (await b.urls(id)).length === pages.length, `${name}'s window`);
    if (name) await b.call("adoptWindow", { windowId: id, name });
    return id;
  };
  const barn = await other("Barn", "hay", "oats", "straw");
  const field = await other("Field", "wheat");
  const loose = await other("", "stray");
  const looseName = (await b.state()).workspaces[(await b.state()).bindings[loose]].name;
  const shed = await b.call("createWorkspace", { name: "Shed", open: false });
  await b.call("addLink", { wsId: shed, url: site.page("spade"), title: "Spade" });
  // The test browser doesn't tell which window has the focus.
  const usedLast = () => b.evaluate((order) => chrome.storage.session.set({ windowOrder: order }), [win.id, field, barn]);
  const errors = [];
  const finder = async (more = "") => {
    const page = await b.context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setViewportSize({ width: 760, height: 532 });
    await usedLast();
    await page.goto(`chrome-extension://${EXTENSION_ID}/ui/palette.html?win=${win.id}&stay=1${more}`);
    await page.locator(".item").first().waitFor();
    return page;
  };
  const find = async (page, text, title) => {
    await page.locator("#query").fill(text);
    const row = page.locator(".item", { has: page.locator(".title", { hasText: title }) }).first();
    await row.hover();
    await page.locator(".item.selected .title", { hasText: title }).waitFor();
    return page.locator(".item.selected .title");
  };
  const titles = (page) => page.locator(".item .title").allInnerTexts();
  const tabAt = async (name) => (await b.evaluate((url) => chrome.tabs.query({ url }), site.page(name)))[0];
  const inFront = (windowId, name) => until(async () => (await b.evaluate((id) => chrome.tabs.query({ windowId: id, active: true }), windowId)).some((x) => (x.pendingUrl || x.url) === site.page(name)), `${name} in front`);
  const kept = async (name) => Object.values((await b.state()).workspaces).find((w) => w.name === name)?.tabs.map((x) => x.url) || [];

  await t.test("a saved link", async () => {
    const page = await finder();
    const title = await find(page, "spade", /^Spade$/);
    assert.match(await page.locator("#hints").innerText(), /choose window/);
    await page.keyboard.down(mod);
    assert.equal(await title.innerText(), "Open “Spade” in…");
    if (process.env.SHOT_SEND) await page.screenshot({ path: process.env.SHOT_SEND + "-link.png" });
    await page.keyboard.up(mod);
    assert.equal(await title.innerText(), "Spade");
    await page.keyboard.press(`${mod}+Enter`);
    await page.locator("#chip", { hasText: "Open “Spade” in" }).waitFor();
    assert.deepEqual(await titles(page), ["Field", "Barn", looseName, "New window", "Home", "Shed"], "as for a search");
    if (process.env.SHOT_SEND) await page.screenshot({ path: process.env.SHOT_SEND + "-link-list.png" });
    await page.keyboard.press("Backspace");
    assert.equal(await page.locator("#query").inputValue(), "spade");
    await page.locator(".item.selected .title", { hasText: /^Spade$/ }).waitFor();
    await page.keyboard.press(`${mod}+Enter`);
    await page.keyboard.type("fiel");
    await page.locator(".item.selected", { hasText: "Field" }).waitFor();
    await page.keyboard.press("Enter").catch(() => {});
    await inFront(field, "spade");
    assert.equal((await b.state()).workspaces[shed].name, "Shed");
    assert.equal(Object.values((await b.state()).bindings).includes(shed), false, "its own workspace stays closed");
  });

  await t.test("a pasted address, and a tab of a closed workspace", async () => {
    let page = await finder();
    const pasted = site.page("pasted");
    const title = await find(page, pasted, "Open " + pasted);
    await page.keyboard.down(mod);
    assert.equal(await title.innerText(), `Open ${pasted} in…`);
    await page.locator(".item.selected").click();
    await page.keyboard.up(mod);
    await page.locator(".item", { hasText: "Barn" }).click().catch(() => {});
    await inFront(barn, "pasted");

    const cellar = await b.call("createWorkspace", { name: "Cellar", open: true });
    const at = await until(async () => Number(Object.entries((await b.state()).bindings).find(([, id]) => id === cellar)?.[0]), "Cellar to open");
    await b.openTab(at, site.page("cider"));
    await until(async () => (await kept("Cellar")).includes(site.page("cider")), "it to be kept");
    await b.call("closeWorkspace", { wsId: cellar });
    page = await finder();
    const cider = await find(page, "cider", "cider");
    await page.keyboard.down(mod);
    assert.match(await cider.innerText(), /^Open “.*cider.*” in…$/);
    await page.locator(".item.selected").click();
    await page.keyboard.up(mod);
    await page.locator(".item", { hasText: "Field" }).click().catch(() => {});
    await inFront(field, "cider");
  });

  await t.test("an open tab: moved, and you go with it", async () => {
    const page = await finder();
    const { id } = await tabAt("oats");
    const title = await find(page, "oats", /^Page oats$/);
    assert.match(await page.locator("#hints").innerText(), /move to…/);
    await page.keyboard.down(mod);
    assert.equal(await title.innerText(), "Move “Page oats” and switch to…");
    if (process.env.SHOT_SEND) await page.screenshot({ path: process.env.SHOT_SEND + "-tab.png" });
    await page.keyboard.up(mod);
    await page.keyboard.press(`${mod}+Enter`);
    await page.locator("#chip", { hasText: "Move “Page oats” and switch to" }).waitFor();
    const list = await titles(page);
    assert.deepEqual(list.slice(0, 4), ["Home", "Field", looseName, "New window"], "here first; not the window it is in");
    assert.ok(list.includes("Shed") && !list.includes("Barn"));
    if (process.env.SHOT_SEND) await page.screenshot({ path: process.env.SHOT_SEND + "-tab-list.png" });
    await page.keyboard.press("Enter").catch(() => {});
    await inFront(win.id, "oats");
    assert.equal((await tabAt("oats")).id, id, "the very same tab");
    await until(async () => (await kept("Home")).includes(site.page("oats")) && !(await kept("Barn")).includes(site.page("oats")), "both workspaces to know");
  });

  await t.test("to a closed workspace, a new window, and a window with nothing in it", async () => {
    let page = await finder("&mode=tabs"); // the same from the open tabs (⌘⇧A)
    const { id } = await tabAt("straw");
    let title = await find(page, "straw", /^Page straw$/);
    await page.keyboard.press(`${mod}+Enter`);
    await page.locator("#chip", { hasText: "Move “Page straw”" }).waitFor();
    await page.keyboard.press("Backspace");
    await title.filter({ hasText: /^Page straw$/ }).waitFor();
    await page.keyboard.press(`${mod}+Enter`);
    await page.locator(".item", { hasText: "Shed" }).click().catch(() => {});
    const at = await until(async () => Number(Object.entries((await b.state()).bindings).find(([, w]) => w === shed)?.[0]), "Shed to open");
    await inFront(at, "straw");
    assert.equal((await tabAt("straw")).id, id, "the very same tab");

    page = await finder();
    await find(page, "hay", /^Page hay$/);
    await page.keyboard.press(`${mod}+Enter`);
    await page.locator(".item", { hasText: "New window" }).click().catch(() => {});
    const made = await until(async () => ((await tabAt("hay")).windowId !== barn ? (await tabAt("hay")).windowId : 0), "a window of its own");
    await until(async () => (await b.state()).bindings[made], "it to be a workspace");

    // It has a window to itself now, so a new one isn't offered.
    const { id: blank } = await b.evaluate(() => chrome.windows.create({}));
    page = await finder();
    await find(page, "hay", /^Page hay$/);
    await page.keyboard.press(`${mod}+Enter`);
    await page.locator("#chip", { hasText: "Move “Page hay”" }).waitFor();
    assert.equal((await titles(page)).includes("New window"), false);
    await page.locator(".item", { has: page.locator(".title", { hasText: /^Window$/ }) }).click().catch(() => {});
    await inFront(blank, "hay");
    await until(async () => (await b.state()).bindings[blank], "it to be a workspace now");
    assert.deepEqual(errors, []);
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
    await sameHeight(page);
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
    await sameHeight(page);
    // Only the first three rows have two lines; below, what matched is on the row itself.
    await page.locator("#query").fill("page");
    await until(async () => (await page.locator(".item").count()) > 6, "many results");
    assert.ok((await page.locator(".about").count()) <= 3);
    const rows = await page.locator(".item").evaluateAll((els) => els.map((el) => !!el.querySelector(".about")));
    assert.equal(rows.slice(3).some(Boolean), false);
    await sameHeight(page);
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
    await until(async () => (await active(win.id)) === url("charlie"), "it to be the one you are on");
    await until(async () => page.isClosed(), "Open / Find to be done");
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
