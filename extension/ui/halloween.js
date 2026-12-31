// Halloween on the farm (docs/holidays.md).
//
// From October 24th there are pumpkins on the fence to carve, which glow after
// dark. On the 31st everyone is in costume (costumes.js), and the scarecrow is
// somewhere else each time you look. At dusk bats come out of the barn and the
// animals go trick-or-treating from one workspace card to the next; the last
// house is the barn, where there are turnips, and they paper it for that. At
// 10:31 pm the pumpkins go out, and the rancher comes to see about it.
// Double-click the barn and he is a ghost, or so he hopes.

import { halloween, SCARE_AT, treatsAt } from "../lib/holidays.js";
import { IN_CHARACTER, strawman, TURNIP } from "./costumes.js";
import { shaded } from "./shade.js";

const NS = "http://www.w3.org/2000/svg";
const n = (v) => v.toFixed(1);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const unit = () => clamp(innerHeight / 800, 0.7, 1.35);

// ---- pumpkins ------------------------------------------------------------------------
// 36 wide and 27 high, standing on 0, 0. What is cut out of each, and what is
// left standing in it (teeth, pupils).

export const FACES = {
  classic: { cut: "M-10 -15 L-5.6 -21.6 L-1.8 -15 Z M10 -15 L5.6 -21.6 L1.8 -15 Z M-1.8 -10.6 L0 -13.6 L1.8 -10.6 Z M-12 -10 Q0 -5.6 12 -10 Q10 -2 0 -1.8 Q-10 -2 -12 -10 Z", left: "M-6 -8.2 h3.4 v2.6 h-3.4 z M2.6 -8 h3.4 v2.6 h-3.4 z M-1.8 -4.6 h3.6 v3 h-3.6 z" },
  surprised: { cut: "M-6 -16.4 m-3.4 0 a3.4 4.2 0 1 0 6.8 0 a3.4 4.2 0 1 0 -6.8 0 Z M6 -16.4 m-3.4 0 a3.4 4.2 0 1 0 6.8 0 a3.4 4.2 0 1 0 -6.8 0 Z M-4 -6 a4 4.6 0 1 0 8 0 a4 4.6 0 1 0 -8 0 Z", left: "M-7 -15 a1.3 1.3 0 1 0 2.6 0 a1.3 1.3 0 1 0 -2.6 0 Z M5 -15 a1.3 1.3 0 1 0 2.6 0 a1.3 1.3 0 1 0 -2.6 0 Z" },
  wicked: { cut: "M-12 -20.6 L-2.4 -15.6 Q-6 -12 -10.4 -14 Z M12 -20.6 L2.4 -15.6 Q6 -12 10.4 -14 Z M-13 -11 L-9 -8.4 L-6 -10.4 L-3 -7.4 L0 -9.6 L3 -7.4 L6 -10.4 L9 -8.4 L13 -11 Q10 -1.6 0 -1.6 Q-10 -1.6 -13 -11 Z", left: "" },
  fangs: { cut: "M-10 -20 q4.4 -2.6 7.4 1.4 q-2 4.6 -6.4 3 q-2 -1.6 -1 -4.4 Z M10 -20 q-4.4 -2.6 -7.4 1.4 q2 4.6 6.4 3 q2 -1.6 1 -4.4 Z M-11 -10.4 Q0 -7 11 -10.4 Q9.6 -3 0 -2.8 Q-9.6 -3 -11 -10.4 Z", left: "M-6.6 -9.4 h3.6 l-1.8 5 z M3 -9.2 h3.6 l-1.8 5 z" },
  cat: { cut: "M-11 -19.6 Q-6 -20.6 -3 -14.6 Q-8.6 -13.6 -11 -19.6 Z M11 -19.6 Q6 -20.6 3 -14.6 Q8.6 -13.6 11 -19.6 Z M-2 -11.6 h4 l-2 2.6 z M-7.4 -8.4 Q-3.6 -3.4 0 -7.2 Q3.6 -3.4 7.4 -8.4 Q4.6 -0.4 0 -4 Q-4.6 -0.4 -7.4 -8.4 Z M-14.6 -11.6 l6.4 1.2 v0.9 l-6.6 -1 z M14.6 -11.6 l-6.4 1.2 v0.9 l6.6 -1 z M-14.4 -7.4 l6 -0.7 v0.9 l-6 0.9 z M14.4 -7.4 l-6 -0.7 v0.9 l6 0.9 z", left: "" },
  sleepy: { cut: "M-11 -17.6 Q-6.6 -13.4 -2.2 -17.6 Q-6.6 -10.6 -11 -17.6 Z M11 -17.6 Q6.6 -13.4 2.2 -17.6 Q6.6 -10.6 11 -17.6 Z M-2.6 -6 a2.8 3.2 0 1 0 5.6 0 a2.8 3.2 0 1 0 -5.6 0 Z", left: "" },
  cow: { cut: "M-9.6 -17 a2.8 3.2 0 1 0 5.6 0 a2.8 3.2 0 1 0 -5.6 0 Z M4 -17 a2.8 3.2 0 1 0 5.6 0 a2.8 3.2 0 1 0 -5.6 0 Z M-10 -7 Q-10 -12 0 -12 Q10 -12 10 -7 Q10 -2 0 -2 Q-10 -2 -10 -7 Z", left: "M-6 -8 a1.7 2 0 1 0 3.4 0 a1.7 2 0 1 0 -3.4 0 Z M2.6 -8 a1.7 2 0 1 0 3.4 0 a1.7 2 0 1 0 -3.4 0 Z M-4.4 -4.2 h8.8 v0.9 h-8.8 z" },
  wink: { cut: "M-10.6 -15 L-6.2 -21.4 L-2 -15 Z M2.6 -17.4 Q7 -20.6 11.4 -17.4 L11 -15.8 Q7 -18.4 3 -15.8 Z M-10 -10.6 Q2 -5 11.6 -12 Q11 -2.4 1 -2.2 Q-7 -2.4 -10 -10.6 Z", left: "M-0.6 -8.2 h4 v2.7 h-4 z" },
  stars: { cut: "M-6.4 -22 l1.5 3.4 l3.6 0.4 l-2.7 2.5 l0.8 3.6 l-3.2 -1.9 l-3.2 1.9 l0.8 -3.6 l-2.7 -2.5 l3.6 -0.4 z M6.4 -22 l1.5 3.4 l3.6 0.4 l-2.7 2.5 l0.8 3.6 l-3.2 -1.9 l-3.2 1.9 l0.8 -3.6 l-2.7 -2.5 l3.6 -0.4 z M-10 -9 Q0 -4.4 10 -9 Q8 -1.8 0 -1.8 Q-8 -1.8 -10 -9 Z", left: "" },
};
// What an animal makes of one, with no thumbs.
export const BOTCHED = {
  cyclops: { cut: "M-3.6 -20 a4.6 4 0 1 0 9.2 0 a4.6 4 0 1 0 -9.2 0 Z M-9 -7 L8 -10 L7 -5.4 Q-2 -2 -9 -7 Z", left: "" },
  sideways: { cut: "M-13 -12 L-8 -19 L-6 -12.6 Z M-8 -8 l6 -3 l-0.6 5.6 z M2 -21 Q8 -17 6 -8 Q5 -3 0.6 -2.6 Q6 -12 2 -21 Z", left: "" },
  frown: { cut: "M-9 -22 h5 v3.6 h-5 z M5 -15 h4.6 v5 h-4.6 z M-10 -3 Q0 -12 10 -3 L7.6 -2.4 Q0 -7.6 -7.6 -2.4 Z", left: "" },
  hoof: { cut: "M-6.4 -5 Q-8 -17 -1 -18.4 L-0.7 -5 Z M6.4 -5 Q8 -17 1 -18.4 L0.7 -5 Z", left: "" },
  many: { cut: "M-12 -14 a2 2.4 0 1 0 4 0 a2 2.4 0 1 0 -4 0 Z M-6 -19 a2.6 2.6 0 1 0 5.2 0 a2.6 2.6 0 1 0 -5.2 0 Z M2 -16.6 a1.7 3 0 1 0 3.4 0 a1.7 3 0 1 0 -3.4 0 Z M7.4 -19 a2.4 2 0 1 0 4.8 0 a2.4 2 0 1 0 -4.8 0 Z M-5 -7 h12 v3.6 h-12 z", left: "" },
};
// at: { key, x, y, k }. face: a name of one of those, or null for one that is
// whole. lit: there is a candle in it. c: a colour in the light.
export function pumpkin({ key, x, y, k }, face, { c: light, lit, fresh, i = 0 }) {
  const it = FACES[face] || BOTCHED[face];
  const c = it && lit ? (hex) => light(hex, 0.55) : light; // it lights itself
  const rind = c("#f08a24");
  const cut = lit ? "#ffdf6b" : c("#4a1f12");
  const drawn = `<path d="M-1.6 -25 Q-2.6 -31 -6 -32.6 L-1.4 -35 Q2.4 -31.6 2.4 -25 Z" fill="shade(${c("#5f7f35")})"/><path d="M2 -27 q7 -5 9 0 q1.6 4 -2 3.6" fill="none" stroke="${c("#5f9a3d")}" stroke-width="1.5" stroke-linecap="round"/>
    <ellipse cx="-10.4" cy="-13" rx="8" ry="12" fill="shade(${c("#dd7418")})"/><ellipse cx="10.4" cy="-13" rx="8" ry="12" fill="shade(${c("#dd7418")})"/><ellipse cx="-5" cy="-13.4" rx="8.4" ry="13.2" fill="shade(${rind})"/><ellipse cx="5" cy="-13.4" rx="8.4" ry="13.2" fill="shade(${rind})"/><ellipse cy="-13.6" rx="7" ry="13.8" fill="shade(${c("#f79a35")})"/>
    <path d="M-12.4 -21 q-3 4 -2.6 9" fill="none" stroke="${c("#ffc27a")}" stroke-width="1.8" stroke-linecap="round" opacity="0.8"/>
    ${it ? `<g class="face${lit ? " lit" : ""}" style="animation-delay:-${(i * 0.77) % 3}s"><path d="${it.cut}" fill="${cut}" stroke="${lit ? "#ff9a2e" : c("#a84a0c")}" stroke-width="${lit ? 0.9 : 0.6}" stroke-linejoin="round"/>${it.left ? `<path d="${it.left}" fill="${rind}"/>` : ""}</g>` : ""}`;
  return `<g class="pumpkin${fresh ? " fresh" : ""}" data-pumpkin="${key}" data-face="${face || ""}" data-lit="${!!(it && lit)}" transform="translate(${n(x)} ${n(y)}) scale(${k.toFixed(2)})"><g class="squish">${it && lit ? `<radialGradient id="candlelight"><stop offset="0.25" stop-color="#ffc95a" stop-opacity="0.5"/><stop offset="0.55" stop-color="#ffb23e" stop-opacity="0.2"/><stop offset="1" stop-color="#ffb23e" stop-opacity="0"/></radialGradient><circle class="shine" cy="-12" r="46" fill="url(#candlelight)" style="animation-delay:-${(i * 0.77) % 3}s"/>` : ""}${drawn}</g></g>`;
}

