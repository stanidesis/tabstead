// Memorial Day on the farm (docs/holidays.md). A quiet day.
//
// Red poppies come up over the fields. Beside the barn is a flagpole: the flag
// is at half-staff from sunrise, the rancher raises it to the top at noon and
// takes it in at sunset. At three everyone stops for a minute. Click a poppy
// and an animal lays it at the foot of the pole; double-click the barn and the
// rancher does.

import { flagAt, flagHours, flagMoves, memorialDay, MEMORIAL_NOON, REMEMBRANCE_AT, REMEMBRANCE_SECONDS } from "../lib/holidays.js";

const n = (v) => v.toFixed(1);
const RED = "#df3222";
const DEEP = "#b8221a";
const DARK = "#2a1626";

// ---- the poppies ---------------------------------------------------------------

// Always in the same places, in drifts, most of them on the furthest field:
// { key, field, x (of the page's width), d (0 … 1 down the field), size, turn }.
const FIELD = (() => {
  let seed = 1868; // the first Decoration Day
  const next = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const out = [];
  for (const [field, drifts, each] of [[0, 16, 7], [1, 9, 4], [2, 8, 4]]) {
    for (let i = 0; i < drifts; i++) {
      const x = (i + 0.15 + next() * 0.7) / drifts;
      const d = 0.12 + next() * 0.76;
      for (let j = 0; j < each; j++) {
        out.push({ key: `${field}-${i}-${j}`, field, x: Math.min(0.99, Math.max(0.01, x + (next() + next() - 1) * (field ? 0.055 : 0.045))), d: Math.min(1, Math.max(0, d + (next() - 0.5) * 0.55)), size: 0.85 + next() * 0.35, turn: next() * 24 - 12 });
      }
    }
  }
  return out.sort((a, b) => a.d - b.d); // the nearer ones in front
})();

// The flower, its middle at 0, 0. In the evening it closes.
const bloom = (c) => `<path d="M-6 -0.6 q-1.6 -4.8 2.2 -5.4 q3.8 -2 7.6 0 q3.8 0.6 2.2 5.4 q-1 5.4 -6 5.4 q-5 0 -6 -5.4 z" fill="${c(DEEP, 0.25)}"/><path d="M-6 -1 q0.4 -2.4 3 -2 q3 1.8 6 0 q2.6 -0.4 3 2 q-0.6 5.8 -6 5.8 q-5.4 0 -6 -5.8 z" fill="${c(RED, 0.25)}"/><ellipse cy="-2" rx="2.5" ry="1.7" fill="${c(DARK, 0.3)}"/><path d="M-4.2 0.2 q0.6 2.4 2.4 3.2" fill="none" stroke="${c("#ff7a5e", 0.3)}" stroke-width="0.9" stroke-linecap="round"/>`;
const bud = (c) => `<path d="M0 -5 q4 3 3 7.4 q-3 2.4 -6 0 q-1 -4.4 3 -7.4 z" fill="${c(RED, 0.25)}"/><path d="M-3.2 1 q3.2 2 6.4 0 q0 3.6 -3.2 3.8 q-3.2 -0.2 -3.2 -3.8 z" fill="${c("#3f8a35")}"/>`;

