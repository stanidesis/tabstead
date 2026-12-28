// Father's Day on the farm (docs/holidays.md).
//
// The bulls are dads for the day (setDads() in animals.js puts them in socks
// and sandals, and the rest in neckties). Click one for a joke. Click
// something on the farm and one of them comes and fixes it, though it wasn't
// broken: it stays that way for the day. At 6:20 pm on June 20th (the time
// that reads like the date) there is a cookout. Double-click the barn and the
// rancher mows the lawn.
//
// It is about the bulls. Nothing is addressed to whoever is looking at it, and
// they have no young here (that was Mother's Day).

import { cookoutAt, fathersDay } from "../lib/holidays.js";
import { CORN } from "./animals.js";
import { shaded } from "./shade.js";

const NS = "http://www.w3.org/2000/svg";
const n = (v) => v.toFixed(1);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const rand = (a, b) => a + Math.random() * (b - a);

// ---- jokes -----------------------------------------------------------------------

export const JOKES = [
  ["why did the scarecrow get a raise?", "he was outstanding in his field."],
  ["what do you call a sleeping bull?", "a bulldozer."],
  ["why do cows wear bells?", "because their horns don't work."],
  ["how does the rancher mend his overalls?", "with cabbage patches."],
  ["what do you get from a pampered cow?", "spoiled milk."],
  ["where do cows go on a Friday night?", "to the moo-vies."],
  ["why did the horse cross the road?", "it was the chicken's day off."],
  ["what do you call a horse that lives next door?", "a neigh-bor."],
  ["how do you count a herd of cows?", "with a cow-culator."],
  ["what do you call a dog that does magic tricks?", "a labracadabrador."],
  ["I used to hate facial hair…", "but then it grew on me."],
  ["what did the baby corn ask the mama corn?", "where's pop corn?"],
  ["why should you never tell a secret in a cornfield?", "too many ears."],
  ["what do you call a sheep covered in chocolate?", "a candy baa."],
  ["what time is it when a bull sits on your fence?", "time to get a new fence."],
  ["how do you fix a broken tomato?", "with tomato paste."],
  ["why does nobody talk to the pig at parties?", "he's a boar."],
  ["what has four wheels and flies?", "a garbage truck."],
  ["when does the duck get up?", "at the quack of dawn."],
  ["I'd tell you the one about the barn roof…", "but it'd go over your head."],
  ["did you hear about the restaurant on the moon?", "great food, no atmosphere."],
  ["why did the rancher ride his horse to town?", "it was too heavy to carry."],
];
const GROANS = ["ugh", "nooo", "oh no", "why", "*groan*", "every time", "that's terrible"];

// ---- repairs ---------------------------------------------------------------------
// What a bull can fix, and what it looks like after. Drawn by the scene inside
// mendable(), which is what a click is matched against. c: a colour in this light.

export const MENDABLE = ["door", "silo", "fence", "bale", "bale2", "scarecrow", "tree"];
export const mendable = (key, svg, more = "") => `<g data-fix="${key}"${more}>${svg}</g>`;

// Far too much of it. Its middle at x, y.
function tape(x, y, long, turn, c, wide = 9) {
  const h = long / 2;
  return `<g transform="translate(${n(x)} ${n(y)}) rotate(${turn})"><path d="M${n(-h)} ${-wide / 2} L${n(h)} ${-wide / 2} l-2 ${wide * 0.25} l2 ${wide * 0.25} l-2 ${wide * 0.25} l2 ${wide * 0.25} L${n(-h)} ${wide / 2} l2 ${-wide * 0.25} l-2 ${-wide * 0.25} l2 ${-wide * 0.25} z" fill="shade(${c("#b4b8c4", 0.15)})" stroke="${c("#7f8494")}" stroke-width="0.8"/><path d="M${n(-h + 3)} ${n(-wide * 0.18)} H${n(h - 3)}" stroke="${c("#eceef4", 0.2)}" stroke-width="${n(wide * 0.15)}" opacity="0.8"/></g>`;
}
// A plank nailed across, from one end to the other.
function plank(x1, y1, x2, y2, c, wide = 9) {
  const long = Math.hypot(x2 - x1, y2 - y1);
  const turn = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  const nail = (x) => `<circle cx="${n(x)}" cy="${n(-wide * 0.16)}" r="${n(wide * 0.15)}" fill="${c("#4a4456")}"/><circle cx="${n(x + 0.6)}" cy="${n(wide * 0.24)}" r="${n(wide * 0.13)}" fill="${c("#4a4456")}"/>`;
  return `<g transform="translate(${n(x1)} ${n(y1)}) rotate(${n(turn)})"><path d="M0 ${-wide / 2} L${n(long)} ${n(-wide / 2 + 0.8)} l-1.4 ${wide * 0.5} l1 ${wide * 0.42} L1 ${wide / 2} z" fill="shade(${c("#dcae6c", 0.1)})" stroke="${c("#8a5f2c")}" stroke-width="0.9"/><path d="M${n(long * 0.2)} ${n(wide * 0.1)} H${n(long * 0.75)}" stroke="${c("#b98544")}" stroke-width="0.9"/>${nail(wide * 0.6)}${nail(long - wide * 0.7)}</g>`;
}

