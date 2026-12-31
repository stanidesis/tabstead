// The finder: one search box over workspaces, tabs, saved links, search
// engines and addresses. Used by the Open/Find window and the new tab page.

import { ago, favicon, h, send } from "./dom.js";
import { asUrl, bareUrl, engineUrl, foundByUrl, isExact, keywordQuery, matchEngines, onlyByAbout, rank, scoreItem, snippet } from "../lib/search.js";
import { pageKey, splitSide, tabsByWindow } from "../lib/model.js";
import { engineChoices, hostName, suggestKeyword } from "../lib/engines.js";
import { emojiChoices, emojiName, loadEmojiNames, nextCell } from "./emoji.js";

const STRONG = 95; // a workspace/tab match this good outranks engine suggestions

// input, chip, results, hints: the elements to drive.
// windowId:   the browser window things open in.
// listWhenEmpty: before anything is typed, show what you most likely want (see home).
// goTo(url, newWindow): open an address or search (default: a new tab in windowId).
// done(item): called after something was opened.
// escapeClears: Escape empties the box first, and only then calls cancel().
// cancel(): Escape.
// changed({ active }): called after each render; `active` = there is something to show.
// splitFrom(): the id of the tab a split view is made with (default: the
//   active tab of windowId).
// tabsOnly: the open tabs and nothing else, window by window (⌘⇧A).
// ⌘⌫ closes the tab or workspace of the row you are on (see closeRow); ⌘Z
// brings back what was closed last.
export function createFinder({ input, chip, results, hints, windowId: targetWindow, tabsOnly = false, listWhenEmpty = true, escapeClears = false, goTo, done = () => {}, cancel = () => {}, changed = () => {}, splitFrom = async () => undefined }) {
let data = null;
let items = [];
let selected = null; // index into items; null: wherever the list starts (see firstPick)
let engine = null; // set while typing a query for one search engine, or for bookmarks only
let spaced = null; // the shortcut a space after it went into `engine` by; Backspace puts it back
let literal = false; // … after which a space is only a space, until the box is empty
let bookmarks = []; // { kind: "bookmark", url, title, subtitle }
let pages = []; // { kind: "closed", url, title, at }: visited lately, newest first
let closed = []; // those of them that are nowhere else to be found (see label)
let media = {}; // what tabs play, or were paused: { [tabId]: { title, artist, state } } (see nowPlaying)
let toLeft = false; // ⇧⇥: the next ↵ opens the row on the left of this tab, in a split view
let undos = []; // what ⌘Z brings back, the last last: { what, run }
let confirming = null; // the unsaved window ⌘⌫ was pressed on once: { wsId }

// A tab that is half of a split view says which half.
const SIDES = { left: "Left side of a split view", right: "Right side of a split view" };

// Bookmarks work like a search engine you Tab into, except that it searches as you type.
const BOOKMARKS = { id: "bookmarks", name: "Bookmarks", local: true };
// The way into it is a result like any other: it is found by typing (part
// of) its name and ranked against tabs and the rest. Enter or Tab takes it.
const BOOKMARKS_ITEM = { kind: "engine", engine: BOOKMARKS, title: "Bookmarks", subtitle: "Search bookmarks and saved links", hint: "Tab" };

// Enter with ⌘ / Ctrl opens a workspace in a new window; one that is already
// open somewhere is switched to as usual. On a tab, a page or a search it asks
// which window (see askWindow). With Shift, a tab or a page opens
// beside the tab you are on, in a split view (see splitWith).
const MOD = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl+";

goTo ||= (url, newWindow) => send("openUrl", { url, windowId: targetWindow, newWindow });

function buildIndex() {
  const names = Object.fromEntries(data.workspaces.map((w) => [w.id, w.name]));
  // What you wrote about a saved link holds for the page wherever it is listed.
  const notes = new Map();
  for (const w of data.workspaces) for (const g of w.links) for (const l of g.items) if (l.note && !w.archived) notes.set(pageKey(l.url), l.note);
  const aboutTab = (t) => notes.get(pageKey(t.url)) || t.about || "";
  // What a tab plays. One that was just paused may still count as audible
  // for a moment: what the page says goes.
  const tune = (t, tabId) => {
    const m = tabId != null && media[tabId];
    const playing = !!t.playing && m?.state !== "paused";
    const song = m?.title ? { title: m.title, artist: m.artist } : null;
    return { playTab: playing || m ? tabId : undefined, playing, paused: !playing && m?.state === "paused", song };
  };
  const liveTabs = data.liveTabs.map((t) => ({ ...t, ...tune(t, t.tabId) }));
  const tabsOf = (w) => w.tabs.map((t) => ({ ...t, ...tune(t, t.liveTabId) }));
  // How many tabs of each workspace are playing, open or running while it is closed.
  const sound = {};
  const heard = (wsId, t) => t.playing && (sound[wsId] ||= []).push(t);
  for (const t of liveTabs) heard(t.wsId, t);
  for (const w of data.workspaces) if (!w.archived) for (const t of tabsOf(w)) heard(w.id, t);
  const index = [];
  for (const w of data.workspaces) {
    index.push({
      kind: "workspace",
      wsId: w.id,
      title: w.name,
      icon: w.icon,
      subtitle: w.archived
        ? "Archived · opening restores it"
        : [w.unsaved ? "Not saved yet" : w.section, `${w.tabCount} tab${w.tabCount === 1 ? "" : "s"}`, w.id === data.currentWorkspace ? "here" : ""].filter(Boolean).join(" · "),
      open: !w.archived && w.open,
      unsaved: !!w.unsaved,
      tabCount: w.tabCount,
      recent: w.recent,
      seen: w.seen, // when its window was last in front
      current: w.id === data.currentWorkspace,
      archived: w.archived,
      playing: sound[w.id]?.length || 0,
      muted: !!sound[w.id]?.every((t) => t.muted),
      // Its playing tabs: the first song is shown, and ⌘P pauses them all.
      song: sound[w.id]?.find((t) => t.song)?.song || null,
      playTabs: (sound[w.id] || []).map((t) => t.playTab).filter((id) => id != null),
      boost: w.archived ? 0 : 15,
    });
    // Tabs and links of an archived workspace open on their own, without restoring it.
    const where = w.archived ? `${w.name} (archived)` : w.name;
    for (const [i, t] of tabsOf(w).entries()) {
      index.push({ kind: w.archived ? "page" : "saved", wsId: w.id, url: t.url, title: t.title || t.url, subtitle: where, about: aboutTab(t), shows: t.shows, running: !!t.running, playing: t.playing, muted: !!t.muted, paused: t.paused, song: t.song, playTab: t.playTab, at: t.at || 0, tags: [t.playing && "Playing", t.running ? "Running" : "Closed tab"].filter(Boolean), side: splitSide(w.tabs, i), archived: w.archived });
    }
    for (const g of w.links) {
      for (const [at, l] of g.items.entries()) {
        const subtitle = [where, g.name].filter(Boolean).join(" · ");
        index.push({ kind: w.archived ? "page" : "link", wsId: w.id, linkId: l.id, groupId: g.id, linkIndex: at, note: l.note || "", url: l.url, title: l.title || l.url, subtitle, within: g.name, about: l.note || l.about || "", tags: ["Saved link"], archived: w.archived });
      }
    }
  }
  for (const t of liveTabs) {
    index.push({ kind: "tab", tabId: t.tabId, wsId: t.wsId, windowId: t.windowId, index: t.index, minimized: t.minimized, asleep: t.asleep, url: t.url, title: t.title, subtitle: names[t.wsId] || "Other window", about: aboutTab(t), side: t.side, playing: t.playing, muted: t.muted, paused: t.paused, song: t.song, playTab: t.playTab, at: t.at, boost: 5 });
  }
  return index;
}

// Say what each result is. A page that is open and also bookmarked is one
// row with both labels (choosing it goes to the open tab), not two rows.
function label() {
  const open = new Map(data.index.filter((i) => i.kind === "tab").map((i) => [i.url, i]));
  const bookmarked = new Set(bookmarks.map((b) => b.url));
  const linked = new Set(data.index.filter((i) => i.kind === "link").map((i) => i.url));
  for (const item of open.values()) {
    item.tags = [item.playing && "Playing", "Open tab", bookmarked.has(item.url) && "Bookmark", linked.has(item.url) && "Saved link"].filter(Boolean);
  }
  // Every one of them is an open tab there: what is worth saying is which sleep.
  if (tabsOnly) for (const item of data.index) if (item.kind === "tab") item.tags = [item.playing && "Playing", item.asleep && "Asleep", bookmarked.has(item.url) && "Bookmark", linked.has(item.url) && "Saved link"].filter(Boolean);
  for (const b of bookmarks) {
    b.tabId = open.get(b.url)?.tabId;
    b.tags = b.tabId ? ["Open tab", "Bookmark"] : ["Bookmark"];
  }
  // A page that is open, bookmarked or kept in a workspace is listed as that;
  // only what is left was really closed.
  const known = new Set([...data.index.filter((i) => i.url && !i.archived), ...bookmarks].map((i) => pageKey(i.url)));
  closed = pages.filter((p) => !known.has(pageKey(p.url)));
}

// Sending the tab you were on somewhere: first pick a workspace, then a
// section in it, and for a move, whether to follow it there. `task` is
// { verb: "move" | "save", ws, where } while that goes on.
let task = null;
const TASKS = {
  move: { kind: "task", verb: "move", title: "Move tab", also: ["Send tab"], subtitle: "Send the tab you are on to another workspace or a new window" },
  save: { kind: "task", verb: "save", title: "Save tab", also: ["Save link", "Save page"], subtitle: "Keep the tab you are on as a saved link in a workspace" },
  // For a window nobody has saved yet: name its workspace and pick its section.
  // For the workspace you are in.
  icon: { kind: "task", verb: "icon", title: "Set icon", also: ["Update icon", "Change icon", "Set emoji", "Workspace icon"] },
  rename: { kind: "task", verb: "rename", title: "Rename workspace", also: ["Change name"] },
  // Paste the address of a search you did; the rest is worked out (lib/engines.js).
  engine: { kind: "task", verb: "engine", drawn: "search-icon", title: "Add search engine…", also: ["New search engine", "Search engine", "Add engine"], subtitle: "Paste the address of a search you did, and TabStead works out the rest" },
  keep: { kind: "task", verb: "keep", title: "Save workspace", also: ["Save window", "Keep workspace", "Name workspace"], subtitle: "Name this window's workspace and put it in a section" },
  site: { kind: "task", verb: "site", drawn: "close-icon", title: "Close tabs from a site…", also: ["Close site", "Close tabs from"], subtitle: "Pick a site, or type “close github.com” anywhere" },
  archive: { kind: "task", verb: "archive", drawn: "archive-icon", title: "Archive workspace…", also: ["Put away"], subtitle: "Put a workspace away with its tabs and links, until you restore it" },
  // Close other workspaces, when some of the others aren't saved: those too?
  others: { kind: "task", verb: "others", title: "Close other workspaces" },
  // ⌘↵ on a search, a page or an open tab: which window it goes to (see askWindow).
  window: { kind: "task", verb: "window", title: "Open in" },
};
const lastUsed = (w) => Math.max(w.recent, w.seen);
const here = () => data.workspaces.find((w) => w.id === data.currentWorkspace) || null;
const unsavedHere = () => data.workspaces.find((w) => w.id === data.currentWorkspace && w.unsaved) || null;
// The tab in question, named so it is plain what is being sent.
const tabName = () => {
  const name = (data.currentTab?.title || bareUrl(data.currentTab?.url) || "this tab").trim();
  return `“${name.length > 42 ? name.slice(0, 40).trimEnd() + "…" : name}”`;
};
const taskItems = () => [
  ...(unsavedHere() ? [{ ...TASKS.keep, subtitle: `“${unsavedHere().name}” isn't saved yet: name it and put it in a section` }] : []),
  ...(data.currentTab
    ? [
        { ...TASKS.move, subtitle: `Send ${tabName()} to another workspace or a new window` },
        { ...TASKS.save, subtitle: `Keep ${tabName()} as a saved link in a workspace` },
      ]
    : []),
  ...(here()
    ? [
        here().icon
          ? { ...TASKS.icon, title: "Update icon", also: ["Set icon", ...TASKS.icon.also.slice(1), "Remove icon"], icon: here().icon, subtitle: `Change the icon of “${here().name}”, or remove it` }
          : { ...TASKS.icon, subtitle: `Give “${here().name}” an icon` },
        { ...TASKS.rename, subtitle: `Give “${here().name}” another name` },
      ]
    : []),
  TASKS.engine,
];

// What the site says about itself, for each address pasted: { name, url }
// once it is in. See lookupEngine in background.js.
const lookups = new Map();
function lookup(text) {
  if (!lookups.has(text)) {
    const entry = { done: null };
    entry.promise = send("lookupEngine", { url: text }).then(
      (r) => (entry.done = r),
      () => (entry.done = { name: "", url: "" })
    );
    lookups.set(text, entry);
  }
  return lookups.get(text).promise;
}
const shownUrl = (url) => url.replace(/^https?:\/\/(www\.)?/i, "");
const sameEngine = (url) => (data.settings.engines || []).find((e) => e.url === url);
const keywordOwner = (word) => word && (data.settings.engines || []).find((e) => e.keyword && e.keyword.toLowerCase() === word.toLowerCase());

function engineRows(text) {
  if (!task.pick) {
    const site = lookups.get(text)?.done?.url;
    const choices = engineChoices(text);
    // The site's own description of its search, when it has one: first if
    // nothing in the address looks like a query.
    if (site && !choices.some((c) => c.url === site)) choices[choices.length ? "push" : "unshift"]({ url: site, query: "", site: true });
    return choices.map((c) => ({
      kind: "pick-engine",
      choice: c,
      url: new URL(c.url).origin + "/",
      title: shownUrl(c.url),
      subtitle: [sameEngine(c.url) ? `Already added, as ${sameEngine(c.url).name}` : "", c.site ? "How the site itself says to search it" : c.query ? `“${c.query}” is where your search goes${c.kept ? ", the rest stays" : ""}` : "Your search goes where %s is"].filter(Boolean).join(" · "),
    }));
  }
  const [word = "", ...rest] = text.split(/\s+/);
  const name = rest.join(" ") || task.pick.name;
  if (sameEngine(task.pick.url) || keywordOwner(word)) return []; // engineNote says why
  return [{ kind: "do-engine", name, keyword: word, url: new URL(task.pick.url).origin + "/", engineUrl: task.pick.url, title: `Add ${name}`, subtitle: word ? `Type ${word} and a space, then your search · ${shownUrl(task.pick.url)}` : `No shortcut: type its name and press Tab · ${shownUrl(task.pick.url)}` }];
}

// Why there is nothing to choose while adding an engine.
function engineNote(text) {
  if (!task.pick) {
    if (lookups.get(text) && !lookups.get(text).done) return "Looking at the site…";
    return text ? "That isn't the address of a search. Search for something there, then copy the address." : "Paste the address of a search you did on the site";
  }
  if (sameEngine(task.pick.url)) return `Already added, as ${sameEngine(task.pick.url).name}`;
  const word = text.split(/\s+/)[0];
  return `“${word}” is already ${keywordOwner(word).name}'s shortcut: type another`;
}


// Whatever is archived is kept out of the way: one row at the very end says
// how many archived results there are, and choosing it lists them below it.
let showArchived = false;
function tuckArchived(list) {
  const archived = list.filter((i) => i.archived);
  if (!archived.length) return list;
  const toggle = { kind: "archived", open: showArchived, title: `${archived.length} archived result${archived.length === 1 ? "" : "s"}`, subtitle: showArchived ? "Hide them" : "Show them" };
  return [...list.filter((i) => !i.archived), toggle, ...(showArchived ? archived : [])];
}

// Where a search or a page can go: the other open windows, the one used last
// first, then a new one, then the one you are in (where plain ↵ sends it).
// An open tab can come here too, and that is first; the window it is in isn't
// listed, nor a new one if it has that to itself already.
function windowRows() {
  const from = task.tabId != null && data.liveTabs.find((t) => t.tabId === task.tabId)?.windowId;
  const order = data.windowOrder || [];
  const at = (w) => (w.id === targetWindow ? Infinity : order.includes(w.id) ? order.indexOf(w.id) : order.length);
  const rows = data.windows
    .filter((w) => w.id !== from)
    .sort((a, b) => at(a) - at(b))
    .map((w) => {
      const ws = data.workspaces.find((x) => x.id === w.wsId);
      const here = w.id === targetWindow;
      // An unsaved one goes by a made-up name: what it shows says more.
      const shows = !here && (!ws || ws.unsaved) && w.on ? `on ${quoted(w.on)}` : "";
      return { kind: "pick-window", windowId: w.id, here, open: true, icon: ws?.icon, title: ws?.name || "Window", subtitle: [ws?.section, count(ws?.tabCount ?? w.tabs, "tab"), here ? "this window" : "", shows].filter(Boolean).join(" · ") };
    });
  const fresh = { kind: "pick-window", fresh: true, drawn: "window-icon", title: "New window", subtitle: `Just for this ${task.tabId != null ? "tab" : task.engine ? "search" : "page"}` };
  if (task.tabId != null) {
    const own = data.windows.find((w) => w.id === from);
    const alone = own?.tabs === 1 && (data.workspaces.find((w) => w.id === own.wsId)?.unsaved ?? true);
    return [...rows.filter((r) => r.here), ...rows.filter((r) => !r.here), ...(alone ? [] : [fresh])];
  }
  return [...rows.filter((r) => !r.here), fresh, ...rows.filter((r) => r.here)];
}

// Or a workspace that isn't open: it opens as it would from Open / Find,
// with the search, page or tab in front.
const closedRows = () =>
  data.workspaces
    .filter((w) => !w.open && !w.archived && !w.unsaved)
    .sort((a, b) => b.recent - a.recent || a.name.localeCompare(b.name))
    .map((w) => ({ kind: "pick-window", wsId: w.id, icon: w.icon, title: w.name, subtitle: [w.section, count(w.tabCount, "tab")].filter(Boolean).join(" · ") }));

// What ⌘↵ or a ⌘-click sends to a window you choose: a search or a page opens
// there ({ url }), an open tab moves there ({ tabId }) and you go with it.
// `held` is what the row says while the key is down, `asks` what the box does.
function sendable(item) {
  const what = splitWith(item);
  if (!what) return null;
  if (item.kind === "search") return { ...what, engine: item.engine, held: `${item.title} in…`, asks: `Search ${item.engine.name} for ${quoted(item.query, 26)} in` };
  const name = (most) => (item.kind === "url" ? cut(item.typed, most) : quoted(item.title, most));
  if (what.tabId != null) return { ...what, held: `Move ${name(36)} and switch to…`, asks: `Move ${name(26)} and switch to` };
  return { ...what, held: `Open ${name(42)} in…`, asks: `Open ${name(26)} in` };
}

// Asks which window that is. `back` is where ⌫ returns: the box and the list
// as they were.
function askWindow(item) {
  task = { verb: "window", ...sendable(item), back: { engine, spaced, literal, value: input.value, selected } };
  engine = spaced = null;
  toLeft = literal = false;
  input.value = "";
  selected = null;
  results.scrollTop = 0; // a new list starts at its top
  render();
}

function computeTask(text) {
  const exact = (list) => list.some((i) => i.title.trim().toLowerCase() === text.toLowerCase());
  if (task.verb === "engine") return engineRows(text);
  if (task.verb === "window") {
    const lists = [windowRows(), closedRows()];
    return text ? rank(text, lists.flat(), 60) : lists.flatMap((list, at) => list.map((item, i) => (i ? item : { ...item, head: at ? "Closed workspaces" : "Open windows" })));
  }
  if (task.verb === "site") return text ? rank(text, sites()) : sites();
  if (task.verb === "others") return text ? rank(text, othersChoice()) : othersChoice();
  if (task.verb === "archive") {
    const list = data.workspaces
      .filter((w) => !w.archived && !w.unsaved)
      .sort((a, b) => Number(b.id === data.currentWorkspace) - Number(a.id === data.currentWorkspace) || lastUsed(b) - lastUsed(a) || a.name.localeCompare(b.name))
      .map((w) => ({ kind: "do-archive", wsId: w.id, title: w.name, icon: w.icon, open: w.open, subtitle: [w.section, w.id === data.currentWorkspace ? "this workspace" : "", w.open ? "its window closes" : ""].filter(Boolean).join(" · ") }));
    return text ? rank(text, list, 60) : list;
  }
  if (task.verb === "keep") {
    // What is typed is the name; the list is where it goes.
    const name = text || unsavedHere()?.name || "";
    return (data.sections || []).map((s) => ({ kind: "pick-keep", sectionId: s.id, name: text, title: `Save in ${s.name}`, subtitle: `as “${name}”` }));
  }
  if (task.verb === "rename") {
    return text && text !== here()?.name ? [{ kind: "do-rename", name: text, title: `Rename to “${text}”`, subtitle: `from “${here()?.name}”` }] : [];
  }
  if (task.verb === "icon") {
    const icons = emojiChoices(text, here()?.name).flatMap((set) => set.items.map((icon, i) => ({ kind: "do-icon", icon, set: i ? "" : set.name, title: emojiName(icon) })));
    // Last, so that it is never what ↵ takes by accident.
    return here()?.icon && (!text || /^(no|none|remove|clear)\b/i.test(text)) ? [...icons, { kind: "do-icon", icon: "", title: "Remove icon", subtitle: `${here().icon} goes, the name stays` }] : icons;
  }
  if (!task.ws) {
    const pool = data.workspaces
      .filter((w) => !w.archived && !(task.verb === "move" && w.id === data.currentWorkspace))
      // The workspace you are in comes first: that is where a tab is most often kept.
      .sort((a, b) => Number(b.id === data.currentWorkspace) - Number(a.id === data.currentWorkspace) || lastUsed(b) - lastUsed(a) || a.name.localeCompare(b.name))
      .map((w) => ({ kind: "pick-ws", ws: w, title: w.name, icon: w.icon, open: w.open, subtitle: [w.section, w.id === data.currentWorkspace ? "this workspace" : ""].filter(Boolean).join(" · ") }));
    // Or out of here altogether, into a window of its own.
    if (task.verb === "move") {
      pool.unshift(
        { kind: "move-out", drawn: "window-icon", title: "New window", also: ["Pop out", "Own window"], subtitle: `Pop ${tabName()} out into a window of its own` },
        { kind: "move-out", incognito: true, drawn: "private-icon", title: "New private window", also: ["Private", "Incognito"], subtitle: `Open ${tabName()} in a private window, and close it here` },
      );
    }
    if (!text) return pool;
    // A name nobody has yet makes a workspace on the spot (once the rest is chosen).
    const taken = exact(data.workspaces.filter((w) => !w.archived).map((w) => ({ title: w.name })));
    return [...rank(text, pool, 60), ...(taken ? [] : [{ kind: "pick-ws", ws: { name: text, fresh: true }, title: `New workspace “${text}”` }])];
  }
  if (task.verb === "save") {
    const sections = (task.ws.links || []).map((g) => ({ kind: "pick-section", groupId: g.id, title: g.name, subtitle: `${g.items.length} saved link${g.items.length === 1 ? "" : "s"}` }));
    if (!text) return sections.length ? sections : [{ kind: "pick-section", groupName: "Saved links", title: "Saved links", subtitle: "New section" }];
    const found = rank(text, sections, 60);
    return exact(sections) ? found : [...found, { kind: "pick-section", groupName: text, title: `New section “${text}”` }];
  }
  if (task.where) {
    const how = [
      { kind: "pick-how", follow: true, title: "Move and switch", subtitle: `Send ${tabName()} to ${task.ws.name} and go there now` },
      { kind: "pick-how", title: "Move only", subtitle: `Send ${tabName()} to ${task.ws.name} and stay here` },
    ];
    return text ? rank(text, how) : how;
  }
  const groups = Object.entries(task.ws.groups || {}).map(([id, g]) => ({ kind: "pick-section", group: id, title: g.title || "Unnamed group", subtitle: "Tab group" }));
  const loose = { kind: "pick-section", title: "No group", subtitle: "With the workspace's other tabs" };
  if (!text) return [loose, ...groups];
  const found = rank(text, [...groups, loose], 60);
  return exact(groups) ? found : [...found, { kind: "pick-section", groupName: text, title: `New tab group “${text}”` }];
}

// The screen this page is on, without the menu bar and the like.
const thisScreen = () => ({ left: screen.availLeft || 0, top: screen.availTop || 0, width: screen.availWidth, height: screen.availHeight });
const COMMANDS = [
  { kind: "command", drawn: "window-icon", title: "Open new window", also: ["New window", "Create window"], subtitle: "On this screen", run: () => send("newWindow", { windowId: targetWindow, screen: thisScreen() }) },
  { kind: "command", drawn: "private-icon", title: "Open new private window", also: ["New private window", "Private window", "Incognito"], subtitle: "On this screen; TabStead keeps nothing of it", run: () => send("newWindow", { windowId: targetWindow, screen: thisScreen(), incognito: true }) },
  { kind: "command", drawn: "moon-icon", title: "Suspend other tabs", subtitle: "Free memory now", run: () => send("suspendOthers") },
  { kind: "command", title: "Settings", subtitle: "Sync, search engines, tab suspension", run: () => chrome.runtime.openOptionsPage() },
];

// ---- closing ---------------------------------------------------------------

const count = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const cut = (text, most) => (text.length > most ? text.slice(0, most - 2).trimEnd() + "…" : text);
const quoted = (text, most = 42) => `“${cut(text, most)}”`;
const CLOSE_KEY = MOD === "⌘" ? "⌘⌫" : "Ctrl+Backspace";
const UNDO_KEY = MOD === "⌘" ? "⌘Z" : "Ctrl+Z";

// Commands that close things. They leave Open / Find open, so that ⌘Z can
// bring back what they closed.
function closeCommands() {
  const c = data.counts || {};
  return [
    { kind: "command", drawn: "close-icon", stays: true, title: "Close other tabs", also: ["Close others"], subtitle: c.otherTabs ? `${count(c.otherTabs, "tab")} in this window; pinned ones stay` : "This window has no other tabs", run: () => closeMany("closeOtherTabs", { windowId: targetWindow }, "No other tabs to close") },
    { kind: "command", drawn: "close-icon", stays: true, title: "Close duplicate tabs", also: ["Duplicates", "Close duplicates"], subtitle: c.duplicatesHere ? `${count(c.duplicatesHere, "tab")} in this window, one of each page stays` : "None in this window", run: () => closeMany("closeDuplicates", { windowId: targetWindow }, "No duplicate tabs in this window") },
    { kind: "command", drawn: "close-icon", stays: true, title: "Close duplicate tabs in every window", also: ["Duplicates everywhere"], subtitle: c.duplicatesEverywhere ? `${count(c.duplicatesEverywhere, "tab")}, one of each page stays` : "None in any window", run: () => closeMany("closeDuplicates", { windowId: targetWindow, everywhere: true }, "No duplicate tabs anywhere") },
    TASKS.site,
    { kind: "command", drawn: "close-icon", stays: true, title: "Close other workspaces", also: ["Close other windows"], subtitle: closeOthersSays(), run: () => closeOthers() },
    TASKS.archive,
  ];
}
const commands = () => [...COMMANDS.slice(0, -1), ...closeCommands(), COMMANDS.at(-1)];

// What ⌘⌫ does on a row, if anything.
function closable(item) {
  if (!item || task) return "";
  if (item.kind === "tab") return "close tab";
  if (item.kind === "workspace" && item.open && !item.archived) return item.unsaved ? "close window" : "close workspace";
  if (item.kind === "link" && !item.archived) return "remove link";
  return "";
}

// Remember how to bring back what was just closed, and say so.
function undoable(what, run) {
  undos.push({ what, run });
  toast(what, `${UNDO_KEY} undo`, 5000);
}

async function undo() {
  const last = undos.pop();
  if (!last) return;
  try {
    await last.run();
    toast("Brought back", last.what.replace(/^(Closed|Removed|Archived) /, ""));
  } catch (err) {
    toast("Couldn't bring it back", err.message);
  }
  await reload();
}

// ⌘⌫ on a row. An unsaved window takes a second press: its tabs aren't kept.
async function closeRow(item) {
  try {
    if (item.kind === "tab") {
      const closed = await send("closeTabs", { tabIds: [item.tabId] });
      undoable(`Closed ${quoted(item.title)}`, () => send("reopenTabs", { tabs: closed }));
    } else if (item.kind === "workspace") {
      if (item.unsaved && confirming?.wsId !== item.wsId) {
        confirming = { wsId: item.wsId };
        showHints();
        return toast(`Its ${count(item.tabCount, "tab")} ${item.tabCount === 1 ? "isn't" : "aren't"} saved`, `${CLOSE_KEY} again to close it`, 5000);
      }
      confirming = null;
      await closeWorkspaces([item.wsId]);
    } else if (item.kind === "link") {
      await send("removeLink", { wsId: item.wsId, linkId: item.linkId });
      undoable(`Removed ${quoted(item.title)}`, () => send("addLink", { wsId: item.wsId, url: item.url, title: item.title, note: item.note, groupId: item.groupId, index: item.linkIndex }));
    }
  } catch (err) {
    return toast("Couldn't close that", err.message);
  }
  await reload(); // `selected` stays where it was: on the row that came next
}

async function closeWorkspaces(wsIds) {
  const closed = await send("closeWorkspaces", { wsIds });
  if (!closed.length) return toast("Nothing to close");
  undoable(closed.length === 1 ? `Closed ${quoted(closed[0].name)}` : `Closed ${count(closed.length, "workspace")}`, () => send("reopenWorkspaces", { closed }));
}

// Back to the start, after a command that closed things.
async function backHome() {
  task = null;
  input.value = "";
  selected = null;
  results.scrollTop = 0;
  await reload();
}

// Close other tabs, Close duplicate tabs, a site's tabs: tabs, by the request `type`.
async function closeMany(type, args, none) {
  const closed = await send(type, args);
  if (!closed.length) return toast(none);
  undoable(`Closed ${count(closed.length, "tab")}`, () => send("reopenTabs", { tabs: closed }));
  await backHome();
}

const otherOpen = () => data.workspaces.filter((w) => w.open && !w.archived && w.id !== data.currentWorkspace);
function closeOthersSays() {
  const others = otherOpen();
  const unsaved = others.filter((w) => w.unsaved).length;
  if (!others.length) return "No other workspace is open";
  return [count(others.length, "window"), unsaved ? `${unsaved} of them not saved: you'll be asked` : "each saved first"].join(" · ");
}

async function closeOthers() {
  const others = otherOpen();
  if (!others.length) return toast("No other workspace is open");
  // Unsaved windows lose their tabs: ask first.
  if (others.some((w) => w.unsaved)) {
    task = { verb: "others" };
    input.value = "";
    selected = null;
    results.scrollTop = 0;
    return render();
  }
  await closeWorkspaces(others.map((w) => w.id));
  await backHome();
}

function othersChoice() {
  const others = otherOpen();
  const saved = others.filter((w) => !w.unsaved);
  const unsaved = others.filter((w) => w.unsaved);
  const names = (list) => list.map((w) => w.name).join(", ");
  const tabs = unsaved.reduce((n, w) => n + w.tabCount, 0);
  return [
    { kind: "pick-others", wsIds: saved.map((w) => w.id), title: "Keep unsaved windows open", subtitle: saved.length ? `Close ${count(saved.length, "workspace")}: ${names(saved)}` : "Nothing else is open: this closes nothing" },
    { kind: "pick-others", wsIds: others.map((w) => w.id), title: "Close unsaved windows too", subtitle: `Their ${count(tabs, "tab")} ${tabs === 1 ? "isn't" : "aren't"} saved: ${names(unsaved)}` },
  ];
}

// The sites of the open tabs, the one with the most tabs first. Pinned tabs stay.
const hostOf = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};
function sites(only = null) {
  const found = new Map();
  for (const t of data.liveTabs) {
    const host = hostOf(t.url);
    if (!host || t.pinned || (only && !only(host))) continue;
    if (!found.has(host)) found.set(host, []);
    found.get(host).push(t);
  }
  return [...found]
    .map(([host, tabs]) => {
      const windows = new Set(tabs.map((t) => t.windowId)).size;
      return { kind: "do-site", host, favUrl: tabs[0].url, tabIds: tabs.map((t) => t.tabId), title: host, subtitle: [count(tabs.length, "tab"), windows > 1 ? `in ${windows} windows` : ""].filter(Boolean).join(" ") };
    })
    .sort((a, b) => b.tabIds.length - a.tabIds.length || a.title.localeCompare(b.title));
}

