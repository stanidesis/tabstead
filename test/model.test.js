import test from "node:test";
import assert from "node:assert/strict";
import {
  defaultLayout,
  looksLikeUrl,
  mergeLayouts,
  mergeTabs,
  moveSection,
  normalizeGroups,
  overlap,
  placeWorkspace,
  pruneGroups,
  removeFromLayout,
  sameGroups,
  sameStructure,
  savableUrl,
} from "../extension/lib/model.js";
import { asUrl, engineUrl, keywordQuery, matchEngines, rank, score } from "../extension/lib/search.js";
import { DEFAULT_ENGINES } from "../extension/lib/engines.js";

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
  assert.ok(score("gdoc", "Google Docs") > 0);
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
