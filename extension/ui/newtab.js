// New tab page: the finder, recently used workspaces, and the farm.

import { debounce, h, send } from "./dom.js";
import { createFinder } from "./finder.js";
import { startAnimals } from "./animals.js";

const NS = "http://www.w3.org/2000/svg";
const scene = document.getElementById("scene");
const grid = document.getElementById("grid");
const panel = document.getElementById("panel");
const input = document.getElementById("query");
const MAX_CARDS = 8;

let windowId = null;
let left = false; // this tab is on its way to another page

// ---- the scene ---------------------------------------------------------------
// The icon, wide: sun setting behind a far hill with the house on it, and the
// near field (where the animals end up) with its rows drawn as tab bars.

const farY = (x) => innerHeight * (0.66 - 0.05 * Math.sin((x / innerWidth) * Math.PI * 1.35 + 0.35));
const fieldDepth = () => Math.max(74, innerHeight * 0.11);
const groundY = (x) => innerHeight - fieldDepth() - 16 * Math.sin((x / innerWidth) * Math.PI * 1.1 + 0.45);

function drawScene() {
  const w = innerWidth;
  const vh = innerHeight;
  const outline = (fn) => {
    let d = `M0 ${vh} L0 ${fn(0).toFixed(1)}`;
    for (let x = 16; x < w + 16; x += 16) d += ` L${Math.min(x, w)} ${fn(Math.min(x, w)).toFixed(1)}`;
    return d + ` L${w} ${vh} Z`;
  };
  const k = Math.max(1.5, Math.min(2.6, vh / 380)); // house size
  const hx = Math.max(18, (w - 880) / 2 - 40 * k) * 0.5; // left of the workspace cards
  const hy = farY(hx + 20 * k) - 46 * k;
  const stars = [[0.08, 0.07], [0.21, 0.13], [0.33, 0.05], [0.47, 0.1], [0.58, 0.04], [0.72, 0.12], [0.86, 0.06], [0.94, 0.15], [0.14, 0.2], [0.79, 0.21]]
    .map(([x, y], i) => `<circle cx="${(x * w).toFixed(0)}" cy="${(y * vh).toFixed(0)}" r="${i % 3 ? 1.1 : 1.6}" fill="#ffe9a6" opacity="${0.35 + (i % 4) * 0.12}"/>`)
    .join("");
  const bar = (x1, x2, dy, tilt) => {
    const cx = ((x1 + x2) / 2) * w;
    const y = groundY(cx) + dy;
    return `<rect x="${(x1 * w).toFixed(0)}" y="${y.toFixed(0)}" width="${((x2 - x1) * w).toFixed(0)}" height="9" rx="4.5" fill="#ffb23e" transform="rotate(${tilt} ${cx.toFixed(0)} ${y.toFixed(0)})"/>`;
  };
  scene.setAttribute("viewBox", `0 0 ${w} ${vh}`);
  scene.innerHTML = `
    ${stars}
    <circle cx="${w * 0.64}" cy="${vh * 0.6}" r="${Math.min(w, vh) * 0.2}" fill="#ffe9a6"/>
    <path d="${outline(farY)}" fill="#6b2647"/>
    <g transform="translate(${hx.toFixed(1)} ${hy.toFixed(1)}) scale(${k.toFixed(2)})" fill="#1c0e24">
      <rect x="26" y="4" width="6" height="12"/><rect x="4" y="22" width="32" height="27"/><polygon points="-3,25 20,2 43,25"/>
      <rect x="14" y="29" width="11" height="11" rx="1.5" fill="#ffe08a"/>
    </g>
    <path d="${outline(groundY)}" fill="#1c0e24"/>
    ${bar(0.1, 0.42, 26, -1.5)}${bar(0.52, 0.9, 22, 1)}${bar(0.24, 0.76, 50, 0)}`;
}

// ---- recent workspaces ---------------------------------------------------------

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