// Toilet paper on the barn, in its units: so many lengths of it.
const PAPER = [
  "M18 150 Q14 96 24 40 Q46 14 60 -2 Q66 24 72 58 Q68 82 74 104",
  "M100 26 Q94 58 101 92 Q95 118 100 146 M100 26 Q80 6 60 0",
  "M120 60 Q136 20 158 10 Q174 40 168 74 Q174 104 168 142",
  "M-4 66 Q20 78 38 66 Q62 80 84 66 Q104 78 124 66",
  "M132 120 Q152 132 180 118 M46 36 Q38 70 47 98 Q42 120 46 134",
];
export const papered = (c, many, fresh) =>
  `<g class="papered">${PAPER.slice(0, many).map((d, i) => `<g${i === many - 1 && fresh ? ' class="fresh"' : ""}><path d="${d}" fill="none" stroke="${c("#b9b3c9")}" stroke-width="9" stroke-linecap="butt" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${c("#fffdf8", 0.25)}" stroke-width="7.6" stroke-linecap="butt" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${c("#d9d3e4")}" stroke-width="7.6" stroke-dasharray="0.8 11" stroke-linejoin="round"/></g>`).join("")}${many > 2 ? `<circle cx="82" cy="8" r="7" fill="shade(${c("#fffdf8", 0.2)})"/><circle cx="82" cy="8" r="2.4" fill="${c("#a98a6a")}"/>` : ""}</g>`;