// The barn's door, in the barn's units: it is 44 by 64 with its corner at 38, 84.
export function mendedDoor(door, c) {
  return `<rect x="38" y="84" width="44" height="64" fill="${c("#4a1c22")}"/>
    <g transform="rotate(8 82 84)"><rect x="38" y="84" width="44" height="64" fill="${c("#c23a24")}"/>${door}</g>
    ${plank(28, 97, 91, 111, c, 10)}${plank(31, 131, 85, 122, c, 9)}${tape(80, 88, 24, 38, c)}${tape(45, 100, 22, -30, c)}${tape(56, 141, 30, 6, c)}`;
}
// The silo, in its own units: 46 wide, from y = 13 (its cap) to 148.
export function mendedSilo(silo, c) {
  return `<g transform="rotate(5 23 148)">${silo}${tape(23, 58, 56, -7, c, 12)}${tape(23, 66, 56, 6, c, 12)}${tape(24, 88, 54, -3, c, 11)}${tape(16, 40, 30, 32, c, 9)}</g>
    ${plank(66, 148, 44, 82, c, 9)}${plank(2, 118, 52, 126, c, 9)}`;
}
// A bale, in the bale's units: from -60 to 56 across, 84 high.
export function mendedBale(bale, c) {
  return `<g transform="rotate(-9 26 0)">${bale}<g fill="none" stroke-linecap="butt"><path d="M-33 -85 q9 42 0 86 M8 -85 q10 42 1 86" stroke="${c("#7f8494")}" stroke-width="12.6"/><path d="M-33 -84.2 q9 42 0 84.4 M8 -84.2 q10 42 1 84.4" stroke="${c("#b4b8c4", 0.15)}" stroke-width="10.6"/></g>${tape(-14, -50, 78, 24, c, 12)}${tape(-10, -40, 74, -21, c, 12)}</g>
    <g fill="shade(${c("#b5533a")})" stroke="${c("#7a3222")}" stroke-width="1"><rect x="-68" y="-9" width="26" height="9" rx="1"/><rect x="-63" y="-18" width="24" height="9" rx="1"/></g>${plank(54, 2, 42, -62, c, 11)}`;
}
// The scarecrow, in its own units: its head at 0, -82, its arms at -56. The
// hat stays where it is: the crow sits on it.
export function mendedScarecrow(crow, c) {
  return `${crow}${plank(-52, -44, 47, -66, c, 8.5)}${tape(0, -56, 32, 30, c, 8)}${tape(0, -55, 32, -34, c, 8)}${tape(0, -26, 34, 4, c, 8)}${tape(0, -67, 19, 12, c, 5.5)}${tape(1, -8, 16, -8, c, 7)}${tape(1, -12, 16, 10, c, 7)}`;
}
// The apple tree, in its own units: its foot at 0, 0 and the crown above -46.
export function mendedTree(tree, c) {
  return `${tree}${tape(4, -14, 26, -12, c, 8)}${tape(4, -21, 26, 9, c, 8)}${tape(4, -29, 25, -5, c, 8)}${plank(-40, 2, -17, -62, c, 7.5)}${plank(46, 2, 32, -66, c, 7.5)}${tape(-20, -92, 22, 24, c, 6)}${tape(12, -108, 22, -18, c, 6)}${tape(26, -76, 22, 12, c, 6)}`;
}
// The post that was fixed and those either side of it, on the page: xs, y(x)
// (the ground there); u: how big. In place of the post in the middle.
export function mendedFence({ xs: [a, b, d], y, u, c }) {
  const [ya, yb, yd] = [a, b, d].map(y);
  const at = (x, up, base) => [x, base - up * u];
  return `<g transform="rotate(17 ${n(b)} ${n(yb + 6 * u)})"><rect x="${n(b - 4.5 * u)}" y="${n(yb - 31 * u)}" width="${n(9 * u)}" height="${n(37 * u)}" rx="${n(3.5 * u)}" fill="shade(${c("#fff6cf")})"/></g>
    ${plank(...at(a - 9 * u, 26, ya), ...at(d + 8 * u, 7, yd), c, 8 * u)}${plank(...at(a + 4 * u, 3, ya), ...at(b + 15 * u, 33, yb), c, 7 * u)}
    ${tape(...at(b + 3 * u, 16, yb), 24 * u, -20, c, 7 * u)}${tape(...at(b + 3 * u, 9, yb), 24 * u, 14, c, 7 * u)}${tape(...at(a, 19, ya), 18 * u, 32, c, 6 * u)}${tape(...at(d, 12, yd), 18 * u, -26, c, 6 * u)}`;
}

// ---- the lawn --------------------------------------------------------------------

