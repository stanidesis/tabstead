// Side panel: sections of workspaces, each expandable to its tabs.

import { ago, debounce, favicon, h, send } from "./dom.js";

const root = document.getElementById("root");
const statusBar = document.getElementById("status");
const filterInput = document.getElementById("filter");

let windowId = null;
let state = null;
let editing = null; // { kind: "workspace"|"section"|"new-workspace"|"new-section"|"adopt", id }
let stale = false;
const expanded = new Set();
let drag = null; // { kind: "workspace"|"section", id }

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
function inlineInput(value, placeholder, commit) {
  let done = false;
  const finish = async (save) => {
    if (done) return;
    done = true;
    const text = input.value.trim();
    if (save && text) await commit(text);
    stopEditing();
  };
  const input = h("input", {
    type: "text",
    class: "inline-edit",
    value,
    placeholder,
    spellcheck: false,
    onkeydown: (e) => {
      e.stopPropagation();
      if (e.key === "Enter") finish(true);
      if (e.key === "Escape") finish(false);
    },
    onblur: () => finish(true),
    onclick: (e) => e.stopPropagation(),
  });
  queueMicrotask(() => {
    input.focus();
    input.select();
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
  document.body.append(menu);
  const box = anchor.getBoundingClientRect();
  menu.style.top = Math.min(box.bottom + 2, window.innerHeight - menu.offsetHeight - 6) + "px";
  menu.style.left = Math.max(6, Math.min(box.right - menu.offsetWidth, window.innerWidth - menu.offsetWidth - 6)) + "px";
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
    el.classList.add(el.dataset.drop === "into" && drag.kind === "workspace" ? "drop-into" : after ? "drop-after" : "drop-before");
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

function workspaceRow(ws, section, query) {
  const open = Object.values(state.bindings).includes(ws.id);
  const current = state.currentWorkspace === ws.id;
  const matchingTabs = query ? ws.tabs.map((t, i) => ({ t, i })).filter(({ t }) => matches(t.title, query) || matches(t.url, query)) : null;
  if (query && !matches(ws.name, query) && !matchingTabs.length) return null;
  const showTabs = query ? matchingTabs.length > 0 : expanded.has(ws.id);
  const elsewhere = state.devices
    .filter((d) => Date.now() - d.lastSeen < DEVICE_FRESH_MS && d.open.includes(ws.id))
    .map((d) => d.name);

  const isEditing = editing?.kind === "workspace" && editing.id === ws.id;
  const row = h(
    "div",
    {
      class: `ws${open ? " open" : ""}${current ? " current" : ""}`,
      title: open ? (current ? "Open in this window" : "Open in another window — click to go there") : "",
      onclick: (e) => !isEditing && act("open", { wsId: ws.id, windowId, newWindow: e.metaKey || e.ctrlKey || e.shiftKey }),
    },
    h(
      "button",
      {
        class: `chev${showTabs ? " open" : ""}`,
        title: "Show tabs",
        onclick: (e) => {
          e.stopPropagation();
          expanded.has(ws.id) ? expanded.delete(ws.id) : expanded.add(ws.id);
          render();
        },
      },
      "›"
    ),
    h("span", { class: "dot" }),
    isEditing
      ? inlineInput(ws.name, "Workspace name", (name) => act("renameWorkspace", { wsId: ws.id, name }))
      : h("span", { class: "name ellipsis" }, ws.name),
    elsewhere.length ? h("span", { class: "elsewhere", title: "Also open on " + elsewhere.join(", ") }, "⇄") : null,
    h("span", { class: "count" }, ws.tabs.length || ""),
    h(
      "button",
      {
        class: "icon-btn more",
        title: "More",
        onclick: (e) => {
          e.stopPropagation();
          openMenu(e.currentTarget, [
            { label: "Open in new window", run: () => act("open", { wsId: ws.id, windowId, newWindow: true }) },
            {
              label: "Rename",
              run: () => {
                editing = { kind: "workspace", id: ws.id };
                render();
              },
            },
            open && { label: "Close its window", run: () => act("closeWorkspace", { wsId: ws.id }) },
            { label: "Delete workspace", confirm: "Really delete?", danger: true, run: () => act("deleteWorkspace", { wsId: ws.id }) },
          ]);
        },
      },
      "⋯"
    )
  );

  draggable(row, { kind: "workspace", id: ws.id });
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
    tabs.push(tabRow(ws, t, i, group));
  }
  return [row, h("div", { class: "tabs" }, tabs.length ? tabs : h("div", { class: "empty" }, "No tabs"))];
}

function tabRow(ws, t, i, group) {
  return h(
      "div",
      {
        class: group ? "tab grouped" : "tab",
        ...(group ? { "data-color": group.color } : {}),
        title: t.url,
        onclick: () => act("open", { wsId: ws.id, windowId, url: t.url }),
      },
      favicon(t.url),
      h("span", { class: "title ellipsis" }, t.title || t.url),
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
      )
  );
}

function sectionBlock(section, query, index) {
  const collapsed = !query && !!state.collapsed[section.id];
  const list = section.workspaces.map((id) => state.workspaces[id]).filter(Boolean);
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
  return h("section", { dataset: { index } }, head, body);
}

function banner() {
  if (state.currentWorkspace || !state.unsavedTabs) return null;
  if (editing?.kind === "adopt") {
    return h(
      "div",
      { class: "banner" },
      h(
        "div",
        { class: "row" },
        inlineInput("", "Name this workspace", (name) =>
          act("adoptWindow", { windowId, name, sectionId: state.layout.sections[0]?.id })
        )
      )
    );
  }
  return h(
    "div",
    { class: "banner" },
    h("span", { class: "muted" }, `This window isn't a workspace (${state.unsavedTabs} tab${state.unsavedTabs === 1 ? "" : "s"}).`),
    h(
      "div",
      { class: "row" },
      h(
        "button",
        {
          class: "btn",
          onclick: () => {
            editing = { kind: "adopt" };
            render();
          },
        },
        "Save as workspace"
      )
    )
  );
}

function render() {
  if (!state) return;
  const query = filterInput.value.trim().toLowerCase();
  const placed = new Set(state.layout.sections.flatMap((s) => s.workspaces));
  const loose = Object.keys(state.workspaces).filter((id) => !placed.has(id));
  const sections = [...state.layout.sections];
  if (loose.length) sections.push({ id: null, name: "Unsorted", workspaces: loose });

  const blocks = sections.map((s, i) => sectionBlock(s, query, i)).filter(Boolean);
  if (editing?.kind === "new-section") {
    blocks.push(
      h("div", { class: "section-head" }, h("span", { class: "chev open" }, "›"), inlineInput("", "New section name", (name) => act("addSection", { name })))
    );
  }
  const scroll = root.scrollTop;
  root.replaceChildren(...[banner(), ...blocks, query && !blocks.length ? h("div", { class: "empty" }, "No matches") : null].filter(Boolean));
  root.scrollTop = scroll;
  renderStatus();
}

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

filterInput.addEventListener("input", render);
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
