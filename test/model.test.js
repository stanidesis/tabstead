import test from "node:test";
import assert from "node:assert/strict";
import {
  defaultLayout,
  looksLikeUrl,
  mergeLayouts,
  mergeTabs,
  moveSection,
  normalizeGroups,
  normalizeSplits,
  normalizeTabs,
  overlap,
  splitIcon,
  placeWindow,
  placeWorkspace,
  pruneGroups,
  removeFromLayout,
  sameGroups,
  sameStructure,
  savableUrl,
  linkMenu,
  otherTabs,
  duplicateTabs,
} from "../extension/lib/model.js";
import { asUrl, engineUrl, foundByUrl, inAbout, keywordQuery, matchEngines, isExact, onlyByAbout, rank, score, scoreItem, snippet } from "../extension/lib/search.js";
import { DEFAULT_ENGINES } from "../extension/lib/engines.js";
import * as links from "../extension/lib/links.js";
import { lookFor, moonPhase, placeFor, seasonAt, skyAt, sunAt } from "../extension/lib/sky.js";
import { createParade } from "../extension/ui/parade.js";
import { campfire, christmas, columbusDay, cookoutAt, dusk, easter, easterDay, EGG_PLACES, ELEVEN_AT, RETREAT_SECONDS, veteransDay, veteransHours, veteransMoves, eggPlaces, emergence, fathersDay, FINALE, flagAt, flagHours, fourLeaf, foolsDay, GATHER_SECONDS, groundhogDay, halloween, holidayChoice, holidayChoices, holidayShift, independenceDay, JIG_AT, LUNAR_TO, lunarMainDay, lunarNewYear, lunarNewYearDate, memorialDay, MEMORIAL_NOON, mothersDay, newYear, nthWeekday, patricksDay, portraitAt, presidentsDay, rabbitComes, REMEMBRANCE_AT, rollAt, rollWinner, rushmoreFaces, sawShadow, SCARE_AT, swappedSounds, treatsAt, UNVEIL_NOON, valentinesDay, VALENTINE_NOON, VISIT_AT, wallClock, WRONG_THINGS, wrongThings, zodiac, showAt, VOYAGE_AT, CHASES, DINNER_AT, dinnerHours, thanksgiving, dreidelLetters, dreidelTurn, hanukkah, hanukkahDate, lightingAt, HOMEWARD_AT, lightsAt, LISTS_AT, PRESENTS_AT, sleighAt } from "../extension/lib/holidays.js";
import { fireworkGap } from "../extension/ui/newyear.js";
import { readWorkona } from "../extension/lib/workona.js";
import { workonaExport } from "./fixtures/workona.js";

const t = (url, pinned = false) => ({ url: "https://" + url, title: url, pinned });
const urls = (tabs) => tabs.map((x) => x.url.replace("https://", ""));

test("savableUrl keeps web pages and drops browser pages", () => {
  assert.equal(savableUrl("https://a.com"), true);
  assert.equal(savableUrl("file:///tmp/x.html"), true);
  assert.equal(savableUrl("chrome://newtab/"), false);
  assert.equal(savableUrl("about:blank"), false);
  assert.equal(savableUrl(""), false);
});

test("looksLikeUrl spots placeholder titles", () => {
  assert.equal(looksLikeUrl("example.com/path"), true);
  assert.equal(looksLikeUrl("https://example.com"), true);
  assert.equal(looksLikeUrl(""), true);
  assert.equal(looksLikeUrl("Example Domain"), false);
  assert.equal(looksLikeUrl("Inbox"), false);
});

test("sameStructure ignores titles but not order or pinning", () => {
  assert.equal(sameStructure([t("a"), t("b")], [{ ...t("a"), title: "x" }, t("b")]), true);
  assert.equal(sameStructure([t("a"), t("b")], [t("b"), t("a")]), false);
  assert.equal(sameStructure([t("a")], [t("a", true)]), false);
});

test("mergeTabs keeps both sides' additions and removals", () => {
  const base = [t("a"), t("b"), t("c")];
  const local = [t("a"), t("c"), t("local-new")]; // closed b, opened local-new
  const remote = [t("a"), t("b"), t("remote-new"), t("c")]; // opened remote-new
  assert.deepEqual(urls(mergeTabs(base, local, remote)), ["a", "remote-new", "c", "local-new"]);
});

test("mergeTabs: a tab closed remotely stays closed", () => {
  const base = [t("a"), t("b")];
  assert.deepEqual(urls(mergeTabs(base, [t("a"), t("b"), t("x")], [t("a")])), ["a", "x"]);
});

test("mergeTabs with no shared history is a union", () => {
  assert.deepEqual(urls(mergeTabs([], [t("a"), t("b")], [t("b"), t("c")])), ["a", "b", "c"]);
});

test("mergeTabs keeps pinned tabs first", () => {
  const merged = mergeTabs([], [t("p", true), t("a")], [t("b")]);
  assert.deepEqual(urls(merged), ["p", "a", "b"]);
});

test("layout: place, move and remove workspaces", () => {
  let layout = defaultLayout();
  layout.sections.push({ id: "s2", name: "Two", workspaces: [] });
  layout = placeWorkspace(layout, "w1", "default");
  layout = placeWorkspace(layout, "w2", "default");
  layout = placeWorkspace(layout, "w3", "default", 0);
  assert.deepEqual(layout.sections[0].workspaces, ["w3", "w1", "w2"]);
  layout = placeWorkspace(layout, "w1", "s2");
  assert.deepEqual(layout.sections.map((s) => s.workspaces), [["w3", "w2"], ["w1"]]);
  layout = placeWorkspace(layout, "w9", "missing-section");
  assert.deepEqual(layout.sections[0].workspaces, ["w3", "w2", "w9"]);
  layout = removeFromLayout(layout, "w3");
  assert.deepEqual(layout.sections[0].workspaces, ["w2", "w9"]);
  layout = moveSection(layout, "s2", 0);
  assert.deepEqual(layout.sections.map((s) => s.id), ["s2", "default"]);
});

test("mergeLayouts adds what only the other side has", () => {
  const primary = { sections: [{ id: "default", name: "Workspaces", workspaces: ["a", "b"] }] };
  const secondary = {
    sections: [
      { id: "default", name: "Old name", workspaces: ["b", "c"] },
      { id: "s2", name: "Extra", workspaces: ["a", "d"] },
    ],
  };
  assert.deepEqual(mergeLayouts(primary, secondary), {
    sections: [
      { id: "default", name: "Workspaces", workspaces: ["a", "b", "c"] },
      { id: "s2", name: "Extra", workspaces: ["d"] },
    ],
  });
});

test("overlap scores how alike two tab sets are", () => {
  assert.deepEqual(overlap(["a", "b", "c"], ["a", "b", "c"]), { score: 1, shared: 3 });
  assert.equal(overlap(["a", "b"], ["c"]).score, 0);
  assert.equal(overlap([], ["a"]).score, 0);
  assert.equal(overlap(["a", "b", "c", "d"], ["a", "b", "c"]).score, 0.75);
});

// ---- search ----------------------------------------------------------------

test("score: prefix beats word start beats middle; all words must match", () => {
  assert.ok(score("git", "GitHub") > score("git", "My git notes"));
  assert.ok(score("git", "My git notes") > score("git", "digital"));
  assert.equal(score("git zzz", "GitHub"), 0);
  assert.ok(score("pull req", "Pull requests · acme") > 0);
  assert.equal(score("gdoc", "Google Docs"), 0, "letters merely in order are not a match");
  assert.equal(score("save", "Professional Development"), 0);
  assert.equal(score("xyz", "Google Docs"), 0);
});

test("rank orders by match quality and honours boosts", () => {
  const items = [
    { title: "Budget spreadsheet", url: "https://docs.example.com/1" },
    { title: "Planning", subtitle: "Budget" },
    { title: "Budget", boost: 15 },
  ];
  assert.deepEqual(rank("budget", items).map((i) => i.title), ["Budget", "Budget spreadsheet", "Planning"]);
  assert.deepEqual(rank("nothing", items), []);
});

test("matchEngines suggests engines from a prefix or keyword", () => {
  assert.equal(matchEngines("eBa", DEFAULT_ENGINES)[0].name, "eBay");
  assert.equal(matchEngines("yt", DEFAULT_ENGINES)[0].name, "YouTube");
  assert.equal(matchEngines("goo", DEFAULT_ENGINES)[0].name, "Google");
  assert.ok(matchEngines("map", DEFAULT_ENGINES).some((e) => e.name === "Google Maps"));
  assert.deepEqual(matchEngines("e", DEFAULT_ENGINES), []);
  assert.deepEqual(matchEngines("ebay lamp", DEFAULT_ENGINES), []);
});

test("keywordQuery and engineUrl", () => {
  const hit = keywordQuery("eb vintage lamp", DEFAULT_ENGINES);
  assert.equal(hit.engine.name, "eBay");
  assert.equal(engineUrl(hit.engine, hit.query), "https://www.ebay.com/sch/i.html?_nkw=vintage%20lamp");
  assert.equal(keywordQuery("ebay", DEFAULT_ENGINES), null);
  assert.equal(keywordQuery("hello world", DEFAULT_ENGINES), null);
});

test("asUrl recognises addresses", () => {
  assert.equal(asUrl("example.com"), "https://example.com");
  assert.equal(asUrl("news.ycombinator.com/item?id=1"), "https://news.ycombinator.com/item?id=1");
  assert.equal(asUrl("localhost:3000"), "http://localhost:3000");
  assert.equal(asUrl("http://x.test/a"), "http://x.test/a");
  assert.equal(asUrl("hello world"), null);
  assert.equal(asUrl("readme"), null);
});

test("tab groups: a different group is a different structure", () => {
  const a = { url: "a", group: "g1" };
  assert.equal(sameStructure([a], [{ url: "a", group: "g1" }]), true);
  assert.equal(sameStructure([a], [{ url: "a" }]), false);
  assert.equal(sameStructure([a], [{ url: "a", group: "g2" }]), false);
});

test("normalizeSplits keeps only whole, neighbouring pairs", () => {
  const T = (url, extra = {}) => ({ url, ...extra });
  const pair = [T("a", { split: "s1" }), T("b", { split: "s1" })];
  assert.deepEqual(normalizeSplits([T("x"), ...pair]), [T("x"), ...pair]);
  assert.deepEqual(normalizeSplits([T("a", { split: "s1" }), T("x"), T("b", { split: "s1" })]), [T("a"), T("x"), T("b")], "not neighbours");
  assert.deepEqual(normalizeSplits([T("a", { split: "s1" })]), [T("a")], "partner gone");
  assert.deepEqual(normalizeSplits([T("a", { split: "s1", group: "g" }), T("b", { split: "s1" })]), [T("a", { group: "g" }), T("b")], "in different groups");
  assert.deepEqual(normalizeSplits([T("a", { split: "s1", pinned: true }), T("b", { split: "s1" })]), [T("a", { pinned: true }), T("b")], "one pinned");
  assert.deepEqual(normalizeSplits([T("a", { split: "s1" }), T("b", { split: "s1" }), T("c", { split: "s1" })]), [T("a", { split: "s1" }), T("b", { split: "s1" }), T("c")], "never three");
  // which tabs are paired is part of a workspace's structure; the ids are not
  assert.equal(sameStructure(pair, [T("a", { split: "other" }), T("b", { split: "other" })]), true);
  assert.equal(sameStructure(pair, [T("a"), T("b")]), false);
  // a merge that loses one of a pair leaves the other unsplit
  const merged = normalizeTabs(mergeTabs([T("x"), ...pair], [T("x"), ...pair], [T("x"), pair[0]]));
  assert.deepEqual(merged, [T("x"), T("a")]);
});

test("normalizeGroups keeps a group's tabs together and pinned tabs out of groups", () => {
  const tabs = [
    { url: "p", pinned: true, group: "g1" },
    { url: "a", group: "g1" },
    { url: "x" },
    { url: "b", group: "g1" },
    { url: "c", group: "g2" },
  ];
  assert.deepEqual(normalizeGroups(tabs), [
    { url: "p", pinned: true },
    { url: "a", group: "g1" },
    { url: "b", group: "g1" },
    { url: "x" },
    { url: "c", group: "g2" },
  ]);
});