export const ROWS = 4;
const TOP = 0.05; // how far down the field the first row begins, and the last ends
const LOW = 0.8;
// lawn: { from, to (x), y(x, f): f of the way down the field }.
const rowAt = (row) => TOP + ((LOW - TOP) * row) / ROWS;
function rowPath(lawn, row, x1, x2) {
  const [a, b] = [Math.min(x1, x2), Math.max(x1, x2)];
  const steps = Math.max(1, Math.ceil((b - a) / 24));
  const xs = Array.from({ length: steps + 1 }, (_, i) => a + ((b - a) * i) / steps);
  const edge = (f) => xs.map((x) => `${n(x)} ${n(lawn.y(x, f))}`);
  return `M${edge(rowAt(row)).join(" L")} L${edge(rowAt(row + 1)).reverse().join(" L")} Z`;
}
const rowLook = (row) => (row % 2 ? `fill="#12401c" fill-opacity="0.24"` : `fill="#efffb4" fill-opacity="0.3"`);
// So many rows, mown, and the hoofprints across them.
export function mown(lawn, { rows, prints }, u) {
  if (!rows) return "";
  let marks = "";
  if (prints) {
    const step = 15 * u;
    for (let x = lawn.from + 6, i = 0; x < lawn.to - 4; x += step, i++) {
      const f = 0.4 + 0.17 * Math.sin((x - lawn.from) / (70 * u)) + (i % 2 ? 0.05 : -0.05);
      marks += `<ellipse cx="${n(x)}" cy="${n(lawn.y(x, f))}" rx="${n(3.4 * u)}" ry="${n(2.1 * u)}"/>`;
    }
  }
  return `<g class="mown">${Array.from({ length: rows }, (_, i) => `<path d="${rowPath(lawn, i, lawn.from, lawn.to)}" ${rowLook(i)}/>`).join("")}${marks ? `<g class="hoofprints" fill="#2c5a22" fill-opacity="0.75">${marks}</g>` : ""}</g>`;
}

// ---- the grill -------------------------------------------------------------------

// Its foot at 0, 0. What shows goes by its data-stage, see newtab.css.
const COBS = [[-12, -1], [0, 1], [12, 0]].map(([x, turn]) => `<g transform="translate(${x} -43) rotate(${74 + turn * 9}) scale(0.62)">${CORN}</g>`).join("");
const PUFFS = [[-8, 0], [7, 1.1], [0, 2.2]].map(([x, late]) => `<circle class="puffing" style="animation-delay:-${late}s" cx="${x}" cy="-50" r="6"/>`).join("");
const CLOUD = [[-50, -62, 27], [-62, -84, 20], [0, -66, 30], [-30, -58, 22], [28, -62, 24], [-14, -90, 25], [18, -94, 24], [-40, -82, 17], [42, -84, 18], [2, -116, 20]].map(([x, y, r], i) => `<circle style="--late:${(i % 4) * 0.05}s" cx="${x}" cy="${y}" r="${r}"/>`).join("");
const GRILL = shaded(`<g class="umbrella" transform="translate(9 0)"><path d="M-30 0 V-150" stroke="#8a5433" stroke-width="3.4" stroke-linecap="round"/><path d="M-104 -124 Q-88 -164 -30 -168 Q28 -164 44 -124 q-9 -8 -18.5 0 q-9 -8 -18.5 0 q-9 -8 -18.5 0 q-9 -8 -18.5 0 q-9 -8 -18.5 0 q-9 -8 -18.5 0 q-9 -8 -18.5 0 q-9 -8 -18.5 0 z" fill="shade(#e2522f)"/><path d="M-67 -124 Q-60 -156 -30 -168 Q0 -156 7 -124 q-9 -8 -18.5 0 q-9 -8 -18.5 0 q-9 -8 -18.5 0 q-9 -8 -18.5 0 z" fill="shade(#fff4e2)"/></g>
  <g class="fire"><path d="M-22 -40 q-8 -30 6 -48 q-2 18 8 22 q-4 -34 12 -58 q0 26 12 36 q8 -8 6 -22 q14 26 2 70 z" fill="#ff7a24"/><path d="M-13 -40 q-5 -20 4 -32 q1 12 7 14 q-1 -20 7 -34 q3 20 9 24 q6 12 0 28 z" fill="#ffd64a"/></g>
  <path d="M-15 -24 L-22 0 M15 -24 L22 0 M0 -20 V-2" stroke="#5a5466" stroke-width="3.4" stroke-linecap="round"/><path d="M-19 -9 H19" stroke="#5a5466" stroke-width="2.4"/><circle cx="-22" cy="-2.6" r="4.4" fill="#2e2433"/><circle cx="-22" cy="-2.6" r="1.6" fill="#b9b2c6"/>
  <path d="M-25 -40 q1 21 25 22 q24 -1 25 -22 z" fill="shade(#c8321f)" stroke="#7d1a10" stroke-width="1"/><path d="M-19 -36 q3 10 12 13" fill="none" stroke="#ff9a80" stroke-width="2.4" stroke-linecap="round" opacity="0.8"/>
  <g class="open"><ellipse cx="0" cy="-41" rx="25" ry="5.4" fill="#2a1f2c"/><ellipse cx="0" cy="-41" rx="20" ry="3.6" fill="#ff7a24" opacity="0.75"/><path d="M-23 -41 H23 M-18 -43.6 H18 M-18 -38.4 H18" stroke="#8b8699" stroke-width="1"/>${COBS}</g>
  <g class="lid"><path d="M-26 -41 q1 -23 26 -24 q25 1 26 24 q-26 5 -52 0 z" fill="shade(#d93a24)" stroke="#7d1a10" stroke-width="1"/><path d="M-19 -47 q3 -9 11 -12" fill="none" stroke="#ff9a80" stroke-width="2.6" stroke-linecap="round" opacity="0.8"/><path d="M-6 -65 v-4 h12 v4" fill="none" stroke="#2e2433" stroke-width="3" stroke-linejoin="round"/></g>
  <g class="cover"><path d="M-27 -21 L-28.5 -43 Q-26 -62 -9 -66 q1 -5 9 -5 q8 0 9 5 Q26 -62 28.5 -43 L27 -21 q-4.5 4 -9 0 q-4.5 4 -9 0 q-4.5 4 -9 0 q-4.5 4 -9 0 q-4.5 4 -9 0 q-4.5 4 -9 0 z" fill="shade(#4a4456)" stroke="#2a2433" stroke-width="1"/><path d="M-28.4 -42 Q0 -34 28.4 -42" fill="none" stroke="#2a2433" stroke-width="1.6"/><path d="M-20 -52 q4 -6 10 -8" fill="none" stroke="#8b8699" stroke-width="2.2" stroke-linecap="round"/><path d="M0 -23.6 q-6.4 -1 -6 -6.6 q0.4 -2.4 2.4 -4 q0 2 1.4 2.6 q-0.6 -3.4 2.4 -5.4 q0.2 3 2.6 4.6 q3 2 2.4 5 q-0.6 3.6 -5.2 3.8 z" fill="#ff9a3c"/></g>
  <g class="smoke" fill="#f3f0f4">${PUFFS}</g><g class="billows" fill="#efe9ee">${CLOUD}</g>`);