// "close github.com" (or "close github"): one row that closes that site's tabs.
function closeSiteRow(text) {
  const m = /^close\s+(\S+)$/i.exec(text);
  if (!m) return null;
  const site = m[1].toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/^www\./, "").replace(/[/:].*$/, "");
  if (!site) return null;
  const match = (host) => (site.includes(".") ? host === site || host.endsWith("." + site) : host.split(".").includes(site));
  const tabs = sites(match).flatMap((s) => s.tabIds);
  if (!tabs.length) return null;
  return { kind: "do-site", host: site, drawn: "close-icon", tabIds: tabs, title: `Close ${count(tabs.length, "tab")} from ${site}`, subtitle: "Pinned tabs stay" };
}

async function reload() {
  const fresh = await send("paletteData", { windowId: targetWindow }).catch(() => null);
  if (!fresh) return render();
  data = { ...fresh, index: null };
  reindex();
}

// The first few results say in a second line what the page is about.
const ABOUT_ROWS = 3;
const aboutLine = (item, i) => (i < ABOUT_ROWS && item.about && !task && input.value.trim() ? h("div", { class: "about ellipsis" }, snippet(input.value, item.about)) : null);

// What a row says after its title. A page starts with its site, as in the
// open tabs; one found by its address shows the address instead, since the
// title alone wouldn't explain why it is listed.
const PAGES = ["tab", "saved", "link", "page", "bookmark"];
const siteOf = (url) => bareUrl(url).replace(/\/.*$/, "");
function detail(item, i) {
  if (item.kind === "closed") return `${bareUrl(item.url).replace(/\/$/, "")} · ${ago(item.at)}`;
  if (!PAGES.includes(item.kind)) return item.subtitle || "";
  const text = input.value.trim();
  // Found by its description, which the first few rows show below (see aboutLine).
  const about = text && onlyByAbout(text, item);
  const where = text && !about && foundByUrl(text, item) ? bareUrl(item.url).replace(/\/$/, "") : siteOf(item.url);
  return [where, item.subtitle, about && i >= ABOUT_ROWS ? snippet(text, item.about) : ""].filter(Boolean).join(" · ");
}

