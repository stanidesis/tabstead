// Mother's Day on the farm (docs/holidays.md).
//
// All of the second Sunday of May some of the animals have little ones with
// them (young.js), there is a banner on the barn that those painted, the duck
// has ducklings, and there are more flowers about than usual. Click a flower
// and a little one takes it to its mother for her crown. Double-click the
// barn and the rancher's own mother puts a stop to him (mama.js). At the time
// that reads like the date he takes a family portrait, which hangs on the
// barn for the rest of the day.

import { CROWN, mothersDay, portraitAt } from "../lib/holidays.js";
import { draw } from "./animals.js";
import { tally } from "./fools.js";
import { createMama } from "./mama.js";
import { shaded } from "./shade.js";
import { createFamilies } from "./young.js";

const n = (v) => v.toFixed(1);
const MOST = 7; // flowers in a crown

// ---- the flowers -------------------------------------------------------------------

const KINDS = [
  { colour: "#ffffff", many: 9, r: 5.4, thin: true }, // a daisy
  { colour: "#ff5f4a", many: 5, r: 4.4, eye: "#3a1a2a" }, // a poppy
  { colour: "#5b8df0", many: 8, r: 4.6, eye: "#2f3f9a", thin: true }, // a cornflower
  { colour: "#ff9ec8", many: 6, r: 4.6 },
  { colour: "#ffd23f", many: 5, r: 3.6, eye: "#f0902a" }, // a buttercup
  { colour: "#c08af0", many: 6, r: 4.4 },
];
// Always in the same places: { key, field, x (of the page's width), d (0 … 1
// down the field), size, turn, kind }.
const MEADOW = (() => {
  let seed = 509;
  const next = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const out = [];
  for (const [field, many] of [[0, 8], [1, 12], [2, 12]]) {
    for (let i = 0; i < many; i++) out.push({ key: `m${field}${i}`, field, x: 0.02 + ((i + 0.15 + next() * 0.7) / many) * 0.96, d: next(), size: 0.95 + next() * 0.3, turn: next() * 16 - 8, kind: Math.floor(next() * KINDS.length) });
  }
  return out;
})();

// A flower on the farm that can be picked, or "" if it has been. wanted: one
// is on its way for it.
export const pickable = (key, field, colour, svg, { picked, wanted }) => (picked.has(key) ? "" : `<g data-flower="${key}" data-field="${field}" data-colour="${colour}"><g class="blossom${wanted.has(key) ? " wanted" : ""}">${svg}</g></g>`);