// Those on one field. top(x): its crest; deep(x): how far down it shows.
// skip(x, y): somewhere they can't grow. picked: the keys of those that are
// gone. wind: 0 … 1, or null when the weather is off. clock: seconds, so that
// a redrawn field sways on where it was.
export function poppies({ field, w, top, deep, u, c, skip = () => false, picked, closed, wind, clock }) {
  const breeze = wind ?? 0.22;
  const beat = 2.9 - breeze * 1.5;
  const moves = breeze > 0.12 && (field > 0 || wind !== null);
  return `<g class="poppies">${FIELD.filter((p) => p.field === field && !picked.has(p.key))
    .map((p) => {
      const x = p.x * w;
      const y = top(x) + (field === 2 ? 20 + p.d * 54 : 17 * u + p.d * Math.max(0, deep(x) - 28 * u));
      if (skip(x, y)) return "";
      const sway = moves ? ` class="sway" style="--bend:${n(1.5 + breeze * 10)}deg; --beat:${beat.toFixed(2)}s; animation-delay:-${((clock + 40 - p.x * 5) % (beat * 2)).toFixed(2)}s"` : "";
      return `<g data-poppy="${p.key}" data-field="${field}" transform="translate(${n(x)} ${n(y)}) scale(${(p.size * u * [0.72, 0.95, 1.2][field]).toFixed(2)})"><g${sway}><g transform="rotate(${n(p.turn)})"><path d="M0 0 Q-1.6 -8 0 -15 M0 -2 q-5 0 -6 -5 M0 -4 q4 -0.6 5 -5" fill="none" stroke="${c("#3f7a33")}" stroke-width="1.5" stroke-linecap="round"/><g transform="translate(0 -16)">${closed ? bud(c) : bloom(c)}</g></g></g></g>`;
    })
    .join("")}</g>`;
}

// ---- the flagpole ----------------------------------------------------------------

export const POLE = 152; // its height, in its own units
export const FLAG = { w: 46, h: 24.2 };
// The top of the flag, `height` of the way up.
const flagY = (height, size = 1) => -(POLE - 3) + (1 - height) * (122 - (size - 1) * FLAG.h);

// The flag, its hoist along x = 0, flying right. wind: 0 … 1.
export function flagCloth(c, wind, still) {
  const reach = 0.9 + wind * 1.9;
  const wave = (y, phase, to = 1) => Array.from({ length: 11 }, (_, i) => {
    const f = (i / 10) * to;
    return [f * FLAG.w, y + reach * f ** 0.8 * Math.sin(f * 7.2 - phase) + (1 - wind) * 2.2 * f * f];
  });
  const band = (y1, y2, phase, to) => {
    const pt = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(2)}`;
    return `M${wave(y1, phase, to).map(pt).join(" L")} L${wave(y2, phase, to).reverse().map(pt).join(" L")} Z`;
  };
  const PHASES = 8;
  const seconds = (2.3 - wind * 1.3).toFixed(2);
  const strip = (y1, y2, fill, to) => {
    const d = Array.from({ length: PHASES + 1 }, (_, i) => band(y1, y2, (i / PHASES) * 2 * Math.PI, to));
    return `<path d="${d[0]}" fill="${fill}">${still ? "" : `<animate attributeName="d" values="${d.join(";")}" dur="${seconds}s" repeatCount="indefinite"/>`}</path>`;
  };
  const stripe = FLAG.h / 13;
  const canton = { w: 0.4, h: stripe * 7 };
  let stars = "";
  for (let row = 0; row < 9; row++) {
    for (let i = 0; i < (row % 2 ? 5 : 6); i++) stars += `<circle cx="${((i + (row % 2 ? 1 : 0.5)) * ((canton.w * FLAG.w) / 6)).toFixed(2)}" cy="${((row + 1) * (canton.h / 10)).toFixed(2)}" r="0.55"/>`;
  }
  return `${strip(0, FLAG.h, c("#b8283a", 0.3))}${[1, 3, 5, 7, 9, 11].map((i) => strip(i * stripe, (i + 1) * stripe, c("#fffaf0", 0.3))).join("")}${strip(0, canton.h, c("#2b3f7e", 0.3), canton.w)}<g fill="${c("#fffaf0", 0.3)}">${stars}</g>`;
}

// One that lies at the foot of the pole, the i-th.
function laidPoppy(i, c) {
  const side = i % 2 ? 1 : -1;
  const out = 5 + ((i * 7) % 17) + Math.min(9, i * 0.4);
  const y = 1.5 + ((i * 5) % 8);
  return { y, svg: `<g transform="translate(${n(side * out)} ${n(y)}) rotate(${side * (58 + ((i * 13) % 38))}) scale(0.62)"><path d="M0 0 Q-1.4 8 0.6 15" fill="none" stroke="${c("#3f7a33")}" stroke-width="1.7" stroke-linecap="round"/>${bloom(c)}</g>` };
}
const MOST_LAID = 40; // drawn; any more are under these