// The open tabs (⌘⇧A): the window you are in first, then the one you used
// last, and so on; each under its workspace's name, in its order there.
// Before you type, a row says only its site: the heading says where it is.
function switcher() {
  const names = Object.fromEntries(data.workspaces.map((w) => [w.id, [w.icon, w.name].filter(Boolean).join(" ")]));
  const tabs = data.index.filter((i) => i.kind === "tab");
  return tabsByWindow(tabs, targetWindow, data.windowOrder).map(({ windowId, tabs }) => {
    const list = tabs.map((t) => (input.value.trim() ? t : { ...t, subtitle: "" }));
    list.head = [names[tabs[0].wsId] || "Window", windowId === targetWindow ? "this window" : ""].filter(Boolean).join(" · ");
    return list;
  });
}

// ⌘⌫ (Ctrl+Backspace) closes the tab or workspace of the row you are on
// (see closeRow); so does Delete with nothing typed. The list stays, on the
// row that came next. On any other row, ⌘⌫ is left to the box.
const withMod = (e) => (MOD === "⌘" ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey);
const wantsClose = (e) => (e.key === "Backspace" && !e.shiftKey && !e.altKey && withMod(e)) || (e.key === "Delete" && !input.value && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey);
const wantsUndo = (e) => e.key.toLowerCase() === "z" && !e.shiftKey && !e.altKey && withMod(e);

