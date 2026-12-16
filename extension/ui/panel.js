// Side panel: sections of workspaces, each expandable to its tabs and saved
// links, and the archived workspaces at the bottom.

import { ago, debounce, favicon, h, send } from "./dom.js";
import { inAbout, snippet } from "../lib/search.js";
import { emojiChoices, emojiName, loadEmojiNames, nextCell } from "./emoji.js";
import { splitSide } from "../lib/model.js";

const root = document.getElementById("root");
const statusBar = document.getElementById("status");
const filterInput = document.getElementById("filter");

let windowId = null;
let state = null;
// { kind: "workspace"|"section"|"new-workspace"|"new-section"|"adopt"|"link"|"link-group"|"new-link"|"new-link-group", id, groupId? }
let editing = null;
let stale = false;
const expanded = new Set();
const folded = new Set(); // saved-link groups shown closed
let drag = null; // { kind: "workspace"|"section"|"link"|"link-group", id, wsId? }

const DEVICE_FRESH_MS = 3 * 60_000;

async function act(type, args) {
  try {
    return await send(type, args);
  } catch (err) {
    toast(err.message);
  }
}

function toast(text) {
  document.querySelector(".toast")?.remove();
  const el = h("div", { class: "toast" }, text);
  document.body.append(el);
  setTimeout(() => el.remove(), 5000);
}

async function refresh() {
  if (editing) {
    stale = true;
    return;
  }
  try {
    state = await send("state", { windowId });
  } catch {
    return; // service worker restarting; the next change will retry
  }
  render();
}
const refreshSoon = debounce(refresh, 120);

function stopEditing() {
  editing = null;
  if (stale) {
    stale = false;
    refresh();
  } else {
    render();
  }
}

// An input that commits on Enter / blur and cancels on Escape.
// `multiline`: a small text area (⇧↵ for a new line) that may be left empty.
function inlineInput(value, placeholder, commit, { multiline = false } = {}) {
  let done = false;
  const finish = async (save) => {
    if (done) return;
    done = true;
    const text = input.value.trim();
    if (save && (text || (multiline && value))) await commit(text);
    stopEditing();
  };
  const input = h(multiline ? "textarea" : "input", {
    ...(multiline ? { rows: 3 } : { type: "text" }),
    class: "inline-edit",
    value,
    placeholder,
    spellcheck: false,
    onkeydown: (e) => {
      e.stopPropagation();
      if (e.key === "Enter" && !(multiline && e.shiftKey)) finish(true);
      if (e.key === "Escape") finish(false);
    },
    onblur: () => finish(true),
    onclick: (e) => e.stopPropagation(),
  });
  queueMicrotask(() => {
    input.focus();
    input.select();
    input.scrollIntoView({ block: "nearest" });
  });
  return input;
}

// ---- menus -----------------------------------------------------------------

function closeMenu() {
  document.querySelector(".menu")?.remove();
}

function openMenu(anchor, items) {
  closeMenu();
  const menu = h(
    "div",
    { class: "menu" },
    items.filter(Boolean).map((item) =>
      h(
        "button",
        {
          class: item.danger ? "danger" : "",
          onclick: (e) => {
            e.stopPropagation();
            if (item.confirm && !e.currentTarget.dataset.armed) {
              e.currentTarget.dataset.armed = "1";
              e.currentTarget.textContent = item.confirm;
              return;
            }
            closeMenu();
            item.run();
          },
        },
        item.label
      )
    )
  );
  showMenu(menu, anchor);
}

function showMenu(menu, anchor) {
  document.body.append(menu);
  const box = anchor.getBoundingClientRect();
  menu.style.top = Math.max(6, Math.min(box.bottom + 2, window.innerHeight - menu.offsetHeight - 6)) + "px";
  menu.style.left = Math.max(6, Math.min(box.right - menu.offsetWidth, window.innerWidth - menu.offsetWidth - 6)) + "px";
}