const LEAD = 26; // seconds before it flares up that they are called together

// One cookout, from the calling together to the last corn. grill: its element.
// at: { x, y, k }. done(): it is over, or was called off.
function cookout({ layer, farm, grill, at: { x, k }, nearest, done }) {
  const bulls = farm.animals.filter((a) => a.kind === "bull" && a.grown > 0.8 && !["held", "fall"].includes(a.state)).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x));
  const places = [[52, nearest, -1], [-92, nearest, 1], [-20, nearest - 1, 1], [36, nearest - 1, -1]].filter(([, plane]) => plane >= 0);
  let stage = "call";
  let since = 0;
  let t = 0;
  let last = performance.now();
  let over = false;
  const beats = new Set(); // what has been said and done
  const served = new Set();
  let nextServing = 0;

  // What each of them does where he stands, now and whenever he gets there.
  const stance = (a) => {
    if (a !== chef) return farm.pose(a, stage === "call" ? "folded" : "nodding");
    farm.pose(a, ["flare", "smoke"].includes(stage) ? "singed" : stage === "call" ? "folded" : "tongs");
  };
  const lost = (a) => (a === chef ? end() : crew.splice(crew.indexOf(a), 1));
  const crew = [];
  const chef = bulls[0] ?? null;
  const call = (a, dx, plane, face) => {
    const job = { x: Math.max(30, x + dx * k), plane, face, speed: 125, there: stance, lost };
    if (!farm.employ(a, job)) return false;
    crew.push(a);
    return true;
  };
  function end() {
    if (over) return;
    over = true;
    grill.dataset.stage = "after";
    if (farm.gathering?.line) farm.disperse();
    for (const a of crew) {
      farm.release(a);
      a.el.classList.remove("chef", "with-tongs");
    }
    done();
  }
  if (!chef || !call(chef, -44, nearest, 1)) {
    done();
    return null;
  }
  chef.el.classList.add("chef");
  // The others, as they come: some may still be dropping in.
  function join() {
    const a = places.length && farm.animals.find((b) => b.kind === "bull" && b.grown > 0.8 && !b.job);
    if (a && call(a, ...places[0])) places.shift();
  }

  const to = (next) => {
    stage = next;
    since = t;
    grill.dataset.stage = next === "call" ? "covered" : next;
    for (const a of crew) if (a.job && ["folded", "nodding", "tongs", "singed", "serve"].includes(a.state)) stance(a);
  };
  const here = (a) => a?.job && ["folded", "nodding", "tongs", "singed", "serve"].includes(a.state);
  const once = (key, when, what) => when && !beats.has(key) && (beats.add(key), what());
  const other = (i = 0) => crew.filter((a) => a !== chef && here(a))[i];
  const says = (a, words) => here(a) && farm.say(a, words);

  function toss(a) {
    const el = document.createElementNS(NS, "svg");
    el.setAttribute("class", "tossed");
    el.setAttribute("viewBox", "-16 -8 32 16");
    el.innerHTML = CORN;
    layer.append(el);
    const [x0, y0] = [x, grill.at.y - 48 * k];
    const [x1, y1] = [a.x - 18 * a.scale, a.y - 30 * a.scale];
    const mid = Math.min(y0, y1) - 60 - Math.abs(x1 - x0) * 0.12;
    const frames = Array.from({ length: 13 }, (_, i) => {
      const f = i / 12;
      const y = (1 - f) ** 2 * y0 + 2 * f * (1 - f) * (mid * 2 - (y0 + y1) / 2) + f * f * y1;
      return { transform: `translate(${n(x0 + (x1 - x0) * f)}px, ${n(y)}px) rotate(${n(f * 700)}deg)` };
    });
    el.animate(frames, { duration: 520 + Math.abs(x1 - x0) * 0.35, fill: "forwards" }).onfinish = () => {
      el.remove();
      if (!over && farm.animals.includes(a)) farm.feast(a, 7);
    };
  }

  function frame(now) {
    if (over) return;
    const dt = Math.min(0.05, (now - last) / 1000); // a hidden page stops where it is
    last = now;
    t += dt;
    const s = t - since;
    if (["call", "lit"].includes(stage)) join();
    if (stage === "call") {
      if ((s > 5 && here(chef)) || s > 15) to("lit");
    } else if (stage === "lit") {
      once("hungry", s > 0.4, () => says(chef, "who's hungry?"));
      // You have to.
      for (const [i, when] of [2.6, 3.1].entries()) once(`click${i}`, s > when, () => {
        chef.el.classList.remove("clicking");
        void chef.el.offsetWidth;
        chef.el.classList.add("clicking");
        says(chef, i ? "click click" : "click");
      });
      const left = LEAD - t; // until it flares up
      once("hand", s > 4 && left < 8.4, () => says(other(), "need a hand?"));
      once("nope", s > 4 && left < 6.6, () => says(chef, "nope. got it."));
      once("yep", s > 4 && left < 4.4, () => says(other(1) || other(), "mm-hm."));
      once("little", s > 4 && left < 2.4, () => says(chef, "just needs a little…"));
      if (s > 4 && left <= 0) {
        to("flare");
        farm.startle(0.85);
      }
    } else if (stage === "flare") {
      if (s > 1.3) to("smoke");
    } else if (stage === "smoke") {
      once("brows", s > 0.5, () => chef.el.classList.add("browless"));
      once("fine", s > 2.7, () => says(chef, "…it's fine."));
      once("happens", s > 4.4, () => says(other(), "that'll happen."));
      if (s > 6) {
        to("serving");
        farm.queueUp(x + 118 * k);
        says(chef, "corn's up!");
      }
    } else if (stage === "serving") {
      const line = (farm.gathering?.line ? farm.gathering.slots : []).map((slot) => slot.who).filter((a) => a && !served.has(a));
      const next = line.find((a) => a.state === "watch");
      if (next && s > 2.5 && t >= nextServing && here(chef)) {
        served.add(next);
        nextServing = t + 1;
        farm.pose(chef, "serve", 0.45, stance);
        toss(next);
      }
      if ((!line.length && s > 5) || s > 26) to("eaten");
    } else if (stage === "eaten") {
      // Those who stood round it eat last.
      once("crew", s > 1, () => crew.forEach((a, i) => a !== chef && setTimeout(() => !over && here(a) && toss(a), i * 300)));
      once("bad", s > 3.4, () => says(other(), "not bad."));
      once("how", s > 5.2, () => says(chef, "that's how it's done."));
      if (s > 8.4) return end();
    }
    requestAnimationFrame(frame);
  }
  to("call");
  requestAnimationFrame(frame);
  return { farm, end, chef, crew, get stage() { return stage; } };
}

