// Pure data helpers. No chrome.* in here, so this file runs under node for tests.

export const LAYOUT_ID = "layout";
export const SETTINGS_ID = "settings";
export const DEFAULT_SECTION_ID = "default";

export function uid(prefix = "") {
  const bytes = crypto.getRandomValues(new Uint8Array(9));
  let s = "";
  for (const b of bytes) s += b.toString(36).padStart(2, "0");
  return prefix + s.slice(0, 14);
}

// URLs we are willing to save and reopen. New-tab pages, blank pages and
// browser-internal pages are not part of a workspace.
export function savableUrl(url) {
  return typeof url === "string" && /^(https?|file):/i.test(url);
}

// The same page, whatever place in it the address points to. A fragment with a
// slash in it is a route of its own ("#/settings", "#inbox/123"), so it counts.
export function pageKey(url) {
  return (url || "").replace(/#[^/]*$/, "");
}

export function looksLikeUrl(title) {
  if (!title) return true;
  const t = title.trim();
  if (/\s/.test(t)) return false;
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(t) || /^[\w-]+(\.[\w-]+)+(\/|:|$)/.test(t) || t.startsWith("localhost");
}

// A workspace's icon is one emoji. Typed at the start of a name ("🏠 House")
// it is taken off the name and becomes the icon.
const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u; // \u20e3: keycaps such as 1️⃣

export function asIcon(text) {
  const first = [...graphemes.segment((text || "").trim())][0]?.segment || "";
  return EMOJI.test(first) ? first : "";
}

export function splitIcon(text) {
  const clean = (text || "").trim();
  const icon = asIcon(clean);
  const name = icon ? clean.slice(icon.length).trim() : clean;
  return icon && name ? { icon, name } : { icon: "", name: clean };
}

// Same tabs in the same order and the same tab groups (titles don't count).
export function sameStructure(a = [], b = []) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i].url !== b[i].url || !!a[i].pinned !== !!b[i].pinned) return false;
    if ((a[i].group || "") !== (b[i].group || "")) return false;
  }
  // Split views: the same tabs are paired (the ids themselves don't matter).
  const pairs = (list) => list.map((t, i) => (t.split && list[i + 1]?.split === t.split ? "1" : "0")).join("");
  return pairs(normalizeSplits(a)) === pairs(normalizeSplits(b));
}

// ---- split views -----------------------------------------------------------
//
// Two tabs shown side by side carry the same `split: <id>`. The browser's
// rules: exactly two tabs, next to each other, both pinned or neither, and in
// the same tab group (or both in none). A tab whose partner is gone, or that
// no longer sits next to it, is an ordinary tab again.
export function normalizeSplits(tabs = []) {
  const out = [];
  for (let i = 0; i < tabs.length; i++) {
    const a = tabs[i];
    const b = tabs[i + 1];
    if (a.split && b && b.split === a.split && !!a.pinned === !!b.pinned && (a.group || "") === (b.group || "")) {
      out.push(a, b);
      i++;
    } else if (a.split) {
      const { split: _dropped, ...rest } = a;
      out.push(rest);
    } else out.push(a);
  }
  return out;
}

// Which half of a split view the tab at `i` is: "left", "right" or "".
export function splitSide(tabs, i) {
  const id = tabs[i]?.split;
  if (!id) return "";
  if (tabs[i + 1]?.split === id) return "left";
  return tabs[i - 1]?.split === id ? "right" : "";
}

// Tab groups first (which can move tabs), then split views.
export const normalizeTabs = (tabs = []) => normalizeSplits(normalizeGroups(tabs));

// ---- tab groups ------------------------------------------------------------
//
// A tab in a group carries `group: <id>`; the workspace keeps
// `groups: { <id>: { title, color, collapsed } }`.

export const GROUP_COLORS = ["grey", "blue", "red", "yellow", "green", "pink", "purple", "cyan", "orange"];

