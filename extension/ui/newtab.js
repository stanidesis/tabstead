// New tab page: the finder, recently used workspaces, and the farm.

import { debounce, h, send } from "./dom.js";
import { createFinder } from "./finder.js";
import { startAnimals } from "./animals.js";
import { mix, skyAt, zoneOffset } from "../lib/sky.js";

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

// Shapes shared with the logo, so the page and the logo are one drawing.
const INK = "#1c0e24";
const BLOB = "M0,40 q-22,-4 -16,-26 q-8,-24 18,-26 q10,-22 34,-10 q22,-14 36,6 q26,0 22,26 q14,22 -12,32 q-40,10 -82,-2 z"; // the sheep's fleece: clouds and treetops
const TUFT = "M0,0 q-3,-16 -10,-22 q9,2 12,12 q0,-14 4,-22 q4,8 3,22 q4,-9 12,-12 q-6,8 -8,22 z";
const SPARKLE = "M0,-15 l4,11 l11,4 l-11,4 l-4,11 l-4,-11 l-11,-4 l11,-4 z";
const RAY = '<polygon points="-14,-260 14,-260 0,0"/>';
const midY = (x) => innerHeight * (0.785 - 0.03 * Math.sin((x / innerWidth) * Math.PI * 1.7 + 2.1));
const CLOUDS = [
  { x: 0.06, y: 0.1, s: 1.5, t: 380 },
  { x: 0.3, y: 0.24, s: 1, t: 300 },
  { x: 0.55, y: 0.07, s: 1.2, t: 420 },
  { x: 0.78, y: 0.19, s: 1.7, t: 340 },
  { x: 0.93, y: 0.34, s: 0.9, t: 260 },
];

let barnAt = null;