// ---- when ------------------------------------------------------------------------

const KEPT = "tabstead.fathers"; // { year, fixed: { key: true, fence: which post }, rows, prints, told: [jokes] } so that the next new tab carries on
const DONE_WORDS = ["that's not going anywhere.", "good as new.", "solid.", "they don't make 'em like that anymore."];

// now(), timeZone: the clock the holidays go by (null when off). layer: the
// animals' layer. farm(): the animals. barn(): { door }. spots(post): where a
// bull stands to fix each thing, { x, plane, face }, and which post of the
// fence. lawn(): see mown(), and its `plane`. grill(x): where it stands, { x,
// y, k, over: in front of the cards }, or stays, given an x. nearest: the nearest field. wet(): whether it is raining. redraw():
// draw the scene again. still: with nothing to move.
export function startFathers({ now, timeZone, layer, farm, barn, spots, lawn, grill, nearest, wet, redraw, still }) {
  let was = null; // the year, while it is the day
  let fixed = {};
  let rows = 0;
  let prints = false;
  let told = [];
  let queue = []; // what nobody is free to fix yet, { key, post }
  const fixing = new Map(); // key → { a: who is at it, post }
  let joking = null;
  let cooking = null;
  let cooked = null; // the year it was
  let mowing = null;
  let stand = null; // the grill
  let herd = null; // farm(), as it was

  const load = () => {
    try {
      return JSON.parse(localStorage.getItem(KEPT)) || {};
    } catch {
      return {};
    }
  };
  const keep = () => localStorage.setItem(KEPT, JSON.stringify({ year: was, fixed, rows, prints, told }));
  function recall(year) {
    const kept = load();
    told = Array.isArray(kept.told) ? kept.told : []; // whatever the year
    const same = kept.year === year;
    fixed = same && kept.fixed && typeof kept.fixed === "object" ? kept.fixed : {};
    rows = same ? Math.min(ROWS, Number(kept.rows) || 0) : 0;
    prints = same && !!kept.prints;
  }

  const bulls = () => (farm()?.animals || []).filter((a) => a.kind === "bull" && a.grown > 0.8);
  const free = (a) => !a.job && !a.slot && a !== joking?.who && ["walk", "graze", "nap", "look", "stand"].includes(a.state);
  const byDistance = (x) => (a, b) => Math.abs(a.x - x) - Math.abs(b.x - x);
  // The nearest bull with nothing to do has something to say about x.
  function remark(x, words) {
    const a = bulls().filter(free).sort(byDistance(x))[0];
    if (!a || !farm().attendTo(a, x, 3)) return false;
    farm().say(a, words);
    return true;
  }

  // ---- fixing things ----

  function send({ key, post }) {
    const f = farm();
    const spot = spots(post)[key];
    if (!spot) return true; // there is no such thing on this page any more
    const a = bulls().filter(free).sort(byDistance(spot.x))[0];
    if (!a) return false;
    const put = (on) => a.el.classList.toggle("with-toolbox", on);
    const over = () => {
      put(false);
      fixing.delete(key);
      f.release(a, "look", 2);
    };
    const there = () => {
      if (fixed[key] !== undefined) return over(); // picked up when he had done it
      put(false);
      f.say(a, pick(["let's see here…", "there's your problem.", "hmm."]));
      f.pose(a, "hammer", 3.4, () => {
        fixed[key] = key === "fence" ? post : true;
        keep();
        redraw();
        f.pose(a, "folded", 1.5, () => {
          f.pose(a, "slap", 0.7, () => {
            wobble(key);
            f.say(a, Object.keys(fixed).length === 1 ? DONE_WORDS[0] : pick(DONE_WORDS));
            f.pose(a, "nodding", 3, over);
          });
        });
      });
    };
    const lost = () => {
      fixing.delete(key);
      if (was && fixed[key] === undefined) queue.unshift({ key, post });
    };
    if (!f.employ(a, { x: spot.x, plane: spot.plane, face: spot.face, speed: 112, there, lost })) return false;
    fixing.set(key, { a, post });
    put(true);
    return true;
  }
  function wobble(key) {
    for (const el of document.querySelectorAll(`#scene [data-fix="${key}"] , .props [data-fix="${key}"]`)) {
      el.classList.remove("wobble");
      void el.getBoundingClientRect();
      el.classList.add("wobble");
    }
  }
  function ask({ key, post }, x) {
    if (fixed[key] !== undefined) return still || remark(x, pick(["already fixed it.", "that's not going anywhere."]));
    if (still) {
      fixed[key] = key === "fence" ? post : true;
      keep();
      return redraw();
    }
    if (fixing.has(key) || queue.some((q) => q.key === key)) return;
    if (cooking || !send({ key, post })) queue.push({ key, post });
  }

  // ---- jokes ----

  function tell(a, tries = 0) {
    const f = farm();
    if (!was || !f || joking || cooking || a.kind !== "bull" || a.job || a.slot || !f.animals.includes(a)) return;
    const waits = (seconds) => new Promise((go) => setTimeout(go, seconds * 1000));
    if (!still && !f.act(a, "look", 30)) return void (tries < 12 && setTimeout(() => tell(a, tries + 1), 150)); // not down yet
    if (told.length >= JOKES.length) told = told.slice(-1); // all of them: again, but not the same one twice
    const which = pick(JOKES.map((_, i) => i).filter((i) => !told.includes(i)));
    told.push(which);
    keep();
    const [setup, punch] = JOKES[which];
    const el = document.createElement("div");
    el.className = "joke";
    layer.append(el);
    const me = (joking = { who: a, el });
    const show = (words) => {
      el.textContent = words;
      const half = el.offsetWidth / 2;
      const [x, y] = [a.x + a.dir * 18 * a.scale, a.y - 60 * a.scale];
      const left = Math.max(half + 8, Math.min(innerWidth - half - 8, x));
      const top = Math.max(el.offsetHeight + 8, y);
      el.style.left = `${n(left)}px`;
      el.style.top = `${n(top)}px`;
      el.style.setProperty("--tail", `${n(Math.max(12 - half, Math.min(half - 12, x - left)))}px`);
    };
    const stop = () => {
      if (joking !== me) return;
      clearInterval(watch);
      el.remove();
      joking = null;
    };
    me.stop = stop;
    // He was picked up, or had something else to do.
    const watch = setInterval(() => (farm() !== f || !was || !f.animals.includes(a) || (!still && !["look", "chuckle"].includes(a.state))) && stop(), 100);
    (async () => {
      show(setup);
      await waits(1.3 + setup.length * 0.05 + 1.3); // a bit too long
      if (joking !== me) return;
      show(punch);
      el.classList.add("punch");
      await waits(0.9);
      if (joking !== me) return;
      groan(f, a);
      await waits(0.8);
      if (joking !== me) return;
      if (!still) f.act(a, "chuckle", 2.4);
      await waits(1);
      if (joking !== me) return;
      el.classList.add("heh");
      show(`${punch} heh.`);
      await waits(1.5);
      stop();
      if (!still && a.state === "chuckle") f.act(a, "look", 1);
    })();
  }
  // What the others make of it. One of them falls over.
  function groan(f, a) {
    if (still) return;
    const near = f.animals.filter((b) => b !== a && Math.abs(b.x - a.x) < 520 && !b.job && ["walk", "graze", "nap", "look", "stand"].includes(b.state)).sort(byDistance(a.x));
    const faller = near.find((b) => b.kind !== "bull" && !b.perch);
    for (const [i, b] of near.slice(0, 6).entries()) {
      setTimeout(() => {
        if (b.kind === "bull") return void (f.act(b, "look", 2) && f.say(b, pick(["good one.", "heh.", "classic."])));
        if (!f.act(b, b === faller ? "topple" : "groan", b === faller ? 3.2 : rand(2, 3))) return;
        if (b === faller || Math.random() < 0.7) f.say(b, pick(GROANS));
      }, i * 170);
    }
  }

  // ---- the lawn ----

  function call() {
    const f = farm();
    const p = fathersDay(now(), timeZone);
    if (!p || !f || cooking || (p.seconds > cookoutAt(p.year) - LEAD - 45 && p.seconds < cookoutAt(p.year) + 5)) return false;
    const at = lawn();
    let crossing = null; // the one who walks over it
    const live = document.createElementNS(NS, "svg");
    live.setAttribute("class", "mowing-now");
    const admirers = ["good lines.", "real good lines.", "nice.", "look at that edge.", "what's that, two inches?"];
    const ok = f.mow(barn().door, {
      from: at.from,
      to: at.to,
      plane: at.plane,
      rows: ROWS,
      way: (x, row) => at.y(x, (rowAt(row) + rowAt(row + 1)) / 2 + 0.04),
      passed: (row) => {
        if (mowing?.f !== f) return;
        rows = Math.max(rows, row + 1);
        prints = false;
        keep();
        live.replaceChildren();
        redraw();
        remark(f.rancher.x, admirers[row % admirers.length]);
        if (row !== ROWS - 2) return;
        // Somebody hasn't noticed.
        const a = f.animals.filter((b) => b.kind !== "bull" && free(b) && !b.perch).sort(byDistance(at.to + 60))[0];
        const mine = () => mowing && (mowing.waits = true);
        if (a && f.employ(a, { x: Math.min(innerWidth - 30, at.to + 52), plane: at.plane, face: -1, speed: 100, there: mine, lost: () => mowing && (mowing.who = null) })) mowing.who = a;
      },
      finished: () => mowing && (mowing.done = performance.now()),
    });
    if (!ok) return false;
    layer.append(live);
    mowing = { f, live, who: null, waits: false, done: 0 };
    const me = mowing;
    const end = () => {
      if (me.who) f.release(me.who);
      live.remove();
      if (mowing === me) mowing = null;
    };
    me.end = end;
    (function frame() {
      if (mowing !== me) return;
      const r = f.rancher;
      if (!r || farm() !== f || !was) return end();
      if (r.state === "mow") live.innerHTML = `<path d="${rowPath(at, r.lawn.row, r.lawn.row % 2 ? at.to : at.from, Math.max(at.from, Math.min(at.to, r.x + r.dir * 34 * r.scale)))}" ${rowLook(r.lawn.row)}/>`;
      const a = me.who;
      if (a && me.done && me.waits && !crossing && performance.now() - me.done > 1900) {
        crossing = a;
        f.employ(a, { x: Math.max(30, at.from - 44), plane: at.plane, speed: 58, there: () => (prints || ((prints = true), keep(), redraw()), end()), lost: () => (me.who = null) });
      }
      if (crossing && !me.yelled && crossing.state === "trudge" && crossing.x < at.from + (at.to - at.from) * 0.62) {
        me.yelled = true;
        f.yell("hey! off the grass!", crossing.x);
        setTimeout(() => {
          if (!crossing.job) return;
          f.say(crossing, "?");
          crossing.job.speed = 150;
        }, 900);
      }
      requestAnimationFrame(frame);
    })();
    return true;
  }

  // ---- the cookout ----

  function setGrill(p) {
    if (!p || !farm()) {
      stand?.remove();
      stand = null;
      return;
    }
    if (!stand) {
      stand = document.createElementNS(NS, "svg");
      stand.setAttribute("class", "grill");
      stand.innerHTML = GRILL;
      stand.dataset.stage = p.seconds > cookoutAt(p.year) ? "after" : "covered";
      layer.append(stand);
    }
    const at = grill(cooking?.farm ? stand.at.x : null); // it stays put while there is something on it
    stand.at = at;
    layer.classList.toggle("grill-over-cards", at.over);
    stand.classList.toggle("in-rain", wet());
    stand.style.zIndex = 2 * nearest + 3; // what comes out of it, too, in front of them all
    stand.style.transform = `translate(${n(at.x)}px, ${n(at.y)}px) scale(${at.k.toFixed(3)})`;
  }

  // ---- all day ----

  function tick() {
    const p = fathersDay(now(), timeZone);
    const f = farm();
    layer.classList.toggle("fathers-time", !!p);
    if (f !== herd) {
      // They were sent away, and what they were fixing still wants it.
      herd = f;
      for (const it of [cooking, mowing, joking]) (it?.end ?? it?.stop)?.();
      queue = [];
      fixing.clear();
    }
    f?.setDads(!!p, tell);
    if ((p?.year ?? null) !== was) {
      was = p?.year ?? null;
      queue = [];
      if (p) recall(p.year);
      else {
        for (const it of [cooking, mowing, joking]) (it?.end ?? it?.stop)?.();
        for (const a of f?.animals ?? []) {
          a.el.classList.remove("with-toolbox", "browless", "corned");
          if (a.kind === "bull") a.stays = false;
          f.release(a);
        }
        fixing.clear();
      }
      redraw();
    }
    setGrill(p);
    if (!p || !f) return;
    // There are always two of them, more as it gets near dinner time, and they
    // don't wander off.
    const dinner = p.seconds > cookoutAt(p.year) - 150 && p.seconds < cookoutAt(p.year) - 10;
    if (f.kinds().filter((kind) => kind === "bull").length < (dinner && !still ? 4 : 2)) f.bring("bull");
    for (const a of bulls()) a.stays = true;
    if (still || document.hidden || !barn()) return;
    const flares = cookoutAt(p.year);
    if (!cooking && cooked !== p.year && p.seconds >= flares - LEAD && p.seconds < flares - 8 && !f.gathering && !f.rancher && bulls().some((a) => a.state !== "held" && a.state !== "fall")) {
      cooked = p.year;
      joking?.stop();
      // Whatever they are at can wait.
      for (const [key, { a, post }] of fixing) {
        a.el.classList.remove("with-toolbox");
        f.release(a);
        if (fixed[key] === undefined) queue.push({ key, post });
      }
      fixing.clear();
      cooking = cookout({ layer, farm: f, grill: stand, at: stand.at, nearest, done: () => (cooking = null) });
    }
    while (!cooking && queue.length && send(queue[0])) queue.shift();
  }

  let barnClick = null; // one on the barn waits to see if it is a double one: { key, timer, go }
  document.addEventListener("click", (e) => {
    if (!fathersDay(now(), timeZone) || !farm() || e.target.closest("#bar, #panel, #weather, .card, footer, .animal, button, a, input")) return;
    const on = (box, px, py = 5) => e.clientX > box.left - px && e.clientX < box.right + px && e.clientY > box.top - py && e.clientY < box.bottom + py;
    if (stand && on(stand.querySelector(".cover").getBoundingClientRect(), 2)) return void remark(e.clientX, stand.dataset.stage === "after" ? "you missed some good corn." : "not till it's time.");
    // The nearest thing under the pointer: they are drawn from the back to the front.
    const hit = [...document.querySelectorAll("#scene [data-fix]")]
      .map((el) => ({ key: el.dataset.fix, post: Number(el.dataset.post), box: el.getBoundingClientRect() }))
      .filter(({ key, box }) => on(box, key === "fence" ? 16 : 4))
      .at(-1);
    if (!hit) return;
    if (!["door", "silo"].includes(hit.key)) return void ask(hit, e.clientX);
    clearTimeout(barnClick?.timer);
    if (barnClick && barnClick.key !== hit.key) barnClick.go(); // the silo straight after the door is both
    barnClick = null;
    if (e.detail > 1) return;
    const go = () => {
      barnClick = null;
      if (was) ask(hit, e.clientX);
    };
    barnClick = { key: hit.key, go, timer: setTimeout(go, 380) };
  });

  queueMicrotask(tick); // once the page has what this returns, to draw from
  setInterval(tick, 250);
  return {
    get now() {
      return fathersDay(now(), timeZone);
    },
    // For the scene: { fixed, rows, prints }, or null on any other day.
    get state() {
      return fathersDay(now(), timeZone) && { fixed, rows, prints };
    },
    get cooking() {
      return cooking;
    },
    get joking() {
      return joking;
    },
    tell,
    // Double-clicking the barn: he mows the lawn.
    call,
  };
}