const ROLL = `<svg viewBox="-12 -12 24 24"><path d="M-2 7 Q-10 12 -16 6" fill="none" stroke="#fffdf8" stroke-width="6"/><circle r="9" fill="#fffdf8" stroke="#c9c3d9" stroke-width="1"/><circle r="6" fill="none" stroke="#ddd7e8" stroke-width="0.8"/><circle r="3" fill="#a98a6a"/></svg>`;
const SWEETS = ["#ff6b81", "#6fb7f0", "#ffd23a", "#8fd18a", "#c79bf2"].map(
  (colour) => `<svg viewBox="-12 -12 24 24"><path d="M-5 0 l-6 -4.6 v9.2 z M5 0 l6 -4.6 v9.2 z" fill="${colour}" stroke="#4a2238" stroke-width="0.7"/><circle r="6" fill="${colour}" stroke="#4a2238" stroke-width="0.7"/><path d="M-3.6 -3 q3 -2 5.6 -0.6" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/></svg>`
);
const HAT = `<svg viewBox="-24 -24 48 48"><ellipse rx="21" ry="4.6" fill="#b97b40"/><path d="M-12 0 q-0.6 -14 12 -14 q12.6 0 12 14 z" fill="#d19455"/><path d="M-12 -3 q12 3.4 24 0" fill="none" stroke="#6b2647" stroke-width="3"/></svg>`;
const BAT = `<svg viewBox="-20 -10 40 20"><g class="flap"><path d="M0 -2 Q-4 -9 -9 -6 Q-15 -8 -19 -1 Q-15 -2 -13 2 Q-9 -1 -7 3 Q-4 1 0 5 Q4 1 7 3 Q9 -1 13 2 Q15 -2 19 -1 Q15 -8 9 -6 Q4 -9 0 -2 Z"/></g><path d="M-3 -4 l0.4 -4 l2 2 h1.2 l2 -2 l0.4 4 q1 6 -3 9 q-4 -3 -3 -9 z"/><circle cx="-1.3" cy="-2.6" r="0.7" fill="#ffd23a"/><circle cx="1.3" cy="-2.6" r="0.7" fill="#ffd23a"/></svg>`;

// ---- when ------------------------------------------------------------------------------

const KEPT = "tabstead.halloween"; // { year, faces: { pumpkin: face }, looks }
const BEAT = 1.9; // seconds an animal spends at each house
const HOP = 0.52; // … of which on its way there
const PAPERED = 75; // by then the barn is, for a page opened later
const SCARED = 44; // … and by then the scarecrow has his hat

