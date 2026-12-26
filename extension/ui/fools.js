// April Fools' Day on the farm (docs/holidays.md).
//
// All of April 1st the animals are dressed as the rancher and have each
// other's voices (setFools() in animals.js), and when he comes out after them
// it is he who gets chased (turnTables()). Five things on the farm aren't as
// they should be, others each year (wrongThings() in lib/holidays.js): a
// click puts one right. At 4:01 pm a flying saucer comes down over the field
// and lifts a cow off the ground, on a string: the saucer is cardboard, and
// the rancher has it on a fishing rod up on the barn roof.
//
// The jokes stay on the farm: the search box, the cards and the weather sign
// are never part of one.

import { foolsDay, swappedSounds, VISIT_AT, wrongThings } from "../lib/holidays.js";
import { drawRancher, SPECIES_NAMES } from "./animals.js";
import { edge, LINE, shaded } from "./shade.js";

const NS = "http://www.w3.org/2000/svg";
const INK = "#1c0e24";
const n = (v) => v.toFixed(1);

// ---- wrong things -----------------------------------------------------------------
// Each is drawn by the scene in place of what should be there, inside
// wrong(key, …), which is what a click is matched against. c: a colour in
// this light.

export const wrong = (key, svg) => `<g data-wrong="${key}">${svg}</g>`;

// Carrots on the apple tree. spots: where the apples would be, [x, y].
export function carrots(spots, c) {
  return spots
    .map(([x, y], i) => `<g transform="translate(${x} ${y - 5}) rotate(${[-8, 6, 12, -4, 9][i % 5]}) scale(1.15)">
        <path d="M-1,-4 q-7,-3 -8,-9 q6,1 8,6 q0,-7 1,-10 q4,4 2,10 q3,-5 8,-5 q-2,6 -8,8 z" fill="${c("#8cd152", 0.25)}"/>
        <path d="M-6,-4 q6,-4 12,0 q-1,14 -6,22 q-5,-8 -6,-22 z" fill="shade(${c("#ff8a24", 0.3)})"/>
        <path d="M-4,1 h4 M0,6 h3.5 M-2.5,10 h3" stroke="${c("#c75a10", 0.2)}" stroke-width="1.3" stroke-linecap="round"/></g>`)
    .join("");
}

// A doughnut stood on its edge where a bale of hay should be, in the bale's
// units (its foot at 0, 0; about 90 high).
export function doughnut(c) {
  const ring = (R, r) => `M0,${-R} a${R},${R} 0 1 1 -0.01,0 Z M0,${-r} a${r},${r} 0 1 0 0.01,0 Z`;
  let icing = "";
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * 2 * Math.PI;
    const R = 38 + 2.6 * Math.sin(a * 7) + 1.4 * Math.sin(a * 3 + 1);
    icing += `${i ? "L" : "M"}${n(Math.cos(a) * R)},${n(Math.sin(a) * R)} `;
  }
  const colours = ["#fff6e8", "#ffd35a", "#5cc8e8", "#8cd152", "#c86bd0"];
  const sprinkles = Array.from({ length: 22 }, (_, i) => {
    const a = i * 2.4;
    const r = 20 + ((i * 7) % 15);
    return `<path d="M-3.2,0 h6.4" transform="translate(${n(Math.cos(a) * r)} ${n(Math.sin(a) * r)}) rotate(${(i * 67) % 180})" stroke="${c(colours[i % 5], 0.35)}" stroke-width="3" stroke-linecap="round"/>`;
  }).join("");
  return `<g transform="translate(-4 -45)">
      <path d="${ring(46, 13)}" fill-rule="evenodd" fill="shade(${c("#d99a55")})"/>
      <path d="${icing} Z M0,-15.5 a15.5,15.5 0 1 0 0.01,0 Z" fill-rule="evenodd" fill="shade(${c("#ff8fc0", 0.25)})"/>
      <path d="M-28,-14 q7,-13 21,-16" fill="none" stroke="${c("#ffd3e6", 0.3)}" stroke-width="4" stroke-linecap="round"/>
      ${sprinkles}
    </g>`;
}

