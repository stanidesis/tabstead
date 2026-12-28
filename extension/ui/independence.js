// Independence Day on the farm (docs/holidays.md).
//
// From July 1st there is bunting on the barn and the fence, and the silo is
// painted as a giant firecracker. On the 4th the animals wear boaters and
// starry bandanas, watermelon lies in the grass (click a slice: one eats it
// and spits a seed, for the day's record), a click on the sky sends up a
// firework, and double-clicking the barn has the rancher read out a very long
// declaration, which they all sign. Once it is dark he sets off fireworks of
// his own. The first is a dud. The last fuse turns out to be the silo's.

import { FINALE, independenceDay, SHOW_SECONDS, showAt } from "../lib/holidays.js";
import { PICTURES } from "./fireworks.js";
import { shaded } from "./shade.js";

const NS = "http://www.w3.org/2000/svg";
const RED = "#c8102e";
const BLUE = "#2b3f86";
const WHITE = "#fbf6ec";
const n = (v) => v.toFixed(1);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// ---- the farm, dressed for it ------------------------------------------------------
// c: a colour in the light.

const starPath = (x, y, r) => `${Array.from({ length: 10 }, (_, i) => `${i ? "L" : "M"}${n(x + Math.sin((i / 5) * Math.PI) * (i % 2 ? r * 0.42 : r))} ${n(y - Math.cos((i / 5) * Math.PI) * (i % 2 ? r * 0.42 : r))}`).join(" ")} Z`;

// Fans of red, white and blue along the barn's eaves, in the barn's units.
export function barnFans(c) {
  const fan = (x, r) => {
    const half = (k, fill) => `<path d="M${n(x - r * k)} 64 A${n(r * k)} ${n(r * k)} 0 0 0 ${n(x + r * k)} 64 Z" fill="${fill}"/>`;
    const pleats = [-60, -30, 0, 30, 60].map((a) => `M${x} 64 L${n(x + Math.sin((a * Math.PI) / 180) * r)} ${n(64 + Math.cos((a * Math.PI) / 180) * r)}`).join(" ");
    return `${half(1, `shade(${c(RED, 0.3)})`)}${half(0.7, c(WHITE, 0.3))}${half(0.42, c(BLUE, 0.3))}<path d="${pleats}" stroke="${c("#1c0e24", 0.4)}" stroke-opacity="0.16" stroke-width="0.9"/>`;
  };
  return `<g class="july-fans">${fan(21, 18)}${fan(60, 18)}${fan(99, 18)}</g>`;
}

// The silo as a firecracker, in the silo's units: 46 wide, its cap at y = 13,
// its foot at 148. fuse: whether it still has one. landed: after its flight,
// a little crooked, with its parachute over it.
export function firecracker(c, { fuse = true, landed = false } = {}) {
  const drawn = `<rect x="0" y="34" width="46" height="114" fill="shade(${c(RED, 0.12)})"/>
    <g fill="${c(WHITE, 0.15)}"><path d="M0 64 L46 50 V62 L0 76 Z M0 138 L46 124 V136 L0 148 Z"/></g>
    <path d="M0 82 L46 68 V106 L0 120 Z" fill="${c(BLUE, 0.12)}"/><path d="${starPath(23, 94, 13)}" fill="${c("#ffd35a", 0.2)}"/>
    <path d="M-4 38 q27 -52 54 0 z" fill="shade(${c(BLUE, 0.12)})"/><path d="M-4 38 h54" stroke="${c("#ffd35a", 0.2)}" stroke-width="3.4"/>`;
  if (landed)
    return `<g class="landed" transform="rotate(7 23 148)">${drawn}
      <g fill="#241a26" opacity="0.5"><ellipse cx="9" cy="144" rx="12" ry="8"/><ellipse cx="34" cy="146" rx="14" ry="7"/><ellipse cx="38" cy="44" rx="7" ry="5"/></g>
      <path class="canopy" d="M-13 62 Q-20 24 4 12 Q23 2 43 13 Q64 26 57 58 Q50 46 43 60 Q34 42 25 54 Q14 40 6 58 Q-3 46 -13 62 Z" fill="shade(${c(WHITE, 0.2)})"/><path d="M4 12 Q-4 30 -3 50 Q2 48 6 58 Q9 30 16 8 Z M30 7 Q34 26 34 46 Q39 48 43 60 Q48 30 43 13 Z" fill="${c(RED, 0.2)}" opacity="0.92"/></g>`;
  return `<g class="firecracker">${drawn}${fuse ? `<path d="M23 13 q-3 -9 4 -13 q6 -3 3 -9" fill="none" stroke="${c("#8a7a68", 0.2)}" stroke-width="2.6" stroke-linecap="round"/>` : ""}</g>`;
}

