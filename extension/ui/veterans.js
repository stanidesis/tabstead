// Veterans Day on the farm (docs/holidays.md). The rancher served, and wears
// his old uniform for the day (uniform.js).
//
// The big flag is up from sunrise to sunset; he raises it, and two animals
// help him fold it. At eleven the animals are lined up for an inspection, and
// geese fly over. Click the mailbox by the barn and one of them posts him a
// letter; click the pile to read them. Double-click the barn and he marches
// them across the hill. After dark he lights a fire, and an old friend drives
// over.

import { campfire, ELEVEN_AT, flagAt, RETREAT_SECONDS, veteransDay, veteransHours, veteransMoves } from "../lib/holidays.js";
import { drawRancher } from "./animals.js";
import { FLAG, flagCloth } from "./memorial.js";
import { edge, LINE, shaded } from "./shade.js";
import { BUCKET, loneCap } from "./uniform.js";

const NS = "http://www.w3.org/2000/svg";
const n = (v) => v.toFixed(1);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const BIG = 1.5; // the flag, next to Memorial Day's

// ---- the mailbox ---------------------------------------------------------------------
// On its post, standing on 0, 0, and the letters in a heap beside it.

const HEAP = Array.from({ length: 24 }, (_, i) => {
  const row = i < 8 ? 0 : i < 15 ? 1 : i < 20 ? 2 : 3;
  const [first, many] = [[0, 8], [8, 7], [15, 5], [20, 4]][row];
  const j = ((i - first) * 3) % many; // not from one end to the other
  return { x: 32 + (j - (many - 1) / 2) * 5.6 + ((i * 7) % 5) - 2, y: -2.6 - row * 5 - ((i * 5) % 3), turn: ((i * 47) % 50) - 25 };
});
const HEART = "M0 2.2 C-3 0.2 -2.4 -2 -1.1 -2 Q-0.2 -2 0 -1 Q0.2 -2 1.1 -2 C2.4 -2 3 0.2 0 2.2 Z";
export function mailbox({ x, y, k, c, letters }) {
  const heap = HEAP.slice(0, letters)
    .map((l, i) => `<g transform="translate(${n(l.x)} ${n(l.y)}) rotate(${l.turn})"><rect x="-6.4" y="-4.2" width="12.8" height="8.4" rx="0.8" fill="shade(${c(["#fffdf6", "#fdf0d2", "#eef3fb"][i % 3], 0.35)})" stroke="${c("#b7a48c", 0.2)}" stroke-width="0.6"/><path d="M-6 -3.8 L0 0.8 L6 -3.8" fill="none" stroke="${c("#b7a48c", 0.2)}" stroke-width="0.7"/><path transform="translate(0 0.8) scale(0.8)" d="${HEART}" fill="${c("#d8432a", 0.3)}"/></g>`)
    .join("");
  return `<g class="mail" transform="translate(${n(x)} ${n(y)}) scale(${k.toFixed(3)})" stroke-linejoin="round" stroke-linecap="round">
      <g data-mail="box"><path d="M0 2 V-22" stroke="${c("#8a5a3a")}" stroke-width="5"/>
        <path d="M-16 -20 V-32 Q-16 -41 -8 -41 H9 Q17 -41 17 -32 V-20 Z" fill="shade(${c("#4d7fb3", 0.2)})"/><path d="M-16 -20 V-32 Q-16 -41 -8.4 -41 Q-1 -41 -1 -32 V-20 Z" fill="shade(${c("#3b679a", 0.2)})"/>
        <path d="M-12.6 -30.4 h8" stroke="${c("#1f3654", 0.2)}" stroke-width="1.8"/><path d="M9 -30 V-47" stroke="${c("#8b8699", 0.2)}" stroke-width="1.8"/><path d="M9 -47.6 h9.4 v6.2 h-9.4 z" fill="shade(${c("#d8432a", 0.3)})"/>
        <path transform="translate(8 -26) scale(1.7)" d="${HEART}" fill="${c("#fffaf0", 0.3)}"/></g>
      ${heap ? `<g data-mail="pile">${heap}</g>` : ""}
    </g>`;
}

// What they wrote, each on paper 220 by 150.
const INKS = { blue: "#35518f", brown: "#7a4a2b", red: "#b8322a", green: "#3f7a33", grey: "#5a5266" };
const words = (lines, { x = 110, y = 40, size = 17, ink = "blue", gap = 1.35, turn = -2 } = {}) => `<g transform="rotate(${turn} 110 75)">${lines.map((l, i) => `<text x="${x}" y="${n(y + i * size * gap)}" text-anchor="middle" font-size="${size}" fill="${INKS[ink]}">${l}</text>`).join("")}</g>`;
const pen = (d, ink = "blue", width = 2.2) => `<path d="${d}" fill="none" stroke="${INKS[ink]}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const hoof = (x, y, k, turn, ink) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${k})" fill="${INKS[ink]}" opacity="0.8"><path d="M-1.8 12 Q-6 17 -11 13 Q-16 4 -11 -7 Q-8 -16 -2.6 -20 Q-0.6 -6 -1.8 12 Z"/><path d="M1.8 12 Q6 17 11 13 Q16 4 11 -7 Q8 -16 2.6 -20 Q0.6 -6 1.8 12 Z"/></g>`;
const webbed = (x, y, turn) => `<g transform="translate(${x} ${y}) rotate(${turn})">${pen("M0 11 V-13 M0 9 L-11 -8 M0 9 L11 -8 M-11 -8 Q-5 -4 0 -13 Q5 -4 11 -8", "brown", 1.8)}</g>`;
const him = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">${pen("M0 -6 V20 M0 20 L-8 36 M0 20 L8 36 M-14 4 L0 2 L15 -10")}${pen("M-8 -14 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0 M-4 -11 q4 4 8 0")}${pen("M-15 -21 H15 M-9 -21 Q-9 -33 0 -33 Q9 -33 9 -21", "brown", 2.6)}${pen("M-3 -16 v1 M3 -16 v1")}${pen("M3 6 h6 M4 9 h5 M5 12 h4", "red", 2)}</g>`;
export const LETTERS = [
  { key: "hoofprint", from: "the cow", art: `${hoof(110, 66, 2.1, -8, "brown")}${words(["thank you"], { y: 128, size: 19, ink: "brown" })}` },
  { key: "portrait", from: "the pig", art: `${him(62, 72, 1.35)}${words(["this is you.", "you are", "very tall."], { x: 154, y: 58, size: 16 })}` },
  { key: "eaten", from: "the goat", eaten: true, art: words(["Dear boss,", "thank you for ev", "sorry, I ate", "some of this."], { x: 92, y: 36, size: 17, ink: "grey" }) },
  { key: "ewe", from: "the sheep", art: `${words(["thank ewe", "for your service"], { y: 58, size: 21, ink: "red" })}${words(["(I worked on that all week)"], { y: 122, size: 11, ink: "grey" })}` },
  { key: "ball", from: "the dog", art: `${words(["YOU ARE THE BEST", "YOU ARE THE BEST", "YOU ARE THE BEST", "p.s. ball?"], { y: 36, size: 17, ink: "brown" })}` },
  { key: "pencil", from: "the horse", art: `${pen("M24 40 q14 -20 26 2 t28 -4 q10 26 22 -2 t30 6 q16 -22 30 0 t34 -8")}${pen("M30 72 l18 -10 l10 16 l22 -14 l8 12 l30 -8")}${words(["it is hard to hold", "a pencil. thank you."], { y: 108, size: 15 })}` },
  { key: "tears", from: "the bull", art: `${words(["Thank you.", "Do not tell the others", "I cried."], { y: 44, size: 18, ink: "grey" })}<g fill="#9fd0ea" opacity="0.6"><ellipse cx="172" cy="110" rx="9" ry="7"/><ellipse cx="190" cy="92" rx="5" ry="4"/><ellipse cx="40" cy="116" rx="6" ry="5"/></g>` },
  { key: "farm", from: "everyone", art: `${pen("M8 104 Q60 82 110 96 T212 90", "green", 3)}${pen("M36 92 V58 L56 42 L76 58 V90 M50 90 V70 H62 V88", "red", 2.6)}${pen("M104 95 V22", "grey", 2.4)}${pen("M104 24 h34 v18 h-34 M104 30 h34 M104 36 h34", "red", 2)}${pen("M104 24 h13 v9 h-13", "blue", 3)}${him(168, 66, 0.62)}${words(["our farm. you did that."], { y: 134, size: 16 })}` },
  { key: "feet", from: "the duck", art: `${[[30, 112, 60], [62, 92, 52], [90, 96, 66], [120, 70, 50], [150, 72, 66], [184, 44, 54]].map((p) => webbed(...p)).join("")}${words(["no words. just feet."], { y: 134, size: 14, ink: "brown", turn: 1 })}` },
  { key: "eggs", from: "the hen", art: `${words(["Thank you.", "Eggs enclosed."], { y: 46, size: 20, ink: "red" })}<path d="M70 118 q-6 -20 24 -18 q18 -12 34 2 q34 2 22 16 q-10 12 -38 8 q-34 6 -42 -8 z" fill="#fff" stroke="#e3dcc8" stroke-width="1.5"/><circle cx="112" cy="112" r="11" fill="#ffc23e"/>` },
  { key: "medal", from: "the smallest", art: `${pen("M92 26 L102 58 M128 26 L118 58", "red", 7)}${pen("M88 78 a22 22 0 1 0 44 0 a22 22 0 1 0 -44 0", "grey", 3)}${pen("M110 90 C94 78 100 68 106 70 Q110 71 110 75 Q110 71 114 70 C120 68 126 78 110 90", "red", 2.4)}${words(["it was the best jar."], { y: 132, size: 16 })}` },
  { key: "scarecrow", from: "the scarecrow", art: `${pen("M84 40 L136 96 M136 40 L84 96", "brown", 5)}${words(["(his mark)"], { y: 126, size: 15, ink: "grey" })}` },
];