// Sunglasses, on a face r in radius with its middle at 0, 0.
export function sunglasses(r, c, smile = true) {
  const k = r / 100;
  return `<g transform="scale(${k.toFixed(3)})" stroke-linejoin="round" stroke-linecap="round">
      ${smile ? `<path d="M-30,42 q32,26 62,-4" fill="none" stroke="${LINE}" stroke-width="7"/>` : ""}
      <path d="M-94,-22 L94,-22" stroke="${c(INK, 0.6)}" stroke-width="9"/>
      <path d="M-74,-26 h64 q3,46 -30,46 q-34,0 -34,-46 z M10,-26 h64 q0,46 -34,46 q-33,0 -30,-46 z" fill="${c("#2a1b36", 0.6)}" stroke="${c(INK, 0.6)}" stroke-width="5"/>
      <path d="M-60,-14 l16,0 l-12,18 z M26,-14 l16,0 l-12,18 z" fill="#fff" opacity="0.35"/>
    </g>`;
}

// The silo is a pencil, in the silo's units (46 wide, from y = 34 to 148).
export function pencil(c) {
  return `<path d="M0,30 L23,-20 L46,30 Z" fill="shade(${c("#f3d3a2")})"/><path d="M14.5,-1.5 L23,-20 L31.5,-1.5 q-8.5,5 -17,0 z" fill="${c("#3a2f44")}"/>
    <path d="M0,30 q7.6,-9 15.3,0 q7.7,-9 15.4,0 q7.6,-9 15.3,0 V128 H0 Z" fill="shade(${c("#ffc62e", 0.2)})"/>
    <path d="M15.3,32 V124 M30.7,32 V124" stroke="${c("#d99412")}" stroke-width="2.4"/>
    <rect x="-1" y="120" width="48" height="12" fill="shade(${c("#b9b2c6")})"/><path d="M-1,124 h48 M-1,128 h48" stroke="${c("#8a8399")}" stroke-width="1.4"/>
    <rect x="0" y="132" width="46" height="16" rx="3" fill="shade(${c("#f58ba0", 0.15)})"/>`;
}

// An ice lolly for a fence post, its foot at x, y.
const LOLLIES = ["#ff5f7a", "#ffb23e", "#7ad15c", "#5cc0ee", "#c98bf0"];
export function lolly({ x, y, i, u, c }) {
  const [main, bite] = [LOLLIES[i % LOLLIES.length], i % 4 === 2];
  return `<g transform="translate(${n(x)} ${n(y)}) scale(${u.toFixed(3)})"><rect x="-2.6" y="-14" width="5.2" height="20" rx="2" fill="shade(${c("#e9cf9a")})"/>
      <path d="M-9,-10 V-34 a9,9 0 0 1 ${bite ? "9,-9 q0,4 4,4 q0,5 5,5" : "18,0"} V-10 q0,2 -2,2 h-14 q-2,0 -2,-2 z" fill="shade(${c(main, 0.25)})"/>
      <path d="M-4,-33 V-15 M3.6,-30 V-15" stroke="${c("#fff6e8", 0.3)}" stroke-width="2" stroke-linecap="round" opacity="0.6"/></g>`;
}

// Googly eyes for a rock, in the rock's units (about 50 wide and 26 high).
export function googly(c) {
  const eye = (x, y, r, dx, dy) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c("#ffffff", 0.35)}" stroke="${c("#8a8399")}" stroke-width="1"/><circle cx="${x + dx}" cy="${y + dy}" r="${r * 0.52}" fill="${INK}"/>`;
  return `${eye(-7, -18, 7.4, -1.6, 2.4)}${eye(9, -19, 9, 3, -1.4)}<path d="M-4,-6 q5,3.4 11,-0.6" fill="none" stroke="${LINE}" stroke-width="2"/>`;
}