// ---- watermelon --------------------------------------------------------------------
// Where the slices lie: which field (1 the middle, 2 the nearest), how far
// across the page, and how far below the top of the field.
export const SLICES = [
  { key: "a", field: 1, x: 0.288, dy: 50 }, { key: "b", field: 1, x: 0.335, dy: 30 }, { key: "c", field: 1, x: 0.41, dy: 50 },
  { key: "d", field: 1, x: 0.498, dy: 26 }, { key: "e", field: 1, x: 0.545, dy: 52 }, { key: "f", field: 1, x: 0.655, dy: 44 },
  { key: "g", field: 2, x: 0.118, dy: 14 }, { key: "h", field: 2, x: 0.395, dy: 15 }, { key: "i", field: 2, x: 0.525, dy: 12 },
  { key: "j", field: 2, x: 0.645, dy: 16 }, { key: "k", field: 2, x: 0.79, dy: 14 },
];
// One of them in place, x, y its foot: whole, or the rind of it.
export function slice({ key, x, y, u, c, eaten }) {
  const turn = (key.charCodeAt(0) * 37) % 26 - 13;
  const rind = `<path d="M-15 -9 A15.4 15.4 0 0 0 15 -9 L12 -9 A12.2 12.2 0 0 1 -12 -9 Z" fill="shade(${c("#2f8a3d", 0.1)})"/><path d="M-12.6 -9 A12.7 12.7 0 0 0 12.6 -9 L10.8 -9 A10.9 10.9 0 0 1 -10.8 -9 Z" fill="${c("#e9f5c8", 0.1)}"/>`;
  const flesh = `<path d="M-11 -9 A11 11 0 0 0 11 -9 Z" fill="shade(${c("#f2405a", 0.15)})"/><g fill="${c("#3a1a22")}"><ellipse cx="-5.6" cy="-6.2" rx="0.9" ry="1.5"/><ellipse cx="0" cy="-5.6" rx="0.9" ry="1.5"/><ellipse cx="5.6" cy="-6.2" rx="0.9" ry="1.5"/><ellipse cx="-2.8" cy="-2.2" rx="0.9" ry="1.4"/><ellipse cx="2.8" cy="-2.2" rx="0.9" ry="1.4"/></g>`;
  return `<g data-slice="${key}"${eaten ? ' class="rind"' : ""} transform="translate(${n(x)} ${n(y)}) rotate(${turn}) scale(${n(1.25 * u)})">${eaten ? `<g opacity="0.9">${rind}</g>` : flesh + rind}</g>`;
}
// The flag at the day's record: { feet }, its foot at x, y.
export function recordFlag({ x, y, u, c, feet }) {
  return `<g class="seed-record" transform="translate(${n(x)} ${n(y)}) scale(${n(u)})"><path d="M0 0 V-34" stroke="${c("#fff4e2", 0.2)}" stroke-width="2.4" stroke-linecap="round"/><path d="M1 -34 h33 l-5 7.5 l5 7.5 h-33 z" fill="shade(${c(RED, 0.25)})"/><text x="15" y="-22.6" text-anchor="middle" font-size="10.5" font-weight="800" font-family="system-ui, sans-serif" fill="${c(WHITE, 0.4)}">${feet} ft</text><ellipse cx="4" cy="1.6" rx="1.4" ry="2" transform="rotate(50 4 1.6)" fill="${c("#3a1a22")}"/></g>`;
}

// ---- his box of fireworks ------------------------------------------------------------

// Its foot at 0, 0.
const RACK = shaded(`<g stroke-linejoin="round">
  ${[[-22, "#c8102e", "#fbf6ec"], [-11, "#fbf6ec", "#2b3f86"], [0, "#2b3f86", "#ffd35a"], [11, "#ffd35a", "#c8102e"], [22, "#c8102e", "#fbf6ec"]].map(([x, a, b], i) => `<g transform="rotate(${x * 0.45} ${x} 0)"><rect x="${x - 4.4}" y="${-42 - (i % 2) * 5}" width="8.8" height="34" rx="1.4" fill="shade(${a})"/><path d="M${x - 4.4} ${-34 - (i % 2) * 5} h8.8 v4 h-8.8 z" fill="${b}"/><path d="M${x} ${-42 - (i % 2) * 5} q-1 -4 2 -6" fill="none" stroke="#8a7a68" stroke-width="1.3" stroke-linecap="round"/></g>`).join("")}
  <path d="M-31 -21 H31 L29 0 H-29 Z" fill="shade(#a9713a)"/><path d="M-30 -14 H30" stroke="#7d4e24" stroke-width="1" opacity="0.6"/>
  <text x="0" y="-5" text-anchor="middle" font-size="7.4" font-weight="900" font-family="system-ui, sans-serif" fill="#4a2238" textLength="50" lengthAdjust="spacingAndGlyphs">PROBABLY FINE</text></g>`);

// ---- the show ------------------------------------------------------------------------

// What goes off when, in seconds from the start: { at, shape, big, x, height }
// (x, height: 0 … 1 across and down the page). The same all year.
export function programme(year) {
  let seed = year * 7919;
  const next = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const between = (a, b) => a + next() * (b - a);
  const pictures = Object.keys(PICTURES).sort(() => next() - 0.5);
  const plain = ["peony", "willow", "ring", "crackle", "peony"];
  const list = [];
  const add = (at, shape, big = false) => {
    // Now on the left, now on the right: what is in the middle is in the way.
    const side = list.length % 2;
    const picture = !!PICTURES[shape]; // the whole of it on the page
    list.push({ at, shape, big: big && !picture, x: side ? between(0.74, 0.88) : between(0.12, 0.26), height: picture ? between(0.2, 0.32) : between(0.1, 0.34) });
  };
  add(11, "peony", true);
  let i = 0;
  for (let at = 19; at < 226; at += 7 - 3 * (at / 226) + between(-0.6, 0.6), i++) add(at, i % 2 ? plain[(i >> 1) % plain.length] : pictures[(i >> 1) % pictures.length], i % 5 === 0);
  // A lot of them at once, and you'd think that was it.
  for (let k = 0; k < 14; k++) add(231 + k * 0.85, plain[k % plain.length], k % 3 === 0);
  return list;
}
// The silo's part of it, in seconds from the start.
const LIT = FINALE + 3; // he lights the last fuse
const CAUGHT = LIT + 5; // it has got to the silo
const OFF = CAUGHT + 2.4;
const BURST = OFF + 2.5;
const DOWN = BURST + 13;