// ---- the campfire ----------------------------------------------------------------------
// Two bales, 0, 0 being the ground between them, and what is burning there.

const SEAT = 74; // how far from the fire they sit
function hearth(c, lit) {
  const bale = (x) => `<g transform="translate(${x} 0)"><rect x="-23" y="-25" width="46" height="26" rx="4" fill="shade(${c("#eab23c", 0.35)})"/><path d="M-12 -25 v26 M12 -25 v26" stroke="${c("#a8691a", 0.3)}" stroke-width="2.2"/><path d="M-20 -18 h5 M-7 -20 h9 M-6 -8 h10 M15 -14 h5 M-20 -6 h5 M16 -4 h4 M-2 -14 h6" stroke="${c("#c98f26", 0.35)}" stroke-width="1.6"/><path d="M-23 -1 l-6 1.6 M23 -1 l7 1.4" stroke="${c("#c98f26", 0.35)}" stroke-width="2"/></g>`;
  const stones = [-21, -14, -5, 5, 14, 21].map((x, i) => `<ellipse cx="${x}" cy="${1 + (i % 2)}" rx="5.6" ry="4" fill="shade(${c("#a39db0", lit === "lit" ? 0.5 : 0.1)})"/>`).join("");
  const logs = `<g stroke-linecap="round" stroke-width="6.4"><path d="M-17 -1 L12 -11" stroke="${c("#7d4e2c", 0.3)}"/><path d="M17 -1 L-12 -11" stroke="${c("#94603a", 0.3)}"/><path d="M-3 0 L2 -15" stroke="${c("#6b4126", 0.3)}"/></g>`;
  const flames = `<g class="flames"><path class="f1" d="M-15 -4 Q-19 -20 -8 -29 Q-8 -22 -3 -21 Q-5 -38 5 -47 Q4 -34 12 -28 Q15 -31 14 -35 Q22 -20 15 -4 Q0 3 -15 -4 Z" fill="#f2641f"/><path class="f2" d="M-10 -4 Q-13 -15 -5 -21 Q-3 -16 0 -16 Q-1 -27 5 -33 Q5 -23 9 -18 Q14 -10 10 -4 Q0 1 -10 -4 Z" fill="#ffab2e"/><path class="f3" d="M-5.6 -4 Q-7 -11 0 -18 Q7 -11 5.6 -4 Q0 -1 -5.6 -4 Z" fill="#fff0a0"/>${[[-6, 0], [4, 0.7], [9, 1.5], [-2, 2.1]].map(([x, late]) => `<circle class="spark" cx="${x}" cy="-30" r="1.3" fill="#ffcf5a" style="animation-delay:-${late}s"/>`).join("")}</g>`;
  const embers = `<g class="embers">${[[-8, -4], [-2, -7], [5, -5], [10, -3], [1, -2]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="3.4" ry="1.8" fill="#ff7a2a"/>`).join("")}</g>`;
  return shaded(`<svg xmlns="${NS}" viewBox="-130 -80 260 92" aria-hidden="true">${bale(-SEAT)}${bale(SEAT)}${logs}${lit === "lit" ? flames : lit === "embers" ? embers : ""}${stones}</svg>`);
}
// His friend's pickup, 150 wide, facing left, its wheels on 0.
function pickup(c, driving) {
  const wheel = (x) => `<g transform="translate(${x} -11)"><circle r="11" fill="${c("#2e2433", 0.2)}"/><g class="wheel"><circle r="5.4" fill="shade(${c("#cfd3dc", 0.3)})"/><path d="M0 -4.6 V4.6 M-4.6 0 H4.6" stroke="${c("#8b8699", 0.2)}" stroke-width="1.4"/></g></g>`;
  const head = `<g transform="translate(-8 -49)"><circle r="7" fill="${c("#a9714b", 0.4)}"/><path d="M-5 4 q-3 1 -4.4 -0.4 M-6.6 2.8 q2.6 -1.4 4.4 0.2" stroke="${c("#e4dfe8", 0.3)}" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M-10.6 -4.4 Q0 -8.4 8 -3.6 Q9 -11 0 -11.6 Q-8.6 -11.6 -7.6 -5" fill="${c("#80804e", 0.4)}"/><circle cx="-3.4" cy="-1" r="1.1" fill="#1c0e24"/></g>`;
  return shaded(`<svg xmlns="${NS}" viewBox="-82 -76 164 80" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">
      <g class="chassis"><path d="M-26 -37 L-14 -63 H15 Q19 -63 19 -58 V-37 Z" fill="shade(${c("#3f8f8a", 0.35)})"/><path d="M-19 -39 L-10 -58 H12 V-39 Z" fill="${c("#cfe8ee", 0.25)}"/>${driving ? head : ""}<path d="M0 -58 V-39" stroke="${c("#3f8f8a", 0.3)}" stroke-width="2.4"/>
        <path d="M-74 -14 V-28 Q-74 -36 -64 -37 L-24 -39 H74 Q77 -39 77 -35 V-14 Z" fill="shade(${c("#4aa39c", 0.35)})"/><path d="M20 -38 V-15 M-22 -37 V-16" stroke="${c("#2f716d", 0.3)}" stroke-width="1.3"/><path d="M19 -41.6 H76" stroke="${c("#2f716d", 0.3)}" stroke-width="3.4"/>
        <path d="M-74 -24 H77" stroke="${c("#fff4e2", 0.35)}" stroke-width="3"/><path d="M34 -34 q8 5 15 0" stroke="${c("#2f716d", 0.3)}" stroke-width="1.4" fill="none"/><path d="M-12 -31 h6" stroke="${c("#cfd3dc", 0.3)}" stroke-width="2.4"/>
        <circle cx="-70" cy="-29.6" r="4.2" fill="#fff3b8"/><path d="M75 -33 v6" stroke="#e2422a" stroke-width="3.4"/><path d="M-79 -13 h11 M70 -13 h11" stroke="${c("#cfd3dc", 0.3)}" stroke-width="4.4"/></g>
      ${driving ? `<linearGradient id="headlight" x1="1" x2="0"><stop stop-color="#fff3b8" stop-opacity="0.5"/><stop offset="1" stop-color="#fff3b8" stop-opacity="0"/></linearGradient><path class="beam" d="M-74 -33 L-170 -54 V4 L-74 -26 Z" fill="url(#headlight)"/>` : ""}${wheel(-46)}${wheel(48)}</svg>`);
}
// Same cut as the rancher, but somebody else.
const FRIEND = { "#f2c79b": "#a9714b", "#8a5433": "#e4dfe8", "#ff8fa3": "#c9566a" };