// Pick a workspace's icon: search by name, paste any emoji, or look through
// the grid. The arrow keys move over it while the keyboard stays in the box.
function openIconPicker(anchor, ws) {
  closeMenu();
  let at = 0;
  let cells = [];
  const choose = (icon) => {
    closeMenu();
    act("setWorkspaceIcon", { wsId: ws.id, icon });
  };
  const mark = (scroll) => {
    cells.forEach((el, i) => el.classList.toggle("picked", i === at));
    if (scroll) cells[at]?.scrollIntoView({ block: "nearest" });
    caption.textContent = cells[at] ? emojiName(cells[at].textContent) : "";
  };
  const fill = () => {
    cells = [];
    const sets = emojiChoices(input.value, ws.name);
    scroller.replaceChildren(
      ...sets.flatMap((set) => [
        set.name ? h("div", { class: "emoji-set" }, set.name) : null,
        h(
          "div",
          { class: "emoji-grid" },
          set.items.map((emoji) => {
            const i = cells.length;
            const el = h("button", { class: emoji === ws.icon ? "on" : "", title: emojiName(emoji), tabIndex: -1, onclick: () => choose(emoji), onmousemove: () => i !== at && ((at = i), mark()) }, emoji);
            cells.push(el);
            return el;
          })
        ),
      ]).filter(Boolean)
    );
    if (!cells.length) scroller.replaceChildren(h("div", { class: "emoji-none" }, "No icon by that name. You can paste any emoji."));
    scroller.scrollTop = 0;
    at = 0;
    mark();
  };
  const input = h("input", {
    type: "text",
    class: "emoji-input",
    placeholder: "Search, or paste an emoji",
    spellcheck: false,
    oninput: fill,
    onkeydown: (e) => {
      e.stopPropagation();
      if (e.isComposing) return;
      if (e.key === "Escape") closeMenu();
      else if (e.key === "Enter" && cells[at]) choose(cells[at].textContent);
      else if (/^Arrow/.test(e.key) && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        at = nextCell(cells, at, e.key);
        mark(true);
      }
    },
  });
  const scroller = h("div", { class: "emoji-scroll" });
  const caption = h("div", { class: "emoji-caption ellipsis" });
  const menu = h(
    "div",
    { class: "menu emoji-picker", onclick: (e) => e.stopPropagation() },
    h("div", { class: "emoji-top" }, input, ws.icon ? h("button", { class: "btn", onclick: () => choose("") }, "No icon") : null),
    scroller,
    caption
  );
  fill();
  showMenu(menu, anchor);
  input.focus();
  loadEmojiNames().then(() => menu.isConnected && fill());
}

document.addEventListener("click", closeMenu);
document.addEventListener("keydown", (e) => e.key === "Escape" && closeMenu());

// ---- drag and drop ---------------------------------------------------------

function clearDropMarks() {
  for (const el of document.querySelectorAll(".drop-before, .drop-after, .drop-into")) {
    el.classList.remove("drop-before", "drop-after", "drop-into");
  }
}

function dropTarget(el, accepts, onDrop) {
  el.addEventListener("dragover", (e) => {
    if (!drag || !accepts(drag)) return;
    e.preventDefault();
    clearDropMarks();
    const box = el.getBoundingClientRect();
    const after = e.clientY > box.top + box.height / 2;
    el.classList.add(el.dataset.drop === "into" && (drag.kind === "workspace" || drag.kind === "link") ? "drop-into" : after ? "drop-after" : "drop-before");
  });
  el.addEventListener("dragleave", clearDropMarks);
  el.addEventListener("drop", (e) => {
    if (!drag || !accepts(drag)) return;
    e.preventDefault();
    const box = el.getBoundingClientRect();
    const after = e.clientY > box.top + box.height / 2;
    clearDropMarks();
    onDrop(drag, after);
    drag = null;
  });
}

function draggable(el, payload) {
  el.draggable = true;
  el.addEventListener("dragstart", (e) => {
    drag = payload;
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", payload.id);
  });
  el.addEventListener("dragend", () => {
    drag = null;
    clearDropMarks();
  });
}

// ---- rendering -------------------------------------------------------------

function matches(text, query) {
  return (text || "").toLowerCase().includes(query);
}

// While filtering, the first few tabs and links listed say in a second line
// what their page is about. Counted anew for each render.
const ABOUT_ROWS = 3;
let aboutShown = 0;
function aboutLine(text) {
  const query = filterInput.value.trim();
  if (!query || aboutShown++ >= ABOUT_ROWS || !text) return null;
  return h("div", { class: "about ellipsis" }, snippet(query, text));
}

