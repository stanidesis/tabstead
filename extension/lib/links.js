// Saved links: a workspace's own list of links, in named groups, kept apart
// from its open tabs. Pure helpers; every function returns a new list.
//
//   links = [{ id, name, items: [{ id, url, title, note?, about? }] }]
//
// `note` is your own description of the link, `about` the page's (about.js).

import { pageKey, uid } from "./model.js";

export const DEFAULT_LINK_GROUP = "Saved links";

const clone = (links) => (links || []).map((g) => ({ ...g, items: [...(g.items || [])] }));
const clamp = (index, length) => (index == null ? length : Math.max(0, Math.min(index, length)));

export function countLinks(links) {
  return (links || []).reduce((n, g) => n + (g.items?.length || 0), 0);
}

export function addLinkGroup(links, name, id = uid("lg_")) {
  return [...clone(links), { id, name: (name || "").trim() || DEFAULT_LINK_GROUP, items: [] }];
}

export function renameLinkGroup(links, groupId, name) {
  const clean = (name || "").trim();
  return clone(links).map((g) => (g.id === groupId && clean ? { ...g, name: clean } : g));
}

// Its links go with it.
export function removeLinkGroup(links, groupId) {
  return clone(links).filter((g) => g.id !== groupId);
}

export function moveLinkGroup(links, groupId, index) {
  const next = clone(links);
  const from = next.findIndex((g) => g.id === groupId);
  if (from < 0) return next;
  const [group] = next.splice(from, 1);
  next.splice(clamp(index, next.length), 0, group);
  return next;
}

// Add a link to `groupId` (the first group if omitted; one is made if there
// is none). A link already in that group is not added twice.
export function addLink(links, { url, title, note, about }, groupId, index) {
  let next = clone(links);
  if (!next.length) next = addLinkGroup(next, DEFAULT_LINK_GROUP);
  const group = next.find((g) => g.id === groupId) || next[0];
  if (group.items.some((l) => l.url === url)) return next;
  const link = { id: uid("l_"), url, title: (title || "").trim() || url, ...(note ? { note } : {}), ...(about ? { about } : {}) };
  group.items.splice(clamp(index, group.items.length), 0, link);
  return next;
}

export function removeLink(links, linkId) {
  return clone(links).map((g) => ({ ...g, items: g.items.filter((l) => l.id !== linkId) }));
}

export function renameLink(links, linkId, title) {
  const clean = (title || "").trim();
  if (!clean) return clone(links);
  return clone(links).map((g) => ({ ...g, items: g.items.map((l) => (l.id === linkId ? { ...l, title: clean } : l)) }));
}

// Your own description; nothing goes back to what the page says.
export function describeLink(links, linkId, text) {
  const note = (text || "").trim().slice(0, 2000);
  return clone(links).map((g) => ({
    ...g,
    items: g.items.map((l) => {
      if (l.id !== linkId) return l;
      const { note: _, ...rest } = l;
      return note ? { ...rest, note } : rest;
    }),
  }));
}

// Give every link to the page (a pageKey) that lacks one the page's
// description. Null if there was none to give it to.
export function describePage(links, key, about) {
  const lacks = (l) => !l.about && pageKey(l.url) === key;
  if (!(links || []).some((g) => (g.items || []).some(lacks))) return null;
  return clone(links).map((g) => ({ ...g, items: g.items.map((l) => (lacks(l) ? { ...l, about } : l)) }));
}

// Move a link to `groupId` at `index` (end if omitted).
export function moveLink(links, linkId, groupId, index) {
  const next = clone(links);
  const target = next.find((g) => g.id === groupId);
  let link = null;
  for (const g of next) {
    const at = g.items.findIndex((l) => l.id === linkId);
    if (at < 0) continue;
    if (!target) return next;
    [link] = g.items.splice(at, 1);
    if (g === target && index != null && at < index) index--;
  }
  if (link) target.items.splice(clamp(index, target.items.length), 0, link);
  return next;
}