// The list before anything is typed: open workspaces, the few you had open
// last, tabs you were on lately, then what else you can do. The other
// workspaces are a few keystrokes away.
const HOME = { recent: 3, tabs: 5, closed: 3 };
function home() {
  const lastSeen = {}; // workspace → when you last looked at a tab of it
  for (const t of data.liveTabs) if (t.wsId) lastSeen[t.wsId] = Math.max(lastSeen[t.wsId] || 0, t.at);
  const when = (w) => Math.max(w.recent, w.seen, (w.open && lastSeen[w.wsId]) || 0);
  const workspaces = data.index
    .filter((i) => i.kind === "workspace" && !i.archived)
    // The one you are in comes last: you are there already.
    .sort((a, b) => Number(a.current) - Number(b.current) || when(b) - when(a) || a.title.localeCompare(b.title));

  // Tabs waiting in the parking window are as good as open.
  const seen = new Set(data.currentTab ? [pageKey(data.currentTab.url)] : []);
  const once = (i) => !seen.has(pageKey(i.url)) && seen.add(pageKey(i.url));
  const open = data.index
    .filter((i) => i.kind === "tab" || (i.kind === "saved" && i.running))
    // A tab making a sound goes first: it is often the one you are after.
    .sort((a, b) => Number(!!b.playing) - Number(!!a.playing) || b.at - a.at)
    .filter(once);
  const elsewhere = new Set(data.index.filter((i) => i.kind === "tab" || i.kind === "saved").map((i) => pageKey(i.url)));
  const gone = pages.filter((p) => !elsewhere.has(pageKey(p.url))).filter(once);

  const section = (head, list) => list.map((item, i) => (i ? item : { ...item, head }));
  return [
    ...section("Open", workspaces.filter((w) => w.open)),
    ...section("Recent", workspaces.filter((w) => !w.open).slice(0, HOME.recent)),
    ...section("Tabs", [...open.slice(0, HOME.tabs), ...gone.slice(0, HOME.closed)]),
    ...section("Commands", [...taskItems(), BOOKMARKS_ITEM, ...commands()]),
  ];
}