// What they talk about. r: the rancher, b: his friend, a: whoever is listening.
export const STORIES = [
  [["r", "so there we were, forty miles from anywhere…"], ["b", "it was four."], ["r", "…with one can of beans between us…"], ["a", "then what?"], ["b", "…and THAT'S when the goat showed up."], ["a", "no way!"]],
  [["b", "remember the cook?"], ["r", "remember? I can still taste it."], ["b", "he meant well."]],
  [["r", "so the sergeant says: who left the gate open?"], ["a", "who was it?"], ["b", "it was him."], ["r", "it was me."]],
  [["r", "you carried my pack for two days."], ["b", "you carried me for one."], ["r", "…so we're even."], ["b", "not even close."]],
  [["b", "that jacket still fits?"], ["r", "like the day I got it."], ["b", "three buttons say otherwise."]],
  [["a", "what was it like?"], ["b", "cold. loud. good people."], ["r", "the best people."]],
  [["r", "it rained for eleven days."], ["b", "twelve."], ["r", "I slept through one."], ["a", "wow!"]],
  [["b", "here's to the ones who'd have liked this fire."], ["r", "…every one of them."]],
];
const WHISPERS = [
  [["r", "…psst. is that all of them?"], ["b", "out cold."], ["r", "I hadn't got to the good part."], ["b", "you never do."]],
  [["b", "good bunch you've got here."], ["r", "the best."]],
  [["r", "thanks for driving over."], ["b", "every year."]],
  [["b", "is that a jar lid?"], ["r", "it's a medal."], ["b", "…so it is."]],
];
const DOZE = 45; // seconds between one nodding off and the next
const MARCH = 15; // seconds across the hill

// ---- when --------------------------------------------------------------------------------

const KEPT = "tabstead.veterans"; // { year, posted, read }: letters the animals were sent with, and how many you have opened