// now(), timeZone: the clock the holidays go by (null when off). layer: the
// animals' layer. sky: the birds', under everything on the page. farm(): the
// animals. barn(): { door, box, k, x, y } with the scale and the corner of its
// drawing. grounds: [y(x)] of each field, scales: how big things are on them.
// pumpkins(): where they are, [{ key, field, x, y, k }]. post(): where the
// scarecrow's is, { x, y }. hides(): where he can hide, see SPOTS. seen(x, y):
// whether a point on the page has nothing over it. light(hex, keep). dark():
// the sun is down. moon(): { x, y } if it is up. rough(): it rains. redraw():
// draw the scene again.
export function startHalloween({ now, timeZone, layer, sky, farm, barn, grounds, pumpkins, post, hides, seen, light, dark, moon, rough, place, redraw, still }) {
  let was = "";
  let faces = {};
  let looks = 0; // how often he has been looked at
  let fresh = null; // the pumpkin just carved
  let crow = null; // where he is: one of the spots
  let treats = null; // while they are out
  let scare = null;
  let ghost = null;
  let paper = 0;
  let last = null;
  let dressed = null; // the farm that has been told what to say

  const today = () => halloween(now(), timeZone);
  let start = [0, 0];
  const dusk = (p) => (start[0] === p.year ? start[1] : (start = [p.year, treatsAt(p.year, timeZone, place())])[1]);

  function recall(year) {
    let kept = {};
    try {
      kept = JSON.parse(localStorage.getItem(KEPT)) || {};
    } catch {
      // nothing kept
    }
    faces = kept.year === year && kept.faces && typeof kept.faces === "object" ? { ...kept.faces } : {};
    looks = kept.year === year ? Number(kept.looks) || 0 : 0;
  }
  const keep = (year) => localStorage.setItem(KEPT, JSON.stringify({ year, faces, looks }));

  // ---- pumpkins ----

  // On the day itself the animals have done the ones you left.
  const botched = Object.keys(BOTCHED);
  const faceOf = (key, i, p) => (FACES[faces[key]] ? faces[key] : p.part === "day" ? botched[(i * 3 + p.year) % botched.length] : null);
  function carve(at, year) {
    const taken = new Set(Object.values(faces));
    const left = Object.keys(FACES).filter((f) => !taken.has(f));
    faces[at.key] = pick(left.length ? left : Object.keys(FACES));
    keep(year);
    fresh = at.key;
    redraw();
    setTimeout(() => (fresh = null), 700);
    if (!still) for (let i = 0; i < 9; i++) toss(`<svg viewBox="-6 -6 12 12"><path d="M-5 4 L0 -5 L5 3 Z" fill="${pick(["#f08a24", "#ffb23e", "#dd7418"])}"/></svg>`, { x: at.x, y: at.y - 13 * at.k }, { x: at.x + rand(-60, 60), y: at.y + rand(0, 22) }, { ms: rand(420, 700), lift: rand(20, 60), size: rand(6, 11), turn: 400 });
    const near = farm()?.animals.filter((a) => free(a) && Math.abs(a.x - at.x) < 420).sort((a, b) => Math.abs(a.x - at.x) - Math.abs(b.x - at.x))[0];
    if (near && farm().attendTo(near, at.x, 2.4)) farm().say(near, pick(["ooh", "nice!", "scary!", "it's looking at me."]));
  }
  const free = (a) => !a.job && !a.slot && ["walk", "graze", "nap", "look", "stand"].includes(a.state);

  document.addEventListener("click", (e) => {
    const p = today();
    if (!p || scare || e.target.closest?.("#bar, #panel, #weather, .card, footer, .animal, button, a, input, select")) return;
    const [x, y] = [e.clientX, e.clientY];
    const at = pumpkins().filter((s) => Math.abs(x - s.x) < 20 * s.k && y < s.y + 5 * s.k && y > s.y - 34 * s.k)[0];
    if (!at) return;
    if (!FACES[faces[at.key]]) return carve(at, p.year);
    // One that is done.
    if (still) return;
    // It is drawn twice, in the scene and among the animals: both of them move.
    const drawn = [...document.querySelectorAll(`#scene [data-pumpkin="${at.key}"], .props [data-pumpkin="${at.key}"]`)];
    for (const el of drawn) el.classList.remove("poked");
    void drawn[0]?.getBoundingClientRect();
    for (const el of drawn) el.classList.add("poked");
    call(at.x, at.y - 40 * at.k, pick(["boo!", "boo.", "hey, that tickles.", "who's there?"]));
  });

  // Words that belong to no animal, over everything there.
  function call(x, y, words) {
    const box = document.createElement("div");
    box.className = "calls";
    const bubble = document.createElement("span");
    bubble.className = `says show${words.length > 12 ? " slow" : ""}`;
    bubble.textContent = words;
    box.append(bubble);
    layer.append(box);
    const half = bubble.offsetWidth / 2 + 8;
    bubble.style.left = `${n(clamp(x, half, innerWidth - half))}px`;
    bubble.style.top = `${n(y - 16)}px`;
    setTimeout(() => box.remove(), 3400);
  }
  // Something flies in an arc from one point to another. there(): it is.
  function toss(drawn, from, to, { ms = 700, lift = 70, size = 20, turn = 360, there } = {}) {
    const el = document.createElement("div");
    el.className = "tossed";
    el.style.cssText = `width:${n(size)}px; height:${n(size)}px`;
    el.innerHTML = drawn;
    layer.append(el);
    const at = (f) => ({ transform: `translate(${n(from.x + (to.x - from.x) * f - size / 2)}px, ${n(from.y + (to.y - from.y) * f - Math.sin(f * Math.PI) * lift - size / 2)}px) rotate(${n(turn * f)}deg)` });
    const done = () => (el.remove(), there?.());
    el.animate(Array.from({ length: 13 }, (_, i) => at(i / 12)), { duration: ms, fill: "forwards" }).finished.then(done, done);
  }

  // ---- the scarecrow ----

  // He has moved, if you weren't looking: to the next place you can see him.
  function stir() {
    const p = today();
    if (p?.part !== "day" || scare) return;
    const all = hides().filter((s) => s.onPost || seen(s.x, s.y - 70 * s.k));
    crow = all[looks % all.length];
    looks++;
    keep(p.year);
    redraw();
  }
  document.addEventListener("visibilitychange", () => !document.hidden && stir());

  // ---- bats ----

  const bats = new Set();
  let flying = false;
  function bat(from, to, { seconds, size, late = 0 }) {
    const el = document.createElement("div");
    el.className = "bat";
    el.innerHTML = BAT;
    el.style.cssText = `width:${n(size)}px; --beat:${rand(0.16, 0.26).toFixed(2)}s; opacity:0`;
    sky.append(el);
    const bend = { x: (from.x + to.x) / 2 + rand(-260, 260), y: Math.min(from.y, to.y) + rand(-40, 160) };
    bats.add({ el, from, to, bend, seconds, size, t: -late, sway: rand(0, 6.28), wide: rand(8, 26) });
    if (flying) return;
    flying = true;
    let before = performance.now();
    requestAnimationFrame(function frame(at) {
      const dt = Math.min(0.05, (at - before) / 1000);
      before = at;
      for (const b of bats) {
        b.t += dt;
        const f = b.t / b.seconds;
        if (f >= 1) (b.el.remove(), bats.delete(b));
        if (f < 0 || f >= 1) continue;
        const along = (k) => (1 - f) ** 2 * b.from[k] + 2 * f * (1 - f) * b.bend[k] + f * f * b.to[k];
        const x = along("x") + Math.sin(b.t * 2.3 + b.sway) * b.wide;
        const y = along("y") + Math.sin(b.t * 5.1 + b.sway) * b.wide * 0.6;
        b.el.style.opacity = Math.min(1, b.t * 4).toFixed(2);
        b.el.style.transform = `translate(${n(x)}px, ${n(y)}px) rotate(${n(Math.sin(b.t * 4 + b.sway) * 14)}deg) scale(${(0.55 + 0.45 * Math.min(1, f * 3)).toFixed(2)})`;
      }
      if (bats.size) requestAnimationFrame(frame);
      else flying = false;
    });
  }
  // Out of the barn's window, all of them, and away; past the moon, if it is up.
  function pourOut(many = 34) {
    const b = barn();
    if (still || !b || rough()) return;
    const from = { x: b.x + 60 * b.k, y: b.y + 45 * b.k };
    const m = moon();
    for (let i = 0; i < many; i++) {
      const to = m ? { x: m.x + (m.x - from.x) * 0.5 + rand(-80, 80), y: m.y - rand(40, 220) } : { x: innerWidth * rand(0.5, 1.15), y: -40 };
      bat(from, to, { seconds: rand(4.4, 7.4), size: rand(20, 38) * unit(), late: i * 0.11 });
    }
  }
  function strays() {
    const left = Math.random() < 0.5;
    const m = moon();
    const y = innerHeight * rand(0.08, 0.32);
    for (let i = 0, many = Math.round(rand(2, 5)); i < many; i++)
      bat({ x: left ? -40 : innerWidth + 40, y: y + rand(-40, 40) }, { x: left ? innerWidth + 60 : -60, y: (m ? 2 * m.y - y : y) + rand(-70, 70) }, { seconds: rand(8, 12), size: rand(16, 30) * unit(), late: i * 0.4 });
  }
  (function next() {
    setTimeout(() => {
      const p = today();
      if (p?.part === "day" && p.seconds > dusk(p) + 40 && !document.hidden && !still && !rough() && !scare && bats.size < 6) strays();
      next();
    }, rand(16, 42) * 1000);
  })();

  // A list of things to do, each so many seconds from now, until it is called off.
  function script() {
    const timers = [];
    return { later: (seconds, what) => timers.push(setTimeout(what, seconds * 1000)), stop: () => timers.forEach(clearTimeout) };
  }

  // ---- trick or treat ----

  // The houses: every workspace card, the lowest row first, there and back so
  // that the last of the highest is on the barn's side; and the search box.
  function street() {
    const boxes = [...document.querySelectorAll("#grid .card")].map((el) => ({ el, b: el.getBoundingClientRect() })).filter(({ b }) => b.width > 60 && b.top > 40);
    const rows = [...new Set(boxes.map(({ b }) => Math.round(b.top)))].sort((a, b) => b - a);
    const list = rows.flatMap((top, i) => {
      const row = boxes.filter(({ b }) => Math.round(b.top) === top).sort((p, q) => p.b.left - q.b.left);
      return (rows.length - i) % 2 ? row.reverse() : row;
    });
    return [...list.map(({ el }) => el), document.getElementById("bar")];
  }
  const nobodyHome = () => document.documentElement.classList.contains("zen"); // no box and no cards to go to
  function setOut() {
    const f = farm();
    if (!f || still || treats || scare || nobodyHome()) return;
    ghost?.end();
    const houses = street();
    const me = { f, houses, who: [], home: 0, ...script() };
    const host = Math.max(74, innerWidth * 0.17); // where the rancher will be
    const size = f.animals[0]?.depth ? 1.15 : 1;
    const spot = (i) => host + (112 + i * 62) * size;
    const most = Math.max(1, Math.min(6, Math.floor((innerWidth - spot(0) - 20) / (62 * size)) + 1));
    const first = houses[0].getBoundingClientRect();
    me.end = () => {
      if (treats !== me) return;
      treats = null;
      me.stop();
      clearInterval(watch);
      for (const a of me.who) f.release(a), a.el.classList.remove("with-pail");
      f.sendIn();
      redraw();
    };
    const watch = setInterval(() => (farm() !== f || document.hidden || nobodyHome() || today()?.part !== "day") && me.end(), 250);
    treats = me;

    const join = () => {
      const x = clamp(first.x + first.width / 2, 120, innerWidth - 120);
      for (const a of f.animals.filter((a) => free(a) && a.grown > 0.8).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))) {
        if (me.who.length >= most) return;
        const at = x + (me.who.length - (most - 1) / 2) * 58;
        if (!f.employ(a, { x: clamp(at, 34, innerWidth - 34), plane: 2, speed: 230, there: () => f.say(a, pick(["ready!", "it's time!", "hee hee!", "candy!"])), lost: () => drop(a) })) continue;
        a.el.classList.add("with-pail");
        me.who.push(a);
      }
    };
    const drop = (a) => {
      a.el.classList.remove("with-pail");
      me.who = me.who.filter((b) => b !== a);
      if (!me.who.length) me.end();
    };
    join();
    me.later(4, join);
    me.later(7, () => {
      join();
      if (!me.who.length) return me.end();
      houses.splice(0, houses.length, ...street()); // as it is now: the cards may have come, or moved, since
      const began = performance.now();
      const since = () => (performance.now() - began) / 1000;
      me.who.forEach((a, i) => f.steer(a, round(a, i, since), () => drop(a)));
      const arrive = houses.length * BEAT + 0.9;
      const all = arrive + (me.who.length - 1) * BEAT;
      me.later(Math.max(0.1, arrive - 4.4), () => f.send(barn().door, { at: host, look: "hosting", begun: () => f.tell("told", "trick-or-treaters!", 1) }));
      me.later(all + 0.6, turnips);
    });

    // One animal's way from house to house, a house behind the one before it.
    const round = (a, i, since) => {
      let at = -1;
      let from = null;
      let done = "";
      const once = (what, act) => done !== `${at} ${what}` && ((done = `${at} ${what}`), act());
      return () => {
        const t = since() - i * BEAT;
        if (t < 0) return void (a.y = grounds[a.plane](a.x));
        const h = Math.min(Math.floor(t / BEAT), houses.length);
        if (h !== at) [at, from] = [h, { x: a.x, y: a.y }];
        const past = t - h * BEAT;
        const last = h === houses.length;
        const b = last ? null : houses[h].isConnected ? houses[h].getBoundingClientRect() : null;
        if (!last && !b?.width) return;
        const to = last ? { x: spot(i), y: grounds[2](spot(i)) } : { x: b.x + b.width / 2, y: b.y };
        const f1 = past / (last ? 0.9 : HOP);
        if (f1 < 1) {
          a.aloft = true;
          a.x = from.x + (to.x - from.x) * f1;
          a.y = from.y + (to.y - from.y) * f1 - Math.sin(Math.PI * f1) * (last ? 30 : 56);
          return f.put(a, "fall", Math.sign(to.x - from.x) || a.dir);
        }
        a.x = to.x;
        a.y = to.y;
        if (last) {
          a.aloft = false;
          a.plane = 2;
          if (["fall", "stamp"].includes(a.state)) f.put(a, "posted", -1);
          return;
        }
        if (past < HOP + 0.62) {
          f.put(a, "stamp");
          return once("knock", () => (i === 0 || Math.random() < 0.45) && f.say(a, pick(["trick or treat!", "trick or treat!", "knock knock!"])));
        }
        f.put(a, "posted");
        once("treat", () => {
          porch(houses[h]);
          const pail = { x: a.x + a.dir * 19 * a.scale, y: a.y - 24 * a.scale };
          for (let k = 0; k < 2; k++) setTimeout(() => toss(pick(SWEETS), { x: b.x + b.width / 2 + rand(-40, 40), y: b.y + 8 }, pail, { ms: 480, lift: 74, size: 17, turn: rand(-400, 400), there: () => a.el.classList.add("treated") }), k * 110);
          if (Math.random() < 0.3) setTimeout(() => f.say(a, pick(["thank you!", "ooh!", "chocolate!", "more!"])), 300);
        });
      };
    };
    // The light goes on.
    function porch(house) {
      const b = house.getBoundingClientRect();
      const el = document.createElement("div");
      el.className = "porch";
      el.style.cssText = `left:${n(b.x)}px; top:${n(b.y)}px; width:${n(b.width)}px; height:${n(b.height)}px`;
      layer.append(el);
      setTimeout(() => el.remove(), 1500);
    }

    // The last house.
    function turnips() {
      const say = (i, words) => me.who[i % me.who.length] && f.say(me.who[i % me.who.length], words);
      if (!f.rancher) return trick();
      f.tell("deal", "one for you…", 1);
      me.who.forEach((a, i) => me.later(0.5 + i * 0.42, () => toss(`<svg viewBox="-9 -15 18 24">${TURNIP}</svg>`, { x: host + 52, y: grounds[2](host) - 26 }, { x: a.x - 19 * a.scale, y: a.y - 22 * a.scale }, { ms: 520, lift: 66, size: 24, turn: 360, there: () => a.el.classList.add("treated") })));
      const all = 0.5 + me.who.length * 0.42 + 0.5;
      me.later(all, () => say(0, "…a turnip?"));
      me.later(all + 1.4, () => say(1, "it's a turnip."));
      me.later(all + 2.8, () => f.tell("told", "they're good for you!"));
      me.later(all + 5, () => f.sendIn(1.4));
      me.later(all + 6.4, () => say(2, "so."));
      me.later(all + 7.6, () => say(0, "trick, then."));
      me.later(all + 9, trick);
    }
    function trick() {
      me.who.forEach((a, i) => i && me.later(i * 0.12, () => f.say(a, pick(["trick!", "trick!", "hee hee!"]))));
      const b = barn();
      const at = [[60, 0], [100, 30], [158, 14], [30, 66], [150, 120]];
      at.forEach(([x, y], i) =>
        me.later(1.1 + i * 0.85, () => {
          const a = me.who[i % me.who.length];
          if (!a) return;
          f.put(a, "stamp", -1);
          me.later(0.5, () => f.put(a, "posted"));
          toss(ROLL, { x: a.x, y: a.y - 44 * a.scale }, { x: b.x + x * b.k, y: b.y + y * b.k }, {
            ms: 820, lift: 120 * unit(), size: 22 * unit(), turn: -900,
            there: () => {
              if (treats !== me) return;
              paper = i + 1;
              fresh = "paper";
              redraw();
              fresh = null;
            },
          });
        })
      );
      me.later(6.4, () => call(b.x + 60 * b.k, b.y + 34 * b.k, "not the barn!"));
      me.later(7.4, () => {
        for (const a of me.who) f.release(a, "look", 2);
        f.cheer(["run!", "happy halloween!", "hee hee!", "best house!"]);
      });
      me.later(11, me.end);
    }
  }

  // ---- 10:31 ----

  function lightsOut() {
    const f = farm();
    if (!f || still || scare || f.rancher || treats) return;
    const u = unit();
    const me = { f, out: 0, crow: undefined, ...script() };
    const order = pumpkins().sort((a, b) => b.x - a.x);
    const p = post();
    const shade = document.createElement("div");
    shade.className = "lights-out";
    const man = document.createElement("div"); // the scarecrow, on his own two legs
    man.className = "strawman";
    man.hidden = true;
    const eyes = document.createElement("div");
    eyes.className = "eyes";
    layer.append(shade, man, eyes);
    const walk = { x: 0, pose: "", face: 1 };
    const pose = (what) => {
      walk.pose = { ...walk.pose, ...what };
      man.innerHTML = shaded(`<svg xmlns="${NS}" viewBox="-60 -125 120 130">${strawman((hex, keep = 0) => light(hex, Math.max(keep, 0.5)), walk.pose)}</svg>`);
    };
    const speaks = (words) => call(walk.x, grounds[2](walk.x) - 118 * 0.95 * u, words);
    me.end = () => {
      if (scare !== me) return;
      scare = null;
      me.stop();
      clearInterval(watch);
      [shade, man, eyes].forEach((el) => el.remove());
      for (const a of pairs.keys()) a.el.classList.remove("unlit");
      for (const a of f.animals) if (a.job?.steer === stay) f.release(a);
      f.sendIn(3);
      crow = { ...hides()[0], tilt: 8, hat: walk.pose.hat }; // his own, or the one he has won
      redraw();
    };
    const watch = setInterval(() => (farm() !== f || document.hidden || today()?.part !== "day") && me.end(), 250);
    scare = me;
    // Everyone stops where they are. All you see of them is their eyes.
    const stay = (a) => void (a.aloft || (a.y = grounds[a.plane](a.x)));
    const pairs = new Map();
    // The dark leaves out the search box and the cards, so whoever is in front
    // of one of them is made dark too.
    const inFront = (a) => {
      const b = a.el.getBoundingClientRect();
      return [...document.querySelectorAll("#bar, #grid .card")].map((el) => el.getBoundingClientRect()).some((c) => c.right > b.left && c.left < b.right && c.bottom > b.top && c.top < b.bottom);
    };
    const watchers = () => {
      for (const a of f.animals) {
        if (a.job || !f.steer(a, stay)) continue;
        const el = document.createElement("i");
        el.style.animationDelay = `-${rand(0, 4).toFixed(1)}s`;
        eyes.append(el);
        pairs.set(a, el);
        a.el.classList.toggle("unlit", inFront(a));
      }
    };
    watchers();
    order.forEach((at, i) =>
      me.later(0.3 + i * 0.42, () => {
        me.out = i + 1;
        me.gone = new Set(order.slice(0, i + 1).map((s) => s.key));
        shade.style.opacity = ((i + 1) / order.length).toFixed(2);
        puff(at);
        redraw();
      })
    );
    const dark = 0.3 + order.length * 0.42;
    me.later(dark, () => ((me.crow = null), eyes.classList.add("open"), watchers(), redraw()));
    me.later(dark + 1.4, () => {
      const a = f.animals.find((a) => pairs.has(a) && seen(a.x, a.y - 60 * a.scale));
      if (a) call(a.x, a.y - 62 * a.scale, "hee hee");
    });
    const stop1 = innerWidth * 0.5;
    const there = p.x - 70 * u;
    const follow = (gap, speed) => ((walk.gap = gap), (walk.speed = speed));
    me.later(dark + 2.2, () => {
      if (!f.send(barn().door, { at: stop1, seconds: 5, look: "with-lantern", begun: halfway })) return me.end();
      f.rancherSay("who's there?");
      me.later(4.6, () => {
        walk.x = f.rancher.x - 210 * u;
        man.hidden = false;
        pose({ pose: "reach", step: true, glint: true });
        follow(165 * u, 1);
      });
    });
    function halfway() {
      // He turns round, and there is nothing but a scarecrow.
      me.later(0.5, () => {
        follow(null);
        pose({ pose: "out", step: false, glint: false });
        man.classList.remove("creeping");
      });
      me.later(0.7, () => f.tell("peer", "…hello?", -1));
      me.later(2.9, () => f.tell("peer", "huh.", 1));
      me.later(3.8, () => {
        f.sendTo(there, { seconds: Math.max(3, (there - stop1) / 120), begun: atThePost });
        pose({ pose: "reach", step: true, glint: true });
        follow(66 * u, 1.5);
      });
    }
    function atThePost() {
      f.tell("peer", "where's my scarecrow?", 1);
      me.later(1.7, () => (follow(null), man.classList.remove("creeping"), (walk.x = f.rancher.x - 58 * u), pose({ pose: "reach", step: false }), speaks("tap tap")));
      me.later(3.4, () => f.tell("peer", "not now, I'm looking for—"));
      me.later(5.3, () => f.tell("peer", null, -1));
      me.later(6.1, () => (pose({ pose: "wave" }), speaks("boo.")));
      me.later(6.9, () => {
        f.tell("fright", "AAAAAAH!");
        const r = f.rancher;
        r.el.classList.add("hatless");
        toss(HAT, { x: r.x, y: r.y - 60 * r.scale }, { x: walk.x, y: grounds[2](walk.x) - 104 * 0.95 * u }, { ms: 900, lift: 150 * u, size: 46 * u, turn: 720, there: () => scare === me && pose({ hat: "rancher's" }) });
      });
      me.later(7.9, () => {
        f.rancher?.el.classList.add("fleeing");
        f.sendTo(innerWidth * 0.2, { seconds: 3.4, begun: () => f.sendIn(3) });
      });
      // The lights come on again, and everybody was in on it.
      me.later(8.6, () => {
        me.out = 0;
        me.gone = null;
        shade.style.opacity = "0";
        eyes.classList.remove("open");
        redraw();
        for (const a of pairs.keys()) f.release(a), a.el.classList.remove("unlit");
        f.cheer(["surprise!", "gotcha!", "hee hee!", "his face!", "got him!"]);
        pose({ pose: "down", glint: false });
      });
      me.later(10.6, () => speaks("heh heh."));
      me.later(12, () => (pose({ pose: "bow" }), man.classList.add("bowing"), f.cheer(["bravo!", "yay!", "encore!", "♥"])));
      me.later(14.6, () => (man.classList.remove("bowing"), pose({ pose: "wave" }), speaks("happy halloween!")));
      me.later(17, () => (pose({ pose: "down", step: true }), (walk.to = p.x), (walk.speed = 1)));
      me.later(19.4, () => {
        me.crow = { ...hides()[0], tilt: 0, hat: "rancher's" };
        man.hidden = true;
        redraw();
      });
      me.later(21, me.end);
    }
    // The dark, with a hole in it where the lantern is; and who creeps about in it.
    let before = performance.now();
    requestAnimationFrame(function frame(at) {
      if (scare !== me) return;
      const dt = Math.min(0.05, (at - before) / 1000);
      before = at;
      const r = f.rancher;
      const lit = r && r.el.classList.contains("with-lantern") && !r.el.classList.contains("fleeing");
      const box = lit ? r.el.getBoundingClientRect() : null;
      shade.style.setProperty("--r", `${lit ? n(1 * u) : 0}`);
      if (box) {
        shade.style.setProperty("--x", `${n(box.x + box.width / 2 + r.dir * 22 * r.scale)}px`);
        shade.style.setProperty("--y", `${n(box.y + box.height * 0.5)}px`);
      }
      const want = walk.to ?? (walk.gap && r ? r.x - walk.gap : null);
      if (!man.hidden) {
        const dx = want === null ? 0 : want - walk.x;
        if (Math.abs(dx) > 1) walk.x += Math.sign(dx) * Math.min(Math.abs(dx), 150 * u * walk.speed * dt);
        man.classList.toggle("creeping", Math.abs(dx) > 3);
        const k = 0.95 * u;
        man.style.width = `${n(120 * k)}px`;
        man.style.transform = `translate(${n(walk.x - 60 * k)}px, ${n(grounds[2](walk.x) + 4 * u - 125 * k)}px)`;
      }
      for (const [a, el] of pairs) {
        const tall = a.kind === "horse" ? 40.5 : 35.5;
        el.style.transform = `translate(${n(a.x + a.dir * 18 * a.scale)}px, ${n(a.y - tall * a.scale)}px) scale(${a.scale.toFixed(2)})`;
        el.hidden = !a.job;
      }
      requestAnimationFrame(frame);
    });
  }
  // A candle going out.
  function puff({ x, y, k }) {
    for (let i = 0; i < 3; i++) {
      const el = document.createElement("div");
      el.className = "snuffed";
      el.style.cssText = `left:${n(x + rand(-5, 5))}px; top:${n(y - 26 * k)}px; animation-delay:${(i * 0.14).toFixed(2)}s; --drift:${n(rand(-16, 16))}px`;
      layer.append(el);
      setTimeout(() => el.remove(), 1700);
    }
  }

  // ---- a ghost ----

  function haunt() {
    const f = farm();
    const p = today();
    if (p?.part !== "day" || !f || still || ghost || treats || scare) return false;
    if (p.seconds > SCARE_AT - 45 && p.seconds < SCARE_AT + 2) return false;
    const t = p.seconds - dusk(p);
    if (t > -40 && t < 2) return false;
    const me = script();
    const at = clamp(innerWidth * 0.3, 150, innerWidth - 150);
    const near = () => f.animals.filter((a) => free(a) && !a.perch && a.grown > 0.8).sort((a, b) => Math.abs(a.x - at) - Math.abs(b.x - at));
    const says = (a, words) => a && f.animals.includes(a) && (f.attendTo(a, at, 3), f.say(a, words));
    me.end = () => {
      if (ghost !== me) return;
      ghost = null;
      me.stop();
      clearInterval(watch);
      f.sendIn();
    };
    const watch = setInterval(() => (farm() !== f || !f.rancher || today()?.part !== "day") && me.end(), 250);
    const begun = () => {
      const [one, two, three] = near();
      f.tell("haunt", "BOO!", one ? Math.sign(one.x - at) || 1 : 1);
      if (one) f.attendTo(one, at, 9);
      if (two) f.attendTo(two, at, 9);
      me.later(2, () => says(one, "hi, boss."));
      me.later(3.6, () => says(two ?? one, (two ?? one)?.kind === "cow" ? "that's my costume." : "nice sheet."));
      me.later(5.2, () => f.tell("told", "…how did you know?"));
      me.later(7.2, () => says(three ?? one, "the hat."));
      me.later(9, () => f.sendIn());
    };
    if (!f.send(barn().door, { at, look: "ghostly", begun })) return me.end(), clearInterval(watch), false;
    ghost = me;
    return true;
  }

  // ---- the day ----

  function tick() {
    const p = today();
    const key = p ? `${p.year} ${p.part}` : "";
    const f = farm();
    const day = p?.part === "day";
    layer.classList.toggle("halloween-time", day);
    if (key !== was) {
      was = key;
      treats?.end();
      scare?.end();
      ghost?.end();
      last = null;
      crow = null;
      paper = 0;
      for (const b of bats) b.el.remove(), bats.delete(b);
      if (p) recall(p.year);
      if (!day) f?.setCharacter(null), (dressed = null);
      if (day && !still && p.seconds > dusk(p) + PAPERED) paper = PAPER.length;
      if (day) stir();
      redraw();
    }
    if (day && f && dressed !== f) (dressed = f).setCharacter(IN_CHARACTER);
    if (!day || still) return;
    if (document.hidden || !barn()) return void (last = null);
    const from = last;
    last = p.seconds;
    if (from === null || last < from || last - from > 3) return;
    const at = (moment) => moment > from && moment <= last;
    const t = dusk(p);
    if (at(t - 11)) pourOut();
    if (at(t - 7)) setOut();
    if (at(t + PAPERED + 20) && !treats && !paper) (paper = PAPER.length), redraw(); // whoever it was
    if (at(SCARE_AT)) lightsOut();
  }
  queueMicrotask(tick); // once the page has what this returns, to draw from
  setInterval(tick, 200);

  return {
    get now() {
      return today();
    },
    // For the scene, or null on any other day: { day: whether it is the 31st,
    // faces: [the face on each pumpkin], lit(key), fresh: the one just carved,
    // crow: where the scarecrow is (day only), or null for nowhere, paper: how
    // much of it is on the barn }.
    get state() {
      const p = today();
      if (!p) return null;
      const day = p.part === "day";
      return {
        day,
        face: (key, i) => faceOf(key, i, p),
        lit: (key) => dark() && !scare?.gone?.has(key),
        fresh,
        crow: !day ? undefined : scare && scare.crow !== undefined ? scare.crow : !still && p.seconds > SCARE_AT + SCARED && !scare ? { ...hides()[0], hat: "rancher's" } : crow ?? hides()[0],
        paper,
      };
    },
    // Seconds into trick-or-treating, or to 10:31; below 0 before it.
    get into() {
      const p = today();
      return p?.part === "day" ? { treats: p.seconds - dusk(p), scare: p.seconds - SCARE_AT } : null;
    },
    get out() {
      return treats;
    },
    get scare() {
      return scare;
    },
    get ghost() {
      return ghost;
    },
    get bats() {
      return bats.size;
    },
    stir,
    // Double-clicking the barn.
    call: haunt,
  };
}