const atHome = () => !engine && !task && !input.value.trim();

// What ↵ takes to begin with: the first row, but not the workspace you are in.
function firstPick() {
  if (!atHome() || !items[0]?.current) return 0;
  return Math.max(0, items.findIndex((i) => !i.current && ["workspace", "tab", "saved", "closed"].includes(i.kind)));
}

// Not between pressing the mouse on a row and letting go: the row would be
// another by then, and the click lost.
let pressed = false;
let overdue = false;
results.addEventListener("pointerdown", () => (pressed = true));
for (const type of ["pointerup", "pointercancel", "blur"])
  window.addEventListener(type, () => {
    pressed = false;
    if (overdue) setTimeout(refresh); // after the click
  });

// More came in, which may push rows down: stay on the one you had reached.
function refresh() {
  overdue = pressed;
  if (pressed) return;
  const on = atHome() ? items[selected] : null;
  if (on) {
    const at = compute().findIndex((i) => ["kind", "title", "url", "wsId", "tabId"].every((k) => i[k] === on[k]));
    if (at >= 0) selected = at;
  }
  render();
}

function compute() {
  const q = input.value;
  const text = q.trim();
  const engines = data.settings.engines || [];
  const fallback = engines.find((e) => e.id === data.settings.defaultEngine) || engines[0];

  if (task) return computeTask(text);
  if (tabsOnly) return text ? rank(text, switcher().flat()) : switcher().flatMap((list) => list.map((item, i) => (i ? item : { ...item, head: list.head })));
  if (engine === BOOKMARKS) {
    // Everything you have kept: links saved in workspaces, then the browser's bookmarks.
    const kept = [...data.index.filter((i) => (i.tags || []).includes("Saved link")), ...bookmarks];
    return text ? tuckArchived(rank(text, kept, 60)) : kept.filter((i) => !i.archived).slice(0, 60);
  }
  if (engine?.wsId) {
    // One workspace's own things: its tabs (open ones first), then its saved links.
    const order = { tab: 0, saved: 1, page: 1, link: 2 };
    // They go without the workspace's name: it is on all of them, so a word of it would find everything.
    const inside = data.index
      .filter((i) => i.wsId === engine.wsId && i.kind in order)
      .sort((a, b) => order[a.kind] - order[b.kind])
      .map((i) => ({ ...i, subtitle: i.within || "" }));
    return text ? rank(text, inside, 60) : inside.slice(0, 200);
  }
  if (engine) {
    return text ? [{ kind: "search", engine, query: text, title: `Search ${engine.name} for “${text}”` }] : [];
  }

  if (!text) {
    if (!listWhenEmpty) return [];
    return home();
  }

  const out = [];
  const url = asUrl(text);
  if (url) out.push({ kind: "url", url, typed: text, title: `Open ${text}`, subtitle: url });

  const keyword = keywordQuery(q.trimStart(), engines);

  const site = closeSiteRow(text);
  if (site) out.push(site);

  const found = rank(text, [...data.index, ...taskItems(), BOOKMARKS_ITEM, ...commands()]);
  // Something named exactly what was typed is what was meant: it goes above
  // everything, whatever kind of thing it is.
  const exact = found.filter((i) => isExact(text, i));
  out.unshift(...exact);
  // An engine's shortcut, typed alone ("yt") or with a search ("yt cats"), is
  // above even that: nothing else is typed that way on purpose.
  if (keyword) out.unshift({ kind: "search", ...keyword, title: `Search ${keyword.engine.name} for “${keyword.query}”` });
  const said = found.filter((i) => onlyByAbout(text, i)); // found by their description alone
  const ranked = found.filter((i) => !exact.includes(i) && !said.includes(i));
  const suggestions = matchEngines(text, engines)
    .slice(0, 3)
    .map((e) => ({ kind: "engine", engine: e, title: `Search ${e.name}`, subtitle: "then type your query", hint: "Tab" }));
  const shortcut = suggestions.find((s) => s.engine.keyword && s.engine.keyword.toLowerCase() === text.toLowerCase());
  if (shortcut) suggestions.splice(suggestions.indexOf(shortcut), 1), out.unshift(shortcut);
  // Workspaces first: that is most likely what you are after. Then the tabs
  // you have open, ahead of closed tabs and saved links, and bookmarks last.
  const workspaces = ranked.filter((i) => i.kind === "workspace");
  const tabs = ranked.filter((i) => i.kind === "tab");
  const rest = ranked.filter((i) => i.kind !== "workspace" && i.kind !== "tab");
  const strong = rest.filter((i) => scoreItem(text, i) >= STRONG);
  const weak = rest.filter((i) => !strong.includes(i));
  // A bookmark whose page is already listed as an open tab isn't listed again.
  const listed = new Set(tabs.map((i) => i.url));
  out.push(...workspaces, ...tabs, ...strong, ...suggestions, ...weak, ...rank(text, bookmarks.filter((b) => !listed.has(b.url)), 8));

  if (fallback && !keyword) out.push({ kind: "search", engine: fallback, query: text, title: `Search ${fallback.name} for “${text}”` });
  // Below the web search: there is so much of these that they would often take ↵ otherwise.
  out.push(...said.filter((i) => !i.archived).slice(0, 8), ...said.filter((i) => i.archived));
  out.push(...rank(text, closed, 8));
  out.push({ kind: "new-workspace", name: text, title: `New workspace “${text}”` });
  return tuckArchived(out);
}

function glyph(item) {
  if (item.url && item.kind !== "url") return favicon(item.url);
  if ((item.kind === "engine" || item.kind === "search") && engineIcons[item.engine?.id]) return engineIcon(item.engine);
  if (item.favUrl) return favicon(item.favUrl);
  if (item.icon) return h("span", { class: "glyph emoji" }, item.icon);
  const drawn = item.drawn || (item.kind === "engine" || item.kind === "search" ? "search-icon" : "");
  if (drawn) return h("span", { class: "glyph" }, h("span", { class: drawn }));
  const symbol = { workspace: "▦", "pick-ws": item.ws?.fresh ? "+" : "▦", "pick-window": "▦", "pick-section": item.groupName ? "+" : "▤", "pick-how": item.follow ? "↗" : "→", "pick-keep": "▤", archived: item.open ? "⌄" : "›", task: item.verb === "move" ? "→" : item.verb === "keep" ? "▦" : item.verb === "icon" ? "☺" : item.verb === "rename" ? "✎" : "★", "do-rename": "✎", "do-icon": "×", "do-archive": "▦", "pick-others": item.wsIds?.length === otherOpen().length ? "×" : "▦", url: "↗", command: "›", "new-workspace": "+" }[item.kind] || "·";
  return h("span", { class: "glyph" }, symbol);
}

