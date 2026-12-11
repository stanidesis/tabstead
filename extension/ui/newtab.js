// New tab page: the finder, recently used workspaces, and the farm.

import { debounce, h, send } from "./dom.js";
import { createFinder } from "./finder.js";
import { startAnimals } from "./animals.js";
import { skyAt, zoneOffset } from "../lib/sky.js";

const NS = "http://www.w3.org/2000/svg";
const scene = document.getElementById("scene");
const grid = document.getElementById("grid");
const panel = document.getElementById("panel");
const input = document.getElementById("query");
const MAX_CARDS = 8;

let windowId = null;
let left = false; // this tab is on its way to another page

// ---- the scene ---------------------------------------------------------------
// The icon, wide: a far hill with the house on it, and the near field (where
// the animals end up) with its rows drawn as tab bars. The sky follows the
// real one: the sun crosses it through the day about where it is for you
// (your place is guessed from the time zone, nothing is looked up), and at
// night there are stars and the moon in its phase.

const farY = (x) => innerHeight * (0.66 - 0.05 * Math.sin((x / innerWidth) * Math.PI * 1.35 + 0.35));
const fieldDepth = () => Math.max(74, innerHeight * 0.11);
const groundY = (x) => innerHeight - fieldDepth() - 16 * Math.sin((x / innerWidth) * Math.PI * 1.1 + 0.45);

// For trying it out: newtab.html?at=2026-06-21T05:30&tz=Europe/Paris
const asked = new URLSearchParams(location.search);
const timeZone = asked.get("tz") || Intl.DateTimeFormat().resolvedOptions().timeZone;
const startedAt = Date.now();
function now() {
  if (!asked.get("at")) return new Date();
  // `at` is a clock time in the zone; it then runs on from there.
  const wall = new Date(asked.get("at") + "Z");
  return new Date(wall.getTime() - zoneOffset(timeZone, wall) * 60_000 + (Date.now() - startedAt));
}

let sky = skyAt(now(), timeZone);

// The same stars every time.
const STARS = (() => {
  let seed = 20260611;
  const next = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  return Array.from({ length: 110 }, () => ({ x: next(), y: next() * 0.6, r: 0.6 + next() * 1.2, glow: 0.35 + next() * 0.65, twinkle: next() < 0.22, delay: next() * 6 }));
})();

// Where something in the sky is on the page. You look towards the equator:
// east is on the left in the northern half of the world, on the right in the
// southern. Height is how far it is above the far hill.
function inSky({ altitude, azimuth }, r) {
  const w = innerWidth;
  const signed = ((azimuth + 180) % 360) - 180; // east +90, north 0, west -90
  const across = Math.max(-0.08, Math.min(1.08, sky.place.lat >= 0 ? (azimuth - 90) / 180 : (signed + 90) / 180));
  const x = w * (0.1 + 0.8 * across);
  const horizon = farY(Math.max(0, Math.min(w, x)));
  const y = altitude >= 0 ? horizon - Math.sin((altitude * Math.PI) / 180) * (horizon - innerHeight * 0.09) : horizon - (altitude / 5) * r;
  return { x, y };
}

function moonShape(phase, r, flip) {
  const waxing = phase <= 0.5;
  const p = waxing ? phase : 1 - phase; // 0 new … 0.5 full
  const rx = Math.abs(Math.cos(p * 2 * Math.PI)) * r;
  const d = `M0 ${-r} A${r} ${r} 0 0 1 0 ${r} A${rx.toFixed(2)} ${r} 0 0 ${p < 0.25 ? 0 : 1} 0 ${-r} Z`;
  return { d, mirror: waxing === flip };
}