function workspaceRow(ws, section, query) {
  const open = Object.values(state.bindings).includes(ws.id);
  const current = state.currentWorkspace === ws.id;
  const matchingTabs = query ? ws.tabs.map((t, i) => ({ t, i })).filter(({ t }) => matches(t.title, query) || matches(t.url, query) || inAbout(query, t.about)) : null;
  const linkMatches = (l) => matches(l.title, query) || matches(l.url, query) || inAbout(query, l.note || l.about);
  const linksFound = query ? ws.links.some((g) => g.items.some(linkMatches)) : false;
  if (query && !matches(ws.name, query) && !matchingTabs.length && !linksFound) return null;
  const showTabs = query ? matchingTabs.length > 0 || linksFound : expanded.has(ws.id);
  const linkCount = ws.links.reduce((n, g) => n + g.items.length, 0);
  const toggle = () => {
    expanded.has(ws.id) ? expanded.delete(ws.id) : expanded.add(ws.id);
    render();
  };
  const elsewhere = state.devices
    .filter((d) => Date.now() - d.lastSeen < DEVICE_FRESH_MS && d.open.includes(ws.id))
    .map((d) => d.name);

  const isEditing = editing?.kind === "workspace" && editing.id === ws.id;
  const row = h(
    "div",
    {
      class: `ws${open ? " open" : ""}${current ? " current" : ""}${ws.archived ? " archived" : ""}${ws.unsaved ? " unsaved" : ""}`,
      dataset: { ws: ws.id },
      title: ws.archived ? "Archived" : open ? (current ? "Open in this window" : "Open in another window — click to go there") : "",
      onclick: (e) => {
        if (isEditing) return;
        if (ws.archived) toggle();
        else act("open", { wsId: ws.id, windowId, newWindow: e.metaKey || e.ctrlKey || e.shiftKey });
      },
    },
    h(
      "button",
      {
        class: `chev${showTabs ? " open" : ""}`,
        title: "Show tabs and saved links",
        onclick: (e) => {
          e.stopPropagation();
          toggle();
        },
      },
      "›"
    ),
    h("span", { class: "dot" }),
    ws.icon
      ? h(
          "button",
          {
            class: "ws-icon",
            title: "Change icon",
            onclick: (e) => {
              e.stopPropagation();
              openIconPicker(e.currentTarget, ws);
            },
          },
          ws.icon
        )
      : null,
    isEditing
      ? inlineInput(ws.name, "Workspace name", (name) => act("renameWorkspace", { wsId: ws.id, name }))
      : h("span", { class: "name ellipsis" }, ws.name),
    elsewhere.length ? h("span", { class: "elsewhere", title: "Also open on " + elsewhere.join(", ") }, "⇄") : null,
    h(
      "span",
      { class: "count", title: `${ws.tabs.length} tab${ws.tabs.length === 1 ? "" : "s"}, ${linkCount} saved link${linkCount === 1 ? "" : "s"}` },
      [ws.tabs.length || (linkCount ? "0" : ""), linkCount ? `· ${linkCount}` : ""].filter(Boolean).join(" ")
    ),
    h(
      "button",
      {
        class: "icon-btn more",
        title: "More",
        onclick: (e) => {
          e.stopPropagation();
          openMenu(e.currentTarget, [
            ws.archived && { label: "Restore", run: () => act("restoreWorkspace", { wsId: ws.id }) },
            ws.archived && { label: "Restore and open", run: () => act("open", { wsId: ws.id, windowId }) },
            ws.unsaved && {
              label: "Save workspace…",
              run: () => {
                editing = { kind: "save", id: ws.id };
                render();
              },
            },
            !ws.archived && !open && { label: "Open in new window", run: () => act("open", { wsId: ws.id, windowId, newWindow: true }) },
            {
              label: "Rename",
              run: () => {
                editing = { kind: "workspace", id: ws.id };
                render();
              },
            },
            { label: ws.icon ? "Change icon" : "Set an icon", run: () => openIconPicker(row.querySelector(".more"), ws) },
            !ws.archived && {
              label: "Save this tab as a link",
              run: async () => {
                await act("addLink", { wsId: ws.id, windowId });
                expanded.add(ws.id);
              },
            },
            open && { label: "Close its window", run: () => act("closeWorkspace", { wsId: ws.id }) },
            !ws.archived && !ws.unsaved && { label: "Archive", run: () => act("archiveWorkspace", { wsId: ws.id }) },
            !ws.unsaved && { label: "Delete workspace", confirm: "Really delete?", danger: true, run: () => act("deleteWorkspace", { wsId: ws.id }) },
            // An unsaved workspace with a window goes when that window is closed.
            ws.unsaved && !open && { label: "Discard", confirm: "Discard its tabs?", danger: true, run: () => act("deleteWorkspace", { wsId: ws.id }) },
          ]);
        },
      },
      "⋯"
    )
  );

  if (!ws.archived) draggable(row, { kind: "workspace", id: ws.id });
  if (section.id) {
    dropTarget(
      row,
      (d) => d.kind === "workspace" && d.id !== ws.id,
      (d, after) => {
        const others = section.workspaces.filter((id) => id !== d.id);
        act("moveWorkspace", { wsId: d.id, sectionId: section.id, index: others.indexOf(ws.id) + (after ? 1 : 0) });
      }
    );
  }

  if (!showTabs) return [row];
  const tabs = [];
  let lastGroup;
  for (const { t, i } of matchingTabs || ws.tabs.map((t, i) => ({ t, i }))) {
    const group = t.group ? ws.groups?.[t.group] || { title: "", color: "grey" } : null;
    // A tab group gets a small heading above its first tab.
    if (group && t.group !== lastGroup) {
      tabs.push(h("div", { class: "group-head", "data-color": group.color }, h("span", { class: "dot" }), h("span", { class: "ellipsis" }, group.title || "Group")));
    }
    lastGroup = t.group;
    tabs.push(tabRow(ws, t, i, group, splitSide(ws.tabs, i)));
  }
  if (!tabs.length && !query) tabs.push(h("div", { class: "empty" }, "No tabs"));
  return [row, h("div", { class: "tabs" }, tabs, linksBlock(ws, query ? linkMatches : null))];
}