test("pruneGroups and sameGroups", () => {
  const groups = { g1: { title: "Docs", color: "blue", collapsed: true }, gone: { title: "Old", color: "red" } };
  const used = pruneGroups(groups, [{ url: "a", group: "g1" }, { url: "b" }]);
  assert.deepEqual(Object.keys(used), ["g1"]);
  assert.equal(sameGroups(used, { g1: { title: "Docs", color: "blue", collapsed: false } }), true, "collapsing is not a change");
  assert.equal(sameGroups(used, { g1: { title: "Docs", color: "red" } }), false);
  assert.equal(sameGroups(used, {}), false);
});

test("saved links: add, rename, remove", () => {
  let list = links.addLink([], { url: "https://a", title: "A" });
  assert.equal(list.length, 1, "a first group is made");
  assert.equal(list[0].name, links.DEFAULT_LINK_GROUP);
  list = links.addLink(list, { url: "https://a", title: "again" });
  assert.equal(links.countLinks(list), 1, "the same address isn't saved twice in a group");
  list = links.addLink(list, { url: "https://b" });
  assert.deepEqual(list[0].items.map((l) => l.title), ["A", "https://b"]);
  list = links.renameLink(list, list[0].items[1].id, " B ");
  assert.equal(list[0].items[1].title, "B");
  list = links.removeLink(list, list[0].items[0].id);
  assert.deepEqual(list[0].items.map((l) => l.url), ["https://b"]);
});

test("saved links: groups and moving", () => {
  let list = links.addLinkGroup([], "One", "g1");
  list = links.addLinkGroup(list, "Two", "g2");
  for (const name of ["a", "b", "c"]) list = links.addLink(list, { url: "https://" + name, title: name }, "g1");
  const id = (title) => list.flatMap((g) => g.items).find((l) => l.title === title).id;
  const shape = () => list.map((g) => `${g.name}:${g.items.map((l) => l.title).join("")}`).join(" ");

  list = links.moveLink(list, id("a"), "g1", 3);
  assert.equal(shape(), "One:bca Two:");
  list = links.moveLink(list, id("c"), "g1", 0);
  assert.equal(shape(), "One:cba Two:");
  list = links.moveLink(list, id("b"), "g2");
  assert.equal(shape(), "One:ca Two:b");
  list = links.moveLink(list, id("a"), "nowhere");
  assert.equal(shape(), "One:ca Two:b", "an unknown group changes nothing");
  list = links.moveLinkGroup(list, "g2", 0);
  assert.equal(shape(), "Two:b One:ca");
  list = links.renameLinkGroup(list, "g2", "Second");
  list = links.removeLinkGroup(list, "g1");
  assert.equal(shape(), "Second:b");
});

test("readWorkona keeps sections, tabs and resources and nothing else", () => {
  const found = readWorkona(workonaExport());
  assert.deepEqual(found.sections.map((s) => [s.name, s.workspaces.map((w) => w.name)]), [
    ["Personal", ["House", "Home"]],
    ["Work", ["Toolbox"]],
  ]);
  const house = found.sections[0].workspaces[0];
  assert.equal(house.icon, "🏠");
  assert.equal(found.sections[0].workspaces[1].icon, "");
  assert.deepEqual(house.tabs, [
    { url: "https://example.com/h1", title: "Tab h1" },
    { url: "https://example.com/h2", title: "Tab h2" },
  ]);
  assert.deepEqual(house.links, [
    {
      name: "Suppliers",
      items: [
        { url: "https://example.com/s1", title: "Res s1", note: "the good one" },
        { url: "https://example.com/s2", title: "Res s2" },
      ],
    },
    { name: "Manuals", items: [{ url: "https://example.com/m1", title: "Res m1" }] },
  ]);
  assert.deepEqual(found.archived.map((w) => [w.name, w.tabs.length, w.links.length]), [
    ["Old trip", 1, 1],
    ["Empty one", 0, 0],
  ]);
  const text = JSON.stringify(found);
  assert.ok(!text.includes("private@example.org") && !text.includes("a note") && !text.includes("a task"));
  assert.throws(() => readWorkona({ exportedAt: "x", workspaces: [] }), /Workona export/);
});

test("an item is found by its other names, and typed in full it is exact", () => {
  const save = { title: "Save tab", also: ["Save link"] };
  assert.ok(scoreItem("save link", save) > 0);
  assert.ok(isExact(" Save Link ", save) && isExact("save tab", save));
  assert.ok(!isExact("save", save) && !isExact("", save) && !isExact("save link ideas", save));
});

test("search matches addresses, and words spread over title and address", () => {
  const item = { title: "Pull requests", subtitle: "Acme redesign", url: "https://www.git.example.com/acme/pulls" };
  assert.ok(scoreItem("git.example", item) > 0, "address without scheme or www");
  assert.ok(scoreItem("example requests", item) > 0, "one word in the address, one in the title");
  assert.equal(scoreItem("example zebra", item), 0, "every word has to match somewhere");
  assert.ok(scoreItem("pull requests", item) > scoreItem("example requests", item), "all in the title beats spread out");
  assert.equal(foundByUrl("git.example", item), true);
  assert.equal(foundByUrl("pull", item), false);
  assert.equal(foundByUrl("pull", { title: "Pull" }), false);
});

test("icons are found by name, by other words for them, and suggested for a workspace", async () => {
  const { EMOJI, emojiChoices, emojiName, findEmoji, loadEmojiNames, suggestEmoji } = await import("../extension/ui/emoji.js");
  assert.deepEqual(findEmoji("house"), [], "nothing before the names are read");
  await loadEmojiNames();
  assert.equal(findEmoji("house")[0], "🏠");
  assert.ok(findEmoji("hou").includes("🏠"), "the start of a word is enough");
  assert.ok(!findEmoji("ouse").includes("🏠"), "the middle of one is not");
  assert.equal(findEmoji("portugal")[0], "🇵🇹", "also ones the grid doesn't offer");
  assert.ok(findEmoji("invoice").includes("🧾"), "words workspaces are named with");
  assert.deepEqual(findEmoji("red heart").slice(0, 1), ["❤️"], "every word has to fit");
  assert.deepEqual(findEmoji("zzzz"), []);
  assert.deepEqual(emojiChoices(" 🦄 ", ""), [{ name: "", items: ["🦄"] }], "a pasted one is the only choice");
  assert.ok(suggestEmoji("Acme redesign").includes("🎨"));
  assert.ok(suggestEmoji("Recipes").includes("🍳"));
  assert.deepEqual(suggestEmoji("Globex"), []);
  assert.deepEqual(EMOJI.flatMap((set) => set.items).filter((e) => !emojiName(e)), [], "every one offered has a name");
});

test("splitIcon takes a leading emoji off a name", () => {
  assert.deepEqual(splitIcon("🏠 House"), { icon: "🏠", name: "House" });
  assert.deepEqual(splitIcon("👨‍👩‍👧Family"), { icon: "👨‍👩‍👧", name: "Family" });
  assert.deepEqual(splitIcon("⚒️ Toolbox"), { icon: "⚒️", name: "Toolbox" });
  assert.deepEqual(splitIcon("🇫🇷 Paris trip"), { icon: "🇫🇷", name: "Paris trip" });
  assert.deepEqual(splitIcon("1️⃣ First things"), { icon: "1️⃣", name: "First things" });
  assert.deepEqual(splitIcon("  Plain name "), { icon: "", name: "Plain name" });
  assert.deepEqual(splitIcon("2024 taxes"), { icon: "", name: "2024 taxes" });
  assert.deepEqual(splitIcon("🎉"), { icon: "", name: "🎉" }, "a name that is only an emoji stays a name");
  assert.deepEqual(splitIcon("Party 🎉"), { icon: "", name: "Party 🎉" });
});

test("the seasons, which are the other way round in the south", () => {
  const at = (month, lat, zone = "America/New_York") => seasonAt(new Date(Date.UTC(2026, month - 1, 15, 12)), zone, lat);
  assert.deepEqual([1, 2, 3, 5, 6, 8, 9, 11, 12].map((m) => at(m, 40)), ["winter", "winter", "spring", "spring", "summer", "summer", "autumn", "autumn", "winter"]);
  assert.deepEqual([1, 4, 7, 10].map((m) => at(m, -34)), ["summer", "autumn", "winter", "spring"]);
  assert.equal(seasonAt(new Date("2026-02-28T14:00:00Z"), "Pacific/Auckland", 40), "spring", "by the date there: the first of March");
});

