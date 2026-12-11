// The finder: one search box over workspaces, tabs, saved links, search
// engines and addresses. Used by the Open/Find window and the new tab page.

import { favicon, h, send } from "./dom.js";
import { asUrl, engineUrl, keywordQuery, matchEngines, rank, scoreItem } from "../lib/search.js";

const STRONG = 95; // a workspace/tab match this good outranks engine suggestions

// input, chip, results, hints: the elements to drive.
// windowId:   the browser window things open in.
// listWhenEmpty: show recent workspaces before anything is typed.
// goTo(url, newWindow): open an address or search (default: a new tab in windowId).
// done(item): called after something was opened.
// escapeClears: Escape empties the box first, and only then calls cancel().
// cancel(): Escape.
// changed({ active }): called after each render; `active` = there is something to show.
export function createFinder({ input, chip, results, hints, windowId: targetWindow, listWhenEmpty = true, escapeClears = false, goTo, done = () => {}, cancel = () => {}, changed = () => {} }) {
let data = null;
let items = [];
let selected = 0;
let engine = null; // set while typing a query for one search engine

goTo ||= (url, newWindow) => send("openUrl", { url, windowId: targetWindow, newWindow });

function buildIndex() {
  const names = Object.fromEntries(data.workspaces.map((w) => [w.id, w.name]));
  const index = [];
  for (const w of data.workspaces) {
    index.push({
      kind: "workspace",
      wsId: w.id,
      title: w.name,
      subtitle: w.archived
        ? "Archived · opening restores it"
        : [w.section, `${w.tabCount} tab${w.tabCount === 1 ? "" : "s"}`, w.id === data.currentWorkspace ? "here" : w.open ? "open" : ""].filter(Boolean).join(" · "),
      recent: w.recent,
      current: w.id === data.currentWorkspace,
      archived: w.archived,
      boost: w.archived ? 0 : 15,
    });
    // Tabs and links of an archived workspace open on their own, without restoring it.
    const where = w.archived ? `${w.name} (archived)` : w.name;
    for (const t of w.tabs) {
      index.push({ kind: w.archived ? "page" : "saved", wsId: w.id, url: t.url, title: t.title || t.url, subtitle: where });
    }
    for (const g of w.links) {
      for (const l of g.items) {
        const subtitle = [where, g.name, l.note].filter(Boolean).join(" · ");
        index.push({ kind: w.archived ? "page" : "link", wsId: w.id, url: l.url, title: l.title || l.url, subtitle });
      }
    }
  }
  for (const t of data.liveTabs) {
    index.push({ kind: "tab", tabId: t.tabId, url: t.url, title: t.title, subtitle: names[t.wsId] || "Other window", boost: 5 });
  }
  return index;
}

const COMMANDS = [
  { kind: "command", title: "Suspend other tabs", subtitle: "Free memory now", run: () => send("suspendOthers") },
  { kind: "command", title: "Settings", subtitle: "Sync, search engines, tab suspension", run: () => chrome.runtime.openOptionsPage() },
];

function compute() {
  const q = input.value;
  const text = q.trim();
  const engines = data.settings.engines || [];
  const fallback = engines.find((e) => e.id === data.settings.defaultEngine) || engines[0];

  if (engine) {
    return text ? [{ kind: "search", engine, query: text, title: `Search ${engine.name} for “${text}”` }] : [];
  }

  if (!text) {
    if (!listWhenEmpty) return [];
    const recent = data.index
      .filter((i) => i.kind === "workspace" && !i.archived)
      .sort((a, b) => Number(a.current) - Number(b.current) || b.recent - a.recent || a.title.localeCompare(b.title));
    return [...recent, ...COMMANDS];
  }

  const out = [];
  const url = asUrl(text);
  if (url) out.push({ kind: "url", url, title: `Open ${text}`, subtitle: url });

  const keyword = keywordQuery(q.trimStart(), engines);
  if (keyword) out.push({ kind: "search", ...keyword, title: `Search ${keyword.engine.name} for “${keyword.query}”` });

  const ranked = rank(text, [...data.index, ...COMMANDS]);
  const suggestions = matchEngines(text, engines)
    .slice(0, 3)
    .map((e) => ({ kind: "engine", engine: e, title: `Search ${e.name}`, subtitle: "then type your query", hint: "Tab" }));
  const strong = ranked.filter((i) => scoreItem(text, i) >= STRONG);
  const weak = ranked.filter((i) => !strong.includes(i));
  out.push(...strong, ...suggestions, ...weak);

  if (fallback && !keyword) out.push({ kind: "search", engine: fallback, query: text, title: `Search ${fallback.name} for “${text}”` });
  out.push({ kind: "new-workspace", name: text, title: `New workspace “${text}”` });
  return out;
}

function glyph(item) {
  if (item.url && item.kind !== "url") return favicon(item.url);
  const symbol = { workspace: "▦", engine: "⌕", search: "⌕", url: "↗", command: "›", "new-workspace": "+" }[item.kind] || "·";
  return h("span", { class: "glyph" }, symbol);
}

function render() {
  if (!data) return; // still loading; what was typed is picked up when it arrives
  items = compute();
  selected = Math.min(selected, Math.max(0, items.length - 1));
  chip.hidden = !engine;
  chip.textContent = engine ? engine.name : "";
  input.placeholder = engine ? `Search ${engine.name}…` : "Find a workspace or tab, or name a search engine";

  changed({ active: !!engine || !!input.value.trim() });
  if (!items.length) {
    results.replaceChildren(h("div", { class: "none" }, engine ? "Type your search, then press Enter" : "Nothing found"));
  } else {
    results.replaceChildren(
      ...items.map((item, i) =>
        h(
          "div",
          {
            class: `item${i === selected ? " selected" : ""}`,
            onclick: (e) => run(item, e.shiftKey),
            onmousemove: () => {
              if (selected !== i) {
                selected = i;
                mark();
              }
            },
          },
          glyph(item),
          h("div", { class: "text" }, h("span", { class: "title ellipsis" }, item.title), h("span", { class: "subtitle ellipsis" }, item.subtitle || "")),
          item.hint ? h("span", { class: "hint" }, item.hint) : null
        )
      )
    );
  }
  hints.replaceChildren(
    ...(engine
      ? [h("span", {}, "↵ search"), h("span", {}, "⇧↵ in a new window"), h("span", {}, "⌫ back")]
      : [h("span", {}, "↵ open"), h("span", {}, "⇧↵ in a new window"), h("span", {}, "⇥ search engine"), h("span", {}, "esc close")])
  );
}

function mark() {
  [...results.children].forEach((el, i) => el.classList.toggle("selected", i === selected));
  results.children[selected]?.scrollIntoView({ block: "nearest" });
}

function enterEngine(e) {
  engine = e;
  input.value = "";
  selected = 0;
  render();
}

async function run(item, newWindow = false) {
  if (!item) return;
  if (item.kind === "engine") return enterEngine(item.engine);
  try {
    if (item.kind === "workspace") await send("open", { wsId: item.wsId, windowId: targetWindow, newWindow });
    else if (item.kind === "saved") await send("open", { wsId: item.wsId, windowId: targetWindow, newWindow, url: item.url });
    else if (item.kind === "link") await send("openLink", { wsId: item.wsId, windowId: targetWindow, newWindow, url: item.url });
    else if (item.kind === "page") await goTo(item.url, newWindow);
    else if (item.kind === "tab") await send("gotoTab", { tabId: item.tabId });
    else if (item.kind === "url") await goTo(item.url, newWindow);
    else if (item.kind === "search") await goTo(engineUrl(item.engine, item.query), newWindow);
    else if (item.kind === "new-workspace") await send("createWorkspace", { name: item.name, windowId: targetWindow });
    else if (item.kind === "command") await item.run();
  } catch (err) {
    results.replaceChildren(h("div", { class: "none error" }, err.message));
    return;
  }
  done(item);
}

input.addEventListener("input", () => {
  selected = 0;
  render();
});

input.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (!escapeClears || (!engine && !input.value)) return cancel();
    engine = null;
    input.value = "";
    selected = 0;
    return render();
  }
  if (e.key === "ArrowDown" || (e.ctrlKey && e.key === "n")) {
    e.preventDefault();
    selected = Math.min(items.length - 1, selected + 1);
    mark();
  } else if (e.key === "ArrowUp" || (e.ctrlKey && e.key === "p")) {
    e.preventDefault();
    selected = Math.max(0, selected - 1);
    mark();
  } else if (e.key === "Enter") {
    e.preventDefault();
    run(items[selected], e.shiftKey);
  } else if (e.key === "Tab") {
    e.preventDefault();
    if (engine) return;
    // Tab takes the selected engine suggestion, or the first one on the list.
    const pick = items[selected]?.kind === "engine" ? items[selected] : items.find((i) => i.kind === "engine");
    if (pick) enterEngine(pick.engine);
  } else if (e.key === "Backspace" && engine && !input.value) {
    e.preventDefault();
    engine = null;
    render();
  }
});

async function load() {
  const fresh = await send("paletteData", { windowId: targetWindow });
  fresh.index = null;
  data = fresh;
  data.index = buildIndex();
  render();
  return data;
}

return { load, data: () => data };
}