// The browser's rules: pinned tabs are never in a group, and a group's tabs
// sit next to each other. Each group gathers where its first tab is.
export function normalizeGroups(tabs = []) {
  const members = new Map();
  for (const t of tabs) {
    if (!t.group || t.pinned) continue;
    if (!members.has(t.group)) members.set(t.group, []);
    members.get(t.group).push(t);
  }
  const out = [];
  const placed = new Set();
  for (const t of tabs) {
    if (!t.group) out.push(t);
    else if (t.pinned) {
      const { group: _dropped, ...rest } = t;
      out.push(rest);
    } else if (!placed.has(t.group)) {
      placed.add(t.group);
      out.push(...members.get(t.group));
    }
  }
  return out;
}

// Only the groups some tab is in.
export function pruneGroups(groups = {}, tabs = []) {
  const out = {};
  for (const t of tabs) {
    if (t.group && !t.pinned && !out[t.group]) out[t.group] = groups[t.group] || { title: "", color: "grey", collapsed: false };
  }
  return out;
}

// Same groups with the same names and colours (open/collapsed doesn't count).
export function sameGroups(a = {}, b = {}) {
  const ids = Object.keys(a);
  if (ids.length !== Object.keys(b).length) return false;
  return ids.every((id) => b[id] && (a[id].title || "") === (b[id].title || "") && a[id].color === b[id].color);
}

// Three-way merge of a workspace's tab list.
//   base   = what both sides last agreed on
//   local  = this browser's current list
//   remote = the server's current list
// Result: the remote list, minus tabs closed locally, plus tabs opened locally.
export function mergeTabs(base = [], local = [], remote = []) {
  const urls = (list) => new Set(list.map((t) => t.url));
  const inBase = urls(base);
  const inLocal = urls(local);
  const inRemote = urls(remote);

  const out = remote.filter((t) => !(inBase.has(t.url) && !inLocal.has(t.url)));

  local.forEach((tab, i) => {
    if (inBase.has(tab.url) || inRemote.has(tab.url)) return;
    // Put a locally opened tab right after its nearest surviving left neighbour.
    let at = 0;
    for (let j = i - 1; j >= 0; j--) {
      const k = out.findIndex((t) => t.url === local[j].url);
      if (k >= 0) {
        at = k + 1;
        break;
      }
    }
    out.splice(at, 0, tab);
  });

  // Browsers keep pinned tabs first; so do we.
  return [...out.filter((t) => t.pinned), ...out.filter((t) => !t.pinned)];
}

export function defaultLayout() {
  return { sections: [{ id: DEFAULT_SECTION_ID, name: "Workspaces", workspaces: [] }] };
}

function cloneLayout(layout) {
  return { sections: (layout?.sections || []).map((s) => ({ ...s, workspaces: [...(s.workspaces || [])] })) };
}

export function removeFromLayout(layout, workspaceId) {
  const next = cloneLayout(layout);
  for (const s of next.sections) s.workspaces = s.workspaces.filter((id) => id !== workspaceId);
  return next;
}

// Move (or add) a workspace to `sectionId` at `index` (end if omitted).
export function placeWorkspace(layout, workspaceId, sectionId, index) {
  const next = removeFromLayout(layout, workspaceId);
  if (!next.sections.length) next.sections = defaultLayout().sections;
  const section = next.sections.find((s) => s.id === sectionId) || next.sections[0];
  const at = index == null ? section.workspaces.length : Math.max(0, Math.min(index, section.workspaces.length));
  section.workspaces.splice(at, 0, workspaceId);
  return next;
}

export function moveSection(layout, sectionId, index) {
  const next = cloneLayout(layout);
  const from = next.sections.findIndex((s) => s.id === sectionId);
  if (from < 0) return next;
  const [section] = next.sections.splice(from, 1);
  next.sections.splice(Math.max(0, Math.min(index, next.sections.length)), 0, section);
  return next;
}