test("the sun is where it should be", () => {
  const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a.toFixed(2)} vs ${b}`);
  // London, midsummer, solar noon: 90 - 51.5 + 23.4, due south.
  let s = sunAt(new Date("2026-06-21T12:02:00Z"), 51.5, -0.1);
  near(s.altitude, 61.9, 0.6, "London noon altitude");
  near(s.azimuth, 180, 2, "London noon azimuth");
  // New York, midwinter, solar noon: 90 - 40.7 - 23.4.
  s = sunAt(new Date("2026-12-21T16:54:00Z"), 40.7, -74);
  near(s.altitude, 25.9, 0.6, "New York winter noon");
  // Sydney, the same day: high summer, sun to the north.
  s = sunAt(new Date("2026-12-21T02:00:00Z"), -33.9, 151.2);
  near(s.altitude, 79.5, 1.5, "Sydney summer noon");
  assert.ok(s.azimuth < 60 || s.azimuth > 300, "the Sydney sun is in the north");
  // Morning in the east, evening in the west, night below the horizon.
  assert.ok(sunAt(new Date("2026-03-20T07:00:00Z"), 51.5, -0.1).azimuth < 180);
  assert.ok(sunAt(new Date("2026-03-20T17:00:00Z"), 51.5, -0.1).azimuth > 180);
  assert.ok(sunAt(new Date("2026-03-20T00:00:00Z"), 51.5, -0.1).altitude < -30);
  // Sunrise on the equinox is about six in the morning, local solar time.
  near(sunAt(new Date("2026-03-20T06:07:00Z"), 51.5, -0.1).altitude, 0, 1.5, "equinox sunrise");
});

test("the moon's phase, the place for a time zone, and the look of the sky", () => {
  assert.ok(Math.min(moonPhase(new Date("2024-04-08T18:21:00Z")), 1 - moonPhase(new Date("2024-04-08T18:21:00Z"))) < 0.02, "new moon of the 2024 eclipse");
  assert.ok(Math.abs(moonPhase(new Date("2024-04-23T23:49:00Z")) - 0.5) < 0.02, "full moon");

  assert.deepEqual(placeFor("America/New_York"), { lat: 40.7, lon: -74 });
  const boise = placeFor("America/Boise", new Date("2026-06-01T00:00:00Z")); // not listed: UTC-7 in winter
  assert.deepEqual(boise, { lat: 38, lon: -105 });
  assert.ok(placeFor("Antarctica/McMurdo", new Date("2026-06-01T00:00:00Z")).lat < 0);
  assert.equal(typeof placeFor("Nowhere/Nothing").lon, "number");

  assert.equal(lookFor(1).sky[2], "#e2522f", "the icon's dusk at the horizon");
  assert.equal(lookFor(-40).stars, 1);
  assert.equal(lookFor(60).stars, 0);
  assert.match(lookFor(4).tint, /^#[0-9a-f]{6}$/);
  assert.ok(lookFor(4).shade > 0 && lookFor(4).shade < 0.4);
  assert.equal(lookFor(30).shade, 0);
  assert.equal(skyAt(new Date("2026-06-21T16:00:00Z"), "America/New_York").name, "day");
  assert.equal(skyAt(new Date("2026-06-21T05:00:00Z"), "America/New_York").name, "night");
  assert.equal(skyAt(new Date("2026-06-21T09:40:00Z"), "America/New_York").name, "dawn");
  assert.equal(skyAt(new Date("2026-06-22T00:20:00Z"), "America/New_York").name, "dusk");
});

test("every animal has 120 skins, each drawn differently", async () => {
  const { SPECIES_NAMES, SKIN_COUNT, skins, draw } = await import("../extension/ui/animals.js");
  assert.equal(SKIN_COUNT, 120);
  for (const kind of SPECIES_NAMES) {
    const all = skins(kind);
    assert.equal(new Set(all).size, 120, kind);
    assert.equal(new Set(all.map((skin) => draw(kind, skin))).size, 120, `${kind}: no two skins draw the same`);
    assert.equal(draw(kind), draw(kind, "0-plain-nothing"));
  }
});

test("unsaved workspaces get a made-up name nobody else has, and say so in the window title", async () => {
  const { unsavedName, windowTitle } = await import("../extension/lib/model.js");
  const first = unsavedName([], () => 0);
  assert.deepEqual(first, { name: "Quiet Meadow", icon: "🌾" });
  // With that one taken, the same draw has to come up with another.
  const second = unsavedName(["Quiet Meadow"], () => 0);
  assert.notEqual(second.name, first.name);
  const seen = new Set();
  for (let i = 0; i < 300; i++) {
    const { name } = unsavedName([...seen]);
    assert.ok(!seen.has(name));
    seen.add(name);
  }
  assert.equal(windowTitle({ ...first, unsaved: true }), "🌾 Unsaved » Quiet Meadow");
  assert.equal(windowTitle({ ...first, unsaved: true }, "Money"), "🌾 Unsaved » Quiet Meadow");
  assert.equal(windowTitle({ name: "Taxes", icon: "🧾" }, "Money"), "🧾 Money » Taxes");
  assert.equal(windowTitle({ name: "Taxes" }, "Money"), "Money » Taxes");
  assert.equal(windowTitle({ name: "Taxes" }), "Ungrouped » Taxes");
  assert.equal(windowTitle({ name: "Taxes" }, "  "), "Ungrouped » Taxes");
});

test("pageKey ignores a place in the page, not a route", async () => {
  const { pageKey } = await import("../extension/lib/model.js");
  assert.equal(pageKey("https://x.test/a#intro"), pageKey("https://x.test/a"));
  assert.notEqual(pageKey("https://x.test/#/settings"), pageKey("https://x.test/#/home"));
  assert.notEqual(pageKey("https://mail.test/#inbox/1"), pageKey("https://mail.test/#inbox/2"));
});

test("weather: the service's answer becomes what the page draws", async () => {
  const { conditionsFor, degrees, readForecast, unitsFor } = await import("../extension/lib/weather.js");
  const { underCloud } = await import("../extension/lib/sky.js");
  const answer = (now) => ({
    current: { temperature_2m: 12.9, weather_code: 61, cloud_cover: 40, wind_speed_10m: 19, wind_direction_10m: 220, snow_depth: 0, ...now },
    daily: { time: ["2026-12-15", "2026-12-16"], weather_code: [61, 0], temperature_2m_max: [13.9, 12.6], temperature_2m_min: [11.8, 6.9] },
  });
  const f = readForecast(answer());
  assert.deepEqual([f.kind, f.label, f.temp, f.snowLying], ["rain", "Light rain", 12.9, false]);
  assert.equal(f.cloud, 0.85, "it can't rain from a clear sky");
  assert.deepEqual(f.days[1], { date: "2026-12-16", kind: "clear", label: "Clear", fall: 0, high: 12.6, low: 6.9 });
  assert.equal(readForecast(answer({ weather_code: 3, snow_depth: 0.08 })).snowLying, true, "snow on the ground after it stopped");
  assert.throws(() => readForecast({ error: true }));
  assert.equal(conditionsFor(12345).kind, "cloudy", "a code we don't know");
  assert.deepEqual([degrees(0, "f"), degrees(21.4, "c"), degrees(-0.3, "c"), degrees(undefined, "c")], ["32°", "21°", "0°", "–"]);
  assert.deepEqual([unitsFor("US"), unitsFor("FR")], ["f", "c"]);
  const { feelOf } = await import("../extension/lib/weather.js");
  const feel = (kind, temp) => Object.entries(feelOf({ kind, temp, wind: 5 })).filter(([, yes]) => yes).map(([name]) => name);
  assert.deepEqual(feel("clear", -1), ["cold"], "30.2 °F: no hats yet");
  assert.deepEqual(feel("clear", -1.2), ["bundled", "cold"], "29.8 °F");
  assert.deepEqual(feel("snow", 1), ["bundled", "cold", "snowy"], "snow means hats whatever the temperature");
  assert.deepEqual(feel("rain", 15), ["wet"]);
  assert.deepEqual(feel("clear", 31), ["hot"]);
  assert.ok(Object.values(feelOf(null)).every((x) => !x), "weather off");
  const look = lookFor(40);
  assert.equal(underCloud(look, 0), look, "a clear sky is left as it is");
  assert.notDeepEqual(underCloud(look, 1).sky, look.sky);
});

test("descriptions are searched word by word, below everything else", () => {
  const about = "A slow guide to repairing wooden boats, with plans for a small dinghy and the tools you need";
  const boat = { title: "Harbour", about };
  assert.equal(inAbout("wooden boat", about), true);
  assert.equal(inAbout("oden", about), false, "not in the middle of a word");
  assert.equal(inAbout("wooden spoon", about), false, "all the words");
  assert.equal(scoreItem("harbour wooden", boat), 0, "not spread over title and description");
  assert.equal(onlyByAbout("dinghy", boat), true);
  assert.equal(onlyByAbout("harbour", boat), false);
  const named = { title: "x", subtitle: "Plans and dinghy things" };
  assert.deepEqual(rank("dinghy", [{ ...boat, boost: 15 }, named]), [named, { ...boat, boost: 15 }]);
  assert.equal(snippet("slow", about), about);
  assert.match(snippet("dinghy", about), /^…\S.*small dinghy/);
});

test("your own description of a link goes before the page's, and emptying it brings that back", () => {
  let list = links.addLink([], { url: "https://a.example/x#top", title: "X" });
  const { id } = list[0].items[0];
  list = links.describePage(list, "https://a.example/x", "From the page");
  assert.equal(list[0].items[0].about, "From the page");
  assert.equal(links.describePage(list, "https://a.example/x", "Something newer"), null, "filled once");
  list = links.describeLink(list, id, "  Mine ");
  assert.deepEqual([list[0].items[0].note, list[0].items[0].about], ["Mine", "From the page"]);
  list = links.describeLink(list, id, " ");
  assert.equal("note" in list[0].items[0], false);
  assert.equal(list[0].items[0].about, "From the page");
});

test("the animals in the title bar keep to their track and don't repeat themselves", () => {
  const run = (ticks) => {
    const parade = createParade();
    return Array.from({ length: ticks }, () => parade.tick());
  };
  const animals = (track) => track.match(/\p{Extended_Pictographic}/gu) || [];
  const tracks = run(20_000);
  for (const track of tracks) {
    const there = animals(track);
    assert.ok(there.length <= 3 && new Set(there).size === there.length, track);
    // Always as long: an animal stands in for three spaces.
    assert.equal([...track].length + there.length * 2, 47);
    assert.equal(/\p{Extended_Pictographic}{2}/u.test(track), false, "none on top of another");
  }
  assert.equal(new Set(tracks.flatMap(animals)).size, 20, "everyone gets a turn");
  assert.ok(tracks.filter((x) => animals(x).length).length > 10_000, "seldom empty");
  assert.notDeepEqual(run(300), run(300));
});

test("a new window goes on the screen it was asked for from", () => {
  const second = { left: 1440, top: 25, width: 1920, height: 1055 };
  const on = (w) => w.left >= second.left && w.top >= second.top && w.left + w.width <= second.left + second.width && w.top + w.height <= second.top + second.height;
  assert.deepEqual(placeWindow(second, { left: 1500, top: 100, width: 1200, height: 800 }), { left: 1524, top: 124, width: 1200, height: 800 }, "beside the window you were in");
  assert.deepEqual(placeWindow(second, { left: 100, top: 100, width: 1200, height: 800 }), { left: 1800, top: 153, width: 1200, height: 800 }, "in the middle when that one is on another screen");
  for (const from of [null, { left: 2300, top: 600, width: 1060, height: 480 }, { left: 1440, top: 25, width: 1920, height: 1055 }, { left: -900, top: 0, width: 4000, height: 3000 }]) assert.ok(on(placeWindow(second, from)), "never over the edge");
  assert.ok(placeWindow({ left: -1920, top: 0, width: 1920, height: 1080 }).left < 0, "a screen to the left of the main one");
  assert.deepEqual(placeWindow(null), {});
});

test("“playing” finds what makes a sound", () => {
  const items = [
    { title: "Lo-fi beats", playing: true },
    { title: "Focus music", playing: 2, muted: true },
    { title: "Quiet page" },
  ];
  assert.deepEqual(rank("playing", items).map((i) => i.title), ["Lo-fi beats", "Focus music"]);
  assert.deepEqual(rank("muted", items).map((i) => i.title), ["Focus music"]);
});

test("the song a tab plays is found by its name and who it is by", () => {
  const items = [
    { title: "Kind of Blue – YouTube Music", playing: true, song: { title: "So What", artist: "Miles Davis" } },
    { title: "Late Night Mix – SoundCloud", paused: true, song: { title: "Teardrop", artist: "Massive Attack" } },
    { title: "Old mix", archived: true, song: { title: "So What", artist: "Miles Davis" } },
    { kind: "workspace", title: "Focus", playing: 1, song: { title: "So What", artist: "Miles Davis" } },
  ];
  assert.deepEqual(rank("miles", items).map((i) => i.title), ["Kind of Blue – YouTube Music"]);
  assert.deepEqual(rank("teardrop", items).map((i) => i.title), ["Late Night Mix – SoundCloud"]);
  assert.deepEqual(rank("paused", items).map((i) => i.title), ["Late Night Mix – SoundCloud"]);
});

test("what a tab plays, put together from its frames", async () => {
  const { combine } = await import("../extension/lib/media.js");
  const frame = (o) => ({ title: "", artist: "", session: "none", playing: false, paused: false, ...o });
  // The song from the frame that has one; playing if any frame plays.
  assert.deepEqual(combine([frame({ title: "So What", artist: "Miles Davis", session: "playing" }), frame({ playing: true })]), { title: "So What", artist: "Miles Davis", state: "playing" });
  assert.deepEqual(combine([frame({ paused: true }), frame({ playing: true })]).state, "playing");
  assert.deepEqual(combine([frame({ title: "Teardrop", session: "paused" })]), { title: "Teardrop", artist: "", state: "paused" });
  // No song, but a video waits half way through.
  assert.deepEqual(combine([frame({ paused: true })]), { title: "", artist: "", state: "paused" });
  // Nothing plays or waits: nothing to show.
  assert.equal(combine([frame({ title: "Left over" })]), null);
  assert.equal(combine([]), null);
});

test("a search engine from the address of a search", async () => {
  const { engineChoices, readPage, readOpenSearch, suggestKeyword } = await import("../extension/lib/engines.js");
  const first = (u) => engineChoices(u)[0]?.url;
  assert.equal(first("https://www.ebay.com/sch/i.html?_from=R40&_trksid=p2380057&_nkw=vintage+lamp&_sacat=0"), "https://www.ebay.com/sch/i.html?_nkw=%s");
  assert.equal(first("https://www.google.com/search?q=rust+traits&oq=rust+traits&sourceid=chrome&ie=UTF-8"), "https://www.google.com/search?q=%s");
  assert.equal(first("www.amazon.com/s?k=desk+lamp&crid=2X9&ref=nb_sb_noss"), "https://www.amazon.com/s?k=%s");
  assert.equal(first("https://www.google.com/maps/search/coffee+near+me/@40.7,-74,13z"), "https://www.google.com/maps/search/%s");
  assert.equal(first("https://unsplash.com/s/photos/mountain-lake"), "https://unsplash.com/s/photos/%s");
  assert.equal(first("https://example.com/find?term=%s"), "https://example.com/find?term=%s");
  const ebay = engineChoices("https://www.ebay.com/sch/i.html?_nkw=lamp&_sacat=0");
  assert.deepEqual(ebay.at(-1), { url: "https://www.ebay.com/sch/i.html?_nkw=%s&_sacat=0", query: "lamp", kept: true, sure: true }, "or with the rest kept");
  assert.deepEqual(engineChoices("news.ycombinator.com"), []);
  assert.deepEqual(engineChoices("just some words"), []);

  assert.equal(readPage("<title>vintage lamp | eBay</title>", "https://www.ebay.com/sch").name, "eBay");
  assert.equal(readPage(`<meta content="Etsy" property="og:site_name"><title>Mugs - Etsy UK</title>`, "https://www.etsy.com/").name, "Etsy");
  assert.equal(readPage("<title>Results &amp; more | Corner Shop</title>", "http://127.0.0.1:9/find").name, "Corner Shop");
  assert.equal(readPage("", "https://www.bandcamp.com/search").name, "Bandcamp");
  assert.equal(readPage(`<link rel="search" type="application/opensearchdescription+xml" href="/osd.xml" title="GitHub">`, "https://github.com/x").openSearch, "https://github.com/osd.xml");
  assert.deepEqual(readOpenSearch(`<ShortName>GitHub</ShortName><Url type="text/html" template="https://github.com/search?q={searchTerms}&amp;ref=opensearch&amp;l={language?}"/>`), { name: "GitHub", url: "https://github.com/search?q=%s" });

  const taken = ["g", "eb", "yt", "gh"];
  assert.deepEqual(["Brave Search", "eBay", "YouTube", "Etsy", "DuckDuckGo"].map((n) => suggestKeyword(n, taken)), ["bs", "eba", "yo", "et", "ddg"]);
});

test("a search engine's name, when the page won't say", async () => {
  const { readPage } = await import("../extension/lib/engines.js");
  const name = (title, url) => readPage(`<title>${title}</title>`, url).name;
  assert.equal(name("lamp at DuckDuckGo", "https://duckduckgo.com/?q=lamp"), "DuckDuckGo");
  assert.equal(readPage(`<meta name="apple-mobile-web-app-title" content="lamp">`, "https://duckduckgo.com/?q=lamp", "lamp").name, "Duckduckgo", "not the query");
  assert.equal(name("Just a moment...", "https://www.discogs.com/search/?q=x"), "Discogs");
  assert.equal(name("etsy.com", "https://www.etsy.com/search?q=x"), "Etsy");
  assert.equal(name("Internet Archive: Digital Library of Free &amp; Borrowable Texts, Movies, Music &amp; Wayback Machine", "https://archive.org/search?query=x"), "Internet Archive");
});

test("the open tabs, window by window", async () => {
  const { tabsByWindow } = await import("../extension/lib/model.js");
  const tab = (windowId, index, at = 0, more = {}) => ({ windowId, index, at, title: `${windowId}.${index}`, ...more });
  const tabs = [tab(2, 1, 50), tab(1, 2), tab(3, 0, 900), tab(1, 0), tab(2, 0, 10), tab(1, 1, 5), tab(4, 0, 999, { minimized: true }), tab(3, 1)];
  const titles = (groups) => groups.map((g) => g.tabs.map((t) => t.title));
  // The window you are in first, in its own order; then the one used last.
  assert.deepEqual(titles(tabsByWindow(tabs, 1, [3, 1, 2])), [["1.0", "1.1", "1.2"], ["3.0", "3.1"], ["2.0", "2.1"]]);
  assert.deepEqual(titles(tabsByWindow(tabs, 1, [2, 1, 3])), [["1.0", "1.1", "1.2"], ["2.0", "2.1"], ["3.0", "3.1"]]);
  // Not known: the one whose tab was looked at last.
  assert.deepEqual(tabsByWindow(tabs, 2).map((g) => g.windowId), [2, 3, 1]);
  // A window that is not on the screen is left out.
  assert.ok(!tabsByWindow(tabs, 1).some((g) => g.windowId === 4));
});

test("right-clicking a link: every workspace, as “Section » Name”, in alphabetical order", () => {
  const w = (id, name, more = {}) => ({ id, name, icon: "", ...more });
  const workspaces = {
    a: w("a", "Taxes", { icon: "🧾" }),
    b: w("b", "Garden"),
    c: w("c", "Old", { archived: true }),
    d: w("d", "Reading"),
    u: w("u", "Mossy Orchard", { unsaved: true }),
    v: w("v", "Gone Pond", { unsaved: true }),
    z: w("z", "Not in the layout"),
  };
  const layout = { sections: [{ id: "s1", name: "Money", workspaces: ["b", "a"] }, { id: "s2", name: "Home", workspaces: ["d", "c"] }] };
  assert.deepEqual(linkMenu(workspaces, layout, new Set(["a", "u"])), [
    { id: "d", title: "Home » Reading" },
    { id: "b", title: "Money » Garden" },
    { id: "a", title: "🧾 Money » Taxes" }, // the icon doesn't count for the order
    { id: "z", title: "Ungrouped » Not in the layout" },
    { id: "u", title: "Unsaved » Mossy Orchard" },
  ]);
  assert.deepEqual(linkMenu({}, layout, new Set()), []);
});

test("Close other tabs: all but the tab you are on, its split partner and pinned tabs", () => {
  const t = (id, more = {}) => ({ id, splitViewId: -1, ...more });
  const tabs = [t(1, { pinned: true }), t(2, { active: true, splitViewId: 7 }), t(3, { splitViewId: 7 }), t(4), t(5, { splitViewId: 9 })];
  assert.deepEqual(otherTabs(tabs).map((x) => x.id), [4, 5]);
  assert.deepEqual(otherTabs([t(1, { active: true }), t(2)]).map((x) => x.id), [2]);
});

test("Close duplicate tabs: one of each page stays, the one you are on if it is one", () => {
  const t = (id, url, windowId, index, more = {}) => ({ id, url, windowId, index, ...more });
  const tabs = [
    t(1, "https://a.com/", 1, 0),
    t(2, "https://a.com/#top", 1, 1, { active: true }), // the tab you are on
    t(3, "https://a.com/", 2, 0),
    t(4, "https://b.com/", 2, 1),
    t(5, "https://b.com/", 3, 0), // the window used last
    t(6, "https://c.com/", 1, 2, { pinned: true }),
    t(7, "https://c.com/", 1, 3),
    t(8, "https://d.com/", 2, 2, { pinned: true }),
    t(9, "https://d.com/", 2, 3, { pinned: true }), // pinned: never closed
    t(10, "https://e.com/", 2, 4),
  ];
  const ids = (list) => list.map((x) => x.id).sort((a, b) => a - b);
  assert.deepEqual(ids(duplicateTabs(tabs, 1, [3, 2, 1])), [1, 3, 4, 7]);
  // From another window: a tab you can see still stays; otherwise the one in your window.
  assert.deepEqual(ids(duplicateTabs(tabs, 2, [2])), [1, 3, 5, 7]);
  assert.deepEqual(duplicateTabs([t(1, "https://x.com/", 1, 0)], 1), []);
});

test("holiday dates: weekday rules, Easter, and New Year's Eve and Day on your own clock", () => {
  // [year, month, weekday, n] → day, checked against published calendars.
  for (const [rule, day] of [
    [[2026, 11, 4, 4], 26], // Thanksgiving
    [[2027, 11, 4, 4], 25],
    [[2026, 5, 1, -1], 25], // Memorial Day
    [[2027, 5, 1, -1], 31],
    [[2026, 2, 1, 3], 16], // Presidents' Day
    [[2026, 10, 1, 2], 12], // Columbus Day
    [[2026, 5, 0, 2], 10], // Mother's Day
    [[2026, 6, 0, 3], 21], // Father's Day
  ]) assert.equal(nthWeekday(...rule), day, rule.join("-"));
  for (const [year, month, day] of [[2024, 3, 31], [2025, 4, 20], [2026, 4, 5], [2027, 3, 28], [2038, 4, 25], [2100, 3, 28]]) assert.deepEqual(easter(year), { month, day }, String(year));

  assert.deepEqual(wallClock(new Date("2027-01-01T04:30:00Z"), "America/New_York"), { year: 2026, month: 12, day: 31, hour: 23, minute: 30, second: 0, weekday: 4 });
  const eve = newYear(new Date("2027-01-01T04:59:50Z"), "America/New_York");
  assert.equal(eve.part, "eve");
  assert.equal(eve.year, 2027);
  assert.equal(Math.round(eve.toMidnight), 10);
  const day = newYear(new Date("2027-01-01T05:00:30Z"), "America/New_York");
  assert.deepEqual([day.part, day.year, Math.round(day.sinceMidnight)], ["day", 2027, 30]);
  assert.equal(newYear(new Date("2027-01-01T04:59:50Z"), "Europe/London").part, "day", "it is already the new year in London");
  assert.equal(newYear(new Date("2026-12-30T12:00:00Z"), "America/New_York"), null);
  assert.equal(newYear(new Date("2027-01-02T05:00:00Z"), "America/New_York"), null);
});

test("holidays in Settings: off, by the calendar, one shown whatever the date, or a moment of one", () => {
  const tz = "America/New_York";
  const june = new Date("2026-06-10T13:00:00-04:00");
  const at = (choice, date = june) => {
    const s = holidayShift(choice, date, tz);
    return s && { page: new Date(date.getTime() + s.page), holiday: new Date(date.getTime() + s.page + s.holiday) };
  };
  assert.deepEqual(holidayChoice(undefined), { on: true, show: null }, "on unless turned off");
  assert.deepEqual(holidayChoice({ holidays: { on: false } }), { on: false, show: null });
  assert.equal(holidayShift({ on: false }, june, tz), null, "off");
  assert.equal(newYear(null, tz), null);
  assert.deepEqual(holidayShift({ on: true, show: null }, june, tz), { page: 0, holiday: 0 }, "by the calendar");
  assert.deepEqual(holidayShift({ on: true, show: "gone-holiday" }, june, tz), { page: 0, holiday: 0 }, "one no longer offered");

  // A holiday: the coming one, at the time it is now; the page's clock stays.
  const eve = at({ show: "new-years-eve" });
  assert.equal(eve.page.getTime(), june.getTime());
  assert.deepEqual(newYear(eve.holiday, tz), { part: "eve", year: 2027, toMidnight: 11 * 3600, hour: 13 });
  assert.deepEqual(newYear(at({ show: "new-years-day" }).holiday, tz), { part: "day", year: 2027, sinceMidnight: 13 * 3600, hour: 13 }, "next January, across the change of clocks");
  assert.equal(wallClock(at({ show: "new-years-eve" }, new Date("2027-01-05T10:00:00-05:00")).holiday, tz).year, 2027, "past it, the next one");
  assert.equal(newYear(at({ show: "new-years-eve" }, new Date("2026-12-31T08:00:00-05:00")).holiday, tz).toMidnight, 16 * 3600, "on the day, the day");

  // A moment: the whole page goes there, and runs on through midnight.
  const countdown = at({ show: "new-years-eve@23:59:45" });
  assert.equal(countdown.page.getTime(), countdown.holiday.getTime());
  assert.deepEqual(newYear(countdown.page, tz), { part: "eve", year: 2027, toMidnight: 15, hour: 23 });
  assert.equal(newYear(new Date(countdown.page.getTime() + 20_000), tz).part, "day");

  const offered = holidayChoices();
  assert.deepEqual(offered.map((c) => c.value), [
    "new-years-eve", "new-years-eve@23:59:45", "new-years-day", "groundhog-day", "groundhog-day@forecast", "valentines-day", "valentines-day@noon",
    "presidents-day", "presidents-day@noon",
    "lunar-new-years-eve", "lunar-new-years-eve@midnight", "lunar-new-year", "lunar-new-year@parade", "lantern-festival", "lantern-festival@dusk",
    "st-patricks-day", "st-patricks-day@dance", "april-fools-day", "april-fools-day@visitors",
    "easter", "easter@rabbit", "easter@roll", "mothers-day", "mothers-day@portrait",
    "memorial-day", "memorial-day@noon", "memorial-day@remembrance", "fathers-day", "fathers-day@cookout",
    "independence-day", "independence-day@fireworks", "independence-day@finale",
    "columbus-day", "columbus-day@voyage", "halloween", "halloween@treats", "halloween@scare",
    "veterans-day", "veterans-day@eleven", "veterans-day@campfire",
    "thanksgiving", "thanksgiving@chase", "thanksgiving@dinner", "thanksgiving@leftovers",
    "hanukkah", "hanukkah@first", "hanukkah@fifth", "hanukkah@eighth",
    "christmas-tree", "christmas-tree@lights", "christmas-eve", "christmas-eve@lists", "christmas-eve@sleigh", "christmas-eve@midnight", "christmas-day", "christmas-day@presents",
  ]);
  assert.deepEqual(offered.map((c) => c.name).slice(3, 5), ["Groundhog Day", "Groundhog Day: the forecast"]);
  // Each says what to expect, in Settings.
  for (const c of offered) assert.match(c.about || "", /^[A-Z].{30,}\.$/, `${c.value} described`);
});

test("Valentine's Day: all of February 14th, the noon moment, and who has the barn when Lunar New Year is on too", () => {
  const at = (iso, tz = "America/Chicago") => valentinesDay(new Date(iso), tz);
  assert.equal(at("2027-02-13T23:59:59-06:00"), null);
  assert.deepEqual({ ...at("2027-02-14T00:00:00-06:00"), seconds: 0 }, { year: 2027, hour: 0, seconds: 0 });
  assert.equal(at("2027-02-14T12:30:00-06:00").seconds, VALENTINE_NOON + 1800);
  assert.equal(at("2027-02-15T00:00:00-06:00"), null);
  // By the page's own clock: 1 am on the 14th in Tokyo is still the 13th in Chicago.
  assert.ok(at("2027-02-13T16:00:00Z", "Asia/Tokyo"));
  assert.equal(at("2027-02-13T16:00:00Z"), null);
  assert.equal(at("2027-02-14T16:00:00Z", "Asia/Tokyo"), null);
  assert.equal(valentinesDay(null, "UTC"), null, "holidays off");

  // The moment: ten seconds to noon.
  const shift = holidayShift({ on: true, show: "valentines-day@noon" }, new Date("2026-06-10T15:00:00Z"), "America/Chicago");
  const page = new Date(Date.parse("2026-06-10T15:00:00Z") + shift.page);
  assert.equal(page.toISOString(), "2027-02-14T17:59:50.000Z");

  // 2027: Lunar New Year is on February 6th, so the 14th is its 9th day (the Eve is 0): the barn is Valentine's.
  const lny = lunarNewYear(new Date("2027-02-14T12:00:00+08:00"), "Asia/Shanghai");
  assert.equal(lny.day, 9);
  assert.equal(lunarMainDay(lny), false);
  assert.equal(lunarMainDay(lunarNewYear(new Date("2027-02-06T12:00:00+08:00"), "Asia/Shanghai")), true, "New Year's Day is its own");
  assert.equal(lunarMainDay(null), false);
});

test("Presidents' Day: the third Monday in February, the unveiling at noon, and whose faces go on the mountain", () => {
  const tz = "America/Denver";
  const at = (iso, zone = tz) => presidentsDay(new Date(iso), zone);
  // The third Monday: as early as the 15th, as late as the 21st.
  for (const [year, day] of [[2027, 15], [2028, 21], [2029, 19], [2030, 18], [2031, 17], [2032, 16], [2033, 21]]) {
    assert.ok(at(`${year}-02-${day}T12:00:00-07:00`), `${year}-02-${day}`);
    assert.equal(at(`${year}-02-${day - 1}T12:00:00-07:00`), null);
    assert.equal(at(`${year}-02-${day + 1}T12:00:00-07:00`), null);
  }
  assert.equal(at("2027-02-15T12:00:30-07:00").seconds, UNVEIL_NOON + 30);
  assert.equal(presidentsDay(null, tz), null, "holidays off");

  const shift = holidayShift({ on: true, show: "presidents-day@noon" }, new Date("2026-06-10T15:00:00Z"), tz);
  assert.equal(new Date(Date.parse("2026-06-10T15:00:00Z") + shift.page).toISOString(), "2027-02-15T18:59:30.000Z");

  // The faces: the kinds there are most of, the rest made up in the year's order.
  const species = ["sheep", "cow", "bull", "horse", "dog", "pig", "goat"];
  const year = rushmoreFaces([], 2027, species);
  assert.equal(year.length, 4);
  assert.equal(new Set(year).size, 4);
  assert.deepEqual(rushmoreFaces([], 2027, species), year, "the same all year");
  assert.notDeepEqual([2028, 2029, 2030].map((y) => rushmoreFaces([], y, species).join()), [year.join(), year.join(), year.join()], "not the same every year");
  const farm = rushmoreFaces(["pig", "pig", "pig", "goat", "goat", "dog", "cow", "cow", "cow", "cow"], 2027, species);
  assert.deepEqual(farm.slice(0, 2), ["cow", "pig"], "most first");
  assert.deepEqual(farm.slice(2).sort(), ["dog", "goat"]);
  assert.ok(rushmoreFaces(["pig"], 2027, species).includes("pig"));
  assert.ok(rushmoreFaces(["llama", "pig"], 2027, species).every((k) => species.includes(k)), "only kinds it can carve");

  // 2027: the 15th is the 10th day of Lunar New Year, so the barn is Presidents' Day's.
  const lny = lunarNewYear(new Date("2027-02-15T12:00:00+08:00"), "Asia/Shanghai");
  assert.equal(lny.day, 10);
  assert.equal(lunarMainDay(lny), false);
});

test("St. Patrick's Day: all of March 17th, the dance at 3:17, and a four-leaf clover in a new place every year", () => {
  const tz = "America/Denver";
  const at = (iso, zone = tz) => patricksDay(new Date(iso), zone);
  assert.equal(at("2027-03-16T23:59:59-06:00"), null);
  assert.deepEqual(at("2027-03-17T00:00:00-06:00"), { year: 2027, hour: 0, seconds: 0 });
  assert.equal(at("2027-03-17T15:17:00-06:00").seconds, JIG_AT);
  assert.equal(at("2027-03-18T00:00:00-06:00"), null);
  assert.ok(at("2027-03-16T16:00:00Z", "Asia/Tokyo"), "by the page's own clock");
  assert.equal(patricksDay(null, tz), null, "holidays off");

  // The moment: half a minute before they dance.
  const june = new Date("2026-06-10T15:00:00Z");
  const page = new Date(june.getTime() + holidayShift({ on: true, show: "st-patricks-day@dance" }, june, tz).page);
  assert.equal(patricksDay(page, tz).seconds, JIG_AT - 30);

  const years = Array.from({ length: 99 }, (_, i) => 2027 + i);
  for (const year of years) {
    const { x } = fourLeaf(year);
    assert.ok(x >= 0.1 && x <= 0.84, `${year}: clear of the mushrooms and the scarecrow`);
    assert.deepEqual(fourLeaf(year), fourLeaf(year), "where it was all day");
    assert.ok(Math.abs(x - fourLeaf(year + 1).x) > 0.004 || fourLeaf(year).low !== fourLeaf(year + 1).low, `${year}: somewhere else the next`);
    // Nothing else is on that day, so it shares the farm with nobody.
    const noon = new Date(`${year}-03-17T18:00:00Z`);
    if (year <= LUNAR_TO) assert.equal(lunarNewYear(noon, tz), null);
    assert.ok(easter(year).month === 4 || easter(year).day > 18, `${year}: before Easter Saturday`);
  }
});

test("April Fools' Day: all of April 1st, voices swapped and five things wrong, others every year", () => {
  const tz = "America/Denver";
  const at = (iso, zone = tz) => foolsDay(new Date(iso), zone);
  assert.equal(at("2027-03-31T23:59:59-06:00"), null);
  assert.deepEqual(at("2027-04-01T00:00:00-06:00"), { year: 2027, hour: 0, seconds: 0 });
  assert.equal(at("2027-04-01T16:01:00-06:00").seconds, VISIT_AT);
  assert.equal(at("2027-04-02T00:00:00-06:00"), null);
  assert.equal(foolsDay(null, tz), null, "holidays off");

  // The moment: a few seconds before they come.
  const june = new Date("2026-06-10T15:00:00Z");
  const page = new Date(june.getTime() + holidayShift({ on: true, show: "april-fools-day@visitors" }, june, tz).page);
  assert.equal(foolsDay(page, tz).seconds, VISIT_AT - 8);

  const kinds = ["sheep", "cow", "bull", "horse", "dog", "pig", "goat"];
  for (let year = 2027; year < 2126; year++) {
    const swap = swappedSounds(year, kinds);
    assert.deepEqual(Object.keys(swap), kinds);
    assert.deepEqual(Object.values(swap).sort(), [...kinds].sort(), "every voice is used once");
    assert.ok(kinds.every((k) => swap[k] !== k), `${year}: nobody has its own`);
    assert.deepEqual(swap, swappedSounds(year, kinds), "the same all day");
    assert.notDeepEqual(swap, swappedSounds(year + 1, kinds), `${year}: others the next`);

    const five = wrongThings(year);
    assert.equal(new Set(five).size, 5);
    assert.ok(five.every((k) => WRONG_THINGS.includes(k)));
    assert.ok(!(five.includes("duck") && five.includes("fin")), `${year}: one thing in the pond`);
    assert.notDeepEqual([...five].sort(), wrongThings(year + 1).sort(), `${year}: others the next`);
    // What the cards hide gives its turn to something else.
    const seen = wrongThings(year, ["duck", "fin", "lollies"]);
    assert.equal(seen.length, 5);
    assert.ok(!seen.some((k) => ["duck", "fin", "lollies"].includes(k)));
  }
  assert.deepEqual(wrongThings(2027).sort(), ["carrots", "doughnut", "duck", "scarecrow", "shades"]);
  assert.equal(wrongThings(2027, WRONG_THINGS.filter((k) => k !== "shades")).length, 1, "or there are fewer");
});

test("Easter: the rabbit on the Saturday evening, a dozen eggs in other places every year, and an egg roll at the date's own time", () => {
  const tz = "America/Denver";
  const at = (iso, zone = tz) => easterDay(new Date(iso), zone);
  assert.equal(at("2027-03-26T23:59:59-06:00"), null);
  assert.equal(at("2027-03-27T00:00:00-06:00").part, "eve");
  assert.deepEqual(at("2027-03-28T15:28:00-06:00"), { part: "day", year: 2027, month: 3, day: 28, hour: 15, seconds: rollAt(2027) });
  assert.equal(at("2027-03-29T00:00:00-06:00"), null);
  assert.equal(at("2029-03-31T12:00:00-06:00").part, "eve", "the day before, in another month");
  assert.equal(at("2029-04-01T12:00:00-06:00").part, "day");
  assert.equal(easterDay(null, tz), null, "holidays off");

  // The rabbit comes as the sun gets low, wherever you are.
  for (const zone of ["America/Denver", "Europe/London", "Australia/Sydney", "Europe/Helsinki"]) {
    const comes = easterDay(new Date(rabbitComes(2027, zone)), zone);
    assert.equal(comes.part, "eve", zone);
    assert.ok(comes.hour >= 16 && comes.hour < 21, `${zone}: ${comes.hour}`);
  }

  // The moments: the Saturday, just before it comes, and the Sunday, before the race.
  const june = new Date("2026-06-10T15:00:00Z");
  const page = (show) => new Date(june.getTime() + holidayShift({ on: true, show }, june, tz).page);
  assert.equal(page("easter@rabbit").getTime(), rabbitComes(2027, tz) - 8000);
  assert.deepEqual([easterDay(page("easter@roll"), tz).part, easterDay(page("easter@roll"), tz).seconds], ["day", rollAt(2027) - 30]);

  const kinds = ["sheep", "cow", "bull", "horse", "dog", "pig", "goat"];
  for (let year = 2027; year < 2126; year++) {
    const { month, day } = easter(year);
    assert.equal(rollAt(year), month === 4 && day === 1 ? 12 * 3600 : (12 + month) * 3600 + day * 60, `${year}: clear of the visitors`);

    const dozen = eggPlaces(year);
    assert.equal(new Set(dozen).size, 12);
    assert.ok(dozen.every((k) => EGG_PLACES.includes(k)));
    assert.notDeepEqual([...dozen].sort(), eggPlaces(year + 1).sort(), `${year}: others the next`);
    // What there is no seeing gives its turn to somewhere else.
    const seen = eggPlaces(year, ["roof", "tree", "pond"]);
    assert.equal(seen.length, 12);
    assert.ok(!seen.some((k) => ["roof", "tree", "pond"].includes(k)));

    const winner = rollWinner(kinds, year, kinds);
    assert.notEqual(winner, rollWinner(kinds, year + 1, kinds), `${year}: another the next`);
    assert.ok(["cow", "dog"].includes(rollWinner(["dog", "cow"], year, kinds)), "one that is there");
  }
  assert.equal(eggPlaces(2027, EGG_PLACES.slice(3)).length, 3, "or there are fewer");
  assert.equal(rollWinner([], 2027, kinds), null);
});

test("Mother's Day: all of the second Sunday of May, with the portrait at the date's own time", () => {
  const tz = "America/Denver";
  const at = (iso, zone = tz) => mothersDay(new Date(iso), zone);
  assert.equal(at("2027-05-08T23:59:59-06:00"), null);
  assert.deepEqual(at("2027-05-09T00:00:00-06:00"), { year: 2027, month: 5, day: 9, hour: 0, seconds: 0 });
  assert.equal(at("2027-05-09T23:59:59-06:00").hour, 23);
  assert.equal(at("2027-05-10T00:00:00-06:00"), null);
  assert.equal(at("2027-05-02T12:00:00-06:00"), null, "not the first Sunday");
  assert.equal(at("2027-05-09T23:00:00-06:00", "Europe/London"), null, "over by then in London");
  assert.equal(mothersDay(null, tz), null, "holidays off");

  // 5:09 pm on May 9th.
  assert.equal(at("2027-05-09T17:09:00-06:00").seconds, portraitAt(2027));
  for (let year = 2026; year < 2060; year++) {
    const day = (portraitAt(year) - 17 * 3600) / 60;
    assert.ok(day >= 8 && day <= 14, String(year));
    assert.equal(new Date(Date.UTC(year, 4, day)).getUTCDay(), 0, `${year}: a Sunday`);
  }
  const june = new Date("2026-06-10T15:00:00Z");
  const page = new Date(june.getTime() + holidayShift({ on: true, show: "mothers-day@portrait" }, june, tz).page);
  assert.equal(mothersDay(page, tz).seconds, portraitAt(2027) - 30);
});

test("Memorial Day: all of the last Monday of May; the flag is out from sunrise to sunset, at half-staff until noon", () => {
  const tz = "America/New_York";
  const at = (iso, zone = tz) => memorialDay(new Date(iso), zone);
  assert.equal(at("2027-05-30T23:59:59-04:00"), null);
  assert.deepEqual(at("2027-05-31T00:00:00-04:00"), { year: 2027, month: 5, day: 31, hour: 0, seconds: 0 });
  assert.equal(at("2027-05-31T23:59:59-04:00").hour, 23);
  assert.equal(at("2027-06-01T00:00:00-04:00"), null);
  assert.equal(at("2026-05-18T12:00:00-04:00"), null, "not the last Monday but one");
  assert.equal(memorialDay(null, tz), null, "holidays off");

  // New York, May 31: sunrise 5:27, sunset 20:20 by the almanac.
  const hours = flagHours(2027, tz);
  assert.ok(Math.abs(hours.up - (5 * 3600 + 27 * 60)) < 5 * 60, `up at ${hours.up / 3600}`);
  assert.ok(Math.abs(hours.down - (20 * 3600 + 20 * 60)) < 5 * 60, `down at ${hours.down / 3600}`);
  // Where the sun doesn't set, from six to nine; and everywhere it is out by noon and at three.
  assert.deepEqual(flagHours(2027, "Arctic/Longyearbyen", { lat: 78.2, lon: 15.6 }), { up: 6 * 3600, down: 21 * 3600 });
  for (const zone of ["America/Los_Angeles", "America/Anchorage", "Pacific/Honolulu", "Europe/London", "Australia/Sydney", "Asia/Tokyo"]) {
    const { up, down } = flagHours(2027, zone);
    assert.ok(up + 60 < MEMORIAL_NOON && down > REMEMBRANCE_AT + 120, zone);
  }

  assert.equal(flagAt(hours.up - 1, hours), null, "in at night");
  assert.deepEqual(flagAt(hours.up + 3, hours), { height: 0.5, from: 0, to: 1, since: 3, lasts: 6 }, "to the top first");
  assert.deepEqual(flagAt(hours.up + 7, hours), { height: 1 });
  assert.equal(flagAt(hours.up + 13, hours).to, 0.5, "then down to half");
  assert.deepEqual(flagAt(hours.up + 60, hours), { height: 0.5 });
  assert.deepEqual(flagAt(MEMORIAL_NOON - 1, hours), { height: 0.5 });
  assert.equal(flagAt(MEMORIAL_NOON + 10, hours).height, 0.75, "slowly up at noon");
  assert.deepEqual(flagAt(REMEMBRANCE_AT, hours), { height: 1 });
  assert.equal(flagAt(hours.down + 10, hours).height, 0.5);
  assert.equal(flagAt(hours.down + 21, hours), null, "taken in at sunset");

  const june = new Date("2026-06-10T15:00:00Z");
  const jump = (show) => memorialDay(new Date(june.getTime() + holidayShift({ on: true, show }, june, tz).page), tz).seconds;
  assert.equal(jump("memorial-day@noon"), MEMORIAL_NOON - 30);
  assert.equal(jump("memorial-day@remembrance"), REMEMBRANCE_AT - 30);
});

test("Father's Day: all of the third Sunday of June, and the cookout at the time that reads like the date", () => {
  const tz = "America/New_York";
  const at = (iso, zone = tz) => fathersDay(new Date(iso), zone);
  assert.equal(at("2027-06-19T23:59:59-04:00"), null);
  assert.deepEqual(at("2027-06-20T00:00:00-04:00"), { year: 2027, month: 6, day: 20, hour: 0, seconds: 0 });
  assert.equal(at("2027-06-20T23:59:59-04:00").hour, 23);
  assert.equal(at("2027-06-21T00:00:00-04:00"), null);
  assert.equal(at("2026-06-21T12:00:00-04:00").day, 21);
  assert.equal(at("2026-06-14T12:00:00-04:00"), null, "not the second Sunday");
  // By the page's own clock: Sunday morning in Tokyo is still Saturday in New York.
  assert.ok(at("2027-06-19T23:00:00Z", "Asia/Tokyo"));
  assert.equal(at("2027-06-19T23:00:00Z"), null);
  assert.equal(fathersDay(null, tz), null, "holidays off");

  assert.equal(cookoutAt(2027), 18 * 3600 + 20 * 60);
  assert.equal(cookoutAt(2026), 18 * 3600 + 21 * 60);
  for (const now of ["2025-07-10T15:00:00Z", "2026-07-10T15:00:00Z"]) {
    const page = new Date(Date.parse(now) + holidayShift({ on: true, show: "fathers-day@cookout" }, new Date(now), tz).page);
    const p = fathersDay(page, tz);
    assert.equal(p.seconds, cookoutAt(p.year) - 30);
  }
});

test("Independence Day: July 4th, dressed for it from the 1st, and the fireworks once it is dark", () => {
  const tz = "America/New_York";
  const at = (iso, zone = tz) => independenceDay(new Date(iso), zone);
  assert.equal(at("2027-06-30T23:59:59-04:00"), null);
  assert.equal(at("2027-07-01T00:00:00-04:00").part, "lead");
  assert.equal(at("2027-07-03T23:59:59-04:00").part, "lead");
  assert.deepEqual(at("2027-07-04T00:00:00-04:00"), { year: 2027, month: 7, day: 4, part: "day", hour: 0, seconds: 0 });
  assert.equal(at("2027-07-04T23:59:59-04:00").part, "day");
  assert.equal(at("2027-07-05T00:00:00-04:00"), null);
  assert.equal(at("2027-07-03T23:00:00Z", "Asia/Tokyo").part, "day", "by the page's own clock");
  assert.equal(independenceDay(null, tz), null, "holidays off");

  // The sun is 6° down then, wherever you are, unless it doesn't get that dark.
  const around = (hour, h, m) => assert.ok(Math.abs(hour / 3600 - (h + m / 60)) < 0.1, `${hour / 3600}`);
  around(showAt(2027, tz, { lat: 40.71, lon: -74.01 }), 21, 4);
  around(showAt(2027, "America/Los_Angeles", { lat: 34.05, lon: -118.24 }), 20, 38);
  around(showAt(2027, "Pacific/Honolulu", { lat: 21.31, lon: -157.86 }), 19, 43);
  assert.equal(showAt(2027, "America/Anchorage", { lat: 61.22, lon: -149.9 }), 22.5 * 3600);

  const june = new Date("2026-06-10T15:00:00Z");
  const jump = (show) => independenceDay(new Date(june.getTime() + holidayShift({ on: true, show }, june, tz).page), tz);
  const start = showAt(2026, tz);
  assert.ok(Math.abs(jump("independence-day@fireworks").seconds - (start - 30)) < 1.01);
  assert.ok(Math.abs(jump("independence-day@finale").seconds - (start + FINALE - 12)) < 1.01);
});

test("Columbus Day: all of the second Monday of October, and the voyage at 10:12", () => {
  const tz = "America/New_York";
  const at = (iso, zone = tz) => columbusDay(new Date(iso), zone);
  assert.equal(at("2027-10-10T23:59:59-04:00"), null);
  assert.deepEqual(at("2027-10-11T00:00:00-04:00"), { year: 2027, month: 10, day: 11, hour: 0, seconds: 0 });
  assert.equal(at("2027-10-11T10:12:30-04:00").seconds, VOYAGE_AT + 30);
  assert.equal(at("2027-10-12T00:00:00-04:00"), null);
  for (const [year, day] of [[2026, 12], [2028, 9], [2029, 8], [2032, 11]]) assert.equal(at(`${year}-10-${String(day).padStart(2, "0")}T12:00:00-04:00`)?.day, day, `${year}`);
  assert.equal(at("2027-10-10T20:00:00Z", "Asia/Tokyo").day, 11, "by the page's own clock");
  assert.equal(columbusDay(null, tz), null, "holidays off");

  const june = new Date("2026-06-10T15:00:00Z");
  const jump = columbusDay(new Date(june.getTime() + holidayShift({ on: true, show: "columbus-day@voyage" }, june, tz).page), tz);
  assert.ok(Math.abs(jump.seconds - (VOYAGE_AT - 25)) < 1.01);
});

test("Halloween: pumpkins from October 24th, the day itself, out at dusk and a scare at 10:31", () => {
  const tz = "America/New_York";
  const at = (iso, zone = tz) => halloween(new Date(iso), zone);
  assert.equal(at("2027-10-23T23:59:59-04:00"), null);
  assert.deepEqual(at("2027-10-24T00:00:00-04:00"), { year: 2027, month: 10, day: 24, part: "lead", hour: 0, seconds: 0 });
  assert.equal(at("2027-10-30T23:59:59-04:00").part, "lead");
  assert.equal(at("2027-10-31T00:00:00-04:00").part, "day");
  assert.equal(at("2027-10-31T22:31:05-04:00").seconds, SCARE_AT + 5);
  assert.equal(at("2027-11-01T00:00:00-04:00"), null);
  assert.equal(at("2027-10-30T20:00:00Z", "Asia/Tokyo").part, "day", "by the page's own clock");
  assert.equal(halloween(null, tz), null, "holidays off");

  // Dusk, by the clock on the wall; also where it was put back that very night.
  const clock = (zone, year = 2027) => {
    const s = treatsAt(year, zone);
    return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}`;
  };
  assert.equal(clock(tz), "18:12");
  assert.equal(clock("America/Chicago"), "18:04");
  const [berlin27, berlin28] = [treatsAt(2027, "Europe/Berlin"), treatsAt(2028, "Europe/Berlin")]; // the 31st, and the 29th
  assert.ok(Math.abs(berlin27 - berlin28) <= 180, `${berlin27} and ${berlin28}`);
  for (const zone of ["Europe/Oslo", "Asia/Singapore", "Australia/Sydney", "America/Anchorage"]) assert.ok(treatsAt(2027, zone) >= 16 * 3600 && treatsAt(2027, zone) <= 20 * 3600, zone);

  const june = new Date("2026-06-10T15:00:00Z");
  const jump = (show, by = "page") => halloween(new Date(june.getTime() + holidayShift({ on: true, show }, june, tz)[by]), tz);
  assert.equal(jump("halloween", "holiday").part, "day");
  assert.ok(Math.abs(jump("halloween@treats").seconds - (treatsAt(jump("halloween", "holiday").year, tz) - 14)) < 1.01);
  assert.ok(Math.abs(jump("halloween@scare").seconds - (SCARE_AT - 10)) < 1.01);
});