// at: { x, y (its foot), k (its size), way (1: the flag flies to the right) }.
// flag: see flagAt(). laid: how many poppies are at its foot. size: of the
// flag, for a big one.
export function flagpole({ at, flag, laid, c, wind, still, size = 1 }) {
  const moving = flag?.lasts && !still;
  const move = !flag ? "" : moving ? `class="staff-flag moving" style="--from:${n(flagY(flag.from, size))}px; --to:${n(flagY(flag.to, size))}px; animation-duration:${flag.lasts}s; animation-delay:-${flag.since.toFixed(2)}s"` : `class="staff-flag" style="transform:translateY(${n(flagY(flag.height, size))}px)"`;
  const pile = Array.from({ length: Math.min(laid, MOST_LAID) }, (_, i) => laidPoppy(i, c)).sort((a, b) => a.y - b.y).map((p) => p.svg).join("");
  return `<g class="flagpole" transform="translate(${n(at.x)} ${n(at.y)}) scale(${at.k.toFixed(3)})">
      <path d="M${2.6 * at.way} -4 V${-(POLE - 3)}" stroke="${c("#efe6d2")}" stroke-width="0.7"/>
      ${flag ? `<g ${move}><g transform="scale(${at.way * size} ${size}) translate(1.4 0)">${flagCloth(c, wind ?? 0.45, still)}</g></g>` : ""}
      <path d="M0 2 V${-POLE}" stroke="${c("#a8a3b3")}" stroke-width="3" stroke-linecap="round"/><path d="M-0.7 0 V${-POLE}" stroke="${c("#dedae6")}" stroke-width="0.9"/>
      <circle cy="${-POLE - 2.4}" r="3" fill="shade(${c("#ffcf4a", 0.3)})"/>
      <path d="M-9 4 q0 -6 9 -6 q9 0 9 6 z" fill="shade(${c("#b9b2c6")})"/>
      ${laid ? `<g class="laid">${pile}</g>` : ""}
    </g>`;
}

// ---- when ------------------------------------------------------------------------

const KEPT = "tabstead.memorial"; // { year, picked: [keys], laid } so that the next new tab carries on
const COME_OUT = 12; // seconds before the flag moves, or before three, that the rancher comes out