// Both sides changed the layout: keep `primary` as is and add whatever only
// `secondary` knows about (sections and workspace placements).
export function mergeLayouts(primary, secondary) {
  const next = cloneLayout(primary);
  const placed = new Set(next.sections.flatMap((s) => s.workspaces));
  for (const section of secondary?.sections || []) {
    const extra = (section.workspaces || []).filter((id) => !placed.has(id));
    extra.forEach((id) => placed.add(id));
    const mine = next.sections.find((s) => s.id === section.id);
    if (mine) mine.workspaces.push(...extra);
    else next.sections.push({ ...section, workspaces: extra });
  }
  return next;
}

// How well a window's tabs match a saved workspace, 0..1 (Jaccard on URLs).
export function overlap(urlsA, urlsB) {
  const a = new Set(urlsA);
  const b = new Set(urlsB);
  if (!a.size || !b.size) return { score: 0, shared: 0 };
  let shared = 0;
  for (const u of a) if (b.has(u)) shared++;
  return { score: shared / (a.size + b.size - shared), shared };
}

// ---- unsaved workspaces ------------------------------------------------------
//
// A window nobody has saved yet still gets a workspace, so its tabs are kept.
// Until it is given a real name it goes by a made-up one, with an icon to match.

const UNSAVED_KINDS = ["Quiet", "Sunny", "Mossy", "Windy", "Misty", "Golden", "Hidden", "Little", "Upper", "Lower", "Far", "Old", "Stony", "Green", "Early", "Late"];
const UNSAVED_PLACES = [
  ["Meadow", "🌾"],
  ["Orchard", "🍎"],
  ["Garden", "🌻"],
  ["Grove", "🌳"],
  ["Pond", "🦆"],
  ["Hive", "🐝"],
  ["Paddock", "🐴"],
  ["Pasture", "🐑"],
  ["Coop", "🐔"],
  ["Patch", "🎃"],
  ["Hollow", "🍄"],
  ["Hill", "⛰️"],
  ["Creek", "🐟"],
  ["Vineyard", "🍇"],
  ["Field", "🌽"],
  ["Burrow", "🐇"],
];

// A name no other workspace in `taken` (names) is using, as { name, icon }.
export function unsavedName(taken = [], random = Math.random) {
  const used = new Set(taken);
  const pick = (list) => list[Math.floor(random() * list.length) % list.length];
  for (let attempt = 0; attempt < 40; attempt++) {
    const [place, icon] = pick(UNSAVED_PLACES);
    const name = `${pick(UNSAVED_KINDS)} ${place}`;
    if (!used.has(name)) return { name, icon };
  }
  const [place, icon] = pick(UNSAVED_PLACES);
  for (let n = 2; ; n++) if (!used.has(`${place} ${n}`)) return { name: `${place} ${n}`, icon };
}

// What a workspace's window is called: "🧾 Money » Taxes", with the name of
// its section ("Unsaved" for an unsaved one, "Ungrouped" if it has none).
export function windowTitle(data, section = "") {
  if (!data?.name) return "";
  const group = data.unsaved ? "Unsaved" : (section || "").trim() || "Ungrouped";
  return [data.icon, `${group} » ${data.name}`].filter(Boolean).join(" ");
}

// Where a new window goes on a screen (its usable area): as big as the window
// it was asked for from. Next to that one, or in the middle if that one is on
// another screen or there is none.
export function placeWindow(area, from = null) {
  if (!area?.width || !area?.height) return {};
  const width = Math.round(Math.min(area.width, from?.width || Math.max(1000, area.width * 0.75)));
  const height = Math.round(Math.min(area.height, from?.height || Math.max(700, area.height * 0.85)));
  const x = from ? from.left + from.width / 2 - area.left : -1;
  const y = from ? from.top + from.height / 2 - area.top : -1;
  const beside = x >= 0 && x < area.width && y >= 0 && y < area.height;
  const fit = (at, size, start, room) => Math.round(Math.max(start, Math.min(at, start + room - size)));
  return {
    left: fit(beside ? from.left + 24 : area.left + (area.width - width) / 2, width, area.left, area.width),
    top: fit(beside ? from.top + 24 : area.top + (area.height - height) / 2, height, area.top, area.height),
    width,
    height,
  };
}