test("Veterans Day: all of November 11th, the flag from sunrise to sunset, eleven o'clock and a campfire", () => {
  const tz = "America/New_York";
  const at = (iso, zone = tz) => veteransDay(new Date(iso), zone);
  assert.equal(at("2027-11-10T23:59:59-05:00"), null);
  assert.deepEqual(at("2027-11-11T00:00:00-05:00"), { year: 2027, month: 11, day: 11, hour: 0, seconds: 0 });
  assert.equal(at("2027-11-11T11:00:05-05:00").seconds, ELEVEN_AT + 5);
  assert.equal(at("2027-11-12T00:00:00-05:00"), null);
  assert.equal(at("2027-11-10T20:00:00Z", "Asia/Tokyo").day, 11, "by the page's own clock");
  assert.equal(veteransDay(null, tz), null, "holidays off");

  // The flag: up at sunrise, down at sunset, and never halfway in between.
  const hours = veteransHours(2027, tz);
  assert.ok(Math.abs(hours.up - (6 * 3600 + 39 * 60)) < 6 * 60 && Math.abs(hours.down - (16 * 3600 + 42 * 60)) < 6 * 60, JSON.stringify(hours));
  const flag = (seconds) => flagAt(seconds, hours, veteransMoves(hours));
  assert.equal(flag(hours.up - 1), null);
  assert.ok(flag(hours.up + 1).lasts);
  assert.equal(flag(12 * 3600).height, 1);
  assert.equal(flag(hours.down + RETREAT_SECONDS + 1), null);
  const pole = veteransHours(2027, tz, { lat: 78.2, lon: 15.6 }); // no sun there at all in November
  assert.deepEqual(pole, { up: 8 * 3600, down: 17 * 3600 });

  // The fire once it is getting dark, and at least an hour and a quarter of it.
  for (const zone of [tz, "Europe/Paris", "Asia/Singapore", "Australia/Sydney", "America/Anchorage"]) {
    const { down } = veteransHours(2027, zone);
    const fire = campfire(2027, zone);
    assert.ok(fire.at > down && fire.at < down + 3600, `${zone}: ${down}, ${fire.at}`);
    assert.ok(fire.over >= 22 * 3600 && fire.over - fire.at >= 75 * 60, zone);
  }

  const june = new Date("2026-06-10T15:00:00Z");
  const jump = (show, by = "page") => veteransDay(new Date(june.getTime() + holidayShift({ on: true, show }, june, tz)[by]), tz);
  assert.equal(jump("veterans-day", "holiday").day, 11);
  assert.ok(Math.abs(jump("veterans-day@eleven").seconds - (ELEVEN_AT - 22)) < 1.01);
  assert.ok(Math.abs(jump("veterans-day@campfire").seconds - (campfire(jump("veterans-day", "holiday").year, tz).at - 14)) < 1.01);
});