// The workspace's saved links, in their groups. `only` (when filtering)
// picks the links to show; editing by drag is off then.
function linksBlock(ws, only) {
  const out = [];
  const addMenu = (anchor, groupId) =>
    openMenu(anchor, [
      !ws.archived && { label: groupId ? "Save this tab here" : "Save this tab", run: () => act("addLink", { wsId: ws.id, windowId, groupId }) },
      {
        label: groupId ? "Add a link here…" : "Add a link…",
        run: () => {
          editing = { kind: "new-link", id: ws.id, groupId: groupId || ws.links[0]?.id };
          folded.delete(groupId);
          render();
        },
      },
      !groupId && {
        label: "New group",
        run: () => {
          editing = { kind: "new-link-group", id: ws.id };
          render();
        },
      },
    ]);
  const newLink = (groupId) =>
    editing?.kind === "new-link" && editing.id === ws.id && editing.groupId === groupId
      ? h("div", { class: "tab link" }, inlineInput("", "Address, e.g. example.com/page", (url) => act("addLink", { wsId: ws.id, url, groupId })))
      : null;

  if (!only) {
    out.push(
      h(
        "div",
        { class: "links-head" },
        h("span", { class: "name" }, "Saved links"),
        h(
          "button",
          {
            class: "icon-btn",
            title: "Add a saved link",
            onclick: (e) => {
              e.stopPropagation();
              addMenu(e.currentTarget, null);
            },
          },
          "+"
        )
      )
    );
    if (!ws.links.length) out.push(newLink(undefined));
  }

  ws.links.forEach((group) => {
    const items = only ? group.items.filter(only) : group.items;
    if (only && !items.length) return;
    const closed = !only && folded.has(group.id);
    const renaming = editing?.kind === "link-group" && editing.id === group.id;
    const head = h(
      "div",
      {
        class: "link-group",
        dataset: { drop: "into" },
        onclick: () => {
          if (renaming) return;
          closed ? folded.delete(group.id) : folded.add(group.id);
          render();
        },
      },
      h("span", { class: `chev${closed ? "" : " open"}` }, "›"),
      renaming
        ? inlineInput(group.name, "Group name", (name) => act("renameLinkGroup", { wsId: ws.id, groupId: group.id, name }))
        : h("span", { class: "name ellipsis" }, group.name),
      h("span", { class: "count" }, group.items.length || ""),
      h(
        "button",
        {
          class: "icon-btn",
          title: "Add a link to this group",
          onclick: (e) => {
            e.stopPropagation();
            addMenu(e.currentTarget, group.id);
          },
        },
        "+"
      ),
      h(
        "button",
        {
          class: "icon-btn",
          title: "More",
          onclick: (e) => {
            e.stopPropagation();
            openMenu(e.currentTarget, [
              {
                label: "Rename group",
                run: () => {
                  editing = { kind: "link-group", id: group.id };
                  render();
                },
              },
              {
                label: "Delete group",
                confirm: group.items.length ? `Delete it and its ${group.items.length} link${group.items.length === 1 ? "" : "s"}?` : null,
                danger: true,
                run: () => act("removeLinkGroup", { wsId: ws.id, groupId: group.id }),
              },
            ]);
          },
        },
        "⋯"
      )
    );
    if (!only) {
      draggable(head, { kind: "link-group", id: group.id, wsId: ws.id });
      dropTarget(
        head,
        (d) => d.wsId === ws.id && (d.kind === "link" || (d.kind === "link-group" && d.id !== group.id)),
        (d, after) => {
          if (d.kind === "link") return act("moveLink", { wsId: ws.id, linkId: d.id, groupId: group.id });
          const others = ws.links.map((g) => g.id).filter((id) => id !== d.id);
          act("moveLinkGroup", { wsId: ws.id, groupId: d.id, index: others.indexOf(group.id) + (after ? 1 : 0) });
        }
      );
    }
    out.push(head);
    if (closed) return;
    for (const link of items) out.push(linkRow(ws, group, link, !only));
    out.push(newLink(group.id));
    if (!only && !group.items.length && !newLink(group.id)) out.push(h("div", { class: "empty" }, "No links yet"));
  });

  if (editing?.kind === "new-link-group" && editing.id === ws.id) {
    out.push(
      h("div", { class: "link-group" }, h("span", { class: "chev open" }, "›"), inlineInput("", "New group name", (name) => act("addLinkGroup", { wsId: ws.id, name })))
    );
  }
  return out.filter(Boolean);
}