// Those on one field. top(x): its crest; deep(x): how far down it shows.
// skip(x, y): somewhere they can't grow. state: { picked, wanted }.
export function meadow({ field, w, top, deep, u, c, skip = () => false, state }) {
  return `<g class="meadow">${MEADOW.filter((p) => p.field === field)
    .map((p) => {
      const x = p.x * w;
      const y = top(x) + (field === 2 ? [20, 48, 74][Math.floor(p.d * 3)] : 20 * u + p.d * Math.max(0, deep(x) - 34 * u));
      if (skip(x, y)) return "";
      const { colour, many, r, eye = "#ffc52e", thin } = KINDS[p.kind];
      const petals = Array.from({ length: many }, (_, i) => `<ellipse cy="${n(-r * 0.75)}" rx="${n(r * (thin ? 0.32 : 0.56))}" ry="${n(r * 0.78)}" transform="rotate(${n((i * 360) / many)})"/>`).join("");
      const svg = `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(p.turn)}) scale(${(p.size * u * [0.8, 1, 1.15][field]).toFixed(2)})"><path d="M0,0 V-13 M0,-3 q-6,-1 -7,-7 M0,-5 q5,-1 6,-5" fill="none" stroke="${c("#3f8a35")}" stroke-width="1.7" stroke-linecap="round"/>
        <g transform="translate(0 -15)"><g fill="${c(colour, 0.3)}" stroke="${c("#4a2238")}" stroke-opacity="0.18" stroke-width="0.4">${petals}</g><circle r="${n(r * 0.42)}" fill="${c(eye, 0.3)}"/></g></g>`;
      return pickable(p.key, field, colour, svg, state);
    })
    .join("")}</g>`;
}

// ---- on the barn --------------------------------------------------------------------

// The banner, in the barn's units (182 wide, eaves at y = 64): a bed sheet,
// painted by those who can't spell yet and ran out of room.
export function mothersBanner({ c }) {
  const colours = ["#e2435a", "#2f7fb8", "#4f9a3d", "#f0902a", "#8a4fc0"];
  // [letter, x, y, size, turn]
  const letters = [
    ["H", 12, 80, 17, -6], ["A", 24, 81, 15, 4], ["P", 35, 79.6, 16, -3], ["P", 46, 81.4, 15, 7], ["Y", 57, 80.4, 17, -5],
    ["M", 73, 82, 16, 3], ["O", 87, 81, 14, -4], ["T", 98, 82.6, 16, 6], ["H", 109, 81.4, 15, -4], ["E", 120, 83, 15, 3], ["R", 130.5, 81.8, 14, -5],
    ["S", 139, 82.6, 11, 4], ["D", 150, 82, 10.5, -3], ["A", 157.6, 82.8, 9, 5], ["Y", 163.6, 84.8, 8, 12],
  ];
  const text = letters.map(([l, x, y, size, turn], i) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-weight="900" font-family="system-ui, sans-serif" transform="rotate(${turn} ${x} ${y})" fill="${c(colours[i % 5], 0.35)}">${l}</text>`).join("");
  const hoof = (x, y, turn, colour) => `<g transform="translate(${x} ${y}) rotate(${turn})" fill="${c(colour, 0.35)}"><path d="M-0.5,3 q-3.4,0 -2.8,-3.4 q0.6,-3 2.8,-3.4 z M0.5,3 q3.4,0 2.8,-3.4 q-0.6,-3 -2.8,-3.4 z"/></g>`;
  const paw = (x, y, colour) => `<g transform="translate(${x} ${y})" fill="${c(colour, 0.35)}"><ellipse cy="1.4" rx="2.4" ry="1.9"/><circle cx="-2.6" cy="-1" r="0.95"/><circle cx="-0.9" cy="-2.3" r="0.95"/><circle cx="0.9" cy="-2.3" r="0.95"/><circle cx="2.6" cy="-1" r="0.95"/></g>`;
  return `<g class="mothers-decor"><path d="M2 62 L-3 57 M173 66 L181 60" stroke="${c("#8a5a3a")}" stroke-width="1.4"/>
      <path d="M2 61.6 Q44 68 88 65 T173 65.6 L171.6 88.4 Q130 91 88 88 T3.4 85.6 Z" fill="shade(${c("#fffaf0", 0.3)})"/>
      ${text}${hoof(66, 71, -12, "#2f7fb8")}${hoof(66.6, 85, 14, "#f0902a")}${hoof(144.6, 71, 20, "#e2435a")}${paw(155, 71.4, "#4f9a3d")}${paw(167, 74, "#8a4fc0")}${hoof(6.4, 68, 8, "#4f9a3d")}
      <path d="M103 86.6 v3.4 M124 87 v2.6" stroke="${c("#f0902a", 0.35)}" stroke-width="1.5" stroke-linecap="round"/></g>`;
}