// The pond's duck, bottom up. duck: the drawing of one, facing right.
// water: the colour of the pond.
export function duckOver(duck, water, c) {
  return `<g transform="translate(0 -7)"><g transform="scale(1 -1)">${duck}</g>
      <g class="paddling"><path d="M-6,-3 l-3,-11 M5,-3 l3,-11" stroke="${c("#f0902a", 0.2)}" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M-9,-13 l-8,-3 l3,-3 l2,-4 l5,3 z M8,-13 l-3,-7 l5,0 l5,-3 l1,6 z" fill="${c("#ffb23e", 0.3)}"/></g></g>
    <path d="M-20,3 q24,-5 50,0 q4,12 -12,15.5 q-22,3 -35,-3 q-6,-6 -3,-12.5 z" fill="${water}" opacity="0.62"/>
    <path d="M-22,3 q8,-4 14,-2 M18,1 q8,0 12,3" fill="none" stroke="${c("#eaf8ff")}" stroke-width="2" stroke-linecap="round" opacity="0.8"/>`;
}

// A shark's fin going up and down the pond. clock: seconds, so that a redrawn
// pond carries on where it was.
export function sharkFin(c, clock) {
  return `<g class="fin" style="animation-delay:-${(clock % 16).toFixed(1)}s">
      <path d="M-17,3 q9,-6 12,-28 q3,-3 6,1 q13,11 15,27 z" fill="shade(${c("#6d7f95")})"/>
      <path d="M-26,4 q10,-5 18,0 q10,5 18,0 q8,-4 18,0" fill="none" stroke="${c("#eaf8ff")}" stroke-width="3" stroke-linecap="round"/></g>`;
}

// ---- the visitors ----------------------------------------------------------------

// Its middle at 0, 0, about 150 wide: two pie tins' worth of cardboard,
// foil on the dome, tape, and what the box said still on it.
function saucer() {
  const card = "#c99a62";
  const lamp = (x, y, colour, i) => `<circle class="lamp" style="animation-delay:-${(i * 0.3).toFixed(1)}s" cx="${x}" cy="${y}" r="4.6" fill="${colour}" stroke="${edge(colour)}" stroke-width="0.8"/>`;
  return shaded(`<g stroke-linejoin="round">
      <path d="M-30,-10 q0,-34 30,-34 q30,0 30,34 z" fill="shade(#cfe3ee)" stroke="#8fa9b8" stroke-width="1"/>
      <path d="M-22,-16 l9,-14 l6,8 l10,-13 l5,12 l9,-3" fill="none" stroke="#fff" stroke-width="1.8" opacity="0.8"/>
      <path d="M-13,-12 q0,-15 13,-15 q13,0 13,15 z" fill="#7bc96a"/><circle cx="-4.6" cy="-18" r="2.4" fill="${INK}"/><circle cx="4.6" cy="-18" r="2.4" fill="${INK}"/><path d="M-6,-26 l-4,-8 M6,-26 l4,-8" stroke="#4c8f34" stroke-width="1.8" stroke-linecap="round"/>
      <ellipse cx="0" cy="-2" rx="76" ry="16" fill="shade(${card})" stroke="#8a6236" stroke-width="1.2"/>
      <path d="M-76,-2 q0,7 14,11 q62,14 124,0 q14,-4 14,-11 q-2,9 -16,12 q-60,12 -120,0 q-14,-3 -16,-12 z" fill="#8a6236"/>
      <path d="${Array.from({ length: 23 }, (_, i) => `M${-66 + i * 6},${n(6 + 6.5 * (1 - ((i - 11) / 12) ** 2))} l2,4`).join(" ")}" stroke="#e2bd88" stroke-width="1.3"/>
      <text x="0" y="3" text-anchor="middle" font-family="system-ui, sans-serif" font-size="9.5" font-weight="800" letter-spacing="0.6" fill="#7a4a22" transform="rotate(-2)">THIS SIDE UP ↑</text>
      <path d="M-62,-9 l15,-5 l2,6 l-15,5 z M50,-13 l15,6 l-3,6 l-15,-6 z" fill="#f4ead0" opacity="0.85"/>
      ${lamp(-56, 5, "#ff6f61", 0)}${lamp(-30, 10, "#ffd35a", 1)}${lamp(0, 12, "#7ad15c", 2)}${lamp(30, 10, "#5cc0ee", 3)}${lamp(56, 5, "#c98bf0", 4)}
    </g>`);
}

const DOWN = 5; // seconds to come down
const RISE = 4.6; // … and for the cow to go up
const ease = (t) => t * t * (3 - 2 * t);
const part = (t, from, long) => Math.max(0, Math.min(1, (t - from) / long));