function linkRow(ws, group, link, canDrag) {
  const renaming = editing?.kind === "link" && editing.id === link.id;
  const describing = editing?.kind === "link-about" && editing.id === link.id;
  const row = h(
    "div",
    {
      class: "tab link",
      title: [link.note || link.about, link.url].filter(Boolean).join("\n"),
      onclick: () => {
        if (renaming || describing) return;
        // A link in an archived workspace opens here; the workspace stays archived.
        if (ws.archived) act("openUrl", { url: link.url, windowId });
        else act("openLink", { wsId: ws.id, url: link.url, windowId });
      },
    },
    favicon(link.url),
    renaming
      ? inlineInput(link.title, "Link name", (title) => act("renameLink", { wsId: ws.id, linkId: link.id, title }))
      : h("span", { class: "title ellipsis" }, link.title || link.url),
    h(
      "button",
      {
        class: "icon-btn",
        title: "More",
        onclick: (e) => {
          e.stopPropagation();
          openMenu(e.currentTarget, [
            {
              label: "Rename",
              run: () => {
                editing = { kind: "link", id: link.id };
                render();
              },
            },
            {
              label: link.note ? "Edit description" : "Add a description",
              run: () => {
                editing = { kind: "link-about", id: link.id };
                render();
              },
            },
            { label: "Open in this window", run: () => act("openUrl", { url: link.url, windowId }) },
            { label: "Copy link", run: () => navigator.clipboard.writeText(link.url).then(() => toast("Link copied"), () => toast("Couldn't copy the link")) },
            { label: "Remove", danger: true, run: () => act("removeLink", { wsId: ws.id, linkId: link.id }) },
          ]);
        },
      },
      "⋯"
    ),
    describing
      ? inlineInput(link.note || "", link.about || "What is it about? You can search for this.", (text) => act("describeLink", { wsId: ws.id, linkId: link.id, text }), { multiline: true })
      : aboutLine(link.note || link.about)
  );
  if (canDrag && !describing) {
    draggable(row, { kind: "link", id: link.id, wsId: ws.id });
    dropTarget(
      row,
      (d) => d.kind === "link" && d.wsId === ws.id && d.id !== link.id,
      (d, after) => act("moveLink", { wsId: ws.id, linkId: d.id, groupId: group.id, index: group.items.indexOf(link) + (after ? 1 : 0) })
    );
  }
  return row;
}