function drawScene() {
  const w = innerWidth;
  const vh = innerHeight;
  sky = skyAt(now(), timeZone);
  globalThis.sky = sky;
  const { look, sun, moon, phase } = sky;
  const [s0, s1, s2, s3, s4] = look.sky;
  document.body.style.background = `linear-gradient(180deg, ${s0} 0%, ${s1} 16%, ${s2} 50%, ${s3} 74%, ${s4} 100%) fixed`;
  document.documentElement.dataset.sky = sky.name;

  const u = Math.max(0.7, Math.min(1.35, vh / 800)); // everything scales with the window's height
  const clock = Date.now() / 1000;
  const n = (v) => v.toFixed(1);
  const c = (hex, keep = 0) => mix(hex, look.tint, look.shade * (1 - keep)); // a colour in this light
  const dark = sun.altitude < 4;

  const top = (fn, dy = 0) => {
    let d = `M-20 ${n(fn(0) + dy)}`;
    for (let x = 0; x <= w + 16; x += 16) d += ` L${Math.min(x, w + 20)} ${n(fn(Math.min(x, w)) + dy)}`;
    return d;
  };
  // A hill: filled, inked along its crest, with a lighter stroke just inside it as in the logo.
  const hill = (fn, fill, light) => `
    <path d="${top(fn)} L${w + 20} ${vh + 20} L-20 ${vh + 20} Z" fill="${c(fill)}" stroke="${INK}" stroke-width="${n(6 * u)}" stroke-linejoin="round"/>
    <path d="${top(fn, 15 * u)}" fill="none" stroke="${c(light)}" stroke-width="${n(6 * u)}" stroke-linecap="round" stroke-dasharray="${n(120 * u)} ${n(46 * u)} ${n(210 * u)} ${n(70 * u)} ${n(60 * u)} ${n(90 * u)}" opacity="0.75"/>`;
  const tuft = (x, fn, size, fill, turn = 0) =>
    `<path d="${TUFT}" transform="translate(${n(x * w)} ${n(fn(x * w) + 3 * u)}) rotate(${turn}) scale(${n(size * u)})" fill="${c(fill)}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
  const flower = (x, fn, dy, petal) => {
    const px = x * w;
    const py = fn(px) + dy * u;
    const r = 4.6 * u;
    const petals = [0, 72, 144, 216, 288].map((a) => `<circle cx="${n(px + Math.cos((a * Math.PI) / 180) * r)}" cy="${n(py + Math.sin((a * Math.PI) / 180) * r)}" r="${n(r * 0.78)}"/>`).join("");
    return `<g fill="${c(petal, 0.25)}" stroke="${INK}" stroke-width="${n(1.3 * u)}">${petals}</g><circle cx="${n(px)}" cy="${n(py)}" r="${n(r * 0.7)}" fill="${c("#ffd35a", 0.3)}"/>`;
  };
  const tree = (x, size, apples) => {
    const px = x * w;
    const base = farY(px) + 4 * u;
    const k = size * u;
    const fruit = apples ? [[20, 2], [52, -14], [66, 18], [34, 26], [6, 22]].map(([ax, ay]) => `<circle cx="${ax}" cy="${ay}" r="5.5" fill="${c("#e2522f", 0.2)}" stroke="${INK}" stroke-width="2"/>`).join("") : "";
    return `<g transform="translate(${n(px)} ${n(base)}) scale(${n(k)})">
        <path d="M-7,0 q3,-22 0,-46 h16 q-3,24 0,46 z" fill="${c("#8a5a3a")}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
        <g transform="translate(-41 -96)">
          <path d="${BLOB}" fill="${c("#4f9a3d")}" stroke="${INK}" stroke-width="5.5" stroke-linejoin="round"/>
          <path d="M6,6 q8,-18 26,-12 M44,-14 q14,-8 26,2" fill="none" stroke="${c("#8cc152")}" stroke-width="5" stroke-linecap="round" opacity="0.8"/>
          ${fruit}
        </g>
      </g>`;
  };

  // ---- sky ----
  const stars = look.stars > 0.02
    ? `<g id="stars" opacity="${look.stars.toFixed(2)}">${STARS.map((s, i) =>
        i % 9 === 0
          ? `<path d="${SPARKLE}" transform="translate(${n(s.x * w)} ${n(s.y * vh)}) scale(${n((0.35 + s.r * 0.3) * u)})" fill="#fff6cf" class="twinkle" style="animation-delay:-${s.delay.toFixed(1)}s"/>`
          : `<circle cx="${(s.x * w).toFixed(0)}" cy="${(s.y * vh).toFixed(0)}" r="${n(s.r * u)}" fill="#fff3cf" opacity="${s.glow.toFixed(2)}"${s.twinkle ? ` class="twinkle" style="animation-delay:-${s.delay.toFixed(1)}s"` : ""}/>`
      ).join("")}</g>`
    : "";

  // The logo's sun: inked rim, warm middle, beams that turn slowly. Big and
  // low at the horizon, small and bright high up.
  const size = Math.min(w, vh);
  const high = Math.max(0, Math.min(1, (sun.altitude - 1) / 15));
  const sunR = size * (0.19 - 0.115 * high);
  const sunXY = inSky(sun, sunR);
  const sunMark = sun.altitude > -7
    ? `<defs>
         <radialGradient id="sunfill"><stop offset="0" stop-color="#fff6cf"/><stop offset="0.7" stop-color="${look.sun}"/><stop offset="1" stop-color="#ffd35a"/></radialGradient>
         <radialGradient id="rayfade" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="236"><stop offset="0.5" stop-color="#ffe9a6" stop-opacity="${(0.3 + 0.2 * high).toFixed(2)}"/><stop offset="1" stop-color="#ffe9a6" stop-opacity="0"/></radialGradient>
       </defs>
       <g transform="translate(${n(sunXY.x)} ${n(sunXY.y)}) scale(${n(sunR / 132)})">
         <g id="sunrays" fill="url(#rayfade)" style="animation-delay:-${(clock % 180).toFixed(1)}s">${[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a) => `<g transform="rotate(${a})">${RAY}</g>`).join("")}</g>
         <circle r="140" fill="${INK}"/>
         <circle r="132" fill="url(#sunfill)"/>
       </g>
       <circle id="sun" cx="${n(sunXY.x)}" cy="${n(sunXY.y)}" r="${n(sunR)}" fill="none"/>`
    : "";

  const moonR = size * 0.046;
  const moonXY = inSky(moon, moonR);
  const moonGlow = Math.max(0, Math.min(1, (3 - sun.altitude) / 9)) * (moon.altitude > -1 ? 1 : 0);
  const shape = moonShape(phase, moonR, sky.place.lat < 0);
  const lit = phase > 0.03 && phase < 0.97;
  const moonMark = moonGlow > 0.02
    ? `<g id="moon" opacity="${moonGlow.toFixed(2)}" transform="translate(${n(moonXY.x)} ${n(moonXY.y)})${shape.mirror ? " scale(-1 1)" : ""}">
         <defs><radialGradient id="moonglow"><stop offset="0.4" stop-color="#f6efd9" stop-opacity="${lit ? 0.24 : 0}"/><stop offset="1" stop-color="#f6efd9" stop-opacity="0"/></radialGradient></defs>
         <circle r="${n(moonR * 2.8)}" fill="url(#moonglow)"/>
         <circle r="${n(moonR)}" fill="#f6efd9" opacity="0.1"/>
         ${lit ? `<path d="${shape.d}" fill="#fff6cf" stroke="${INK}" stroke-width="${n(4 * u)}" stroke-linejoin="round"/>` : ""}
       </g>`
    : "";

  const cloudFill = mix(mix("#fffaf0", look.sky[3], dark ? 0.2 : 0.12), look.tint, look.shade * 0.85);
  const clouds = CLOUDS.map(
    (cl) => `<g class="cloud" style="--x:${n(cl.x * w)}px; animation-duration:${cl.t}s; animation-delay:-${((cl.x * cl.t + clock) % cl.t).toFixed(1)}s" opacity="${look.stars > 0.6 ? 0.5 : 0.92}">
        <g transform="translate(0 ${n(cl.y * vh)}) scale(${n(cl.s * u * 1.5)} ${n(cl.s * u * 0.8)})">
          <path d="${BLOB}" fill="${cloudFill}" stroke="${INK}" stroke-width="${n(5 * u)}" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
          <path d="M4,4 q8,-16 24,-12" fill="none" stroke="#ffffff" stroke-width="${n(4 * u)}" stroke-linecap="round" opacity="${dark ? 0.25 : 0.8}" vector-effect="non-scaling-stroke"/>
        </g>
      </g>`
  ).join("");

  // ---- the farm on the far hill ----
  const kb = 0.66 * u;
  const hx = Math.max(14, (w - 880) / 2 - 150 * kb) * 0.45; // left of the workspace cards
  const hy = farY(hx + 60 * kb) - 146 * kb;
  // Where the barn is on the page, for the rancher who lives in it.
  barnAt = { left: hx - 8 * kb, right: hx + 182 * kb, top: hy - 6 * kb, bottom: hy + 152 * kb, door: { x: hx + 60 * kb, y: hy + 148 * kb, scale: 0.85 * kb } };
  globalThis.barnAt = barnAt;
  const windowGlow = dark ? "#ffe08a" : c("#ffe9a6");
  const barn = `<g transform="translate(${n(hx)} ${n(hy)}) scale(${n(kb)})">
      <g transform="translate(132 0)" stroke="${INK}" stroke-width="7" stroke-linejoin="round">
        <rect x="0" y="34" width="46" height="114" fill="${c("#f1e7cf")}"/>
        <path d="M-4,38 q27,-52 54,0 z" fill="${c("#8a2f55")}"/>
        <path d="M0,70 h46 M0,104 h46" stroke-width="4" stroke="${c("#c9b890")}"/>
      </g>
      <g stroke="${INK}" stroke-width="7" stroke-linejoin="round">
        <rect x="8" y="58" width="104" height="90" fill="${c("#d8432a")}"/>
        <polygon points="-6,64 20,24 100,24 126,64" fill="${c("#6b2647")}"/>
        <polygon points="20,24 60,-2 100,24" fill="${c("#8a2f55")}"/>
        <rect x="44" y="34" width="32" height="22" rx="4" fill="${windowGlow}" stroke-width="5"/>
        <g stroke="${c("#ffe9a6", 0.4)}" stroke-width="5" fill="none"><rect x="38" y="84" width="44" height="64"/><path d="M38,84 L82,148 M82,84 L38,148"/></g>
      </g>
      ${dark ? `<circle cx="60" cy="45" r="34" fill="#ffe08a" opacity="0.22"/>` : ""}
    </g>`;
  const bale = (x, size) => {
    const px = x * w;
    return `<g transform="translate(${n(px)} ${n(midY(px + 48 * size * u) - 98 * size * u)}) scale(${n(size * u)})" stroke="${INK}" stroke-width="7" stroke-linejoin="round">
        <rect x="0" y="34" width="96" height="70" rx="12" fill="${c("#ffd35a")}"/><path d="M10,34 q0,-22 16,-22 h32 q14,0 16,22 z" fill="${c("#ffe9a6")}"/>
        <path d="M14,56 h68 M14,72 h68 M14,88 h68" stroke-width="4" stroke="${c("#c9861f")}" stroke-linecap="round" fill="none"/>
      </g>`;
  };
  // A fence along the middle hill, on the right.
  const fenceFrom = w * 0.6;
  const fenceTo = w * 0.97;
  const rail = (dy) => {
    let d = "";
    for (let x = fenceFrom; x <= fenceTo; x += 12) d += `${d ? " L" : "M"}${n(x)} ${n(midY(x) - dy * u)}`;
    return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${n(8 * u)}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${c("#fff6cf")}" stroke-width="${n(4 * u)}" stroke-linecap="round"/>`;
  };
  let posts = "";
  for (let x = fenceFrom; x <= fenceTo; x += 44 * u) {
    posts += `<rect x="${n(x - 4.5 * u)}" y="${n(midY(x) - 27 * u)}" width="${n(9 * u)}" height="${n(31 * u)}" rx="${n(3.5 * u)}" fill="${c("#fff6cf")}" stroke="${INK}" stroke-width="${n(2.6 * u)}"/>`;
  }
  const fence = rail(10) + rail(20) + posts;

  // Trees stand to the right of the workspace cards, where they can be seen.
  const clear = Math.min(w - 60 * u, (w + 880) / 2 + 40 * u);
  const room = w - clear;
  const trees = room > 150 * u
    ? tree((clear + room * 0.3) / w, 1.1, true) + tree((clear + room * 0.78) / w, 0.8, false)
    : tree(0.955, 0.85, true);

  const bar = (x1, x2, dy, tilt) => {
    const cx = ((x1 + x2) / 2) * w;
    const y = groundY(cx) + dy;
    return `<rect x="${(x1 * w).toFixed(0)}" y="${y.toFixed(0)}" width="${((x2 - x1) * w).toFixed(0)}" height="10" rx="5" fill="${c("#ffb23e", 0.55)}" stroke="${INK}" stroke-width="2.5" transform="rotate(${tilt} ${cx.toFixed(0)} ${y.toFixed(0)})"/>`;
  };
  const fireflies = look.stars > 0.5
    ? `<g id="fireflies">${STARS.slice(0, 10).map((s) => `<circle cx="${n(s.x * w)}" cy="${n(farY(s.x * w) + (0.15 + s.y) * (groundY(s.x * w) - farY(s.x * w)))}" r="${n(2.2 * u)}" fill="#fff3a0" class="firefly" style="animation-delay:-${s.delay.toFixed(1)}s"/>`).join("")}</g>`
    : "";

  scene.setAttribute("viewBox", `0 0 ${w} ${vh}`);
  scene.innerHTML = `
    ${stars}
    ${moonMark}
    ${sunMark}
    ${clouds}
    ${hill(farY, "#8fcf6a", "#bfe98f")}
    ${trees}
    ${barn}
    ${tuft(0.27, farY, 1.1, "#6aa83a", -8)}${tuft(0.5, farY, 0.9, "#6aa83a", 6)}${tuft(0.63, farY, 1.2, "#8cc152", 10)}
    ${hill(midY, "#6aa83a", "#8cc152")}
    ${fence}
    ${bale(0.12, 0.56)}${bale(0.185, 0.44)}
    ${flower(0.3, midY, 26, "#ffffff")}${flower(0.36, midY, 44, "#ffb7a8")}${flower(0.44, midY, 22, "#ffffff")}${flower(0.52, midY, 40, "#fff6cf")}${flower(0.08, midY, 36, "#ffb7a8")}${flower(0.57, midY, 20, "#ffb7a8")}
    ${tuft(0.05, midY, 1.2, "#8cc152", -12)}${tuft(0.4, midY, 1, "#4c8f34", 4)}${tuft(0.56, midY, 1.3, "#8cc152", 12)}
    ${hill(groundY, "#4c8f34", "#6aa83a")}
    ${bar(0.1, 0.42, 30, -1.5)}${bar(0.52, 0.9, 26, 1)}${bar(0.24, 0.76, 54, 0)}
    ${fireflies}`;
}