test("Thanksgiving: the fourth Thursday of November, that week, dinner at four and the day after", () => {
  const tz = "America/New_York";
  const at = (iso, zone = tz) => thanksgiving(new Date(iso), zone);
  const part = (day, time = "12:00:00") => at(`2027-11-${day}T${time}-05:00`)?.part ?? null;
  assert.deepEqual(["21", "22", "24", "25", "26", "27", "28", "29"].map((day) => part(day)), [null, "week", "week", "day", "after", "week", "week", null]);
  assert.deepEqual([part("21", "23:59:59"), part("24", "23:59:59"), part("25", "00:00:00"), part("25", "23:59:59"), part("26", "00:00:00")], [null, "week", "day", "day", "after"]);
  assert.deepEqual(at("2027-11-25T16:00:05-05:00"), { year: 2027, month: 11, day: 25, part: "day", hour: 16, seconds: DINNER_AT + 5 });
  assert.equal(at("2028-11-23T12:00:00-05:00").part, "day");
  assert.equal(at("2029-11-22T12:00:00-05:00").part, "day", "the earliest there is");
  assert.equal(at("2029-11-29T12:00:00-05:00"), null, "a fifth Thursday");
  assert.equal(at("2028-12-01T12:00:00-05:00"), null);
  assert.equal(at("2027-11-24T16:00:00Z", "Asia/Tokyo").part, "day", "by the page's own clock");
  assert.equal(thanksgiving(null, tz), null, "holidays off");

  // He runs after it once an hour, and has given up before dinner.
  assert.equal(CHASES.length, 8);
  assert.ok(CHASES.every((s, i) => s % 3600 === 1800 && (!i || s === CHASES[i - 1] + 3600)));
  assert.ok(CHASES.at(-1) < DINNER_AT - 600);

  // Nobody nods off before it is dark, nor in the first twenty minutes.
  for (const zone of [tz, "Europe/Paris", "Asia/Singapore", "Australia/Sydney", "America/Anchorage"]) {
    const hours = dinnerHours(2027, zone);
    assert.equal(hours.at, DINNER_AT);
    assert.ok(hours.dark >= DINNER_AT + 20 * 60 && hours.dark <= 22 * 3600, `${zone}: ${hours.dark}`);
    assert.ok(hours.over >= 21 * 3600 && hours.over - hours.dark >= 75 * 60 && hours.over < 24 * 3600, `${zone}: ${hours.over}`);
  }
  assert.equal(dinnerHours(2027, tz, { lat: 78.2, lon: 15.6 }).dark, DINNER_AT + 20 * 60, "no sun at all there");

  const june = new Date("2026-06-10T15:00:00Z");
  const jump = (show, by = "page") => thanksgiving(new Date(june.getTime() + holidayShift({ on: true, show }, june, tz)[by]), tz);
  assert.deepEqual([jump("thanksgiving", "holiday").day, jump("thanksgiving", "holiday").part], [26, "day"]);
  assert.ok(Math.abs(jump("thanksgiving@chase").seconds - (CHASES[6] - 8)) < 1.01);
  assert.ok(Math.abs(jump("thanksgiving@dinner").seconds - (DINNER_AT - 28)) < 1.01);
  assert.deepEqual([jump("thanksgiving@leftovers").part, jump("thanksgiving@leftovers").hour], ["after", 10]);
});