// Archived workspaces: one closed-by-default list under the sections.
function archivedBlock(query) {
  const list = Object.values(state.workspaces)
    .filter((w) => w.archived)
    .sort((a, b) => a.name.localeCompare(b.name));
  if (!list.length) return null;
  const collapsed = !query && state.collapsed.archived !== false;
  const rows = list.map((ws) => workspaceRow(ws, { id: null, workspaces: [] }, query)).filter(Boolean);
  if (query && !rows.length) return null;
  const head = h(
    "div",
    { class: "section-head", onclick: () => act("setCollapsed", { sectionId: "archived", collapsed: !collapsed }) },
    h("span", { class: `chev${collapsed ? "" : " open"}` }, "›"),
    h("span", { class: "name ellipsis" }, "Archived"),
    h("span", { class: "count" }, list.length)
  );
  return h("section", { class: "archived-list" }, head, collapsed ? [] : rows.flat());
}

const SPLIT_SIDES = { left: "Left side of a split view", right: "Right side of a split view" };

function tabRow(ws, t, i, group, side) {
  return h(
      "div",
      {
        class: `tab${group ? " grouped" : ""}${side ? ` split-${side}` : ""}`,
        ...(group ? { "data-color": group.color } : {}),
        title: [t.about, t.url].filter(Boolean).join("\n"),
        onclick: () => act("open", { wsId: ws.id, windowId, url: t.url }),
      },
      favicon(t.url),
      h("span", { class: "title ellipsis" }, t.title || t.url),
      side ? h("span", { class: `split-mark ${side}`, title: SPLIT_SIDES[side], role: "img", "aria-label": SPLIT_SIDES[side] }) : null,
      h(
        "button",
        {
          class: "icon-btn",
          title: "Remove from workspace",
          onclick: (e) => {
            e.stopPropagation();
            act("removeTab", { wsId: ws.id, index: i });
          },
        },
        "×"
      ),
      aboutLine(t.about)
  );
}

function sectionBlock(section, query, index) {
  const collapsed = !query && !!state.collapsed[section.id];
  const list = section.workspaces.map((id) => state.workspaces[id]).filter((w) => w && !w.archived);
  const rows = list.map((ws) => workspaceRow(ws, section, query)).filter(Boolean);
  const adding = editing?.kind === "new-workspace" && editing.id === section.id;
  if (query && !rows.length) return null;

  const isEditing = editing?.kind === "section" && editing.id === section.id;
  const head = h(
    "div",
    {
      class: "section-head",
      dataset: { drop: "into" },
      onclick: () => section.id && !isEditing && act("setCollapsed", { sectionId: section.id, collapsed: !collapsed }),
    },
    h("span", { class: `chev${collapsed ? "" : " open"}` }, "›"),
    isEditing
      ? inlineInput(section.name, "Section name", (name) => act("renameSection", { sectionId: section.id, name }))
      : h("span", { class: "name ellipsis" }, section.name),
    section.id &&
      h(
        "button",
        {
          class: "icon-btn",
          title: "New workspace here",
          onclick: (e) => {
            e.stopPropagation();
            editing = { kind: "new-workspace", id: section.id };
            render();
          },
        },
        "+"
      ),
    section.id &&
      h(
        "button",
        {
          class: "icon-btn",
          title: "More",
          onclick: (e) => {
            e.stopPropagation();
            openMenu(e.currentTarget, [
              {
                label: "Rename section",
                run: () => {
                  editing = { kind: "section", id: section.id };
                  render();
                },
              },
              state.layout.sections.length > 1 && {
                label: "Delete section",
                confirm: "Delete (workspaces are kept)?",
                danger: true,
                run: () => act("deleteSection", { sectionId: section.id }),
              },
            ]);
          },
        },
        "⋯"
      )
  );

  if (section.id) {
    draggable(head, { kind: "section", id: section.id });
    dropTarget(
      head,
      (d) => d.kind === "workspace" || (d.kind === "section" && d.id !== section.id),
      (d, after) => {
        if (d.kind === "workspace") return act("moveWorkspace", { wsId: d.id, sectionId: section.id });
        const others = state.layout.sections.map((s) => s.id).filter((id) => id !== d.id);
        act("moveSection", { sectionId: d.id, index: others.indexOf(section.id) + (after ? 1 : 0) });
      }
    );
  }

  const body = [];
  if (!collapsed) {
    body.push(...rows.flat());
    if (adding) {
      body.push(
        h(
          "div",
          { class: "ws" },
          h("span", { class: "chev" }),
          inlineInput("", "New workspace name", (name) => act("createWorkspace", { name, sectionId: section.id, windowId }))
        )
      );
    } else if (!rows.length && !query) {
      body.push(h("div", { class: "empty" }, "Nothing here yet"));
    }
  }
  return h("section", { class: section.unsaved ? "unsaved-section" : "", dataset: { index } }, head, body);
}