// The open tabs, window by window (⌘⇧A): the window you are in first, then
// the others, the one you used last first; each window's tabs in their order
// there. Minimized windows are left out. `order`: window ids, the one used
// last first, as far as is known; otherwise their tab looked at last decides.
// → [{ windowId, tabs }]
export function tabsByWindow(tabs, current, order = []) {
  const windows = new Map();
  for (const t of tabs) if (!t.minimized) (windows.get(t.windowId) || windows.set(t.windowId, []).get(t.windowId)).push(t);
  const rank = (id) => (order.includes(id) ? order.indexOf(id) : order.length);
  const last = (list) => Math.max(0, ...list.map((t) => t.at || 0));
  return [...windows]
    .sort(([a, x], [b, y]) => Number(b === current) - Number(a === current) || rank(a) - rank(b) || last(y) - last(x))
    .map(([windowId, list]) => ({ windowId, tabs: list.sort((p, q) => p.index - q.index) }));
}

// What right-clicking a link offers under "Open in…": every workspace that
// isn't archived, the open ones first, and each lot in the side panel's order.
// An unsaved workspace is there only while its window is. `null` is the line
// between the open ones and the rest.
export function linkMenu(workspaces, layout, openIds) {
  const order = [...(layout?.sections || []).flatMap((s) => s.workspaces), ...Object.keys(workspaces)];
  const list = [...new Set(order)].map((id) => workspaces[id]).filter((w) => w && !w.archived && (!w.unsaved || openIds.has(w.id)));
  const item = (w) => ({ id: w.id, title: [w.icon, w.name].filter(Boolean).join(" ") });
  const open = list.filter((w) => openIds.has(w.id)).map(item);
  const rest = list.filter((w) => !openIds.has(w.id)).map(item);
  return [...open, ...(open.length && rest.length ? [null] : []), ...rest];
}

// Close other tabs: every tab of the window but the one you are on, the other
// half of its split view, and pinned tabs. `tabs` are the window's tabs.
export function otherTabs(tabs, noSplit = -1) {
  const active = tabs.find((t) => t.active);
  const split = active && active.splitViewId !== undefined && active.splitViewId !== noSplit ? active.splitViewId : null;
  return tabs.filter((t) => !t.active && !t.pinned && (split === null || t.splitViewId !== split));
}

// Tabs that show the same page as another (what comes after # aside): the
// ones to close. Of each page one stays: the tab you are on, else one you can
// see in another window, else a pinned one, else one in the window `current`,
// then in the window used last (`order`), then the first. Pinned tabs never
// close. `tabs`: { id, url, windowId, index, active, pinned }.
export function duplicateTabs(tabs, current, order = []) {
  const at = (id) => (order.includes(id) ? order.indexOf(id) : order.length);
  const rank = (t) => [t.active && t.windowId === current ? 0 : 1, t.active ? 0 : 1, t.pinned ? 0 : 1, t.windowId === current ? 0 : 1, at(t.windowId), t.windowId, t.index];
  const before = (a, b) => {
    const [x, y] = [rank(a), rank(b)];
    const i = x.findIndex((v, i) => v !== y[i]);
    return i < 0 ? 0 : x[i] - y[i];
  };
  const pages = new Map();
  for (const t of tabs) {
    const key = (t.url || "").replace(/#.*$/, "");
    if (!key) continue;
    if (!pages.has(key)) pages.set(key, []);
    pages.get(key).push(t);
  }
  const out = [];
  for (const list of pages.values()) if (list.length > 1) out.push(...[...list].sort(before).slice(1).filter((t) => !t.pinned));
  return out;
}