// ---- the declaration -------------------------------------------------------------------

const TEXT = ["when in the course of farm events…", "…it becomes necessary to have a snack…", "…that all animals are created equal…", "…life, liberty, and the pursuit of corn…", "…and another thing…", "…in conclusion…", "…further to which…"];
const READS = 3.1; // seconds a line
// Where they put their hooves on it, 0 … 1 across and down, and how big.
const MARKS = [[0.24, 0.77, 1], [0.76, 0.75, 1], [0.5, 0.8, 0.9], [0.2, 0.86, 0.95], [0.8, 0.85, 1]];
const HOOF = `<path d="M-0.8 4 Q-6 3 -5 -2 Q-4 -6 -0.8 -6 Z M0.8 4 Q6 3 5 -2 Q4 -6 0.8 -6 Z" fill="#5b3216"/>`;

// ---- when ------------------------------------------------------------------------------

const KEPT = "tabstead.july"; // { year, eaten: [keys], record: { x, field, feet, kind } }

// now(), timeZone: the clock the holidays go by (null when off). layer: the
// animals' layer. sky: the birds', under everything on the page. fireworks: see fireworks.js. farm(): the animals. barn():
// { door, spot (where he stands to read), silo: { x, y, k } (its corner and
// scale), box }. rack(x): where his fireworks stand, { x, y, k, over } (see
// grillAt() in newtab.js), or stay. ready(): whether the page is all there. horizon(x), grounds: [y(x)] of each field.
// slicesAt(): the slices, { key, x, y, field }. seen(x, y): whether a point on
// the page has nothing over it. light(hex, keep): a colour in the light. dark():
// whether fireworks glow. place(): { lat, lon }. redraw(): draw the scene again.
export function startIndependence({ now, timeZone, layer, sky, fireworks, farm, barn, rack, ready, horizon, grounds, slicesAt, seen, light, dark, place, redraw, still }) {
  let was = ""; // the part of it, and the year
  let eaten = new Set();
  let record = null;
  let stand = null; // his box
  let cord = null; // the fuse to the silo
  let last = null; // how far into the show it was at the last tick
  let cameTo = null; // the farm he has come out on for the show
  let silo = "up"; // "up", "away" while it flies, "down" after
  let flying = null; // the silo in the air
  let reading = null;
  let stillShown = false;
  let plan = { year: null, list: [] };
  let shown = { key: "", at: 0 };

  const today = () => independenceDay(now(), timeZone);
  // When the show is, in seconds since midnight.
  function begins(year) {
    const { lat, lon } = place();
    const key = `${year} ${lat} ${lon}`;
    if (shown.key !== key) shown = { key, at: showAt(year, timeZone, { lat, lon }) };
    return shown.at;
  }
  const into = (p) => (p?.part === "day" ? p.seconds - begins(p.year) : null);

  function recall(year) {
    let kept = {};
    try {
      kept = JSON.parse(localStorage.getItem(KEPT)) || {};
    } catch {
      // nothing kept
    }
    const same = kept.year === year;
    eaten = new Set(same && Array.isArray(kept.eaten) ? kept.eaten : []);
    record = same && kept.record?.feet ? kept.record : null;
  }
  const keep = (year) => localStorage.setItem(KEPT, JSON.stringify({ year, eaten: [...eaten], record }));

  // ---- seeds ----

  const seeds = new Map(); // slice → who is at it
  const byDistance = (x) => (a, b) => Math.abs(a.x - x) - Math.abs(b.x - x);
  const AT_EASE = ["walk", "graze", "nap", "look", "stand"];
  const free = (a) => !a.job && !a.slot && AT_EASE.includes(a.state);
  function bitten(key, year) {
    eaten.add(key);
    // Once there is none left to be seen, there is more.
    if (slicesAt().every((s) => eaten.has(s.key) || !seen(s.x, s.y - 6))) eaten = new Set([key]);
    keep(year);
    redraw();
  }
  function mark(feet, x, field, kind, year) {
    if (feet <= (record?.feet ?? 0)) return false;
    record = { feet, x: x / innerWidth, field, kind };
    keep(year);
    redraw();
    return true;
  }
  const howFar = () => Math.round(8 + 30 * Math.random() ** 1.2 + (Math.random() < 0.12 ? rand(8, 20) : 0));
  const PER_FOOT = 8.6; // px, on the nearest field

  function eat(slice) {
    const f = farm();
    const year = today()?.year;
    if (still) {
      const feet = howFar();
      bitten(slice.key, year);
      mark(feet, slice.x + (slice.x < innerWidth / 2 ? 1 : -1) * Math.min(feet * PER_FOOT, innerWidth * 0.45), slice.field, null, year);
      return;
    }
    if (!f || seeds.has(slice.key)) return;
    const a = f.animals.filter((b) => free(b) && b.grown > 0.8).sort((p, q) => Math.abs(p.x - slice.x) + Math.abs(p.plane - slice.field) * 150 - Math.abs(q.x - slice.x) - Math.abs(q.plane - slice.field) * 150)[0];
    if (!a) return;
    let over = false;
    const done = () => {
      if (over) return;
      over = true;
      seeds.delete(slice.key);
      f.release(a, "look", 1.5);
    };
    const way = Math.sign(slice.x - a.x) || 1;
    let had = false;
    const there = () => {
      if (!today() || had) return done();
      f.pose(a, "munch", 2.3, () => {
        had = true;
        if (!eaten.has(slice.key)) bitten(slice.key, year);
        a.dir = a.x < innerWidth / 2 ? 1 : -1; // where there is room
        a.el.dataset.dir = a.dir > 0 ? "right" : "left";
        f.pose(a, "aim", 1.1, () => {
          f.pose(a, "spit", 0.5);
          spit(f, a, slice.field, year, done);
        });
      });
    };
    const x = Math.max(34, Math.min(innerWidth - 34, slice.x - way * 27 * a.species.scale));
    if (f.employ(a, { x, plane: slice.field, face: way, speed: 105, there, lost: () => ((over = true), seeds.delete(slice.key)) })) seeds.set(slice.key, a);
  }
  function spit(f, a, field, year, done) {
    const ground = grounds[field];
    const [x0, y0] = [a.x + a.dir * 25 * a.scale, a.y - 25 * a.scale];
    const depth = a.depth / 1.15;
    const room = Math.max(40, (a.dir > 0 ? innerWidth - 24 - x0 : x0 - 24) / (PER_FOOT * depth));
    const dribble = Math.random() < 0.09;
    const feet = dribble ? 0 : Math.max(1, Math.round(Math.min(howFar(), room)));
    const x1 = x0 + a.dir * (dribble ? 5 : feet * PER_FOOT * depth);
    const y1 = ground(x1) + 7;
    const el = document.createElement("div");
    el.className = "seed";
    layer.append(el);
    const high = dribble ? 2 : 34 + feet * 1.9;
    const hop = Math.min(26, feet * 0.8) * a.dir;
    const steps = Array.from({ length: 13 }, (_, i) => {
      const t = i / 12;
      const y = y0 + (y1 - y0) * t * t - high * 4 * t * (1 - t) * 0.8;
      return { transform: `translate(${n(x0 + (x1 - hop - x0) * t)}px, ${n(y)}px) rotate(${Math.round(t * 900)}deg)`, offset: t * 0.8 };
    });
    steps.push({ transform: `translate(${n(x1 - hop / 2)}px, ${n(y1 - Math.min(16, feet))}px) rotate(1000deg)`, offset: 0.9 }, { transform: `translate(${n(x1)}px, ${n(y1)}px) rotate(1080deg)`, offset: 1 });
    el.animate(steps, { duration: dribble ? 520 : 520 + feet * 17, fill: "forwards" }).onfinish = () => {
      setTimeout(() => el.remove(), 2600);
      if (!today()) return done();
      const best = !dribble && mark(feet, x1, field, a.kind, year);
      if (farm() === f && f.animals.includes(a)) f.say(a, dribble ? "…oops." : best ? `${feet} ft! new record!` : `${feet} ft`);
      if (best) f.cheer(["yay!", "wow!", "ptooey!"]);
      f.pose(a, "posted", 1.4, done);
      setTimeout(done, 1700); // if he was picked up
    };
  }

  // ---- the declaration ----

  function call() {
    const f = farm();
    const p = today();
    const t = into(p);
    if (p?.part !== "day" || !f || reading || (t > -90 && t < SHOW_SECONDS)) return false;
    const { door, spot } = barn();
    const x = Math.max(44, spot - 6);
    if (!f.declare(door, { at: x, begun })) return false;
    const el = document.createElementNS(NS, "svg");
    el.setAttribute("class", "declaration");
    layer.append(el);
    const me = (reading = { f, el, ended: false, marks: [], open: 0, to: 0 });
    const timers = [];
    const later = (seconds, what) => timers.push(setTimeout(() => !me.ended && what(), seconds * 1000));
    me.end = () => {
      if (me.ended) return;
      me.ended = true;
      timers.forEach(clearTimeout);
      for (const a of me.signing ?? []) f.release(a);
      if (farm() === f) f.adjourn();
      el.remove();
      if (reading === me) reading = null;
    };
    (function frame() {
      if (me.ended) return;
      if (farm() !== f || !f.rancher || !today()) return me.end();
      if (Math.abs(me.to - me.open) > 0.001) {
        me.open += Math.max(-0.02, Math.min(0.009, me.to - me.open));
        el.innerHTML = scroll(me);
      }
      requestAnimationFrame(frame);
    })();

    // From his hands, down over the fields to the nearest one.
    function scroll({ open, marks }) {
      const r = f.rancher;
      const [sx, top] = [r.x + 27 * r.scale, r.y - 41 * r.scale];
      const low = grounds[2](sx) + 12;
      const long = (low - top) * open;
      const wide = (t) => 15 + 21 * t; // half of it: nearer, so wider
      const at = (across, down) => [sx + (across - 0.5) * 2 * wide(down), top + (low - top) * down];
      const w = wide(open);
      const lines = Array.from({ length: 24 }, (_, i) => 0.13 + i * 0.024)
        .filter((down) => down < Math.min(open - 0.02, 0.71))
        .map((down, i) => `M${at(0.16, down).map(n).join(" ")} L${at(i % 6 === 5 ? 0.55 : 0.84, down).map(n).join(" ")}`)
        .join(" ");
      const head = open > 0.1 ? `<text x="${n(sx)}" y="${n(top + (low - top) * 0.085)}" text-anchor="middle" font-size="7.4" font-weight="800" font-family="Georgia, serif" fill="#5b3216" textLength="24" lengthAdjust="spacingAndGlyphs">WE THE HERD</text>` : "";
      const signed = marks.filter((m) => m.down < open).map((m) => `<g class="${m.big ? "big-print" : "print"}" transform="translate(${at(m.across, m.down).map(n).join(" ")}) rotate(${m.turn}) scale(${n(m.size)})">${HOOF}</g>`).join("");
      return shaded(`<path d="M${n(sx - 15)} ${n(top)} L${n(sx + 15)} ${n(top)} L${n(sx + w)} ${n(top + long)} L${n(sx - w)} ${n(top + long)} Z" fill="shade(#fff1d0)"/>${head}<path d="${lines}" stroke="#8a5433" stroke-width="1.3" stroke-linecap="round" opacity="0.6"/>${signed}
        <rect x="${n(sx - 18)}" y="${n(top - 4)}" width="36" height="6" rx="3" fill="shade(#e0bc7c)"/><rect x="${n(sx - w - 3)}" y="${n(top + long - 4)}" width="${n(2 * w + 6)}" height="${n(9 - 3 * open)}" rx="4" fill="shade(#e0bc7c)"/>`);
    }

    function begun() {
      TEXT.forEach((words, i) =>
        later(i * READS, () => {
          me.to = (i + 1) / TEXT.length;
          f.rancherSay(words);
          // They nod off, one by one.
          const dozy = f.animals.filter((a) => free(a) && a.state !== "nap");
          for (const a of dozy.slice(0, i ? Math.ceil(dozy.length / (TEXT.length - i)) : 0)) setTimeout(() => !me.ended && f.act(a, "nap", 60), rand(300, 2200));
        })
      );
      const over = TEXT.length * READS + 0.6;
      later(over, () => {
        f.rancherSay("SIGN HERE!");
        for (const a of f.animals) if (a.state === "nap") (f.act(a, "look", rand(1, 2)), Math.random() < 0.6 && f.say(a, pick(["!", "huh?", "wha—", "I'm up."])));
        sign();
      });
    }
    // Up to six of them, one after another; the last makes sure you can read it.
    function sign() {
      const x = f.rancher.x + 27 * f.rancher.scale;
      const who = f.animals.filter((a) => (free(a) || a.state === "nap") && a.grown > 0.8).sort(byDistance(x)).slice(0, MARKS.length + 1);
      me.signing = who;
      let left = who.length;
      let turn = 0;
      const next = () => {
        if (me.ended) return;
        const a = who[turn++];
        if (!a) return;
        const big = turn === who.length;
        let signed = false;
        const over = () => {
          if (signed) return;
          signed = true;
          f.release(a, "look", 2);
          if (--left === 0) later(0.8, close);
          else if (big === false && turn < who.length) next();
        };
        const there = () => {
          if (signed) return f.release(a);
          f.pose(a, "stamp", 0.55, () => {
            const [across, down, size] = big ? [0.5, 0.9, 3.6] : MARKS[(turn - 1) % MARKS.length];
            me.marks.push({ across, down, size, turn: rand(-22, 22), big });
            el.innerHTML = scroll(me);
            f.say(a, big ? "there." : pick(["✓", "done.", "me too.", `${a.species.says}.`]));
            f.pose(a, "posted", big ? 1.2 : 0.35, over);
          });
        };
        const side = turn % 2 || x < 110 ? 1 : -1;
        if (!f.employ(a, { x: Math.max(30, x + side * (60 + 4 * (turn % 3))), plane: 2, face: -side, speed: 190, there, lost: over })) return over();
        later(11, over); // it isn't coming
      };
      if (!who.length) return close();
      next();
    }
    function close() {
      f.rancherSay("it is declared!");
      f.cheer(["yay!", "hooray!", "♪"]);
      later(2.6, () => (me.to = 0));
      later(4.2, me.end);
    }
    return true;
  }

  // ---- a click ----

  document.addEventListener("click", (e) => {
    const p = today();
    if (p?.part !== "day" || e.target.closest?.("#bar, #panel, #weather, #logo, .card, footer, .animal, button, a, input, select")) return;
    const [x, y] = [e.clientX, e.clientY];
    const near = slicesAt()
      .filter((s) => !eaten.has(s.key) && Math.hypot(s.x - x, s.y - 8 - y) < 26)
      .sort((a, b) => Math.hypot(a.x - x, a.y - 8 - y) - Math.hypot(b.x - x, b.y - 8 - y))[0];
    if (near) return void eat(near);
    if (stand && !stand.classList.contains("in-the-way") && Math.abs(x - stand.at.x) < 40 && y > stand.at.y - 58 && y < stand.at.y + 6) {
      const f = farm();
      const a = f && into(p) < 0 && f.animals.filter(free).sort(byDistance(x))[0];
      if (a && f.attendTo(a, x, 3)) f.say(a, "not till it's dark.");
      return;
    }
    // The sky: one goes off right there.
    const { box } = barn();
    if (still || y > horizon(x) - 26 || (x > box.left && x < box.right && y > box.top - 10) || fireworks.flying > 1600) return;
    const night = dark();
    fireworks.launch({ x: x / innerWidth, height: y / innerHeight, quick: true, big: false, shape: !night ? "bang" : Math.random() < 0.3 ? pick(Object.keys(PICTURES)) : undefined });
  });

  // ---- the show ----

  // The cord runs from his box over the fields to the silo, and up it.
  const cordPath = () => {
    const { silo: at } = barn();
    const [x0, y0] = [stand.at.x - 26 * stand.at.k, stand.at.y - 3];
    const [x1, y1] = [at.x + 44 * at.k, at.y + 146 * at.k];
    const [mx, my] = [x1 + (x0 - x1) * 0.42, grounds[1](x1 + (x0 - x1) * 0.42) + 26];
    return `M${n(x0)} ${n(y0)} Q${n((x0 + mx) / 2)} ${n(y0 + 14)} ${n(mx)} ${n(my)} T${n(x1 + 10)} ${n(y1 + 6)} Q${n(x1 + 2)} ${n(y1)} ${n(x1 + 1)} ${n(y1 - 14)} L${n(at.x + 48 * at.k)} ${n(at.y + 40 * at.k)} Q${n(at.x + 44 * at.k)} ${n(at.y + 14 * at.k)} ${n(at.x + 30 * at.k)} ${n(at.y - 8 * at.k)}`;
  };
  function setStand(p) {
    if (p?.part !== "day") {
      stand?.remove();
      cord?.remove();
      stand = cord = null;
      return;
    }
    if (!stand && !ready()) return;
    if (!stand) {
      cord = document.createElementNS(NS, "svg");
      cord.setAttribute("class", "cord");
      cord.innerHTML = `<path class="string"/><g class="spark"><path d="M0 -9 L2 -2 L9 0 L2 2 L0 9 L-2 2 L-9 0 L-2 -2 Z" fill="#fff4c2"/><circle r="3" fill="#ffb23e"/></g>`;
      stand = document.createElementNS(NS, "svg");
      stand.setAttribute("class", "rack");
      stand.innerHTML = RACK;
      layer.append(cord, stand);
    }
    const t = into(p);
    const on = t > -30 && t < SHOW_SECONDS;
    const at = rack(on && stand.at && cameTo ? stand.at.x : null); // it stays put while he is at it
    stand.at = at;
    stand.classList.toggle("in-the-way", !on && at.over);
    cord.classList.toggle("in-the-way", !on && at.over);
    stand.style.transform = `translate(${n(at.x)}px, ${n(at.y)}px) scale(${at.k.toFixed(3)})`;
    cord.classList.toggle("burnt", !still && t >= CAUGHT);
    if (!cord.classList.contains("burning")) cord.querySelector(".string").setAttribute("d", cordPath());
  }

  // One of his, from the box up to where it goes off.
  function rocket({ shape, big, x, height }) {
    const from = { x: stand.at.x + rand(-20, 20) * stand.at.k, y: stand.at.y - 46 * stand.at.k };
    const to = { x: x * innerWidth, y: height * innerHeight };
    const el = document.createElement("div");
    el.className = "rocket";
    sky.append(el);
    const steps = Array.from({ length: 12 }, (_, i) => {
      const f = i / 11;
      const eased = 1 - (1 - f) ** 1.7;
      const [px, py] = [from.x + (to.x - from.x) * f * f * 0.5 + (to.x - from.x) * f * 0.5, from.y + (to.y - from.y) * eased];
      return [px, py];
    });
    const frames = steps.map(([px, py], i) => {
      const [qx, qy] = steps[Math.min(i + 1, 11)];
      const [bx, by] = i === 11 ? steps[10] : [px, py];
      return { transform: `translate(${n(px)}px, ${n(py)}px) rotate(${n((Math.atan2(qx - bx, by - qy) * 180) / Math.PI)}deg)` };
    });
    el.animate(frames, { duration: 1050, fill: "forwards" }).onfinish = () => {
      el.remove();
      if (!today()) return;
      fireworks.burstAt({ ...to, shape, big });
      admired(shape);
    };
  }
  function admired(shape) {
    const f = farm();
    if (!f) return;
    for (const a of f.animals) if (a.state === "nap") f.act(a, "look", rand(4, 7)); // nobody sleeps through this
    const them = f.animals.filter((a) => a.kind === shape && free(a));
    if (them.length) {
      f.lookUp(4);
      setTimeout(() => f.animals.includes(them[0]) && f.say(them[0], "it's me!"), 500);
    } else if (shape === "corn" || Math.random() < 0.5) f.admire(4);
  }
  // The first: up a little way, and down again.
  function dud() {
    const el = document.createElement("div");
    el.className = "rocket spent";
    layer.append(el);
    const [x, y] = [stand.at.x - 4, stand.at.y - 46 * stand.at.k];
    const to = [[0, 0, 0], [5, -46, 8], [12, -58, 60], [24, -30, 150], [34, 34, 190], [40, 46, 262], [44, 48, 268]];
    el.animate(to.map(([dx, dy, turn]) => ({ transform: `translate(${n(x + dx * 1.6)}px, ${n(y + dy)}px) rotate(${turn}deg)` })), { duration: 1500, fill: "forwards", easing: "ease-out" });
    puff(x + 22, y - 54, 9);
    setTimeout(() => el.remove(), 9000);
  }
  function puff(x, y, r, many = 5) {
    const el = document.createElement("div");
    el.className = "puffs";
    el.style.cssText = `left:${n(x)}px; top:${n(y)}px`;
    el.innerHTML = Array.from({ length: many }, () => `<i style="--x:${n(rand(-r, r) * 2.4)}px; --y:${n(rand(-r, r) * 1.1)}px; --r:${n(r * rand(1.4, 2.6))}px; --late:${rand(0, 0.35).toFixed(2)}s"></i>`).join("");
    layer.append(el);
    setTimeout(() => el.remove(), 2600);
  }

  // The spark goes along the cord, seconds long.
  function burn(seconds) {
    const line = cord.querySelector(".string");
    const spark = cord.querySelector(".spark");
    const long = line.getTotalLength();
    const from = performance.now();
    cord.classList.add("burning");
    line.setAttribute("pathLength", 1);
    const me = cord;
    (function frame() {
      const f = Math.min(1, (performance.now() - from) / 1000 / seconds);
      if (cord !== me || f >= 1) {
        me.classList.remove("burning");
        me.classList.add("burnt");
        line.removeAttribute("pathLength");
        return;
      }
      const at = line.getPointAtLength(long * f);
      line.style.strokeDasharray = `0 ${f.toFixed(4)} 1 1`;
      spark.setAttribute("transform", `translate(${n(at.x)} ${n(at.y)}) rotate(${Math.round(f * 2200)}) scale(${(0.8 + Math.random() * 0.7).toFixed(2)})`);
      requestAnimationFrame(frame);
    })();
  }

  // Up it goes, and some time later down it comes.
  function liftOff() {
    const { silo: at } = barn();
    const el = document.createElement("div");
    el.className = "silo-flight";
    el.style.cssText = `width:${n(46 * at.k)}px; height:${n(148 * at.k)}px`;
    el.innerHTML = shaded(`<svg xmlns="${NS}" viewBox="0 0 46 148" width="100%" height="100%"><g class="chute"><path d="M-22 -34 L6 24 M4 -34 L16 20 M42 -34 L30 20 M68 -34 L40 24" stroke="#e8e2ef" stroke-width="1.2"/><path d="M-32 -30 Q-28 -98 23 -100 Q74 -98 78 -30 Q64 -42 50 -30 Q36 -42 23 -30 Q10 -42 -4 -30 Q-18 -42 -32 -30 Z" fill="shade(${WHITE})"/><path d="M-4 -30 Q-2 -88 23 -100 Q8 -98 -10 -78 Q-18 -56 -18 -37 Q-10 -36 -4 -30 Z M50 -30 Q48 -88 23 -100 Q38 -98 56 -78 Q64 -56 64 -37 Q56 -36 50 -30 Z" fill="${RED}"/></g><g class="blast"><path d="M4 148 Q-6 186 10 214 Q14 196 23 236 Q32 196 36 214 Q52 186 42 148 Z" fill="#ff7a24"/><path d="M12 148 Q8 174 18 190 Q22 180 24 206 Q28 180 30 188 Q38 172 34 148 Z" fill="#ffe08a"/></g>${firecracker(light, { fuse: false })}</svg>`);
    layer.append(el);
    const [x, y] = [at.x, at.y];
    const up = `translate(${n(x)}px, ${n(-190 * at.k)}px) rotate(3deg)`;
    const land = `translate(${n(x)}px, ${n(y)}px) rotate(7deg)`;
    const me = (flying = { el, at });
    silo = "away";
    redraw();
    puff(x + 23 * at.k, y + 146 * at.k, 17, 14);
    farm()?.startle(0.9);
    el.animate([{ transform: `translate(${n(x)}px, ${n(y)}px)` }, { transform: `translate(${n(x)}px, ${n(y - 24)}px) rotate(-1deg)`, offset: 0.24 }, { transform: up }], { duration: (BURST - OFF) * 1000 - 100, easing: "cubic-bezier(0.5, 0, 0.9, 0.5)", fill: "forwards" });
    me.land = () => {
      el.classList.add("hanging");
      const sway = (px, py, turn, offset) => ({ transform: `translate(${n(x + px)}px, ${n(py)}px) rotate(${turn}deg)`, offset, easing: "ease-in-out" });
      const high = -130 * at.k;
      const down = (f) => high + (y - high) * f;
      el.animate([sway(34, high, 8, 0), sway(-16, down(0.2), -9, 0.2), sway(30, down(0.4), 9, 0.4), sway(-10, down(0.6), -8, 0.6), sway(18, down(0.8), 8, 0.8), sway(3, down(0.95), -3, 0.95), { transform: land, offset: 1 }], { duration: (DOWN - BURST - 3) * 1000, fill: "forwards" });
    };
  }
  function putDown(landed) {
    flying?.el.remove();
    flying = null;
    const next = landed ? "down" : "up";
    if (silo === next) return;
    silo = next;
    redraw();
  }

  // Everything that happens in the show at a moment of its own.
  const CUES = [
    [1.2, (f) => f?.showman("light", 1.5, "stand back!")],
    [2.8, () => dud()],
    [3.3, (f) => f?.showman(null, 0, "pfft.")],
    [4.6, (f) => f?.showman("puzzled", 2.6, "huh.")],
    [8.6, (f) => f?.showman("light", 1.4)],
    [12.4, (f) => f?.showman(null, 0, "ha!")],
    [47, (f) => f?.showman(null, 0, "made these myself.")],
    [110, (f) => f?.showman(null, 0, "oh, that's a good one.")],
    [170, (f) => f?.showman(null, 0, "where did I put the bucket?")],
    [FINALE, (f) => (f?.showman(null, 0, "and now, the big finish…"), f?.lookUp(14))],
    [LIT, (f) => (f?.showman("light", 1.3), burn(CAUGHT - LIT))],
    [LIT + 2.6, (f) => f?.showman(null, 0, "…wait.")],
    [CAUGHT - 0.4, (f) => f?.showman("aghast", DOWN - CAUGHT, "not THAT one!")],
    [CAUGHT, () => (layer.classList.add("rumbling"), document.getElementById("scene").classList.add("rumbling"), quake())],
    [OFF, () => (calm(), liftOff())],
    [BURST, () => grand()],
    [BURST + 2.8, (f) => (flying?.land(), f?.lookUp(10))],
    [DOWN, (f) => {
      putDown(true);
      const { silo: at } = barn();
      puff(at.x + 23 * at.k, at.y + 146 * at.k, 9, 8);
      for (const el of document.querySelectorAll("#scene .landed, .props .landed")) el.classList.add("settling");
      f?.showman("show", 420);
    }],
    [DOWN + 1, (f) => f?.showman(null, 0, "…meant to do that.")],
    [DOWN + 2.2, (f) => f?.cheer(["encore!", "yay!", "again!", "wow"])],
    [DOWN + 5, (f) => f?.showOver()],
  ];
  const quake = () => {
    const { silo: at } = barn();
    for (let i = 0; i < 4; i++) setTimeout(() => puff(at.x + 23 * at.k, at.y + 146 * at.k, 9, 5), i * 520);
  };
  const calm = () => {
    layer.classList.remove("rumbling");
    document.getElementById("scene").classList.remove("rumbling");
  };
  // It bursts over the farm, from one side to the other.
  function grand() {
    const pictures = Object.keys(PICTURES);
    fireworks.burstAt({ x: barn().silo.x + 20, y: innerHeight * 0.13, shape: "willow", big: true });
    for (let i = 0; i < 13; i++)
      setTimeout(() => today() && fireworks.burstAt({ x: innerWidth * (0.08 + 0.84 * (i / 12)), y: innerHeight * rand(0.12, 0.33), shape: i % 2 && Math.abs(i - 6) > 2 ? pictures[(i >> 1) % pictures.length] : pick(["peony", "willow", "crackle"]), big: i % 3 === 0 }), 160 + i * 190);
    farm()?.admire(5);
  }

  function show(p) {
    const t = into(p);
    const f = farm();
    // He is out in good time; on a page opened in the middle of it, as soon as he can.
    if (f && cameTo !== f && t > -24 && t < FINALE - 4 && !f.rancher && f.startShow(barn().door, { at: Math.max(34, stand.at.x - 56 * stand.at.k) })) cameTo = f;
    if (plan.year !== p.year) plan = { year: p.year, list: programme(p.year) };
    const from = last;
    last = t;
    if (from === null || t - from > 3 || t < from) {
      // The page was opened now, or not looked at for a while.
      calm();
      if (t < OFF) putDown(false);
      else putDown(true);
      return;
    }
    for (const [at, what] of CUES) if (at > from && at <= t) what(f);
    for (const one of plan.list) if (one.at > from && one.at <= t) {
      if (one.at > 14 && Math.random() < 0.55) f?.showman("light", 1.1);
      rocket(one);
    }
    // After it, the odd one from over the hill, until eleven.
    if (t > SHOW_SECONDS && p.hour < 23 && Math.random() < (t - from) / 100) fireworks.launch();
  }

  function tick() {
    const p = today();
    const key = p ? `${p.year} ${p.part}` : "";
    layer.classList.toggle("july-time", p?.part === "day");
    layer.classList.toggle("july-night", p?.part === "day" && dark());
    if (key !== was) {
      was = key;
      reading?.end();
      last = null;
      cameTo = null;
      if (p?.part === "day") recall(p.year);
      else {
        calm();
        flying?.el.remove();
        flying = null;
        silo = "up";
        farm()?.showOver();
        for (const [, a] of seeds) farm()?.release(a);
        seeds.clear();
      }
      if (still && stillShown) (stillShown = false), fireworks.clear();
      redraw();
    }
    setStand(p);
    if (p?.part !== "day") return;
    if (still) {
      const on = dark() && into(p) >= 0 && p.hour < 23;
      if (on !== stillShown) (stillShown = on) ? fireworks.stillLife(2, ["cow", "corn"]) : fireworks.clear();
      return;
    }
    if (document.hidden || !barn() || !stand) return void (last = null);
    show(p);
  }

  queueMicrotask(tick); // once the page has what this returns, to draw from
  setInterval(tick, 200);
  addEventListener("resize", () => stillShown && fireworks.stillLife(2, ["cow", "corn"])); // a canvas forgets when resized
  return {
    get now() {
      return today();
    },
    // For the scene: { part, eaten, record, silo }, or null on any other day.
    get state() {
      const p = today();
      return p && { part: p.part, eaten, record, silo };
    },
    // Seconds into the show, below 0 before it.
    get into() {
      return into(today());
    },
    // Whether they have their ear defenders on.
    get muffs() {
      return today()?.part === "day" && dark();
    },
    get reading() {
      return reading;
    },
    // Double-clicking the barn.
    call,
  };
}