// The form that makes an unsaved workspace a real one: a name and a section.
function saveForm(ws) {
  const name = h("input", { type: "text", class: "inline-edit", value: ws.name, placeholder: "Workspace name", spellcheck: false, "aria-label": "Workspace name" });
  const section = h(
    "select",
    { "aria-label": "Section" },
    state.layout.sections.map((s) => h("option", { value: s.id }, s.name))
  );
  const save = async () => {
    await act("saveWorkspace", { wsId: ws.id, name: name.value.trim() || ws.name, sectionId: section.value });
    stopEditing();
  };
  name.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Enter") save();
    if (e.key === "Escape") stopEditing();
  });
  setTimeout(() => {
    name.focus();
    name.select();
  });
  return h(
    "div",
    { class: "banner save-form" },
    h("span", { class: "muted" }, "Save this workspace as"),
    name,
    h("label", { class: "row" }, h("span", { class: "muted" }, "in"), section),
    h("div", { class: "row" }, h("button", { class: "btn primary", onclick: save }, "Save workspace"), h("button", { class: "btn", onclick: () => stopEditing() }, "Cancel"))
  );
}

function banner() {
  if (editing?.kind === "save" && state.workspaces[editing.id]?.unsaved) return saveForm(state.workspaces[editing.id]);
  const here = state.workspaces[state.currentWorkspace];
  if (here?.unsaved) {
    return h(
      "div",
      { class: "banner" },
      h("span", { class: "muted" }, `This window isn't saved yet. Its ${here.tabs.length === 1 ? "tab is" : `${here.tabs.length} tabs are`} kept until you close it.`),
      h(
        "div",
        { class: "row" },
        h(
          "button",
          {
            class: "btn",
            onclick: () => {
              editing = { kind: "save", id: here.id };
              render();
            },
          },
          "Save workspace"
        )
      )
    );
  }
  return null;
}

function render() {
  if (!state) return;
  const query = filterInput.value.trim().toLowerCase();
  const placed = new Set(state.layout.sections.flatMap((s) => s.workspaces));
  const loose = Object.keys(state.workspaces).filter((id) => !placed.has(id) && !state.workspaces[id].archived && !state.workspaces[id].unsaved);
  const unsaved = Object.keys(state.workspaces).filter((id) => state.workspaces[id].unsaved);
  const sections = [...state.layout.sections];
  // Windows nobody has saved yet, this one first.
  if (unsaved.length) sections.unshift({ id: null, unsaved: true, name: "Unsaved", workspaces: unsaved.sort((a, b) => Number(b === state.currentWorkspace) - Number(a === state.currentWorkspace)) });
  if (loose.length) sections.push({ id: null, name: "Unsorted", workspaces: loose });

  aboutShown = 0;
  const blocks = [...sections.map((s, i) => sectionBlock(s, query, i)), archivedBlock(query)].filter(Boolean);
  if (editing?.kind === "new-section") {
    blocks.push(
      h("div", { class: "section-head" }, h("span", { class: "chev open" }, "›"), inlineInput("", "New section name", (name) => act("addSection", { name })))
    );
  }
  const scroll = root.scrollTop;
  root.replaceChildren(...[banner(), ...blocks, query && !blocks.length ? h("div", { class: "empty" }, "No matches") : null].filter(Boolean));
  root.scrollTop = scroll;
  markPicked();
  renderStatus();
}