// now(), timeZone: the clock the holidays go by (null when off). layer: the
// animals' layer. farm(): the animals. barn(): { door }. pole(), mail(): where
// they stand, { x, y, k, field, … }. grounds: the fields, furthest first, [y(x)].
// light(hex, keep): a colour in the light there is. wet(): whether it rains.
// geese(options): some fly over. place(): the sky's. redraw(): draw the scene
// again. still: with nothing to move.
export function startVeterans({ now, timeZone, layer, farm, barn, pole, mail, grounds, light, wet, geese, place, redraw, still }) {
  let was = null; // the year, while it is the day
  let kept = { posted: 0, read: 0 };
  let last = null; // seconds into the day, the last time it was looked at
  let drawn = "";
  let times = null; // { key, up, down, fire: { at, over } }
  let duty = null; // what is going on: { name, end(), … }: "morning", "inspection", "march", "retreat" or "camp"
  let fire = null; // { el, looks }
  let posed = null; // with nothing to move: him, by the flagpole
  let open = null; // the letter you are reading
  let errands = 0; // letters on their way

  const today = () => veteransDay(now(), timeZone);
  function hours(year) {
    const { lat, lon } = place();
    const key = `${year} ${lat} ${lon}`;
    if (times?.key !== key) times = { key, ...veteransHours(year, timeZone, { lat, lon }), fire: campfire(year, timeZone, { lat, lon }) };
    return times;
  }
  const flag = (p) => {
    const at = flagAt(p.seconds, hours(p.year), veteransMoves(hours(p.year)));
    return at?.lasts && still ? (at.to ? { height: 1 } : null) : at;
  };
  // One an hour from eight in the morning, and those you had posted.
  const letters = (p) => clamp(p.hour - 7, 0, 12) + kept.posted;
  function recall(year) {
    let old = null;
    try {
      old = JSON.parse(localStorage.getItem(KEPT));
    } catch {}
    kept = old?.year === year ? { posted: Number(old.posted) || 0, read: Number(old.read) || 0 } : { posted: 0, read: 0 };
  }
  const keep = () => localStorage.setItem(KEPT, JSON.stringify({ year: was, ...kept }));

  // Something that goes on for a while, and can be called off: end() puts back
  // whoever is in it. tidy(): what else there is to put away.
  function begin(name, tidy = () => {}) {
    const f = farm();
    const timers = [];
    const me = {
      name,
      f,
      who: [],
      later: (seconds, what) => timers.push(setTimeout(what, Math.max(0, seconds) * 1000)),
      drop: (a) => (me.who = me.who.filter((b) => b !== a)),
      let: (a, state, seconds) => (f.put(a, "posted"), f.release(a, state, seconds)),
      end() {
        if (duty !== me) return;
        duty = null;
        timers.forEach(clearTimeout);
        clearInterval(watch);
        for (const a of me.who) if (a.job) me.let(a);
        tidy(me);
        f.sendIn();
      },
    };
    const watch = setInterval(() => (farm() !== f || !today()) && me.end(), 250);
    return (duty = me);
  }
  const free = (f) => f.animals.filter((a) => !a.job && !a.errand && a.grown > 0.5);

  // Something flies in an arc from one point to another. there(): it is.
  function toss(art, from, to, { ms = 700, lift = 70, size = 20, turn = 360, there } = {}) {
    const el = document.createElement("div");
    el.className = "tossed";
    el.style.cssText = `width:${n(size)}px; height:${n(size)}px`;
    el.innerHTML = shaded(art);
    layer.append(el);
    const at = (f) => ({ transform: `translate(${n(from.x + (to.x - from.x) * f - size / 2)}px, ${n(from.y + (to.y - from.y) * f - Math.sin(f * Math.PI) * lift - size / 2)}px) rotate(${n(turn * f)}deg)` });
    const done = () => (el.remove(), there?.());
    el.animate(Array.from({ length: 13 }, (_, i) => at(i / 12)), { duration: ms, fill: "forwards" }).finished.then(done, done);
  }

  // ---- the eleventh hour ----

  function inspection() {
    const f = farm();
    if (!f || still) return;
    duty?.end();
    const me = begin("inspection", () => {
      for (const a of f.animals) a.el.classList.remove("squared", "capless", "with-lid");
    });
    const size = f.animals[0]?.depth ? 1.15 : 1;
    const first = Math.max(barn().door.x + 150, 230);
    // A row on the nearest field, as many as there is room for, the smallest
    // of them at the far end; the rest behind it.
    const many = clamp(f.kinds().length, 1, Math.max(1, Math.floor((innerWidth - first - 90) / (78 * size)) + 1));
    const gap = many > 1 ? Math.min(112, (innerWidth - first - 90) / (many - 1)) : 0;
    const from = Math.max(first, (innerWidth - gap * (many - 1)) / 2);
    const spots = Array.from({ length: many }, (_, i) => ({ x: from + i * gap, plane: 2 }));
    for (let i = 0; i < 40 - many; i++) spots.push({ x: from + ((i % many) + 0.5) * gap, plane: i < many ? 1 : 0 });
    const tiny = [...f.animals].sort((a, b) => a.species.scale * a.grown - b.species.scale * b.grown)[0];
    const join = () => {
      for (const a of free(f)) {
        const taken = (s) => me.who.some((b) => b.job?.spot === s);
        const spot = a === tiny && !taken(spots[many - 1]) ? spots[many - 1] : spots.filter((s, i) => !taken(s) && (i !== many - 1 || many === 1 || !f.animals.includes(tiny) || tiny.job)).sort((p, q) => q.plane - p.plane || Math.abs(p.x - a.x) - Math.abs(q.x - a.x))[0];
        if (!spot || !f.employ(a, { x: spot.x, plane: spot.plane, face: -1, speed: 230, spot, there: () => me.saluting && f.put(a, "salute"), lost: me.drop })) continue;
        me.who.push(a);
        if (Math.random() < 0.4) f.say(a, pick(["psst!", "quick!", "places!", "hats on!", "he's coming!"]));
      }
    };
    join();
    for (let t = 1.5; t < 17; t += 1.5) me.later(t, join);
    const row = () => me.who.filter((a) => a.job?.spot?.plane === 2 && ["posted", "salute"].includes(a.state)).sort((a, b) => a.x - b.x);
    const attention = () => {
      me.saluting = true;
      me.who.forEach((a, i) => me.later(i * 0.09, () => a.state === "posted" && f.put(a, "salute", -1)));
    };
    const relax = () => {
      me.saluting = false;
      for (const a of me.who) if (a.state === "salute") f.put(a, "posted");
    };
    me.later(19, () => {
      if (!f.send(barn().door, { at: from - 82 * size, look: "with-bucket", begun: found })) return me.end();
      f.rancherSay("chores, chores, chores…");
    });
    function found() {
      f.tell("told", "morning, every—", 1);
      me.later(1.3, () => {
        const r = f.rancher;
        if (!r) return me.end();
        f.tell("startled", "!");
        r.el.classList.remove("with-bucket");
        const y = grounds[2](r.x);
        toss(`<svg xmlns="${NS}" viewBox="-9 -9 18 24">${BUCKET}</svg>`, { x: r.x - 12, y: y - 26 }, { x: r.x - 46, y: y - 7 }, { ms: 620, lift: 26, size: 26, turn: -430 });
      });
      me.later(2.2, () => (row()[0] && f.say(row()[0], "ten-HUT!"), attention()));
      me.later(4.4, () => f.tell("salute", "well, I'll be."));
      me.later(6.4, () => (f.tell("told"), walk()));
    }
    // Along the line. The cap he stops to put right doesn't stay that way.
    function walk() {
      const line = row();
      if (!line.length) return me.end();
      const crooked = line.slice(0, -1).find((a) => a.kind === "dog") ?? line.slice(0, -1).find((a) => ["pig", "cow", "horse"].includes(a.kind)) ?? (line.length > 1 ? line[0] : null);
      const end = line.at(-1);
      const to = (x, begun) => f.sendTo(x, { seconds: Math.max(0.6, Math.abs(x - (f.rancher?.x ?? x)) / 105), begun });
      const watching = setInterval(() => {
        if (duty !== me || !f.rancher || me.pinned) return clearInterval(watching);
        for (const a of me.who) if (["posted", "salute"].includes(a.state) && a !== end) f.put(a, a.state, Math.sign(f.rancher.x - a.x) || a.dir);
      }, 200);
      if (!crooked) return to(end.x - 57 * size, medal);
      to(crooked.x - 56 * size, () => {
        f.tell("straighten", null, 1);
        me.later(0.8, () => crooked.el.classList.add("squared"));
        me.later(1.6, () => f.tell("told", "there."));
        me.later(2.6, () => (to(end.x - 57 * size, medal), me.later(0.9, () => crooked.el.classList.remove("squared"))));
      });
    }
    function medal() {
      const a = row().at(-1);
      if (!a) return me.end();
      relax();
      f.put(a, "posted", -1);
      a.el.classList.add("with-lid");
      f.tell("gaze", null, 1);
      me.later(0.6, () => f.say(a, "for you."));
      me.later(2.4, () => f.tell("gaze", "…is that a jar lid?"));
      me.later(4.8, () => f.say(a, "it's a medal."));
      me.later(6.8, () => f.tell("moved", null, -1));
      me.later(8.2, () => f.say(row()[0] ?? a, "boss?"));
      me.later(9.8, () => f.tell("moved", "I just need a second."));
      me.later(13, () => {
        a.el.classList.remove("with-lid");
        me.pinned = true;
        layer.classList.add("decorated");
        attention();
        f.tell("salute", "thank you.", 1);
      });
      me.later(15.8, () => (relax(), f.tell("told", "at ease.")));
      me.later(17, () => {
        for (const b of [...me.who]) {
          const [size, up] = [38 * b.scale, b.y - 45 * b.scale];
          b.el.classList.add("capless");
          toss(loneCap(b.kind), { x: b.x, y: up }, { x: b.x, y: up }, { ms: rand(1200, 1700), lift: rand(110, 210), size, turn: pick([-1, 1]) * 720, there: () => b.el.classList.remove("capless") });
          me.let(b);
        }
        f.cheer(["hooray!", "thank you!", "for the boss!", "yay!", "♥"]);
      });
      me.later(19, flyover);
      me.later(21.5, () => (f.tell("salute", null, -1), f.admire(8)));
      me.later(27, () => f.tell("salute", "he's with us."));
      me.later(30, () => f.tell("told", "right. chores."));
      me.later(32, me.end);
    }
  }
  // In perfect formation; all but one.
  function flyover() {
    const y = innerHeight * 0.14;
    geese({ way: "geese", count: 9, fromLeft: true, y, seconds: 11 });
    setTimeout(() => {
      if (!today()) return;
      const late = geese({ way: "geese", count: 1, fromLeft: true, y: y + 46, seconds: 8.5 });
      if (!late) return;
      late.classList.add("straggler");
      const honk = document.createElement("span");
      honk.className = "honk";
      late.append(honk);
      ["honk!", "HONK!", "wait up!", "honk honk!"].forEach((what, i) =>
        setTimeout(() => {
          honk.textContent = what;
          honk.getAnimations().forEach((a) => a.cancel());
          honk.animate([{ opacity: 0, transform: "scale(0.6)" }, { opacity: 1, transform: "none", offset: 0.12 }, { opacity: 1, transform: "none", offset: 0.75 }, { opacity: 0, transform: "translateY(-5px)" }], 1500);
        }, 900 + i * 1800)
      );
    }, 5200);
  }

  // ---- "fall in!" ----

  const VERSES = [
    ["I don't know but I've been told…", "this here grass is mighty old!"],
    ["up at dawn and out the gate…", "breakfast's at a half past eight!"],
  ];
  function march() {
    const f = farm();
    const p = today();
    if (!p || !f || still || f.rancher) return false;
    if (duty) return false;
    const { up, down, fire } = hours(p.year);
    if ([[up, 40, 30], [ELEVEN_AT, 65, 50], [down, 65, 60], [fire.at, 70, 0]].some(([at, before, after]) => p.seconds > at - before && p.seconds < at + after)) return false;
    const gap = 66 * 1.15;
    const start = clamp(innerWidth * 0.43, 130, 760);
    const end = Math.min(innerWidth - 70, start + Math.min(520, innerWidth * 0.34));
    const most = Math.max(1, Math.min(8, Math.floor((start - 34) / gap)));
    if (!free(f).length) return false;
    const me = begin("march");
    if (!f.send(barn().door, { at: start, look: "marching", begun: () => { f.tell("told", "by the left…", 1); me.later(2.6, go); } })) return me.end(), false;
    f.rancherSay("fall in!");
    const join = () => {
      for (const a of free(f).filter((a) => a.grown > 0.8).sort((a, b) => Math.abs(a.x - start) - Math.abs(b.x - start))) {
        if (me.who.length >= most) return;
        const place = Array.from({ length: most }, (_, i) => i).find((i) => !me.who.some((b) => b.job?.place === i));
        if (f.employ(a, { x: start - (place + 1) * gap, plane: 2, face: 1, speed: 270, place, lost: me.drop })) me.who.push(a);
      }
    };
    join();
    me.later(2, join);
    function go() {
      for (const a of [...me.who]) if (a.state !== "posted") me.let(a), me.drop(a);
      if (!me.who.length) return me.end();
      me.who.sort((a, b) => b.x - a.x);
      const line = [...me.who];
      const odd = line.length > 1 ? line[Math.floor(line.length / 2)] : null;
      const began = performance.now();
      const at = (a) => f.rancher.x - (line.indexOf(a) + 1) * gap;
      for (const a of line)
        if (f.steer(a, (a, dt) => {
          if (!f.rancher) return;
          if (a === odd && me.wrong) a.x = Math.min(innerWidth - 40, a.x + 42 * dt);
          else {
            const dx = at(a) - a.x;
            const running = Math.abs(dx) > 12;
            a.x += Math.sign(dx) * Math.min(Math.abs(dx), (running ? 250 : 90) * dt);
            if (running) f.put(a, "hurry", Math.sign(dx));
            else f.put(a, me.halted ? "posted" : "march", me.way);
          }
          a.y = grounds[2](a.x);
        }, me.drop)) a.el.style.setProperty("--steps", `-${((performance.now() - began) % 640).toFixed(0)}ms`);
      me.way = 1;
      const sings = (i, what) => me.who.length && f.say(me.who[i % me.who.length], what);
      const call = (when, [one, two], i) => {
        me.later(when, () => f.rancherSay(one));
        me.later(when + 2.7, () => (sings(i, two), me.who.forEach((a, j) => j !== i % me.who.length && f.say(a, "♪"))));
      };
      f.sendTo(end, { seconds: MARCH, begun: about });
      f.rancherSay("march!");
      call(1.4, VERSES[0], 1);
      call(7, VERSES[1], 2);
      me.later(12.4, () => f.rancherSay("sound off!"));
      me.later(13.4, () => me.who.forEach((a, i) => me.later(i * 0.2, () => f.say(a, `${a.species.says.toUpperCase()}!`))));
    }
    function about() {
      me.halted = true;
      f.tell("told", "about… FACE!");
      me.later(0.9, () => {
        me.halted = false;
        me.wrong = true;
        me.way = -1;
        const odd = me.who[Math.floor(me.who.length / 2)];
        f.sendTo(start, { seconds: 11, begun: dismissed });
        me.later(3.4, () => f.rancherSay("…other way, private."));
        me.later(5.2, () => {
          if (odd && me.who.includes(odd)) f.say(odd, "…oh.");
          me.wrong = false;
        });
        me.later(8, () => f.rancherSay("nobody saw that."));
      });
    }
    function dismissed() {
      me.halted = true;
      f.tell("salute", "dismissed!", 1);
      me.later(1.2, () => {
        for (const a of [...me.who]) me.let(a);
        f.cheer(["yay!", "again!", "sir yes sir!", "is it lunch?"]);
      });
      me.later(3, me.end);
    }
    return true;
  }

  // ---- the flag ----

  // He raises it at sunrise, as on Memorial Day.
  function morning(from) {
    const f = farm();
    if (!f || still || duty || f.rancher) return;
    const { x, field } = pole();
    if (!f.flagDuty(barn().door, { at: x, plane: field, folded: true })) return;
    const me = begin("morning", () => f.dismiss());
    me.later(from, () => (f.haul(8), f.regard(pole().x, 10, 520)));
    me.later(from + 22, me.end);
  }
  // At sunset it comes down, and two of them help him fold it.
  function retreat() {
    const f = farm();
    if (!f || still) return;
    duty?.end();
    const { x, k, field } = pole();
    const cloth = document.createElement("div"); // what they have between them
    cloth.className = "folding";
    cloth.style.zIndex = 2 * pole().field + 3; // over him, like the two who hold it
    cloth.hidden = true;
    layer.append(cloth);
    const me = begin("retreat", () => cloth.remove());
    const near = [0.78, 0.96, 1.15][field];
    const wide = FLAG.w * BIG * k;
    const mouth = 24 * near;
    const mid = clamp(x, wide / 2 + mouth + 34, innerWidth - wide / 2 - mouth - 34);
    me.reach = wide / 2 + mouth;
    const helpers = () => [-1, 1].map((side) => me.who.find((a) => a.side === side));
    const join = () => {
      for (const side of [-1, 1]) {
        if (me.who.some((a) => a.side === side)) continue;
        const a = free(f).filter((a) => a.grown > 0.8).sort((a, b) => Math.abs(a.x - x) + Math.abs(a.plane - field) * 120 - Math.abs(b.x - x) - Math.abs(b.plane - field) * 120)[0];
        if (a && f.employ(a, { x: mid + side * me.reach, plane: field, face: -side, speed: 150, z: 2, lost: gone })) (a.side = side), me.who.push(a);
      }
    };
    const gone = (a) => ((a.side = null), me.drop(a));
    join();
    me.later(3, join);
    me.later(6, join);
    if (!f.send(barn().door, { at: x - 22 * near, plane: field, begun: () => f.tell("honour", null, 1) })) return me.end();
    me.later(14, () => (f.tell("haul", null, 1), f.regard(x, RETREAT_SECONDS, 700)));
    me.later(14 + RETREAT_SECONDS, () => {
      const [left, right] = helpers();
      if (!left || !right || [left, right].some((a) => a.state !== "posted")) return carry(); // he does it himself
      cloth.hidden = false;
      show("flag");
      me.apart = 1;
      f.tell("told", "easy, now. corner to corner.", 1);
      for (const a of [left, right])
        f.steer(a, (a, dt) => {
          const to = mid + a.side * (mouth + (wide / 2) * me.apart);
          const dx = to - a.x;
          a.x += Math.sign(dx) * Math.min(Math.abs(dx), 62 * near * dt);
          a.y = grounds[field](a.x);
          f.put(a, Math.abs(dx) > 1 ? "trudge" : "posted", -a.side);
          if (a.side > 0) hold(left, a);
        }, () => me.end(), 2);
      const tries = [
        ["laundry", "that's laundry.", "it's warm, though."],
        ["boat", "that's a boat.", "it's a GOOD boat."],
        ["folded", "now THAT'S a flag.", null],
      ];
      tries.forEach(([shape, him, them], i) => {
        const t = 2.6 + i * 6;
        me.later(t, () => ((me.apart = 0.2), i && f.tell("told", ["", "once more.", "and… tuck."][i])));
        me.later(t + 1.4, () => show(shape));
        me.later(t + 2, () => f.tell("told", him));
        if (them) me.later(t + 3.3, () => f.say(i ? left : right, them));
        if (them) me.later(t + 4.4, () => (show("flag"), (me.apart = 1)));
      });
      me.later(17.6, () => {
        cloth.hidden = true;
        carry();
      });
    });
    // Between the mouths of the two; never on the ground.
    function hold(left, right) {
      const from = left.x + mouth * 0.86;
      const to = right.x - mouth * 0.86;
      const y = grounds[field](mid) - 23 * near;
      cloth.style.transform = `translate(${n((from + to) / 2)}px, ${n(y)}px)`;
      const flat = cloth.querySelector(".spread");
      if (flat) flat.style.transform = `translate(-50%, 0) scaleX(${clamp((to - from) / wide, 0.05, 1.1).toFixed(3)})`;
    }
    function show(shape) {
      const c = (hex, keep = 0) => light(hex, Math.max(keep, 0.45));
      const [red, white, blue] = [c("#b8283a"), c("#fffaf0"), c("#2b3f7e")];
      const small = {
        // A heap, a paper boat, and what it should be.
        laundry: `<path d="M-15 6 Q-18 -6 -8 -8 Q-4 -15 4 -10 Q14 -12 15 -1 Q19 5 13 8 Q0 11 -15 6 Z" fill="shade(${red})"/><path d="M-12 2 Q-6 -5 2 -1 T14 0 M-13 6 Q-3 2 6 6" fill="none" stroke="${white}" stroke-width="2.6" stroke-linecap="round"/><path d="M-9 -7 Q-3 -14 4 -9 Q3 -3 -4 -3 Z" fill="${blue}"/><circle cx="-2" cy="-8" r="0.9" fill="${white}"/><circle cx="1" cy="-6" r="0.9" fill="${white}"/>`,
        boat: `<path d="M-9 -1 L0 -15 L9 -1 Z" fill="shade(${blue})"/><g fill="${white}"><circle cx="0" cy="-9" r="1"/><circle cx="-3" cy="-4.4" r="1"/><circle cx="3" cy="-4.4" r="1"/></g><path d="M-18 -4 L-9 8 H9 L18 -4 L0 0 Z" fill="shade(${red})"/><path d="M-14.6 0.4 L0 3.4 L14.6 0.4 M-11.4 4.8 L0 6.4 L11.4 4.8" fill="none" stroke="${white}" stroke-width="2"/>`,
        folded: `<path d="M-16 8 H16 L0 -11 Z" fill="shade(${blue})" stroke="${edge(blue)}" stroke-width="0.8" stroke-linejoin="round"/><g fill="${white}"><circle cy="-4.6" r="1.4"/><circle cx="-5" cy="1.4" r="1.4"/><circle cx="5" cy="1.4" r="1.4"/><circle cy="4" r="1.4"/></g>`,
      }[shape];
      cloth.dataset.shape = shape;
      cloth.innerHTML = small
        ? shaded(`<svg class="small" xmlns="${NS}" viewBox="-20 -17 40 28" style="width:${n(40 * near * 1.1)}px">${small}</svg>`)
        : `<svg class="spread" xmlns="${NS}" viewBox="0 0 ${FLAG.w} ${FLAG.h}" preserveAspectRatio="none" style="width:${n(wide)}px; height:${n(FLAG.h * BIG * k * 0.36)}px">${flagCloth(c, 0.15, true)}</svg>`;
    }
    function carry() {
      const r = f.rancher;
      if (!r) return me.end();
      r.el.classList.add("folded");
      f.tell("told", null, 1);
      for (const a of me.who) f.put(a, "posted");
      me.later(0.5, () => me.who.forEach((a) => a.job?.steer && f.steer(a, (a) => void (a.y = grounds[field](a.x)), gone) && f.put(a, "salute", Math.sign(r.x - a.x) || 1)));
      me.later(1.6, () => f.rancherSay("thank you both."));
      me.later(4.4, () => {
        for (const a of me.who) a.side = null;
        me.end();
      });
    }
  }

  // ---- the campfire ----

  const fireX = () => {
    const { x, field } = mail();
    if (field === 2) return clamp(x + 190, 130, innerWidth - 110); // clear of the mailbox
    return clamp(innerWidth * 0.42, 200, innerWidth - 200);
  };
  // The bales and the wood are out from sunset; it burns from dusk, and after
  // that there is a glow left.
  function hearthAt(p) {
    const { down, fire } = hours(p.year);
    if (p.seconds < down + 5) return null;
    const lighting = duty?.name === "camp" && !duty.lit;
    return p.seconds >= fire.over || (duty?.name === "camp" && duty.out) ? "embers" : p.seconds >= fire.at && !lighting ? "lit" : "set";
  }
  function tend(p) {
    const how = p && (farm() ? hearthAt(p) : null);
    if (!how) return void (fire?.el.remove(), (fire = null));
    fire ??= { el: layer.appendChild(Object.assign(document.createElement("div"), { className: "camp" })), looks: "" };
    const looks = `${how} ${light("#8a8a8a", 0.3)}`;
    if (looks !== fire.looks) {
      fire.looks = looks;
      fire.el.dataset.fire = how;
      fire.el.innerHTML = `<div class="firelight"></div>${hearth(light, how)}`;
    }
    const x = fireX();
    fire.el.style.transform = `translate(${n(x - 130)}px, ${n(grounds[2](x) - 77)}px)`;
  }

  // The two of them, and everybody else, from dusk to ten. live: it begins now;
  // else they have been there for a while.
  function camp(live) {
    const f = farm();
    const x = fireX();
    const parked = clamp(x + 330, 0, innerWidth - 60);
    const truck = document.createElement("div");
    truck.className = "pickup";
    const friend = document.createElement("div");
    friend.className = "animal rancher buddy";
    friend.innerHTML = drawRancher({ swap: FRIEND });
    const bubble = document.createElement("span");
    bubble.className = "says";
    friend.append(bubble);
    friend.hidden = true;
    const K = 1.12 * 1.15;
    const b = { x: parked, state: "", dir: -1 };
    const me = begin("camp", () => {
      truck.remove();
      friend.remove();
      cancelAnimationFrame(frame);
    });
    me.lit = !live;
    const place = () => {
      friend.style.setProperty("--scale", K.toFixed(3));
      friend.style.transform = `translate(${n(b.x - 24 * K)}px, ${n(grounds[2](b.x) - 64 * K)}px)`;
    };
    const does = (state, words, dir) => {
      if (dir) friend.dataset.dir = (b.dir = dir) > 0 ? "right" : "left";
      if (state) friend.dataset.state = b.state = state;
      if (!words) return;
      bubble.textContent = words;
      bubble.classList.toggle("slow", words.length > 24);
      bubble.classList.remove("show");
      void bubble.offsetWidth;
      bubble.classList.add("show");
    };
    me.friend = b;
    b.says = () => bubble.textContent;
    let frame = 0;
    let before = performance.now();
    (function run(at) {
      const dt = clamp((at - before) / 1000, 0, 0.05);
      before = at;
      if (b.to !== undefined) {
        const dx = b.to - b.x;
        b.x += Math.sign(dx) * Math.min(Math.abs(dx), 88 * dt);
        if (Math.abs(b.to - b.x) < 0.5) {
          const { there } = b;
          b.to = b.there = undefined;
          there?.();
        }
      }
      place();
      frame = requestAnimationFrame(run);
    })(before);
    const goes = (to, there) => (does("stroll", null, Math.sign(to - b.x) || 1), Object.assign(b, { to, there }));
    const paint = (driving) => (truck.innerHTML = pickup((hex, keep = 0) => light(hex, Math.max(keep, 0.3)), driving));
    const parkedAt = (x) => `translate(${n(x - 82)}px, ${n(grounds[2](Math.min(x, innerWidth)) - 72)}px)`;
    layer.append(truck, friend);
    paint(live);
    truck.style.transform = parkedAt(live ? innerWidth + 180 : parked);
    const drive = (from, to, seconds) => {
      truck.classList.add("driving");
      const steps = Array.from({ length: 13 }, (_, i) => ({ transform: parkedAt(from + (to - from) * (i / 12)) }));
      truck.style.transform = parkedAt(to);
      return truck.animate(steps, { duration: seconds * 1000, easing: to < from ? "ease-out" : "ease-in" }).finished.then(() => truck.classList.remove("driving"), () => {});
    };

    // Round the fire, but not where the two of them or the truck are.
    const spots = [[1, -44], [1, 44], [2, -152], [1, -112], [1, 112], [2, 150], [2, -216], [1, -180], [1, 180], [2, 214], [1, -248], [1, 248], [0, -40], [0, 40], [0, -100], [0, 100]]
      .map(([plane, dx]) => ({ plane, x: x + dx }))
      .filter((s) => s.x > 34 && s.x < innerWidth - 34 && (s.plane < 2 || s.x < parked - 96));
    const nodded = () => Math.floor(((today()?.seconds ?? 0) - hours(was).fire.at - 80) / DOZE); // how many are asleep by now
    const heed = () => {
      if (!me.open) return;
      for (const a of free(f)) {
        const spot = spots.find((s) => !me.who.some((b) => b.job?.spot === s));
        if (spot && f.employ(a, { ...spot, spot, face: Math.sign(x - spot.x) || 1, speed: 120, lost: me.drop })) me.who.push(a);
      }
      me.who.forEach((a, i) => ["posted", "nap"].includes(a.state) && f.put(a, i < nodded() ? "nap" : "posted"));
    };
    const listeners = () => me.who.filter((a) => a.state === "posted");
    const gather = () => ((me.open = true), heed());
    const heeding = setInterval(() => {
      if (duty !== me) return clearInterval(heeding);
      heed();
      // He was called away somehow, or his time ran out.
      if (me.seated && !me.out && !f.rancher) sit(true);
      if (me.seated && !me.out && (today()?.seconds ?? 0) >= hours(was).fire.over) goodnight();
    }, 1500);
    const sit = (at) => f.send(barn().door, { at: x - SEAT, now: at, begun: () => f.tell("sit", null, 1) });
    const says = { r: (t) => f.tell("sit", t, 1), b: (t) => does("sit", t, -1), a: (t) => { const a = pick(listeners()); if (a) f.say(a, t); } };

    // One story after another, in another order each year.
    let told = was % STORIES.length;
    let hushed = 0;
    function story() {
      if (me.out) return;
      const asleep = me.who.length > 0 && me.who.every((a) => a.state === "nap"); // not on their way over
      const lines = asleep ? WHISPERS[hushed++ % WHISPERS.length] : wet() && !me.rained ? ((me.rained = true), [["r", "it's raining."], ["b", "you call this rain?"]]) : STORIES[told++ % STORIES.length];
      let t = 0;
      for (const [who, what] of lines) {
        me.later(t, () => !me.out && says[who](what));
        t += who === "a" ? 2 : 3.3;
      }
      me.later(t + (asleep ? rand(14, 22) : rand(3, 5)), story);
    }
    const settle = (at) => {
      me.seated = true;
      gather();
      me.later(at, story);
    };

    if (!live) {
      friend.hidden = false;
      b.x = x + SEAT;
      does("sit", null, -1);
      sit(true);
      settle(2.5);
    } else {
      if (!f.send(barn().door, { at: x - SEAT + 34, begun: () => f.tell("crouch", null, 1) })) return me.end();
      me.later(13.4, () => {
        me.lit = true;
        f.tell("told", "there we go.", 1);
      });
      me.later(15, () => drive(innerWidth + 180, parked, 4.6).then(arrives));
      me.later(16.4, () => call(innerWidth - 90, grounds[2](innerWidth - 90) - 92, "honk honk!"));
      me.later(17.4, () => f.tell("told", "is that…?", 1));
    }
    function arrives() {
      if (duty !== me) return;
      paint(false);
      b.x = parked - 34;
      friend.hidden = false;
      goes(x + SEAT + 4, () => {
        does("salute", "you got old.", -1);
        f.tell("salute", null, 1);
        me.later(2.4, () => f.tell("salute", "you got here first."));
        me.later(5, () => {
          does("sit");
          b.x = x + SEAT;
          f.sendTo(x - SEAT, { seconds: 0.9, begun: () => f.tell("sit", "pull up a bale, everybody!", 1) });
          settle(4);
        });
      });
    }
    function goodnight() {
      me.out = true;
      does("salute", "same time next year?", -1);
      f.tell("salute", null, 1);
      me.later(3, () => f.tell("salute", "wouldn't miss it."));
      me.later(6, () => goes(parked - 34, () => {
        friend.hidden = true;
        paint(true);
        call(parked, grounds[2](parked) - 92, "honk!");
        drive(parked, innerWidth + 200, 4);
      }));
      me.later(9, () => f.sendIn());
      me.later(16, () => {
        for (const a of [...me.who]) me.let(a, "nap", rand(20, 60));
        me.end();
      });
    }
    return me;
  }

  // Words that belong to no animal.
  function call(x, y, what) {
    const box = document.createElement("div");
    box.className = "calls";
    const says = document.createElement("span");
    says.className = "says show slow";
    says.textContent = what;
    box.append(says);
    layer.append(box);
    says.style.left = `${n(clamp(x, 50, innerWidth - 50))}px`;
    says.style.top = `${n(y)}px`;
    setTimeout(() => box.remove(), 3000);
  }

  // ---- letters ----

  const drawnAs = (what) => document.querySelector(`#scene [data-mail="${what}"]`)?.getBoundingClientRect();
  function posted() {
    kept.posted++;
    keep();
    redraw();
  }
  // The nearest that is free takes one over.
  function post() {
    const f = farm();
    if (!f) return;
    if (still) return posted();
    const { x, k, field } = mail();
    const near = [0.78, 0.96, 1.15][field];
    const far = (a) => Math.abs(a.x - x) + Math.abs((a.perch ? 2 : a.plane) - field) * 170;
    const side = x > 70 ? -1 : 1;
    if (errands >= 3) return;
    const back = (a) => (errands--, a.el.classList.remove("with-letter"));
    for (const a of free(f).filter((a) => a.grown > 0.8).sort((a, b) => far(a) - far(b))) {
      const job = {
        x: clamp(x + side * (16 * k + 27 * near), 20, innerWidth - 20), plane: field, face: -side, speed: 130, lost: back,
        there: () => {
          if (job.done) return;
          job.done = true;
          f.pose(a, "posting", 0.9, () => {
            back(a);
            posted();
            f.release(a);
            f.say(a, pick(["posted!", "don't tell him.", "first class!", "he'll love it."]));
          });
        },
      };
      if (!f.employ(a, job)) continue;
      errands++;
      a.el.classList.add("with-letter");
      return;
    }
  }
  function read() {
    const p = today();
    const many = Math.min(LETTERS.length, letters(p));
    if (!many) return;
    const letter = LETTERS[(((p.year * 5) % LETTERS.length) + (kept.read % many)) % LETTERS.length];
    const nth = (kept.read % many) + 1;
    kept.read++;
    keep();
    if (!open) layer.append((open = Object.assign(document.createElement("div"), { className: "letter" })));
    open.dataset.letter = letter.key;
    open.setAttribute("role", "status");
    open.title = "Next letter";
    open.innerHTML = `<div class="paper${letter.eaten ? " eaten" : ""}"><svg xmlns="${NS}" viewBox="0 0 220 150">${letter.art}</svg><span class="from">from ${letter.from}</span></div><span class="count">${nth} of ${many}</span>`;
    const { x, y, k } = mail();
    const [w, h] = [264, 214];
    open.style.left = `${n(clamp(x + 30 * k - w / 2, 12, innerWidth - w - 12))}px`;
    open.style.top = `${n(clamp(y - 62 * k - h, 12, innerHeight - h - 12))}px`;
    open.classList.remove("unfolding");
    void open.offsetWidth;
    open.classList.add("unfolding");
  }
  const close = () => (open?.remove(), (open = null));
  document.addEventListener("click", (e) => {
    if (e.target.closest(".letter")) return read();
    if (open) close();
    if (!today() || e.target.closest("#bar, #panel, #weather, .card, footer, .animal, button, a, input")) return;
    const on = (b, by) => b?.width && e.clientX > b.x - by && e.clientX < b.right + by && e.clientY > b.y - by && e.clientY < b.bottom + by;
    if (on(drawnAs("box"), 2)) post();
    else if (on(drawnAs("pile"), 4)) read();
  });
  document.addEventListener("keydown", (e) => e.key === "Escape" && close());

  // ---- the day ----

  function tick() {
    const p = today();
    const f = farm();
    layer.classList.toggle("veterans-time", !!p);
    if ((p?.year ?? null) !== was) {
      duty?.end();
      close();
      was = p?.year ?? null;
      last = null;
      errands = 0;
      drawn = "";
      if (p) recall(p.year);
      redraw();
    }
    tend(p);
    layer.classList.toggle("decorated", !!p && (!!duty?.pinned || (duty?.name !== "inspection" && p.seconds > ELEVEN_AT + 60)));
    pose(p);
    if (!p || !barn()) return;
    const { up, down, fire } = hours(p.year);
    const at = flag(p);
    const spot = pole();
    const looks = `${at ? (at.lasts ? `${at.from}-${at.to}` : at.height) : "in"} ${letters(p)} ${n(spot.x)} ${n(spot.y)} ${spot.k.toFixed(2)} ${spot.way}`;
    if (looks !== drawn) {
      drawn = looks;
      redraw();
    }
    if (still) return;
    if (document.hidden || !f) return void (last = null);
    const from = last;
    last = p.seconds;
    if (from === null || last < from || last - from > 3) return;
    const passes = (moment) => moment > from && moment <= last;
    if (passes(up - 12)) morning(12);
    if (passes(ELEVEN_AT - 19)) inspection();
    if (passes(down - 14)) retreat();
    if (passes(fire.at - 12)) duty?.end(), camp(true);
    else if (!duty && !f.rancher && p.seconds > fire.at + 5 && p.seconds < fire.over - 20) camp(false);
  }
  // With nothing to move he is there all the same, by the flag while it is up.
  function pose(p) {
    if (!still) return;
    const on = p && farm() && barn() && flag(p);
    if (!on) return void (posed?.remove(), (posed = null));
    if (!posed) {
      posed = document.createElement("div");
      posed.className = "animal rancher posed";
      posed.dataset.dir = "right";
      posed.dataset.state = "salute";
      posed.innerHTML = drawRancher();
      layer.append(posed);
    }
    const { x, field } = pole();
    const K = 1.12 * [0.78, 0.96, 1.15][field];
    const at = x - 24 * K;
    posed.style.zIndex = 2 * field + 2;
    posed.style.setProperty("--scale", K.toFixed(3));
    posed.style.transform = `translate(${n(at - 24 * K)}px, ${n(grounds[field](at) - 64 * K)}px)`;
  }
  queueMicrotask(tick); // once the page has what this returns, to draw from
  setInterval(tick, 200);

  return {
    get now() {
      return today();
    },
    // For the scene: { flag, letters }, or null on any other day.
    get state() {
      const p = today();
      return p && { flag: flag(p), letters: letters(p) };
    },
    // Seconds into the inspection, the lowering of the flag and the campfire;
    // below 0 before it.
    get into() {
      const p = today();
      return p && { eleven: p.seconds - ELEVEN_AT, retreat: p.seconds - hours(p.year).down, fire: p.seconds - hours(p.year).fire.at };
    },
    get duty() {
      return duty;
    },
    // No other birds go over around eleven.
    get skyTaken() {
      const p = today();
      return !!p && p.seconds > ELEVEN_AT - 40 && p.seconds < ELEVEN_AT + 80;
    },
    get reading() {
      return open?.dataset.letter ?? null;
    },
    // Double-clicking the barn. By the fire he stays where he is.
    call() {
      if (duty?.name === "camp" && duty.seated && !duty.out) return farm()?.tell("sit", "barn's fine. sit down.", 1) ?? false;
      return march();
    },
  };
}