test("Hanukkah: eight nights from the 25th of Kislev, lit at sunset, before it on a Friday and after dark on a Saturday", () => {
  const tz = "America/New_York";
  // The 24th of Kislev, by the browser's own Hebrew calendar.
  const hebrew = new Intl.DateTimeFormat("en-u-ca-hebrew", { month: "long", day: "numeric", timeZone: "UTC" });
  for (let year = 2000; year < 2150; year++) {
    const [month, day] = hanukkahDate(year);
    assert.equal(hebrew.format(new Date(Date.UTC(year, month - 1, day))), "24 Kislev", `${year}`);
  }
  assert.deepEqual([2026, 2027, 2028, 2032].map(hanukkahDate), [[12, 4], [12, 24], [12, 12], [11, 27]]);

  const at = (iso, zone = tz) => hanukkah(new Date(iso), zone);
  assert.equal(at("2027-12-23T23:59:59-05:00"), null);
  assert.deepEqual(at("2027-12-24T00:00:00-05:00"), { year: 2027, day: 0, night: 1, weekday: 5, hour: 0, seconds: 0 });
  assert.deepEqual([at("2027-12-31T20:00:00-05:00").day, at("2027-12-31T20:00:00-05:00").night], [7, 8]);
  assert.deepEqual([at("2028-01-01T12:00:00-05:00").year, at("2028-01-01T12:00:00-05:00").day, at("2028-01-01T12:00:00-05:00").night], [2027, 8, null], "on into January");
  assert.equal(at("2028-01-01T17:00:00-05:00"), null, "until sunset");
  assert.equal(at("2027-12-23T16:00:00Z", "Asia/Tokyo").day, 0, "by the page's own clock");
  assert.equal(hanukkah(null, tz), null, "holidays off");

  // 2027's first night is a Friday.
  const nights = [1, 2, 3, 4, 5, 6, 7, 8].map((night) => lightingAt(2027, night, tz) / 60);
  const [friday, saturday, sunday] = nights;
  assert.ok(sunday > 16 * 60 + 25 && sunday < 16 * 60 + 45, `${sunday}`);
  assert.ok(sunday - friday > 17 && sunday - friday < 21, `${friday}`);
  assert.ok(saturday - sunday >= 30 && saturday - sunday < 75, `${saturday}`);
  for (let i = 3; i < 7; i++) assert.ok(nights[i] >= nights[i - 1] && nights[i] - nights[i - 1] < 1.5, "a little later every day");
  assert.ok(nights[7] < nights[6] - 15, "a Friday again");
  assert.equal(lightingAt(2027, 3, tz, { lat: 78.2, lon: 15.6 }), 16.5 * 3600, "no sun at all there");

  assert.deepEqual(dreidelLetters(tz), ["nun", "gimel", "hei", "shin"]);
  assert.deepEqual(dreidelLetters("Asia/Jerusalem"), ["nun", "gimel", "hei", "pei"], "a great miracle happened here");
  const turn = (letter, pot, coins) => Object.values(dreidelTurn(letter, { pot, coins }));
  assert.deepEqual([turn("nun", 5, 3), turn("gimel", 5, 3), turn("hei", 5, 3), turn("shin", 5, 3), turn("pei", 5, 3), turn("shin", 5, 0)], [[5, 3], [0, 8], [2, 6], [6, 2], [6, 2], [5, 0]]);

  const june = new Date("2026-06-10T15:00:00Z");
  for (const [show, night] of [["first", 1], ["fifth", 5], ["eighth", 8]]) {
    const p = hanukkah(new Date(june.getTime() + holidayShift({ on: true, show: `hanukkah@${show}` }, june, tz).page), tz);
    assert.equal(p.night, night);
    assert.ok(Math.abs(p.seconds - (lightingAt(2026, night, tz) - 8)) < 1.01, `${show}: ${p.seconds}`);
  }
});