// One visit, from the sky to the end. farm: the animals. at(): where it
// happens: { x (over the field), y (of the saucer), ground, roof: { x, y } (the
// ridge of the barn), u }. done(): it is over, or was called off.
function visit({ layer, farm, at, done }) {
  const { x, y, ground, roof, u } = at();
  const k = 0.9 * u;
  const make = (cls, z) => {
    const el = document.createElementNS(NS, "svg");
    el.setAttribute("class", cls);
    el.style.zIndex = z;
    layer.append(el);
    return el;
  };
  // The rod is behind the barn's roof, as he is; the saucer in front of everyone.
  const rod = make("visit-rod", 1);
  const sky = make("visitors", 8);
  sky.innerHTML = `<defs><linearGradient id="beamfill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eaffb0" stop-opacity="0.75"/><stop offset="1" stop-color="#d9ff8a" stop-opacity="0.22"/></linearGradient></defs>
    <path class="beam" fill="url(#beamfill)"/><path class="string cow-string"/><path class="string"/><g class="saucer">${saucer()}</g>`;
  const [beam, cowString, string, ship] = [".beam", ".cow-string", ".string:not(.cow-string)", ".saucer"].map((s) => sky.querySelector(s));
  const el = document.createElement("div");
  el.className = "animal rancher on-roof";
  el.dataset.state = "roof";
  el.dataset.dir = "right";
  el.style.zIndex = 1;
  el.innerHTML = `${drawRancher()}<span class="says"></span>`;
  const size = 0.95 * u;
  el.style.setProperty("--scale", size.toFixed(3));
  layer.append(el);
  const says = el.querySelector(".says");

  const tip = { x, y: Math.max(26, y - 150 * u) }; // of the rod, right over it
  let t = 0;
  let last = performance.now();
  let up = null; // the one that goes up
  let stage = "down";
  let since = 0; // t when the stage began
  let over = false;
  const to = (next) => ((stage = next), (since = t));

  function end() {
    if (over) return;
    over = true;
    if (up) farm.drop(up);
    if (farm.gathering?.up) farm.disperse();
    for (const e of [rod, sky, el]) e.remove();
    done();
  }

  function frame(now) {
    if (over) return;
    const dt = Math.min(0.05, (now - last) / 1000); // a hidden page stops where it is
    last = now;
    t += dt;
    const s = t - since;

    // What happens when.
    if (stage === "down" && s >= DOWN) {
      const grown = farm.animals.filter((a) => a.grown >= 1 && a.state !== "held");
      const near = (a, b) => (Math.abs(a.x - x) < Math.abs(b.x - x) ? a : b);
      const cows = grown.filter((a) => a.kind === "cow");
      up = cows.length ? cows.reduce(near) : farm.bring("cow") || (grown.length ? grown.reduce(near) : null);
      farm.gather(x, { centre: up, up: true, clear: [[x - 44 * u, x + 44 * u]] });
      to("call");
    } else if (stage === "call" && ((s >= 3 && up?.state === "watch" && Math.abs(up.x - x) < 8 && (s > 9 || !farm.animals.some((a) => ["hurry", "fall", "land"].includes(a.state)))) || s > 14)) {
      // She is in her place, and the rest have come to look.
      if (!up || Math.abs(up.x - x) > 60) up = farm.animals.filter((a) => a.onGround && a.plane === 2).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0] || null;
      to("beam");
    } else if (stage === "beam" && s >= 0.9) {
      if (up) farm.lift(up, { x, y: y + 104 * u });
      to("lift");
    } else if (stage === "lift" && s >= RISE + 0.8) to("reveal");
    else if (stage === "reveal" && s >= 1.5 && !says.textContent) {
      says.textContent = "april fools!";
      says.classList.add("show");
    } else if (stage === "reveal" && s >= 3) {
      if (up) farm.drop(up);
      to("laugh");
    } else if (stage === "laugh" && s >= 0.9 && farm.gathering?.up) {
      farm.disperse();
      farm.cheer(["ha!", "hey!", "boo!", "I knew it", "good one"]);
    } else if (stage === "laugh" && s >= 4) to("away");
    else if (stage === "away" && s >= 2.2) return end();

    // Where everything is.
    const popped = stage === "reveal" ? ease(part(s, 0.7, 0.45)) : stage === "laugh" ? 1 : stage === "away" ? 1 - ease(part(s, 1.2, 0.6)) : 0;
    const peek = ["beam", "lift"].includes(stage) || (stage === "reveal" && s < 0.7) ? 1 : 0; // his hat shows
    const feet = roof.y + (popped ? 86 - 62 * popped : peek ? 68 : 96) * size;
    el.style.transform = `translate(${n(roof.x - 24 * size)}px, ${n(feet - 64 * size)}px)`;
    // Nothing of him below the ridge, even where the barn is under a card.
    el.style.clipPath = `inset(-80px -80px ${n(Math.max(0, feet - roof.y - 14 * u))}px -80px)`;

    const come = stage === "down" ? ease(part(s, 0, DOWN)) : 1;
    const flick = stage === "away" ? part(s, 0, 1.1) ** 2 : 0; // reeled in with a jerk
    const sway = Math.sin(t * 1.5) * 9 * u * (1 - flick);
    const sx = x + sway - flick * 260 * u;
    const sy = -70 * u + (y + 70 * u) * come + Math.sin(t * 2.3) * 3 * u - flick * (y + 140 * u);
    const tx = tip.x - flick * 200 * u;
    const ty = tip.y - flick * 90 * u;
    ship.setAttribute("transform", `translate(${n(sx)} ${n(sy)}) rotate(${n(Math.cos(t * 1.5) * 4 - flick * 40)}) scale(${k.toFixed(3)})`);

    const [hx, hy] = [roof.x + 9 * size, feet - 53 * size]; // his hand
    rod.style.opacity = popped > 0.05 ? 1 : 0;
    rod.innerHTML = `<path d="M${n(hx - 7 * u)} ${n(hy + 9 * u)} Q${n(hx + (tx - hx) * 0.45)} ${n(hy + (ty - hy) * 0.72)} ${n(tx)} ${n(ty)}" fill="none" stroke="#7a4a22" stroke-width="${n(3.2 * u)}" stroke-linecap="round"/><circle cx="${n(hx + 4 * u)}" cy="${n(hy - 2 * u)}" r="${n(4 * u)}" fill="#b9b2c6" stroke="#6a6570" stroke-width="1"/>`;

    // The strings: hardly there until you know.
    const known = ["laugh", "away"].includes(stage) || (stage === "reveal" && s > 0.15);
    string.setAttribute("d", `M${n(tx)} ${n(ty)} Q${n((tx + sx) / 2)} ${n((ty + sy) / 2)} ${n(sx)} ${n(sy - 42 * k)}`);
    string.style.opacity = known ? 0.95 : stage === "lift" ? 0.28 : 0;
    const hung = up?.state === "lifted";
    cowString.setAttribute("d", hung ? `M${n(sx)} ${n(sy + 14 * k)} L${n(up.x)} ${n(up.y - 38 * up.scale)}` : "");
    cowString.style.opacity = known ? 0.95 : 0.28;

    const on = stage === "beam" ? part(s, 0, 0.5) : stage === "lift" ? 1 : stage === "reveal" ? (s < 0.55 && Math.floor(s * 14) % 2 ? 0.35 : s < 0.55 ? 1 : 0) : 0;
    beam.style.opacity = on;
    if (on) beam.setAttribute("d", `M${n(sx - 26 * k)} ${n(sy + 9 * k)} L${n(x - 62 * u)} ${n(ground + 4 * u)} Q${n(x)} ${n(ground + 16 * u)} ${n(x + 62 * u)} ${n(ground + 4 * u)} L${n(sx + 26 * k)} ${n(sy + 9 * k)} Z`);
    sky.dataset.stage = stage;
    requestAnimationFrame(frame);
  }
  farm.admire(DOWN + 0.5);
  requestAnimationFrame(frame);
  return { farm, end, get stage() { return stage; }, get up() { return up; } };
}