// ---- choosing from the keyboard ----------------------------------------------
// Whenever the panel has the keyboard (in the filter box or not), ↓ and ↑ walk
// the rows that are showing (workspaces, their tabs, saved links) and ↵ does
// what a click on the row would: ⌘/Ctrl+↵ opens a workspace in a new window,
// as ⌘/Ctrl+click does. → opens a workspace's tabs and links, ← closes them;
// from a tab or link, ← goes back to its workspace.

let picked = -1; // which of the rows showing, or -1 for none
const pickable = () => [...root.querySelectorAll(".ws[data-ws], .tab")];

function markPicked(reveal = false) {
  const rows = pickable();
  picked = Math.min(picked, rows.length - 1);
  rows.forEach((el, i) => el.classList.toggle("picked", i === picked));
  if (reveal) rows[picked]?.scrollIntoView({ block: "nearest" });
}

document.addEventListener("keydown", (e) => {
  if (e.isComposing || e.altKey || document.querySelector(".menu")) return;
  const inFilter = e.target === filterInput;
  // Other boxes and buttons keep their own keys.
  if (!inFilter && e.target.closest?.("input, select, textarea, button, a")) return;
  const rows = pickable();
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    if (!rows.length) return;
    e.preventDefault();
    picked = e.key === "ArrowDown" ? Math.min(rows.length - 1, picked + 1) : Math.max(0, picked - 1);
    markPicked(true);
  } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
    // In the filter box these move the caret once something is typed.
    const row = rows[picked];
    if (!row || filterInput.value) return;
    e.preventDefault();
    const open = e.key === "ArrowRight";
    if (row.dataset.ws) {
      if (expanded.has(row.dataset.ws) === open) return;
      open ? expanded.add(row.dataset.ws) : expanded.delete(row.dataset.ws);
      render();
    } else if (!open) {
      while (picked > 0 && !rows[picked].dataset.ws) picked--;
      markPicked(true);
    }
  } else if (e.key === "Enter") {
    // With nothing picked yet, ↵ takes the first match of what was typed.
    const row = rows[picked] || (inFilter && filterInput.value.trim() ? rows[0] : null);
    if (!row) return;
    e.preventDefault();
    row.dispatchEvent(new MouseEvent("click", { bubbles: true, metaKey: e.metaKey, ctrlKey: e.ctrlKey, shiftKey: e.shiftKey }));
  } else if (e.key === "Escape" && picked >= 0) {
    e.preventDefault(); // first let go of the row; the next Escape clears the box
    e.stopImmediatePropagation();
    picked = -1;
    markPicked();
  }
});

function renderStatus() {
  const { sync } = state;
  const openOptions = () => chrome.runtime.openOptionsPage();
  if (!sync.signedIn) {
    statusBar.replaceChildren(h("span", {}, "Saved on this browser only."), h("a", { onclick: openOptions }, "Set up sync"));
  } else if (sync.lastError) {
    statusBar.replaceChildren(h("span", { class: "error ellipsis", title: sync.lastError }, "Sync problem: " + sync.lastError), h("a", { onclick: () => act("syncNow") }, "Retry"));
  } else {
    statusBar.replaceChildren(h("span", {}, `Synced ${ago(sync.lastSyncAt)}`));
  }
}

// ---- wiring ----------------------------------------------------------------

filterInput.addEventListener("input", () => {
  picked = -1; // the rows are different ones now
  render();
});
document.getElementById("find").addEventListener("click", () => act("openPalette"));
document.getElementById("settings").addEventListener("click", () => chrome.runtime.openOptionsPage());
document.getElementById("add-section").addEventListener("click", () => {
  editing = { kind: "new-section" };
  render();
  root.scrollTop = root.scrollHeight;
});

chrome.storage.onChanged.addListener(refreshSoon);
chrome.tabs.onCreated.addListener((tab) => tab.windowId === windowId && refreshSoon());
chrome.tabs.onRemoved.addListener((_id, info) => info.windowId === windowId && refreshSoon());
chrome.tabs.onUpdated.addListener((_id, info, tab) => tab.windowId === windowId && info.url && refreshSoon());
setInterval(() => state && renderStatus(), 30_000);

(async () => {
  windowId = (await chrome.windows.getCurrent()).id;
  refresh();
})();