// now(), timeZone: the clock the holidays go by (null when off). layer: the
// animals' layer. farm(): the animals. barn(): { door }. pole(): where it
// stands on the page, { x, y, k, field, way }. place(): the sky's. birds():
// those that sit about the farm. seen(x, y): whether a poppy there can be
// seen. redraw(): draw the scene again. still: with nothing to move.
export function startMemorial({ now, timeZone, layer, farm, barn, pole, place, birds, seen, redraw, still }) {
  let was = null; // the year, while it is the day
  let picked = new Set();
  let laid = 0;
  let queue = []; // poppies that nobody is free for yet
  let asked = new Set(); // … and all that were clicked and are still in the ground
  let drawn = "";
  let hours = null; // { key, up, down }
  let out = null; // what the rancher is out for: when it is
  let hauled = null; // the move of the flag he has his hands on
  let hushed = false;
  let herd = null; // farm(), as it was

  const keep = () => localStorage.setItem(KEPT, JSON.stringify({ year: was, picked: [...picked], laid }));
  function recall(year) {
    let kept = null;
    try {
      kept = JSON.parse(localStorage.getItem(KEPT));
    } catch {}
    if (kept?.year !== year) kept = null;
    picked = new Set(Array.isArray(kept?.picked) ? kept.picked : []);
    laid = Number(kept?.laid) || 0;
  }
  function sunlit(year) {
    const { lat, lon } = place();
    const key = `${year} ${lat} ${lon}`;
    if (hours?.key !== key) hours = { key, ...flagHours(year, timeZone, { lat, lon }) };
    return hours;
  }
  const flag = (p) => {
    const at = flagAt(p.seconds, sunlit(p.year));
    return at?.lasts && still ? { height: at.to || 1 } : at;
  };

  // Every poppy there is, and where: { key, x, y (its foot), field, box }.
  const growing = () =>
    [...document.querySelectorAll("#scene [data-poppy]")].map((el) => {
      const box = el.getBoundingClientRect();
      return { key: el.dataset.poppy, field: Number(el.dataset.field), box, x: box.x + box.width / 2, y: box.bottom };
    });
  function pick(key) {
    asked.delete(key);
    picked.add(key);
    redraw();
    // They come up again once there are none left to pick.
    if (!growing().some((f) => seen(f.x, f.y - 8))) {
      picked = new Set();
      redraw();
    }
    keep();
  }
  function lay() {
    laid++;
    keep();
    redraw();
  }
  const send = (flower) =>
    farm()?.fetch({
      x: flower.x,
      y: flower.y,
      plane: flower.field,
      to: () => ({ x: pole().x, plane: pole().field }),
      picked: () => pick(flower.key),
      laid: lay,
      // It is off the farm before it got there: another goes.
      lost: () => asked.has(flower.key) && queue.push(flower),
    });

  function hush(on) {
    if (on !== hushed) birds()?.hush(on);
    hushed = on;
    farm()?.setHush(on ? pole().x : null);
  }

  // The rancher, for the flag and at three.
  function duty(p, f) {
    const { up, down } = hours;
    const at = { door: barn().door, at: pole().x, plane: pole().field };
    const s = p.seconds;
    for (const when of [up, MEMORIAL_NOON, REMEMBRANCE_AT, down]) {
      const late = when === REMEMBRANCE_AT ? REMEMBRANCE_SECONDS - 25 : -2;
      if (out !== when && !f.rancher && s >= when - COME_OUT && s < when + late && f.flagDuty(at.door, { ...at, folded: when === up })) out = when;
    }
    const moves = flagMoves(hours);
    const move = moves.find(([at, lasts]) => s >= at && s < at + lasts);
    if (move && hauled !== move[0]) {
      hauled = move[0];
      f.haul(move[1] - (s - move[0]), { last: move !== moves[0], folds: move === moves[3] });
      if (move === moves[2]) f.regard(pole().x, 9, 520);
    }
  }

  function tick() {
    const p = memorialDay(now(), timeZone);
    layer.classList.toggle("memorial-time", !!p);
    if ((p?.year ?? null) !== was) {
      was = p?.year ?? null;
      queue = [];
      asked = new Set();
      out = hauled = null;
      drawn = "";
      if (p) recall(p.year);
      else {
        farm()?.dismiss(); // the rancher too, if he is out at the pole
        redraw();
      }
    }
    const f = farm();
    if (f !== herd) {
      // They were sent away, and the poppies they were going for are still there.
      herd = f;
      queue = [];
      asked = new Set();
    }
    f?.setQuiet(!!p);
    const silence = !!p && !still && p.seconds >= REMEMBRANCE_AT && p.seconds < REMEMBRANCE_AT + REMEMBRANCE_SECONDS;
    if (silence || hushed) hush(silence);
    if (!silence && out === REMEMBRANCE_AT && p && p.seconds >= REMEMBRANCE_AT + REMEMBRANCE_SECONDS) {
      out = null;
      f?.dismiss();
    }
    if (!p) return;
    // The flag has begun or stopped moving, or the page has a new shape.
    const at = flag(p);
    const spot = pole();
    const looks = `${at ? (at.lasts ? `${at.from}-${at.to}` : at.height) : "in"} ${n(spot.x)} ${n(spot.y)} ${spot.k.toFixed(2)} ${spot.way}`;
    if (looks !== drawn) {
      drawn = looks;
      redraw();
    }
    if (still || document.hidden || !f || !barn()) return;
    duty(p, f);
    while (queue.length && !silence && send(queue[0])) queue.shift();
  }

  document.addEventListener("click", (e) => {
    if (!memorialDay(now(), timeZone) || e.target.closest("#bar, #panel, #weather, .card, footer, .animal, button, a, input")) return;
    // The nearest one under the pointer.
    const near = ({ box }) => Math.hypot(e.clientX - box.x - box.width / 2, e.clientY - box.y - box.height * 0.3);
    const hit = growing()
      .filter(({ box, key }) => !asked.has(key) && e.clientX > box.x - 5 && e.clientX < box.right + 5 && e.clientY > box.y - 5 && e.clientY < box.bottom + 4)
      .sort((a, b) => near(a) - near(b))[0];
    if (!hit || !farm()) return;
    if (still) {
      pick(hit.key);
      return lay();
    }
    asked.add(hit.key);
    if (hushed || !send(hit)) queue.push(hit);
  });

  queueMicrotask(tick); // once the page has what this returns, to draw from
  setInterval(tick, 250);
  return {
    get now() {
      return memorialDay(now(), timeZone);
    },
    // For the scene: { flag, picked, laid }, or null on any other day.
    get state() {
      const p = memorialDay(now(), timeZone);
      return p && { flag: flag(p), picked, laid };
    },
    get hushed() {
      return hushed;
    },
    // Double-clicking the barn: he lays a poppy there. Not when he is about
    // to be needed.
    call() {
      const p = memorialDay(now(), timeZone);
      const f = farm();
      if (!p || !f || hushed) return false;
      const { up, down } = sunlit(p.year);
      if ([up, MEMORIAL_NOON, REMEMBRANCE_AT, down].some((at) => p.seconds > at - COME_OUT - 24 && p.seconds < at + 20)) return false;
      return f.flagDuty(barn().door, { at: pole().x, plane: pole().field, laid: lay });
    },
  };
}