function render() {
  if (!data) return; // still loading; what was typed is picked up when it arrives
  items = compute();
  selected = selected === null ? firstPick() : Math.min(selected, Math.max(0, items.length - 1));
  chip.hidden = !engine && !task;
  const chosen = task?.verb === "window" ? task.asks : task ? [task.verb === "icon" && here()?.icon ? "Update icon" : TASKS[task.verb].title.replace(/…$/, ""), task.verb === "icon" || task.verb === "rename" ? here()?.name : task.ws?.name || task.pick?.name, task.where?.label].filter(Boolean).join(" › ") : engine ? [engine.icon, engine.name].filter(Boolean).join(" ") : "";
  const wearer = task ? task.engine : engine;
  const worn = engineIcons[wearer?.id] || ""; // an engine's icon, as on its row
  // Left alone while you type, so the icon doesn't blink.
  if (chip.textContent !== chosen || chipIcon !== worn) {
    chipIcon = worn;
    chip.replaceChildren(...(worn ? [engineIcon(wearer)] : []), chosen);
  }
  input.placeholder = task
    ? task.verb === "window"
      ? "Which window or workspace?"
      : task.verb === "engine"
      ? task.pick
        ? "Shortcut, then a name if you like"
        : "Paste the address of a search you did there"
      : task.verb === "icon"
      ? "Search, or paste an emoji"
      : task.verb === "rename"
      ? "New name"
      : task.verb === "keep"
      ? `Name it, or keep “${unsavedHere()?.name || ""}”`
      : task.verb === "site"
      ? "Which site? Its tabs close"
      : task.verb === "archive"
      ? "Which workspace?"
      : task.verb === "others"
      ? "Close the unsaved windows too?"
      : !task.ws
      ? "Which workspace? Type a name for a new one"
      : task.where
        ? "Go there too, or stay here?"
        : task.verb === "save"
        ? "Which section? Type a name for a new one"
        : "Which tab group? Type a name for a new one"
    : engine
      ? engine.wsId
        ? "Find one of its tabs or saved links"
        : `Search ${engine.local ? engine.name.toLowerCase() : engine.name}…`
      : tabsOnly
      ? "Find an open tab"
      : "Find a workspace, tab or saved link, or name a search engine";

  changed({ active: !!engine || !!task || !!input.value.trim() });
  if (!items.length) {
    results.replaceChildren(h("div", { class: "none" }, task ? (task.verb === "window" ? "No window or workspace by that name" : task.verb === "engine" ? engineNote(input.value.trim()) : task.verb === "icon" ? "No icon by that name. You can paste any emoji." : task.verb === "rename" ? "Type the new name. An emoji in front of it becomes the icon." : task.verb === "site" ? "No open tab is from a site like that" : task.verb === "archive" ? "No workspace by that name" : task.verb === "others" ? "Keep them, or close them too" : task.where ? "Move and switch, or Move only" : "No workspace matches") : engine === BOOKMARKS ? (input.value.trim() ? "No bookmark or saved link matches" : "No bookmarks or saved links") : engine?.wsId ? (input.value.trim() ? "No tab or saved link of this workspace matches" : "This workspace has no tabs or saved links") : engine ? "Type your search, then press Enter" : tabsOnly ? (input.value.trim() ? "No open tab matches" : "No open tabs") : "Nothing found"));
  } else {
    const rows = items.map((item, i) =>
        item.kind === "do-icon" && item.icon ? null : h(
          "div",
          {
            class: `item${i === selected ? " selected" : ""}${item.kind === "archived" ? " archived-toggle" : ""}${item.kind === "closed" ? " closed" : ""}${tabsOnly && item.asleep ? " asleep" : ""}${!task && splitWith(item) ? " splittable" : ""}`,
            onclick: (e) => choose(item, e),
            onmousemove: (e) => {
              hold(e); // it may have been down before this page had the keyboard
              if (selected !== i) {
                selected = i;
                mark();
              }
            },
          },
          glyph(item),
          h("div", { class: "text" }, h("span", { class: "title ellipsis" }, item.title), h("span", { class: "subtitle ellipsis" }, detail(item, i)), songLine(item), aboutLine(item, i)),
          item.side ? h("span", { class: `split-mark ${item.side}`, title: SIDES[item.side], role: "img", "aria-label": SIDES[item.side] }) : null,
          playingMark(item),
          playButton(item),
          // "Playing" is there to be found by; the bars show it.
          (item.tags || []).filter((tag) => tag !== "Playing").map((tag) => h("span", { class: tag === "Open tab" ? "tag open" : "tag" }, tag)),
          // The side panel's mark: filled when the workspace is open, hollow when it is not.
          (item.kind === "workspace" && !item.archived) || item.kind === "do-archive" || (item.kind === "pick-ws" && !item.ws.fresh) || (item.kind === "pick-window" && !item.fresh)
            ? h("span", { class: `dot${item.open ? " open" : ""}`, title: item.open ? "Open" : "Closed", role: "img", "aria-label": item.open ? "Open" : "Closed" })
            : null,
          item.hint ? h("span", { class: "hint" }, item.hint) : null,
          // Shown on the selected row after ⇧⇥.
          !task && splitWith(item) ? h("span", { class: "split-to" }, h("i"), "Left side") : null
        )
    );
    const headed = () => rows.flatMap((row, i) => (items[i].head ? [h("div", { class: "group" }, items[i].head), row] : [row]));
    results.replaceChildren(...(task?.verb === "icon" ? iconGrid(rows) : headed()));
  }
  showHints();
}

// While ⌘ (Ctrl) is held, the row you are on says what ↵ or a click does then:
// a search or a page asks where to open, an open tab where to move.
let held = false;
function hold(e) {
  const now = !!e && (MOD === "⌘" ? e.metaKey : e.ctrlKey);
  if (now === held) return;
  held = now;
  nameHeld();
}
function nameHeld() {
  if (task) return;
  const rows = choices();
  for (const [i, item] of items.entries()) {
    const title = rows[i]?.querySelector(".title");
    const says = (held && i === selected && sendable(item)?.held) || item.title;
    if (title && title.textContent !== says) title.textContent = says;
  }
}
for (const type of ["keydown", "keyup"]) window.addEventListener(type, hold, true);
window.addEventListener("blur", () => hold(null));

function showHints() {
  nameHeld();
  results.classList.toggle("split-left", toLeft);
  if (toLeft) return hints.replaceChildren(h("span", { class: "does" }, splitWith(items[selected]) ? "↵ open it on the left, beside this tab" : "Choose a tab or a page to go on the left"), h("span", {}, "⇧⇥ never mind"));
  hints.replaceChildren(
    ...(task
      ? [h("span", { class: "does" }, task.verb === "window" ? (task.tabId != null ? "↵ move it there and switch" : task.engine ? "↵ search there" : "↵ open it there") : task.verb === "engine" ? (task.pick ? "↵ add it" : "↵ your search goes there") : task.verb === "icon" ? `↵ ${items[selected]?.title || "choose"}` : task.verb === "rename" ? "↵ rename" : task.verb === "keep" ? "↵ save the workspace there" : task.verb === "site" ? "↵ close its tabs" : task.verb === "archive" ? "↵ archive it" : task.verb === "others" ? "↵ close" : task.ws ? (task.verb === "move" ? "↵ move the tab here" : "↵ save the tab here") : "↵ choose"), h("span", {}, "⌫ back"), h("span", {}, "esc close")]
      : engine
      ? [h("span", {}, engine.local ? "↵ open" : "↵ search"), h("span", {}, modHint(items[selected]) || `${MOD}↵ choose window`), h("span", {}, "⇧↵ split right"), h("span", {}, "⇧⇥ split left"), engine.local ? h("span", {}, `${MOD}C copy link`) : null, ...closeHints(), h("span", {}, "⌫ back")].filter(Boolean)
      : tabsOnly
      ? [h("span", {}, "↵ switch"), h("span", {}, `${MOD}↵ move to…`), ...closeHints(), h("span", {}, `${MOD}C copy link`), h("span", {}, `${PLAY_KEY} pause`), h("span", {}, "⇧↵ split right"), h("span", {}, "esc close")]
      : mainHints())
  );
}

// What ⌘↵ does on a row, if anything.
function modHint(item) {
  if (item?.kind === "workspace") return `${MOD}↵ new window`;
  const what = sendable(item);
  return what ? (what.tabId != null ? `${MOD}↵ move to…` : `${MOD}↵ choose window`) : "";
}

// Only what works on the row you are on, so that it all fits on one line.
function mainHints() {
  const at = items[selected];
  return [
    h("span", {}, "↵ open"),
    !at || modHint(at) ? h("span", {}, at ? modHint(at) : `${MOD}↵ new window`) : null,
    !at || splitWith(at) ? [h("span", {}, "⇧↵ split right"), h("span", {}, "⇧⇥ split left")] : null,
    !at || at.shows || at.url ? h("span", {}, `${MOD}C copy link`) : null,
    at?.kind === "workspace" ? h("span", {}, "⇥ look inside") : null,
    ...closeHints(),
    h("span", {}, "esc close"),
  ]
    .flat()
    .filter(Boolean);
}

// What ⌘⌫ does on the row you are on, and that ⌘Z can bring something back.
function closeHints() {
  const at = items[selected];
  const does = closable(at);
  return [
    does ? h("span", { class: "close-key" }, `${CLOSE_KEY} ${confirming && confirming.wsId === at.wsId ? "again to close" : does}`) : null,
    undos.length ? h("span", {}, `${UNDO_KEY} undo`) : null,
  ].filter(Boolean);
}

// What a row puts beside the tab you are on: an open tab ({ tabId }) or a
// page ({ url }). Workspaces, commands and the rest can't go there.
function splitWith(item) {
  if (!item) return null;
  if (item.kind === "tab" || (item.kind === "bookmark" && item.tabId)) return { tabId: item.tabId };
  if (["saved", "link", "page", "bookmark", "closed", "url"].includes(item.kind)) return { url: item.shows || item.url };
  if (item.kind === "search") return { url: engineUrl(item.engine, item.query) };
  return null;
}

async function split(item, side) {
  try {
    await send("splitBeside", { ...splitWith(item), side, windowId: targetWindow, anchorTabId: await splitFrom() });
  } catch (err) {
    results.replaceChildren(h("div", { class: "none error" }, err.message));
    return;
  }
  toLeft = false;
  done(item, { split: side });
}

// ↵ or a click: ⌘/Ctrl to choose the window (a workspace gets a new one), Shift (or ⇧⇥ before) for a split view.
function choose(item, e) {
  const side = !task && splitWith(item) && !e.metaKey && !e.ctrlKey && (toLeft ? "left" : e.shiftKey ? "right" : "");
  if (side) return split(item, side);
  run(item, e.metaKey || e.ctrlKey);
}

// Three bars that move while a tab plays: grey and struck through when it
// is muted. A workspace says how many of its tabs play, if more than one.
function playingMark(item) {
  if (!item.playing || item.archived) return null;
  const n = typeof item.playing === "number" ? item.playing : 1;
  const says = `${n > 1 ? `${n} tabs playing` : "Playing"}${item.muted ? ", muted" : ""}`;
  return h("span", { class: `eq${item.muted ? " muted" : ""}`, title: says, role: "img", "aria-label": says }, h("i"), h("i"), h("i"), n > 1 ? h("b", {}, String(n)) : null);
}