test("Christmas: December up to the 25th, lights at dusk, and a sleigh once it is dark", () => {
  const tz = "America/New_York";
  const at = (iso, zone = tz) => christmas(new Date(iso), zone);
  assert.equal(at("2026-11-30T23:59:59-05:00"), null);
  assert.deepEqual(at("2026-12-01T00:00:00-05:00"), { year: 2026, day: 1, part: "advent", hour: 0, seconds: 0 });
  assert.deepEqual(["2026-12-23T12:00:00-05:00", "2026-12-24T00:00:00-05:00", "2026-12-25T23:59:59-05:00"].map((iso) => at(iso).part), ["advent", "eve", "day"]);
  assert.equal(at("2026-12-26T00:00:00-05:00"), null);
  assert.equal(at("2026-12-23T16:00:00Z", "Asia/Tokyo").part, "eve", "by the page's own clock");
  assert.equal(christmas(null, tz), null, "holidays off");

  // The lights before the sleigh, and both after the lamps of Hanukkah when they are the same evening.
  for (const zone of [tz, "Europe/London", "Asia/Tokyo", "Australia/Sydney", "America/Los_Angeles"]) {
    const [lights, sleigh] = [lightsAt(2027, 24, zone), sleighAt(2027, zone)];
    assert.ok(lights > lightingAt(2027, 1, zone) + 120 && sleigh > lights + 120 && sleigh < HOMEWARD_AT, `${zone}: ${lights} ${sleigh}`);
  }
  assert.ok(sleighAt(2027, tz, { lat: 78.2, lon: 15.6 }) >= 16 * 3600, "where it is dark all day");
  assert.ok(LISTS_AT < lightsAt(2026, 24, tz) && PRESENTS_AT === 6 * 3600);

  const june = new Date("2026-06-10T15:00:00Z");
  const shown = (show) => christmas(new Date(june.getTime() + holidayShift({ on: true, show }, june, tz).page), tz);
  assert.ok(Math.abs(shown("christmas-eve@sleigh").seconds - (sleighAt(2026, tz) - 6)) < 1.01);
  assert.ok(Math.abs(shown("christmas-tree@lights").seconds - (lightsAt(2026, 12, tz) - 6)) < 1.01);
  assert.deepEqual([shown("christmas-eve@midnight").hour, shown("christmas-day@presents").day], [23, 25]);
});

