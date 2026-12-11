// Reads a Workona data export (Settings → Export data, JSON) into the shape
// Tabstead imports. Pure. Only sections, workspaces, their tabs and their
// saved resources are read; notes, tasks, colours and the account details in
// the file are ignored.

import { savableUrl, splitIcon } from "./model.js";

function readTabs(list) {
  const seen = new Set();
  const out = [];
  for (const t of Array.isArray(list) ? list : []) {
    if (!savableUrl(t?.url) || seen.has(t.url)) continue;
    seen.add(t.url);
    out.push({ url: t.url, title: String(t.title || t.url) });
  }
  return out;
}

function readLinks(groups) {
  const out = [];
  for (const g of Array.isArray(groups) ? groups : []) {
    const seen = new Set();
    const items = [];
    for (const r of Array.isArray(g?.resources) ? g.resources : []) {
      if (!savableUrl(r?.url) || seen.has(r.url)) continue;
      seen.add(r.url);
      const note = String(r.description || "").trim();
      items.push({ url: r.url, title: String(r.title || r.url), ...(note ? { note } : {}) });
    }
    if (items.length) out.push({ name: String(g.title || "").trim() || "Saved links", items });
  }
  return out;
}

function readWorkspace(w) {
  // "🏠 House" → icon 🏠, name House
  const { icon, name } = splitIcon(String(w?.title || ""));
  return name ? { name, icon, tabs: readTabs(w.tabs), links: readLinks(w.resources) } : null;
}

// → { sections: [{ name, workspaces: [W] }], archived: [W] }
//   W = { name, icon, tabs: [{ url, title }], links: [{ name, items: [{ url, title, note? }] }] }
export function readWorkona(data) {
  if (!data || typeof data !== "object" || !Array.isArray(data.Workspaces)) {
    throw new Error("That doesn't look like a Workona export (no “Workspaces” list in it).");
  }
  const sections = data.Workspaces.map((s) => ({
    name: String(s?.title || "").trim() || "Workspaces",
    workspaces: (Array.isArray(s?.workspaces) ? s.workspaces : []).map(readWorkspace).filter(Boolean),
  }));
  const archived = (Array.isArray(data["Archived Workspaces"]) ? data["Archived Workspaces"] : []).map(readWorkspace).filter(Boolean);
  return { sections, archived };
}