// What plays: "♪ So What · Miles Davis" under the row, or "Paused · …".
function songLine(item) {
  if (item.archived || !(item.paused || (item.playing && item.song))) return null;
  const song = item.song ? [h("b", {}, item.song.title), item.song.artist ? ` · ${item.song.artist}` : ""] : [];
  return h("div", { class: "about song ellipsis" }, item.paused ? ["Paused", ...(song.length ? [" · ", ...song] : [])] : ["♪ ", ...song]);
}

// What ⌘P pauses or starts again on a row: [tab ids], and which it does.
function playable(item) {
  if (!item || item.archived) return null;
  if (item.kind === "workspace") return item.playTabs?.length ? { tabs: item.playTabs, play: false } : null;
  if (item.playTab == null || !(item.playing || item.paused)) return null;
  return { tabs: [item.playTab], play: !!item.paused };
}

// A round button: pause on the row you are on while it plays, ▶ on a paused one.
function playButton(item) {
  const can = playable(item);
  if (!can) return null;
  const says = can.play ? "Play" : "Pause";
  return [
    h("span", { class: "hint play-key" }, PLAY_KEY),
    h("button", { class: `play-pause${can.play ? " play" : ""}`, title: `${says} (${PLAY_KEY})`, "aria-label": says, tabIndex: -1, onclick: (e) => (e.stopPropagation(), togglePlay(item)) }),
  ];
}

async function togglePlay(item) {
  const can = playable(item);
  if (!can) return toast("Nothing playing here", "Go to a tab that plays to pause it");
  const outcomes = await Promise.allSettled(can.tabs.map((tabId) => send("setPlaying", { tabId, play: can.play })));
  for (const [i, tabId] of can.tabs.entries()) {
    if (outcomes[i].status !== "fulfilled") continue;
    media[tabId] = { title: "", artist: "", ...media[tabId], state: can.play ? "playing" : "paused" };
    // Started again: it plays now, before the browser has heard it.
    if (can.play) for (const t of [...data.liveTabs, ...data.workspaces.flatMap((w) => w.tabs)]) if ((t.tabId ?? t.liveTabId) === tabId) t.playing = true;
  }
  const failed = outcomes.find((r) => r.status === "rejected");
  if (failed) toast(failed.reason?.message || "Couldn't do that");
  reindex();
}

function reindex() {
  data.index = buildIndex();
  label();
  refresh();
}

// Icons sit side by side under the name of their set; a row that is not an
// icon (Remove) keeps its place below them.
function iconGrid(rows) {
  const out = [];
  let grid = null;
  for (const [i, item] of items.entries()) {
    if (rows[i]) {
      out.push(rows[i]);
      continue;
    }
    if (item.set) out.push(h("div", { class: "emoji-set" }, item.set));
    if (item.set || !grid) out.push((grid = h("div", { class: "emoji-grid" })));
    grid.append(
      h(
        "button",
        {
          class: ["cell", i === selected && "picked", item.icon === here()?.icon && "on"].filter(Boolean).join(" "),
          title: item.title,
          tabIndex: -1,
          onclick: () => run(item),
          onmousemove: () => {
            if (selected === i) return;
            selected = i;
            mark(false);
          },
        },
        item.icon
      )
    );
  }
  return out;
}

const choices = () => [...results.querySelectorAll(".item, .cell")];

function mark(scroll = true) {
  if (confirming && items[selected]?.wsId !== confirming.wsId) confirming = null;
  if (task?.verb !== "icon") showHints();
  const els = choices();
  els.forEach((el, i) => el.classList.toggle(el.classList.contains("cell") ? "picked" : "selected", i === selected));
  if (scroll && selected === 0) results.scrollTop = 0; // with the heading above it
  else if (scroll) els[selected]?.scrollIntoView({ block: "nearest" });
  if (task?.verb === "icon") hints.querySelector(".does").textContent = `↵ ${items[selected]?.title || "choose"}`;
}

function enterEngine(e, by = null) {
  engine = e;
  spaced = by;
  toLeft = literal = false;
  input.value = "";
  selected = null;
  results.scrollTop = 0; // a new list starts at its top
  render();
}

// The engine whose shortcut is all there is in the box, with the caret after it.
function shortcutTyped() {
  if (engine || task || tabsOnly || literal || !input.value || input.selectionStart !== input.value.length) return null;
  return (data?.settings.engines || []).find((e) => e.keyword && e.keyword.toLowerCase() === input.value.toLowerCase());
}

async function run(item, newWindow = false) {
  if (!item) return;
  if (item.kind === "engine") return enterEngine(item.engine);
  if (newWindow && !task && sendable(item)) return askWindow(item);
  if (item.kind === "archived") {
    showArchived = !showArchived;
    return render(); // the selection stays on this row
  }
  const fresh = item.kind === "pick-ws" && item.ws.fresh;
  if (item.kind === "task" || (item.kind === "pick-ws" && !(fresh && task.verb === "save"))) {
    toLeft = false;
    task = item.kind === "task" ? { verb: item.verb, ws: null } : { ...task, ws: item.ws };
    if (fresh) task.where = { label: "" }; // it has no tab groups to choose from
    input.value = task.verb === "rename" ? here().name : "";
    if (task.verb === "rename") input.select();
    if (task.verb === "engine") {
      // On a page of results already: that is likely the search to add.
      const url = data.currentTab?.url || "";
      if (engineChoices(url).some((c) => c.sure && c.query)) {
        input.value = url;
        input.select();
        lookup(url).then(() => task?.verb === "engine" && !task.pick && render());
      }
    }
    if (task.verb === "icon") loadEmojiNames().then(() => task?.verb === "icon" && render());
    selected = null;
    results.scrollTop = 0; // a new list starts at its top
    return render();
  }
  if (item.kind === "pick-engine") {
    // Then its name and shortcut, which the site's own page suggests.
    const source = input.value.trim();
    results.replaceChildren(h("div", { class: "none" }, "Looking up its name…"));
    const info = await lookup(source);
    if (task?.verb !== "engine" || task.pick || input.value.trim() !== source) return;
    const name = info.name || hostName(new URL(item.choice.url).hostname);
    const keyword = suggestKeyword(name, (data.settings.engines || []).map((e) => e.keyword));
    task = { ...task, pick: { url: item.choice.url, name, keyword, source } };
    input.value = keyword;
    input.select();
    selected = null;
    results.scrollTop = 0;
    return render();
  }
  if (item.kind === "pick-section" && task.verb === "move") {
    // One more question for a move: stay here, or go where the tab went.
    task = { ...task, where: { group: item.group, groupName: item.groupName, label: item.groupName || (item.group ? item.title : "") } };
    input.value = "";
    selected = null;
    results.scrollTop = 0; // a new list starts at its top
    return render();
  }
  try {
    if (item.kind === "do-site") return void (await closeMany("closeTabs", { tabIds: item.tabIds }, "Those tabs are closed already"));
    if (item.kind === "pick-others") {
      if (item.wsIds.length) await closeWorkspaces(item.wsIds);
      return void (await backHome());
    }
    if (item.kind === "do-archive") {
      await send("archiveWorkspace", { wsId: item.wsId });
      undoable(`Archived ${quoted(item.title)}`, async () => {
        await send("restoreWorkspace", { wsId: item.wsId });
        if (item.open) await send("open", { wsId: item.wsId, newWindow: true });
      });
      return void (await backHome());
    }
    if (fresh) await send("saveTabTo", { tabId: data.currentTab.tabId, newWorkspace: item.ws.name }); // nor any sections
    if (item.kind === "pick-section") {
      await send("saveTabTo", { tabId: data.currentTab.tabId, wsId: task.ws.id, groupName: item.groupName, groupId: item.groupId });
    }
    if (item.kind === "move-out") await send("moveTabOut", { tabId: data.currentTab.tabId, screen: thisScreen(), incognito: !!item.incognito });
    if (item.kind === "do-engine") {
      const added = await send("addEngine", { name: item.name, keyword: item.keyword, url: item.engineUrl });
      data.settings.engines = [...(data.settings.engines || []), added];
      task = null;
      toast(`Added ${added.name}`, added.keyword ? `Type ${added.keyword} and a space to search it` : "");
      return enterEngine(added); // ready for a first search
    }
    if (item.kind === "do-rename") await send("renameWorkspace", { wsId: data.currentWorkspace, name: item.name });
    if (item.kind === "do-icon") await send("setWorkspaceIcon", { wsId: data.currentWorkspace, icon: item.icon });
    if (item.kind === "pick-keep") await send("saveWorkspace", { wsId: data.currentWorkspace, name: item.name, sectionId: item.sectionId });
    if (item.kind === "pick-how") {
      const wsId = await send("moveTabTo", { tabId: data.currentTab.tabId, wsId: task.ws.id, newWorkspace: task.ws.fresh ? task.ws.name : undefined, group: task.where.group, groupName: task.where.groupName });
      if (item.follow) await send("open", { wsId, windowId: targetWindow, url: data.currentTab.url });
    }
    if (item.kind === "workspace") await send("open", { wsId: item.wsId, windowId: targetWindow, newWindow });
    else if (item.kind === "saved") await send("open", { wsId: item.wsId, windowId: targetWindow, url: item.url });
    else if (item.kind === "link") await send("openLink", { wsId: item.wsId, windowId: targetWindow, url: item.url });
    else if (item.kind === "bookmark" && item.tabId) await send("gotoTab", { tabId: item.tabId });
    else if (item.kind === "page" || item.kind === "bookmark" || item.kind === "closed") await goTo(item.url);
    else if (item.kind === "tab") await send("gotoTab", { tabId: item.tabId });
    else if (item.kind === "url") await goTo(item.url);
    else if (item.kind === "search") await goTo(engineUrl(item.engine, item.query));
    else if (item.kind === "pick-window" && task.tabId != null) {
      const { tabId } = task;
      if (item.fresh) await send("moveTabOut", { tabId, screen: thisScreen() });
      else if (item.windowId != null) await send("moveTabToWindow", { tabId, windowId: item.windowId });
      else {
        // Onto the closed workspace's list, which then opens with the tab in front.
        const url = data.liveTabs.find((t) => t.tabId === tabId)?.url;
        await send("moveTabTo", { tabId, wsId: item.wsId });
        await send("open", { wsId: item.wsId, windowId: targetWindow, url });
      }
    }
    else if (item.kind === "pick-window") {
      const { url } = task;
      if (item.here || item.fresh) await goTo(url, !!item.fresh);
      else if (item.wsId) await send("openLink", { wsId: item.wsId, windowId: targetWindow, url });
      else await send("openUrl", { url, windowId: item.windowId });
    }
    else if (item.kind === "new-workspace") await send("createWorkspace", { name: item.name, windowId: targetWindow });
    else if (item.kind === "command") {
      await item.run();
      if (item.stays) return;
    }
  } catch (err) {
    results.replaceChildren(h("div", { class: "none error" }, err.message));
    return;
  }
  if (item.kind === "do-icon" || item.kind === "do-rename") task = null;
  done(item);
}