test("Groundhog Day: out at 7:25 or once the sun is up, and the weather that hour says whether it sees its shadow", () => {
  const tz = "America/New_York";
  const clock = (ms, zone = tz) => {
    const t = wallClock(new Date(ms), zone);
    return `${t.hour}:${String(t.minute).padStart(2, "0")}`;
  };
  assert.equal(groundhogDay(new Date("2027-02-01T23:59:00-05:00"), tz), null);
  assert.deepEqual(groundhogDay(new Date("2027-02-02T07:25:00-05:00"), tz), { year: 2027, hour: 7, seconds: 7 * 3600 + 25 * 60 });
  assert.equal(groundhogDay(new Date("2027-02-03T00:00:00-05:00"), tz), null);
  assert.equal(groundhogDay(null, tz), null, "the holidays off");

  assert.equal(clock(emergence(2027, tz)), "7:25", "the sun is up by then in New York");
  assert.equal(clock(emergence(2027, tz, { lat: 40.7, lon: -74 })), "7:25");
  assert.equal(clock(emergence(2027, "America/Detroit", { lat: 42.3, lon: -83 }), "America/Detroit"), "7:56", "further west in the zone it waits for sunrise");
  assert.equal(clock(emergence(2027, "Europe/Oslo", { lat: 69.6, lon: 19 }), "Europe/Oslo"), "9:30", "in the far north, by half past nine at the latest");

  const at = Date.parse("2027-02-02T07:25:00-05:00");
  const hours = (kinds) => kinds.map((kind, i) => ({ at: Date.parse("2027-02-02T00:00:00-05:00") + i * 3_600_000, kind }));
  assert.equal(sawShadow(null, at), true, "no weather: the sky is clear");
  assert.equal(sawShadow({ kind: "cloudy", hours: hours(["snow", "snow", "snow", "snow", "snow", "snow", "snow", "clear", "rain"]) }, at), true, "the hour it came out, not now");
  assert.equal(sawShadow({ kind: "clear", hours: hours(["clear", "clear", "clear", "clear", "clear", "clear", "clear", "fog"]) }, at), false);
  assert.equal(sawShadow({ kind: "partly" }, at), true, "a sun among a few clouds; no hours, what it is now");
  for (const kind of ["cloudy", "fog", "drizzle", "rain", "snow", "storm"]) assert.equal(sawShadow({ kind }, at), false, kind);

  // The forecast moment: the page jumps to just before the animals gather.
  const june = new Date("2026-06-10T13:00:00-04:00");
  const shift = holidayShift({ show: "groundhog-day@forecast" }, june, tz, { lat: 40.7, lon: -74 });
  assert.equal(shift.holiday, 0);
  const s = (june.getTime() + shift.page - emergence(2027, tz, { lat: 40.7, lon: -74 })) / 1000;
  assert.equal(s, -GATHER_SECONDS - 5);
  assert.equal(groundhogDay(new Date(june.getTime() + shift.page), tz).year, 2027);
});

// The Hong Kong Observatory's dates for Lunar New Year, 2026–2100 (its
// Gregorian-Lunar Calendar Conversion Tables), "MMDD".
const HKO_LUNAR = "0217 0206 0126 0213 0203 0123 0211 0131 0219 0208 0128 0215 0204 0124 0212 0201 0122 0210 0130 0217 0206 0126 0214 0202 0123 0211 0201 0219 0208 0128 0215 0204 0124 0212 0202 0121 0209 0129 0217 0205 0126 0214 0203 0123 0211 0131 0219 0207 0127 0215 0205 0124 0212 0202 0122 0209 0129 0217 0206 0126 0214 0203 0124 0210 0130 0218 0207 0127 0215 0205 0125 0212 0201 0121 0209";

test("Lunar New Year: the table agrees with the Hong Kong Observatory, and lasts", async () => {
  const { lunarNewYear: work } = await import("../scripts/lunar-table.mjs");
  HKO_LUNAR.split(" ").forEach((mmdd, i) => {
    const year = 2026 + i;
    assert.deepEqual(lunarNewYearDate(year), [Number(mmdd.slice(0, 2)), Number(mmdd.slice(2))], `${year}`);
  });
  // Past what the Observatory publishes, the table is what the script works out.
  for (let year = 2101; year <= LUNAR_TO; year++) {
    const [, m, d] = work(year).split("-").map(Number);
    assert.deepEqual(lunarNewYearDate(year), [m, d], `${year}`);
  }
  assert.ok(LUNAR_TO >= 2125);
  // Run scripts/lunar-table.mjs for more years before this one fails.
  assert.ok(LUNAR_TO >= new Date().getFullYear() + 10, `the Lunar New Year table ends in ${LUNAR_TO}`);
  assert.equal(lunarNewYearDate(LUNAR_TO + 1), null);
  assert.deepEqual(lunarNewYearDate(2034), [2, 19], "after a leap eleventh month");
});

test("Lunar New Year: sixteen days from the Eve to the Lantern Festival, and the year's animal", () => {
  const tz = "America/New_York";
  const at = (s) => lunarNewYear(new Date(s), tz);
  assert.equal(at("2027-02-04T23:59:59-05:00"), null);
  assert.deepEqual(at("2027-02-05T12:00:00-05:00"), { day: 0, year: 2027, animal: { name: "Goat", emoji: "🐐", kinds: ["goat", "sheep"] }, hour: 12, seconds: 43200, toMidnight: 43200 });
  assert.equal(at("2027-02-06T00:00:00-05:00").day, 1);
  assert.equal(at("2027-02-20T20:00:00-05:00").day, 15);
  assert.equal(at("2027-02-21T00:00:00-05:00"), null);
  assert.equal(lunarNewYear(null, tz), null);
  assert.equal(lunarNewYear(new Date("2027-02-05T23:30:00-05:00"), "Asia/Shanghai").day, 1, "your own date: in Shanghai it is already New Year");
  assert.deepEqual([2020, 2021, 2026, 2027, 2028, 2031, 2033, 2038].map((y) => zodiac(y).name), ["Rat", "Ox", "Horse", "Goat", "Monkey", "Pig", "Ox", "Horse"]);
  assert.deepEqual(zodiac(2028).kinds, [], "no monkey on the farm");
  assert.deepEqual(zodiac(2033).kinds, ["cow", "bull"]);

  // Settings' moments: just before midnight, before a parade, at dusk.
  const june = new Date("2026-06-10T13:00:00-04:00");
  const place = { lat: 40.7, lon: -74 };
  const jump = (show) => {
    const s = holidayShift({ show }, june, tz, place);
    return new Date(june.getTime() + s.page + s.holiday);
  };
  const eve = jump("lunar-new-years-eve@midnight");
  assert.deepEqual([lunarNewYear(eve, tz).day, wallClock(eve, tz).hour, wallClock(eve, tz).minute], [0, 23, 59]);
  const parade = jump("lunar-new-year@parade");
  assert.deepEqual([lunarNewYear(parade, tz).day, wallClock(parade, tz).hour, wallClock(parade, tz).minute], [1, 10, 9]);
  const lanterns = jump("lantern-festival@dusk");
  assert.equal(lunarNewYear(lanterns, tz).day, 15);
  assert.ok(Math.abs(dusk(2027, 2, 20, tz, place) - lanterns.getTime() - 30_000) < 1000, "half a minute before dusk");
  assert.equal(new Date(dusk(2027, 2, 20, tz, place)).getUTCHours(), 22, "about 5:40 pm in New York");
});

test("the parade: at Lunar New Year the year's animal comes on more than the rest, carrying 🧧", () => {
  let seed = 11;
  const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const parade = createParade(random, { trail: () => "🧧", lead: () => "🐐" });
  const tracks = Array.from({ length: 20_000 }, () => parade.tick()).join("");
  const goats = (tracks.match(/🐐/gu) || []).length;
  const cows = (tracks.match(/🐮/gu) || []).length;
  assert.ok(goats > cows * 4, `${goats} goats, ${cows} cows`);
  assert.ok(tracks.includes("🧧"));
});

test("the parade: on April Fools' Day they walk backwards", () => {
  let seed = 11;
  const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  let on = true;
  const parade = createParade(random, { backwards: () => on });
  const sideways = /🐄|🐖|🐎|🐕|🐑|🐐|🐈|🐇|🐁|🐂|🐪|🐘/u;
  const at = new Map(); // each animal, and how far along it was last
  let seen = 0;
  for (let i = 0; i < 6000; i++) {
    const track = [...parade.tick()];
    let x = 0;
    const now = new Map();
    for (const ch of track) {
      if (ch === "\u2002") x++;
      else if (sideways.test(ch)) now.set(ch, x), (x += 3), seen++;
      else assert.equal(ch, "\u2800", "nobody else about");
    }
    // They face left, so going right is backwards.
    for (const [who, x] of now) assert.ok(!at.has(who) || x >= at.get(who), `${who} goes right`);
    at.clear();
    for (const [who, x] of now) at.set(who, x);
  }
  assert.ok(seen > 1000);
  on = false;
  let later = "";
  for (let i = 0; i < 3000; i++) later = parade.tick();
  assert.ok(!sideways.test(later), "and the next day the usual lot are back");
});

test("the weather keeps today hour by hour, for the groundhog", async () => {
  const { readForecast } = await import("../extension/lib/weather.js");
  const forecast = readForecast({
    utc_offset_seconds: -18000,
    current: { temperature_2m: -3, weather_code: 3, cloud_cover: 90 },
    hourly: { time: Array.from({ length: 30 }, (_, i) => `2027-02-0${2 + Math.floor(i / 24)}T${String(i % 24).padStart(2, "0")}:00`), weather_code: Array.from({ length: 30 }, (_, i) => (i === 7 ? 0 : 71)) },
    daily: { time: ["2027-02-02"], weather_code: [71], temperature_2m_max: [0], temperature_2m_min: [-5] },
  });
  assert.equal(forecast.hours.length, 24);
  assert.deepEqual(forecast.hours[7], { at: Date.parse("2027-02-02T07:00:00-05:00"), kind: "clear" });
  assert.equal(sawShadow(forecast, Date.parse("2027-02-02T07:25:00-05:00")), true);
  assert.equal(sawShadow(forecast, Date.parse("2027-02-02T08:10:00-05:00")), false);
  assert.deepEqual(readForecast({ current: { temperature_2m: 1, weather_code: 0 }, daily: { time: [] } }).hours, [], "an old answer, without hours");
});

test("New Year's fireworks: now and then all day, more by evening, a hush, then the show", () => {
  const at = (iso) => fireworkGap(newYear(new Date(iso), "UTC"));
  assert.equal(at("2026-12-30T22:00:00Z"), 0);
  assert.equal(at("2026-12-31T10:00:00Z"), 240);
  assert.equal(at("2026-12-31T19:00:00Z"), 120);
  assert.equal(at("2026-12-31T22:00:00Z"), 60);
  assert.equal(at("2026-12-31T23:45:00Z"), 20);
  assert.equal(at("2026-12-31T23:59:55Z"), 0, "quiet for the countdown");
  assert.ok(at("2027-01-01T00:00:01Z") < 1, "the show");
  assert.ok(at("2027-01-01T00:15:00Z") > at("2027-01-01T00:05:00Z"), "it thins out");
  assert.equal(at("2027-01-01T00:30:00Z"), 300);
  assert.equal(at("2027-01-01T09:00:00Z"), 0, "the morning after");
});

test("the parade: on New Year's an animal can carry a 🎉 behind it", () => {
  let seed = 7;
  const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const parade = createParade(random, { trail: () => "🎉" });
  const tracks = Array.from({ length: 20_000 }, () => parade.tick());
  for (const track of tracks) {
    const there = track.match(/\p{Extended_Pictographic}/gu) || [];
    assert.equal([...track].length + there.length * 2, 47, "as long as ever");
    // Each 🎉 is right behind an animal: on the side it came from.
    assert.equal(there.filter((x) => x === "🎉").length * 2, there.length, track);
    assert.equal(/🎉🎉|\p{Extended_Pictographic}{3}/u.test(track.replace(/[\u2002\u2800]/g, " ")), false, track);
  }
  assert.ok(tracks.some((t) => /🎉\p{Extended_Pictographic}/u.test(t)) && tracks.some((t) => /[^🎉\s\u2002\u2800]🎉/u.test(t)), "going both ways");
});