// The portrait, 300 × 210, its frame round it. shot: { who: [{ kind, skin,
// crown, young: [{ skin, blur }] }], thumb }. One of the young would not keep
// still, and his thumb is in it.
export function portrait({ who }) {
  const animal = (kind, skin, crown, x, y, k, flip) =>
    `<g transform="translate(${n(x)} ${n(y)}) scale(${flip ? -k : k} ${k}) translate(-32 -54)">${draw(kind, skin, { bare: true, crown }).replace(/^<svg[^>]*>/, '<svg x="0" y="0" width="64" height="56" viewBox="0 0 64 56" overflow="visible">')}</g>`;
  const rows = who.length > 4 ? [who.slice(0, Math.floor(who.length / 2)), who.slice(Math.floor(who.length / 2))] : [who];
  const two = rows.length > 1;
  let drawn = "";
  const young = [];
  rows.forEach((row, r) => {
    const gap = Math.min(66, 236 / row.length);
    const k = Math.min(1.2, gap / 56) * (two && !r ? 0.94 : 1);
    const y = two ? [118, 156][r] : 156;
    // Their heads to the middle of the row, the outer ones in front, so that
    // no face is behind anybody.
    const places = row.map((a, i) => ({ a, off: i - (row.length - 1) / 2 }));
    for (const p of places) {
      const { a, off } = p;
      const x = p.x = 146 + off * gap + (row.length > 1 ? (off < 0 ? -9 : 9) : 0) + (two ? (r ? 5 : -5) : 0);
      (a.young || []).forEach((b, i) => young.push({ kind: a.kind, ...b, at: x + i }));
    }
    for (const { a, off, x } of places.sort((p, q) => Math.abs(p.off) - Math.abs(q.off))) drawn += animal(a.kind, a.skin, a.crown, x, y, k, off >= 0);
  });
  // The little ones along the front, more or less before their own mothers.
  young.sort((a, b) => a.at - b.at);
  young.forEach((b, i) => {
    const x = 142 + (i - (young.length - 1) / 2) * Math.min(34, 220 / young.length);
    const one = animal(b.kind, b.skin, null, x, 181 + (i % 2) * 5, 0.58, i % 2 === 0);
    drawn += b.blur ? `<g opacity="0.45" transform="translate(-9 -2)">${one}</g><g opacity="0.5" transform="translate(8 1)">${one}</g><g opacity="0.6">${one}</g>` : one;
  });
  return `<svg viewBox="0 0 300 210" overflow="hidden"><rect width="300" height="210" rx="5" fill="#b97b40"/><rect x="3" y="3" width="294" height="204" rx="4" fill="#d9a25e"/><rect x="11" y="11" width="278" height="188" fill="#fff8ea"/>
      <svg x="17" y="17" width="266" height="176" viewBox="17 17 266 176"><rect x="17" y="17" width="266" height="176" fill="#a9d8f2"/><circle cx="246" cy="44" r="15" fill="#ffe27a"/><path d="M17 96 Q90 68 170 92 T283 84 V193 H17 Z" fill="#a5d983"/><path d="M17 134 Q110 112 283 136 V193 H17 Z" fill="#7fbf55"/>
      ${drawn}
      <path d="M283 193 V160 q-13 -7 -24 5 q-9 12 -4 28 z" fill="#e9b48a" opacity="0.92"/><path d="M283 171 q-8 -3 -13 5" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity="0.4"/><rect x="17" y="17" width="266" height="176" fill="#ffdf9a" opacity="0.13"/></svg></svg>`;
}
// Where it hangs, in the barn's units: up in the gable.
export const HUNG = { x: 31, y: 18, w: 58, h: 40.6 };
// On the barn. dim: { colour, by }, how dark it is out.
export function hungPortrait(shot, dim) {
  const { x, y, w, h } = HUNG;
  return `<g class="hung-portrait"><path d="M${x + w / 2} ${y - 7} L${x + 12} ${y + 1} M${x + w / 2} ${y - 7} L${x + w - 12} ${y + 1}" stroke="#5b3216" stroke-width="1"/>${portrait(shot).replace("<svg ", `<svg x="${x}" y="${y}" width="${w}" height="${h}" `)}
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1" fill="${dim.colour}" opacity="${dim.by.toFixed(2)}"/></g>`;
}

// ---- the pond ------------------------------------------------------------------------

// The duck and six ducklings after her, in the pond's units (192 wide, its
// middle at 0). duck: the drawing of one, facing right. clock: seconds, so
// that a redrawn pond carries on where it was.
export function duckFamily(duck, clock, c) {
  const small = `<path d="M-6,0 q-1.4,-5.4 3.6,-5 q2,0 3.2,-2.2 q0.6,-3.8 4,-3.6 q3.4,0.4 3,3.8 q0,1 -0.4,2 q-0.4,4 -4,4.8 q-5,1.2 -9.4,0.2 z" fill="shade(${c("#ffdc4e", 0.2)})"/><path d="M7.4,-7.4 l3.4,1.4 l-3.6,1 z" fill="${c("#ff8f2e", 0.3)}"/><circle cx="4.9" cy="-7.6" r="0.8" fill="#1c0e24"/>`;
  const SECONDS = 44;
  const swim = (i, late, svg, cls = "") => `<g class="paddle" style="--i:${i}; animation-delay:-${((clock % SECONDS) + SECONDS - late).toFixed(2)}s">${cls ? `<g class="${cls}" style="animation-delay:-${(clock % 19).toFixed(2)}s">${svg}</g>` : svg}</g>`;
  let out = "";
  for (let i = 6; i >= 1; i--) out += swim(i, 2.1 + i * 1.32, small, i === 6 ? "adrift" : "");
  return `<g class="duck-family">${out}${swim(0, 0, duck)}</g>`;
}

// ---- when ------------------------------------------------------------------------------

const KEPT = "tabstead.mothers"; // { year, crowns: [[colours]], picked: [keys], shot } so that the next new tab carries on
const LINE_UP = 28; // seconds before the portrait that they start to line up
const COME_OUT = 17; // … and that the rancher comes out with his camera