// ---- recent workspaces ---------------------------------------------------------

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

function drawGrid(data) {
  const list = data.workspaces
    .filter((w) => !w.archived)
    .sort((a, b) => b.recent - a.recent || a.name.localeCompare(b.name))
    .slice(0, innerHeight < 720 ? MAX_CARDS / 2 : MAX_CARDS); // one row when there's no room for two
  if (!list.length) {
    grid.replaceChildren(h("div", { class: "empty-grid" }, "No workspaces yet. Open the TabStead side panel to make one."));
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
    // Three fields, furthest first: the hill the barn is on, the one with the
    // fence, and the one in front.
    grounds: [
      { y: farY, scale: 0.56 },
      { y: midY, scale: 0.76 },
      { y: groundY, scale: 1 },
    ],
    count: Math.max(4, Math.min(8, Math.round(innerWidth / 240))),
    still: matchMedia("(prefers-reduced-motion: reduce)").matches,
    sleepy: () => sky.name === "night",
  });
  globalThis.farm = farm;
}

// A secret: double-click the barn and the rancher comes out after the animals.
document.addEventListener("dblclick", (e) => {
  if (!farm || !barnAt || e.target.closest("#bar, #panel, .card, footer, .animal")) return;
  if (e.clientX < barnAt.left || e.clientX > barnAt.right || e.clientY < barnAt.top || e.clientY > barnAt.bottom) return;
  farm.chase(barnAt.door);
});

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