let lookTimer = null;
input.addEventListener("input", () => {
  // A pasted address: see what the site says about itself while you choose.
  if (task?.verb === "engine" && !task.pick) {
    clearTimeout(lookTimer);
    const text = input.value.trim();
    if (engineChoices(text).length || /^\S+\.\S+$/.test(text)) lookTimer = setTimeout(() => lookup(text).then(() => input.value.trim() === text && task?.verb === "engine" && !task.pick && render()), 300);
  }
  if (!input.value.trim()) showArchived = false; // a new search starts with them tucked away
  if (!input.value.trim()) toLeft = literal = false;
  confirming = null;
  selected = null;
  results.scrollTop = 0; // a new list starts at its top
  render();
});

// ⌘P pauses or plays the row you are on. On Windows and Linux, Ctrl+P
// already goes up the list, so it is Ctrl+Shift+P there.
const PLAY_KEY = MOD === "⌘" ? "⌘P" : "Ctrl+Shift+P";
const wantsPlay = (e) => e.key.toLowerCase() === "p" && !e.altKey && (MOD === "⌘" ? e.metaKey && !e.ctrlKey && !e.shiftKey : e.ctrlKey && e.shiftKey && !e.metaKey);

// ⌘C / Ctrl+C copies the address of the row you are on (unless you selected
// text to copy), and so does ⌘L / Ctrl+L in the Open/Find window. On the new
// tab page that goes to the address bar, as everywhere.
function wantsLink(e) {
  if (!(MOD === "⌘" ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey) || e.shiftKey || e.altKey) return false;
  const key = e.key.toLowerCase();
  return (key === "c" && input.selectionStart === input.selectionEnd && !String(getSelection())) || (key === "l" && listWhenEmpty);
}

async function copyLink(item) {
  // A tab still running in a closed workspace may have moved on since it was saved.
  const url = item?.shows || item?.url;
  if (!url) return toast("No link to copy here: go to a tab or a saved link");
  await navigator.clipboard.writeText(url).then(() => toast("Link copied", bareUrl(url)), () => toast("Couldn't copy the link"));
}

let toastTimer;
function toast(text, more, ms = 2500) {
  document.querySelector(".toast")?.remove();
  const el = h("div", { class: "toast", role: "status" }, h("b", {}, text), more ? h("span", { class: "ellipsis" }, more) : null);
  document.body.append(el);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.remove(), ms);
}

input.addEventListener("keydown", (e) => {
  if (wantsClose(e) && closable(items[selected])) {
    e.preventDefault();
    return void closeRow(items[selected]);
  }
  if (wantsUndo(e) && undos.length && !task) {
    e.preventDefault();
    return void undo();
  }
  if (wantsPlay(e)) {
    e.preventDefault(); // not the print dialog
    if (!task) togglePlay(items[selected]);
    return;
  }
  if (wantsLink(e)) {
    e.preventDefault();
    return void copyLink(items[selected]);
  }
  if (e.key === "Escape" && toLeft) {
    toLeft = false;
    return showHints();
  }
  if (e.key === "Escape") {
    if (!escapeClears || (!engine && !task && !input.value)) return cancel();
    engine = null;
    task = null;
    literal = false;
    input.value = "";
    selected = null;
    results.scrollTop = 0; // a new list starts at its top
    return render();
  }
  if (task?.verb === "icon" && /^Arrow/.test(e.key) && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey) {
    e.preventDefault();
    selected = nextCell(choices(), selected, e.key);
    return mark();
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
    if (e.repeat && task?.verb === "window") return; // still down from the ⌘↵ that asked
    choose(items[selected], e);
  } else if (e.key === " " && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && !e.isComposing && shortcutTyped()) {
    // "yt" and a space: the same as Tab on "Search YouTube".
    e.preventDefault();
    enterEngine(shortcutTyped(), input.value);
  } else if (e.key === "Tab") {
    // With nothing listed there is nothing to take: on to what is next on the page.
    if (!listWhenEmpty && !engine && !task && !input.value) return;
    e.preventDefault();
    // ⇧⇥: the next ↵ opens the row on the left of the tab you are on.
    if (e.shiftKey) {
      if (task) return;
      toLeft = !toLeft;
      return showHints();
    }
    if (engine || task || tabsOnly) return;
    // On a workspace, Tab looks inside it: just its tabs and saved links.
    const at = items[selected];
    if (at?.kind === "workspace") return enterEngine({ id: "ws:" + at.wsId, wsId: at.wsId, name: at.title, icon: at.icon, local: true });
    // Otherwise Tab takes the selected engine suggestion, or the first one on the list.
    const pick = items[selected]?.kind === "engine" ? items[selected] : items.find((i) => i.kind === "engine");
    if (pick) enterEngine(pick.engine);
  } else if (e.key === "Backspace" && (engine || task) && !input.value) {
    e.preventDefault();
    if (task?.verb === "window") {
      ({ engine, spaced, literal, selected } = task.back);
      input.value = task.back.value;
      task = null;
      return render();
    }
    // One step back: from the section to the workspace, then out.
    if (task?.pick) {
      input.value = task.pick.source; // the address again, to pick another place
      task = { ...task, pick: null };
    } else if (task?.where) task = { ...task, where: null, ws: task.ws.fresh ? null : task.ws };
    else if (task?.ws) task = { ...task, ws: null };
    else {
      if (engine && spaced) (input.value = spaced), (literal = true); // it was meant as a word
      task = engine = spaced = null;
    }
    selected = null;
    results.scrollTop = 0; // a new list starts at its top
    render();
  }
});

// Search engines wear their site's icon, if the browser has one. Those found
// before are there from the start (see load); this is for the others. An
// engine without one keeps the magnifier.
let engineIcons = {}; // engine id → its icon, a data address
let chipIcon = ""; // the one the chip wears
const engineIcon = (e) => h("img", { class: "favicon", alt: "", src: engineIcons[e.id] });
async function findEngineIcons() {
  const found = await send("engineIcons", { engines: data.settings.engines || [] }).catch(() => engineIcons);
  const news = Object.keys(found).some((id) => found[id] !== engineIcons[id]);
  engineIcons = found;
  if (news) refresh();
}

// A tab starts or stops making a sound (or is muted): the bars follow. So do
// a title and an icon that arrive late, as for a tab ⌘Z just brought back.
let soundTimer = null;
chrome.tabs.onUpdated.addListener((_id, info) => {
  if (!data || !("audible" in info || "mutedInfo" in info || "title" in info || "favIconUrl" in info)) return;
  clearTimeout(soundTimer);
  soundTimer = setTimeout(async () => {
    const fresh = await send("paletteData", { windowId: targetWindow }).catch(() => null);
    if (!fresh) return;
    media = await send("nowPlaying").catch(() => media);
    data = { ...fresh, index: null };
    reindex();
  }, 250);
});

async function load() {
  const [fresh, kept] = await Promise.all([send("paletteData", { windowId: targetWindow }), chrome.storage.local.get("engineIcons").catch(() => ({}))]);
  fresh.index = null;
  data = fresh;
  for (const e of data.settings.engines || []) if (kept.engineIcons?.[e.id]?.url === e.url) engineIcons[e.id] = kept.engineIcons[e.id].icon;
  data.index = buildIndex();
  label();
  render();
  // What plays is asked of the pages themselves, so it comes a moment later.
  send("nowPlaying")
    .then((found) => {
      media = found || {};
      reindex();
    })
    .catch(() => {});
  send("bookmarks")
    .then((list) => {
      bookmarks = list.map((b) => ({ kind: "bookmark", url: b.url, title: b.title, subtitle: b.folder }));
      label();
      refresh();
    })
    .catch(() => {});
  findEngineIcons();
  send("recentPages")
    .then((list) => {
      pages = list.map((p) => ({ kind: "closed", url: p.url, title: p.title, at: p.at, tags: ["Recently closed"] }));
      label();
      refresh();
    })
    .catch(() => {});
  return data;
}

return { load, data: () => data };
}