// now(), timeZone: the clock the holidays go by (null when off). layer: the
// animals' layer. farm(): the animals. barn(): { door }. grounds: the fields,
// furthest first, { y(x), scale }. hangsAt(): where the portrait hangs on the
// page, { x, y, w, h }. seen(x, y): whether a flower there can be seen.
// redraw(): draw the scene again. still: with nothing to move.
export function startMothers({ now, timeZone, layer, farm, barn, grounds, hangsAt, seen, redraw, still }) {
  let was = null; // the year, while it is the day
  let crowns = []; // the colours in each mother's
  let picked = new Set();
  let wanted = new Set(); // flowers that one is on its way for
  let queue = []; // … and those that nobody is free for yet
  let shot = null;
  let hung = false; // it is on the barn, not still in the rancher's hands
  let sitting = null; // { year, farm, stage, at } once they are called for the portrait
  let big = null; // the portrait held up to look at

  const families = createFamilies({ layer, farm, grounds, crowned, still });
  const mama = createMama({ layer, farm, barn, grounds });
  const keep = () => localStorage.setItem(KEPT, JSON.stringify({ year: was, crowns, picked: [...picked], shot: hung ? shot : null }));
  function recall(year) {
    let kept = null;
    try {
      kept = JSON.parse(localStorage.getItem(KEPT));
    } catch {}
    if (kept?.year !== year) kept = null;
    crowns = Array.isArray(kept?.crowns) ? kept.crowns : [];
    picked = new Set(kept?.picked || []);
    shot = kept?.shot || null;
    hung = !!shot;
  }
  const crown = (i) => crowns[i] || [];
  const full = (i) => crown(i).length >= CROWN;

  // The i-th mother has a flower.
  function crowned(i, colour, mother) {
    const before = crown(i).length;
    if (before < MOST) crowns[i] = [...crown(i), colour];
    for (let k = 0; k < crowns.length; k++) crowns[k] ||= []; // JSON has no holes
    keep();
    const many = crowns[i].length;
    const complete = before < CROWN && many >= CROWN;
    if (mother) {
      const y = mother.y - 52 * mother.scale;
      farm()?.heart(mother.x, y);
      if (before < CROWN) tally(layer, mother.x, y - 6, complete ? "a crown!" : `${many} of ${CROWN}`);
    }
    return { colours: crowns[i], complete };
  }

  // Every flower there is, and where: { key, x, y, field, colour, box }.
  const flowers = () =>
    [...document.querySelectorAll("#scene [data-flower]")].map((el) => {
      const box = el.getBoundingClientRect();
      return { key: el.dataset.flower, field: Number(el.dataset.field), colour: el.dataset.colour, box, x: box.x + box.width / 2, y: box.bottom };
    });
  function send(flower) {
    return families.send(
      {
        ...flower,
        picked() {
          wanted.delete(flower.key);
          picked.add(flower.key);
          redraw();
          // They grow again once there are none left to pick.
          if (!flowers().some((f) => seen(f.x, f.y - 8))) {
            picked = new Set();
            redraw();
          }
          keep();
        },
      },
      full
    );
  }

  // ---- the portrait ----
  function sit(p, f) {
    const at = portraitAt(p.year);
    if (sitting && (sitting.farm !== f || sitting.year !== p.year)) {
      sitting = { ...sitting, stage: "over" };
      families.posing = null;
    }
    if (sitting?.year !== p.year && f.animals.length > 1 && !f.rancher && !f.gathering && p.seconds >= at - LINE_UP && p.seconds < at + 20) {
      sitting = { year: p.year, farm: f, stage: "line", from: performance.now(), at: f.lineUp(innerWidth / 2 + 60, -1) };
      families.posing = "fidget";
    }
    if (!sitting || sitting.stage === "over") return;
    const been = (performance.now() - sitting.from) / 1000;
    if (sitting.stage === "line" && p.seconds >= at - COME_OUT && f.startPortrait(barn().door, { at: Math.max(40, sitting.at - 26), flash: () => flash(f) })) sitting.stage = "camera";
    const waiting = f.animals.some((a) => a.slot && ["hurry", "fall", "land"].includes(a.state));
    if (sitting.stage === "camera" && p.seconds >= at && been > 10 && (!waiting || been > LINE_UP + 9) && f.snap()) {
      sitting.stage = "snap";
      setTimeout(() => sitting.stage === "snap" && (families.posing = "still"), 1700);
    }
    // It is over, or came to nothing.
    if ((sitting.stage === "snap" && !f.gathering) || been > 75) {
      sitting.stage = "over";
      families.posing = null;
      if (been > 75) f.disperse();
    }
  }
  function flash(f) {
    const light = document.createElement("div");
    light.className = "camera-flash";
    layer.append(light);
    setTimeout(() => light.remove(), 700);
    const who = f.animals
      .filter((a) => a.slot && a.state === "watch")
      .sort((a, b) => a.x - b.x)
      .slice(0, 8)
      .map((a) => {
        const fam = families.all.find((x) => x.mother === a);
        return { kind: a.kind, skin: a.skin, crown: fam ? crown(fam.i) : null, young: fam ? fam.little.map((c) => ({ skin: c.skin, blur: !!c.blur })) : [] };
      });
    if (!who.length) return;
    shot = { who };
    hung = false;
    setTimeout(() => {
      if (sitting?.stage === "snap") sitting.stage = "over";
      families.posing = null;
      f.cheer(["cheese!", "♪", "was that it?"]);
    }, 1500);
    setTimeout(() => hold(true), 500);
  }
  // Held up to look at. fresh: just taken; then it is hung on the barn.
  function hold(fresh = false) {
    big?.remove();
    const el = document.createElement("div");
    el.className = "held-portrait";
    el.innerHTML = shaded(portrait(shot));
    layer.append(el);
    big = el;
    const to = hangsAt();
    const wide = el.offsetWidth;
    const away = `translate(${n(to.x + to.w / 2 - innerWidth / 2)}px, ${n(to.y + to.h / 2 - (el.offsetTop + el.offsetHeight / 2))}px) scale(${(to.w / wide).toFixed(3)})`;
    const moving = !still && el.animate;
    if (moving) el.animate(fresh ? [{ opacity: 0, transform: "scale(0.6) rotate(-9deg)" }, { opacity: 1, transform: "none" }] : [{ transform: away }, { transform: "none" }], { duration: 420, easing: "ease-out" });
    const put = () => {
      if (big !== el) return;
      big = null;
      const done = () => {
        el.remove();
        if (fresh) {
          hung = true;
          keep();
          redraw();
        }
      };
      if (moving) el.animate([{ transform: "none" }, { transform: away }], { duration: 620, easing: "ease-in", fill: "forwards" }).onfinish = done;
      else done();
    };
    el.put = put;
    setTimeout(put, fresh ? 4600 : 9000);
  }

  function tick() {
    const p = mothersDay(now(), timeZone);
    layer.classList.toggle("mothers-time", !!p);
    if ((p?.year ?? null) !== was) {
      was = p?.year ?? null;
      wanted = new Set();
      queue = [];
      if (p) recall(p.year);
      else {
        families.clear();
        mama.out?.end();
        big?.remove();
        big = null;
      }
      redraw();
    }
    if (!p) return;
    const f = farm();
    families.tick(crown);
    if (!f && wanted.size) {
      wanted = new Set();
      queue = [];
      redraw();
    }
    layer.classList.toggle("sitting", !!sitting && sitting.stage !== "over");
    if (still || document.hidden || !f || !barn()) return;
    sit(p, f);
    while (queue.length && send(queue[0])) queue.shift();
  }

  document.addEventListener("click", (e) => {
    const p = mothersDay(now(), timeZone);
    if (!p || e.target.closest("#bar, #panel, #weather, .card, footer, .animal, button, a, input")) return;
    if (big) return big.put();
    const inside = (b, pad) => e.clientX > b.x - pad && e.clientX < b.x + (b.w ?? b.width) + pad && e.clientY > b.y - pad && e.clientY < b.y + (b.h ?? b.height) + pad;
    if (hung && barn() && inside(hangsAt(), 1)) return hold();
    // The smallest flower under the pointer.
    const hit = flowers()
      .filter(({ box }) => inside(box, 6))
      .sort((a, b) => a.box.width * a.box.height - b.box.width * b.box.height)[0];
    if (!hit || !farm() || wanted.has(hit.key) || !families.all.length) return;
    wanted.add(hit.key);
    if (!send(hit)) queue.push(hit);
    redraw();
  });

  queueMicrotask(tick); // once the page has what this returns, to draw from
  setInterval(tick, 250);
  return {
    get now() {
      return mothersDay(now(), timeZone);
    },
    // Which flowers are gone, and which are being fetched, for the scene.
    get state() {
      return { picked, wanted };
    },
    // The portrait, once it hangs on the barn.
    get shot() {
      return hung ? shot : null;
    },
    // Double-clicking the barn.
    call: () => mama.call(),
    families,
    mama,
  };
}