// How many so far, where one was found. For Easter's eggs too.
export function tally(layer, x, y, words) {
  const el = document.createElement("div");
  el.className = "put-right";
  el.textContent = words;
  layer.append(el);
  const half = el.offsetWidth / 2 + 6;
  el.style.left = `${Math.max(half, Math.min(innerWidth - half, x)).toFixed(0)}px`;
  el.style.top = `${y.toFixed(0)}px`;
  setTimeout(() => el.remove(), 2200);
}

// ---- when ------------------------------------------------------------------------

const KEPT = "tabstead.fools"; // { year, right: the things put right, done: all of them } so that the next new tab carries on

// now(), timeZone: the clock the holidays go by (null when off). layer: the
// animals' layer, which wears the hats. farm(): the animals. visitAt():
// where the visitors come, see visit(). hidden(): which wrong things would
// be behind the workspace cards. redraw(): draw the scene again. still: with
// nothing to move.
export function startFools({ now, timeZone, layer, farm, visitAt, hidden, redraw, still }) {
  let was = null;
  let things = []; // the five on this page
  let page = ""; // what the page looked like when they were settled
  let right = []; // what has been put right this year
  let visiting = null;
  let visited = null; // the year they came

  function recall(year) {
    let kept = null;
    try {
      kept = JSON.parse(localStorage.getItem(KEPT));
    } catch {}
    right = kept?.year === year && !kept.done && Array.isArray(kept.right) ? kept.right : []; // all found on another page: a new round
  }
  // Which five, once the cards are there, and again if the window or the
  // cards change (but not as a search pushes them about). True if others.
  function settle(year) {
    if (!document.getElementById("panel").hidden) return false;
    const looks = [year, innerWidth, innerHeight, document.querySelectorAll("#grid .card").length].join();
    if (looks === page) return false;
    page = looks;
    const before = things.join();
    things = wrongThings(year, hidden());
    return things.join() !== before;
  }
  const left = () => things.filter((k) => !right.includes(k));

  function tick() {
    const p = foolsDay(now(), timeZone);
    layer.classList.toggle("fools-time", !!p);
    farm()?.setFools(p && swappedSounds(p.year, SPECIES_NAMES));
    if (p?.year !== was?.year) {
      if (p) {
        recall(p.year);
        settle(p.year);
      } else {
        visiting?.end();
        page = "";
        things = [];
      }
      redraw();
    } else if (p && settle(p.year)) redraw();
    was = p;
    const f = farm();
    if (visiting && visiting.farm !== f) visiting.end();
    if (!p || still || document.hidden || !f || visiting || visited === p.year) return;
    if (p.seconds >= VISIT_AT && p.seconds < VISIT_AT + 25 && !f.rancher && !f.gathering && f.animals.length) {
      visited = p.year;
      visiting = visit({ layer, farm: f, at: visitAt, done: () => (visiting = null) });
    }
  }

  document.addEventListener("click", (e) => {
    const p = foolsDay(now(), timeZone);
    if (!p || e.target.closest("#bar, #panel, #weather, .card, footer, .animal, button, a, input")) return;
    // The smallest thing under the pointer.
    const hit = [...document.querySelectorAll("#scene [data-wrong]")]
      .map((el) => ({ key: el.dataset.wrong, box: el.getBoundingClientRect() }))
      .filter(({ box }) => e.clientX > box.left - 5 && e.clientX < box.right + 5 && e.clientY > box.top - 5 && e.clientY < box.bottom + 5)
      .sort((a, b) => a.box.width * a.box.height - b.box.width * b.box.height)[0];
    if (!hit || right.includes(hit.key)) return;
    right.push(hit.key);
    const all = things.length;
    const done = !left().length;
    localStorage.setItem(KEPT, JSON.stringify({ year: p.year, right, done }));
    redraw();
    tally(layer, e.clientX, e.clientY, done ? (all === 5 ? "all five!" : "all of them!") : `${all - left().length} of ${all}`);
    if (done) farm()?.cheer("you got us!");
  });

  queueMicrotask(tick); // once the page has what this returns, to draw from
  setInterval(tick, 500);
  return {
    get now() {
      return foolsDay(now(), timeZone);
    },
    // What is wrong just now, for the scene: a Set of keys.
    get wrong() {
      return new Set(foolsDay(now(), timeZone) ? left() : []);
    },
    get visiting() {
      return visiting;
    },
  };
}