function drawScene() {
  const w = innerWidth;
  const vh = innerHeight;
  sky = skyAt(now(), timeZone);
  globalThis.sky = sky;
  const { look, sun, moon, phase } = sky;
  const [s0, s1, s2, s3, s4] = look.sky;
  document.body.style.background = `linear-gradient(180deg, ${s0} 0%, ${s1} 16%, ${s2} 50%, ${s3} 74%, ${s4} 100%) fixed`;
  document.documentElement.dataset.sky = sky.name;

  const outline = (fn) => {
    let d = `M0 ${vh} L0 ${fn(0).toFixed(1)}`;
    for (let x = 16; x < w + 16; x += 16) d += ` L${Math.min(x, w)} ${fn(Math.min(x, w)).toFixed(1)}`;
    return d + ` L${w} ${vh} Z`;
  };
  const k = Math.max(1.5, Math.min(2.6, vh / 380)); // house size
  const hx = Math.max(18, (w - 880) / 2 - 40 * k) * 0.5; // left of the workspace cards
  const hy = farY(hx + 20 * k) - 46 * k;
  const stars = look.stars > 0.02
    ? `<g id="stars" opacity="${look.stars.toFixed(2)}">${STARS.map((s) => `<circle cx="${(s.x * w).toFixed(0)}" cy="${(s.y * vh).toFixed(0)}" r="${s.r.toFixed(1)}" fill="#fff3cf" opacity="${s.glow.toFixed(2)}"${s.twinkle ? ` class="twinkle" style="animation-delay:-${s.delay.toFixed(1)}s"` : ""}/>`).join("")}</g>`
    : "";

  // Big and low at the horizon as in the icon, small and bright high up.
  const size = Math.min(w, vh);
  const high = Math.max(0, Math.min(1, (sun.altitude - 1) / 15));
  const sunR = size * (0.2 - 0.13 * high);
  const sunXY = inSky(sun, sunR);
  const sunUp = sun.altitude > -7;
  const sunMark = sunUp
    ? `<defs><radialGradient id="glow"><stop offset="0.3" stop-color="${look.sun}" stop-opacity="${(0.38 + 0.2 * high).toFixed(2)}"/><stop offset="1" stop-color="${look.sun}" stop-opacity="0"/></radialGradient></defs>
       <circle cx="${sunXY.x.toFixed(1)}" cy="${sunXY.y.toFixed(1)}" r="${(sunR * (2.2 + 1.3 * high)).toFixed(1)}" fill="url(#glow)"/>
       <circle id="sun" cx="${sunXY.x.toFixed(1)}" cy="${sunXY.y.toFixed(1)}" r="${sunR.toFixed(1)}" fill="${look.sun}"/>`
    : "";

  const moonR = size * 0.042;
  const moonXY = inSky(moon, moonR);
  const moonGlow = Math.max(0, Math.min(1, (3 - sun.altitude) / 9)) * (moon.altitude > -1 ? 1 : 0);
  const shape = moonShape(phase, moonR, sky.place.lat < 0);
  const lit = phase > 0.03 && phase < 0.97;
  const moonMark = moonGlow > 0.02
    ? `<g id="moon" opacity="${moonGlow.toFixed(2)}" transform="translate(${moonXY.x.toFixed(1)} ${moonXY.y.toFixed(1)})${shape.mirror ? " scale(-1 1)" : ""}">
         <defs><radialGradient id="moonglow"><stop offset="0.4" stop-color="#f6efd9" stop-opacity="${lit ? 0.22 : 0}"/><stop offset="1" stop-color="#f6efd9" stop-opacity="0"/></radialGradient></defs>
         <circle r="${(moonR * 2.6).toFixed(1)}" fill="url(#moonglow)"/>
         <circle r="${moonR.toFixed(1)}" fill="#f6efd9" opacity="0.09"/>
         ${lit ? `<path d="${shape.d}" fill="#f6efd9"/>` : ""}
       </g>`
    : "";

  const bar = (x1, x2, dy, tilt) => {
    const cx = ((x1 + x2) / 2) * w;
    const y = groundY(cx) + dy;
    return `<rect x="${(x1 * w).toFixed(0)}" y="${y.toFixed(0)}" width="${((x2 - x1) * w).toFixed(0)}" height="9" rx="4.5" fill="#ffb23e" transform="rotate(${tilt} ${cx.toFixed(0)} ${y.toFixed(0)})"/>`;
  };
  // The window is lit from dusk till dawn.
  const lamp = sun.altitude < 6 ? "#ffe08a" : "#b9d4e6";
  scene.setAttribute("viewBox", `0 0 ${w} ${vh}`);
  scene.innerHTML = `
    ${stars}
    ${moonMark}
    ${sunMark}
    <path d="${outline(farY)}" fill="${look.far}"/>
    <g transform="translate(${hx.toFixed(1)} ${hy.toFixed(1)}) scale(${k.toFixed(2)})" fill="${look.field}">
      <rect x="26" y="4" width="6" height="12"/><rect x="4" y="22" width="32" height="27"/><polygon points="-3,25 20,2 43,25"/>
      <rect x="14" y="29" width="11" height="11" rx="1.5" fill="${lamp}"/>
    </g>
    <path d="${outline(groundY)}" fill="${look.field}"/>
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
    sleepy: () => sky.name === "night",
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
setInterval(drawScene, 60_000); // the sky moves on
document.addEventListener("visibilitychange", () => !document.hidden && drawScene());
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