function drawGrid(data) {
  const list = data.workspaces
    .filter((w) => !w.archived)
    .sort((a, b) => b.recent - a.recent || a.name.localeCompare(b.name))
    .slice(0, innerHeight < 720 ? MAX_CARDS / 2 : MAX_CARDS); // one row when there's no room for two
  if (!list.length) {
    grid.replaceChildren(h("div", { class: "empty-grid" }, "No workspaces yet. Open the Tabstead side panel to make one."));
    return;
  }
  grid.replaceChildren(
    ...list.map((w) => {
      const here = w.id === data.currentWorkspace;
      const links = w.links.reduce((n, g) => n + g.items.length, 0);
      const info = [w.open ? `${plural(w.tabCount, "tab")} open` : plural(w.tabCount, "tab"), links ? plural(links, "saved link") : null].filter(Boolean).join(" · ");
      return h(
        "button",
        {
          class: `card${w.open ? " open" : ""}${here ? " here" : ""}`,
          dataset: { perch: "" },
          title: here ? "This window" : w.open ? "Go to its window" : "Open here",
          onclick: async (e) => {
            await send("open", { wsId: w.id, windowId, newWindow: e.metaKey || e.ctrlKey || e.shiftKey });
            leave();
          },
        },
        h("span", { class: "name" }, w.icon ? h("span", { class: "icon" }, w.icon) : null, h("span", { class: "ellipsis" }, w.name)),
        h("span", { class: "info ellipsis" }, info),
        h("span", { class: "where" }, here ? "Open in this window" : w.open ? "Open in another window" : w.section || "Closed")
      );
    })
  );
}

// Close this tab once it has sent you somewhere else (unless it was replaced).
async function leave() {
  if (left) return;
  const me = await chrome.tabs.getCurrent().catch(() => null);
  if (!me) return;
  const others = await chrome.tabs.query({ windowId: me.windowId });
  if (others.length > 1) chrome.tabs.remove(me.id).catch(() => {});
}

// ---- animals -------------------------------------------------------------------

let farm = null;
const toggle = document.getElementById("toggle-animals");
const animalsOn = () => localStorage.getItem("tabstead.animals") !== "off";

function setAnimals() {
  farm?.stop();
  farm = null;
  toggle.textContent = animalsOn() ? "Hide animals" : "Show animals";
  if (!animalsOn()) return;
  farm = startAnimals({
    layer: document.getElementById("animals"),
    groundY,
    count: Math.max(4, Math.min(8, Math.round(innerWidth / 240))),
    still: matchMedia("(prefers-reduced-motion: reduce)").matches,
  });
  globalThis.farm = farm;
}

toggle.addEventListener("click", () => {
  localStorage.setItem("tabstead.animals", animalsOn() ? "off" : "on");
  setAnimals();
});
document.getElementById("open-settings").addEventListener("click", () => chrome.runtime.openOptionsPage());

// ---- start ---------------------------------------------------------------------

drawScene();
addEventListener("resize", drawScene);
setAnimals();

(async () => {
  windowId = (await chrome.windows.getCurrent()).id;
  const finder = createFinder({
    input,
    chip: document.getElementById("chip"),
    results: document.getElementById("results"),
    hints: document.getElementById("hints"),
    windowId,
    listWhenEmpty: false,
    escapeClears: true,
    // Addresses and searches load in this tab.
    goTo: (url, newWindow) => {
      if (newWindow) return send("openUrl", { url, newWindow: true });
      left = true;
      location.assign(url);
    },
    done: (item) => {
      input.value = "";
      input.dispatchEvent(new Event("input"));
      if (item.kind !== "command") leave();
    },
    cancel: () => input.blur(),
    changed: ({ active }) => (panel.hidden = !active),
  });
  const reload = async () => drawGrid(await finder.load());
  await reload();
  chrome.storage.onChanged.addListener(debounce(reload, 250));
  chrome.tabs.onUpdated.addListener(debounce((_id, info) => info.url && reload(), 400));
  document.addEventListener("keydown", (e) => {
    // Typing anywhere goes to the search box.
    if (document.activeElement !== input && e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) input.focus();
  });
  input.focus();
})();
