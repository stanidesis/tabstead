// The chicks out of the Easter eggs, and their mother (docs/holidays.md).
//
// A chick hops out of its egg, picks the nearest animal and follows it about
// in single file behind the others that did, from field to field. When all
// the eggs have been found their mother bustles out of the barn, calls them,
// counts them as they line up on the far field, and they march in behind her.

import { part } from "./animals.js";
import { shaded } from "./shade.js";

const INK = "#1c0e24";
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const CHICK = 24; // px, on the frame of its drawing
const HEN = 46;
const CROWD = 4; // no more than this many behind one animal, if there is another

// Facing right, feet on y = 24. shell: with a bit of it still on its head.
function drawChick(shell) {
  return shaded(`<svg viewBox="0 0 24 24" aria-hidden="true"><g class="whole">
      <g stroke="#e07a1c" stroke-width="1.5" stroke-linecap="round" fill="none"><path class="leg l1" d="M9.5 19 v4 h2.4"/><path class="leg l2" d="M13 19 v4 h2.4"/></g>
      <path d="M4.5 14 l-3 -2.4 l1 3.6 z" ${part("#ffd23f", 0.6)}/>
      <ellipse cx="11" cy="15.5" rx="7.6" ry="6" ${part("#ffdc4e", 0.6)}/>
      <circle cx="15" cy="8.6" r="5.6" ${part("#ffdc4e", 0.6)}/>
      <path class="wing" d="M6.4 14 q3 -2.4 6.4 0 q-1.4 4.6 -4.6 4 q-2 -1 -1.8 -4 z" ${part("#ffc52e", 0.5)}/>
      <path d="M19.8 7.4 l4 1.8 l-4 1.8 z" ${part("#ff8f2e", 0.4)}/>
      <circle class="eye" cx="16.8" cy="7.6" r="1.15" fill="${INK}"/><circle cx="14.4" cy="10.6" r="1.2" fill="#ff9d7a" opacity="0.55"/>
      ${shell ? `<path d="M9.4 6.2 q0.6 -6 5.8 -6 q5.2 0 5.6 6 l-2 -1.8 l-1.8 2 l-1.9 -2 l-1.9 2 l-1.9 -2 z" ${part("#fff6ea", 0.6)}/>` : `<path d="M14 3.4 q-1.4 -2.6 0.6 -3 M15.4 3.2 q0.4 -2.2 2 -2" fill="none" stroke="#e8b21c" stroke-width="1" stroke-linecap="round"/>`}
    </g></svg>`);
}

// Facing right, feet on y = 46.
function drawHen() {
  return shaded(`<svg viewBox="0 0 46 46" aria-hidden="true"><g class="whole">
      <g stroke="#e07a1c" stroke-width="2.4" stroke-linecap="round" fill="none"><path class="leg l1" d="M19 36 v8.6 h4.4"/><path class="leg l2" d="M25 36 v8.6 h4.4"/></g>
      <path d="M10 24 q-10 -4 -8 -15 q3 1 4.4 4 q0 -5 3.4 -7 q2 3 1.6 6 q2 -2 4.4 -1.6 q0 9 0 12 z" ${part("#8a4a26")}/>
      <path d="M5.6 20 q2 -4 11 -3 q8 1.4 11.4 -9 q12 0 11 14 q-1 16 -17 16 q-14 0 -16.4 -18 z" ${part("#c9773d")}/>
      <path class="wing" d="M11 23 q8 -5 16 0 q-2 11 -10 10 q-6 -2 -6 -10 z" ${part("#a85c2c")}/>
      <g class="head">
        <path d="M27.6 4.6 q-0.6 -4.6 2.6 -3.4 q1.4 -2.6 3.4 0 q3 -1.6 2.6 2 q2.4 0.6 0.4 3 z" ${part("#e2342f", 0.6)}/>
        <circle cx="32" cy="10" r="7" ${part("#c9773d")}/>
        <path d="M38 8.6 l6 2.6 l-6 2.2 z" ${part("#ffb23e", 0.6)}/><path d="M37 14 q2.4 1 1.6 4.4 q-2.8 0.6 -3.4 -3.4 z" ${part("#e2342f", 0.5)}/>
        <circle class="eye" cx="34.4" cy="8.8" r="1.4" fill="${INK}"/>
      </g>
    </g></svg>`);
}

const WORDS = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];

// A small animal of our own on the layer: { el, say(), show() }. Used by the
// rabbit too. x, y: its feet. dir: 1 right, -1 left.
export function critter(layer, cls, svg, size) {
  const el = document.createElement("div");
  el.className = `critter ${cls}`;
  el.innerHTML = `${svg}<span class="says"></span>`;
  layer.append(el);
  const says = el.querySelector(".says");
  let z = null;
  return {
    el,
    say(text) {
      says.textContent = text;
      says.classList.remove("show");
      void says.offsetWidth;
      says.classList.add("show");
    },
    // Which it is doing, for the drawing.
    pose(value) {
      if (el.dataset.pose !== value) el.dataset.pose = value;
    },
    show({ x, y, scale, dir, z: at }) {
      el.style.width = el.style.height = `${(size * scale).toFixed(1)}px`;
      el.style.transform = `translate(${(x - (size * scale) / 2).toFixed(1)}px, ${(y - size * scale).toFixed(1)}px)`;
      const way = dir < 0 ? "left" : "right";
      if (el.dataset.dir !== way) el.dataset.dir = way;
      if (z !== at) el.style.zIndex = z = at;
    },
  };
}

// layer: the animals'. farm(): the animals. barn(): { door, spot }, the
// barn's door and where one coming out of it can be seen. grounds: the fields,
// furthest first, { y(x), scale }. still: with nothing to move.
export function createChicks({ layer, farm, barn, grounds, still }) {
  let chicks = [];
  let hen = null;
  let running = false;
  let last = 0;

  const zOf = (plane) => 2 * plane + 1; // as the animals'
  const onGround = (plane, x) => grounds[plane].y(x) + 3 * grounds[plane].scale;
  const between = (a, b) => a + Math.random() * (b - a);

  // Whether an animal can be followed just now.
  const about = (a) => !a.perch && !["held", "fall", "land", "flee", "leave", "lifted", "charge", "roll", "creep"].includes(a.state) && a.x > 0 && a.x < innerWidth;
  function nearest(c) {
    const f = farm();
    if (!f) return null;
    const far = (a) => Math.abs(a.x - c.x) + 160 * Math.abs(a.plane - c.plane);
    const with_ = (a) => chicks.filter((o) => o !== c && o.leader === a).length;
    const all = f.animals.filter(about).sort((a, b) => far(a) - far(b));
    return all.find((a) => with_(a) < CROWD) || all[0] || null;
  }

  // Out of an egg at x, y. field: the one it is on.
  function hatch({ x, y, field, quiet = false }) {
    const c = critter(layer, "chick", drawChick(chicks.length % 3 === 1), CHICK);
    const to = clamp(x + (x > innerWidth - 60 ? -1 : 1) * between(10, 22), 12, innerWidth - 12);
    Object.assign(c, { x, y, plane: field, scale: grounds[field].scale, dir: to > x ? 1 : -1, leader: null, lost: 0, lag: 0, peep: between(5, 16), jump: { t: 0, x, y, scale: grounds[field].scale, to: field, toX: to } });
    chicks.push(c);
    if (still) {
      Object.assign(c, { x: to, y: onGround(field, to), jump: null });
      c.show({ ...place(c), z: zOf(field) });
      return;
    }
    if (!quiet) setTimeout(() => c.say("peep!"), 350);
    c.show({ ...place(c), z: 8 });
    if (!running) {
      running = true;
      last = performance.now();
      requestAnimationFrame(frame);
    }
  }
  const place = ({ x, y, scale, dir }) => ({ x, y, scale, dir });

  // On towards x on its field, no nearer than `gap`. Returns how far it is off.
  function run(c, x, gap, dt, most = 150) {
    const off = Math.abs(x - c.x) - gap;
    if (off > (c.going ? 1 : 7)) {
      c.going = true;
      c.dir = Math.sign(x - c.x);
      c.x += c.dir * Math.min(off, clamp(off * 2.4, 24, most) * c.scale * dt);
    } else c.going = false;
    c.y = onGround(c.plane, c.x);
    c.pose(c.going ? "run" : "stand");
    return off;
  }
  function leap(c, dt) {
    const j = c.jump;
    j.t = Math.min(1, j.t + dt / 0.55);
    c.x = j.x + (j.toX - j.x) * j.t;
    c.y = j.y + (onGround(j.to, j.toX) - j.y) * j.t - Math.sin(Math.PI * j.t) * 26 * c.scale;
    c.scale = j.scale + (grounds[j.to].scale - j.scale) * j.t;
    c.pose("leap");
    if (j.t < 1) return;
    c.plane = j.to;
    c.jump = null;
  }
  const jumpTo = (c, plane) => (c.jump = { t: 0, x: c.x, y: c.y, scale: c.scale, to: plane, toX: clamp(c.x + c.dir * 14, 10, innerWidth - 10) });

  function follow(c, dt) {
    if (c.leader && (!farm()?.animals.includes(c.leader) || c.lost > 6)) c.leader = null;
    if (!c.leader) {
      c.leader = nearest(c);
      c.lost = 0;
    }
    if (!c.leader || !about(c.leader)) {
      c.lost += dt;
      c.y = onGround(c.plane, c.x);
      c.going = false;
      return c.pose("stand");
    }
    c.lost = 0;
    const line = chicks.filter((o) => o.leader === c.leader);
    const at = line.indexOf(c);
    const ahead = at ? line[at - 1] : c.leader;
    if (c.plane !== c.leader.plane) {
      // Over to its field, one after another.
      c.lag += dt;
      if (c.lag > 0.3 + at * 0.28) {
        c.lag = 0;
        jumpTo(c, c.leader.plane);
      } else c.pose("stand");
      return;
    }
    c.lag = 0;
    if (ahead.jump) return c.pose("stand");
    run(c, ahead.x, at ? 17 * c.scale : 30 * c.leader.scale + 6, dt);
  }

  // ---- their mother ----
  const GAP = 18;
  // Into the barn: a line of points from the end of the row to the door.
  function wayHome(h) {
    const points = [];
    const { door } = h;
    const add = (x, y, scale) => {
      const p = points.at(-1);
      points.push({ x, y, scale, s: p ? p.s + Math.hypot(x - p.x, y - p.y) : 0 });
    };
    const far = grounds[0].scale;
    const from = h.x + 40 + chicks.length * GAP * far;
    for (let x = from; x > h.reach; x -= 6) add(x, onGround(0, x), far);
    for (let i = 0; i <= 20; i++) add(...Object.values(path(h, 1 - i / 20)));
    return points;
  }
  function path(h, t) {
    const e = t * t * (3 - 2 * t);
    return { x: h.door.x + (h.reach - h.door.x) * e, y: h.door.y + (onGround(0, h.reach) - h.door.y) * e, scale: h.door.scale * 1.1 + (grounds[0].scale - h.door.scale * 1.1) * e };
  }
  function along(points, s) {
    let i = 1;
    while (i < points.length - 1 && points[i].s < s) i++;
    const [a, b] = [points[i - 1], points[i]];
    const t = clamp((s - a.s) / (b.s - a.s || 1), 0, 1);
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, scale: a.scale + (b.scale - a.scale) * t };
  }

  // She comes for them. done(): they are all in.
  function fetch(done) {
    const b = barn();
    if (still || hen || !b || !chicks.length) return false;
    const h = critter(layer, "hen", drawHen(), HEN);
    const reach = clamp(b.door.x + 70, 40, innerWidth - 40);
    hen = Object.assign(h, { door: b.door, reach, spot: Math.max(reach, b.spot), dir: 1, state: "out", clock: 0, counted: 0, done });
    hen.show({ ...path(h, 0), dir: 1, z: 2 });
    return true;
  }
  const next = (state) => ((hen.state = state), (hen.clock = 0));
  function stepHen(dt) {
    const h = hen;
    h.clock += dt;
    if (h.state === "out") {
      Object.assign(h, path(h, clamp(h.clock / 1.5, 0, 1)));
      h.pose("walk");
      if (h.clock >= 1.5) next("walk");
    } else if (h.state === "walk") {
      h.x = Math.min(h.spot, h.x + 72 * h.scale * dt);
      h.y = onGround(0, h.x);
      if (h.x >= h.spot) {
        next("call");
        h.say("cluck cluck!");
        h.row = [...chicks].sort((a, b) => a.x - b.x || a.plane - b.plane);
        h.row.forEach((c) => ((c.leader = null), (c.lag = 0)));
      }
    } else if (h.state === "call") {
      // One by one, as they come.
      h.pose("stand");
      const here = h.row.filter((c, i) => c.plane === 0 && !c.jump && Math.abs(c.x - post(i)) < 5).length;
      if (h.clock > 1.7 && here > h.counted && h.clock > (h.countAt ?? 0)) {
        h.counted++;
        h.countAt = h.clock + 0.42;
        h.say(`${WORDS[h.counted] ?? h.counted}…`);
      }
      if ((h.counted === h.row.length && h.clock > h.countAt + 0.5) || h.clock > 24) {
        next("all");
        h.say(h.row.length > 2 ? `all ${WORDS[h.row.length] ?? "here"}!` : "there you are!");
        h.row.forEach((c) => c.pose("cheer"));
      }
    } else if (h.state === "all") {
      h.pose("cheer");
      if (h.clock >= 1.8) {
        next("lead");
        h.way = wayHome(h);
        h.at = h.way.find((p) => p.x <= h.x)?.s ?? 0;
        h.end = h.way.at(-1).s;
      }
    } else if (h.state === "lead") {
      h.pose("walk");
      h.at += 58 * grounds[0].scale * dt;
      const before = h.x;
      Object.assign(h, along(h.way, h.at));
      if (Math.abs(h.x - before) > 0.05) h.dir = Math.sign(h.x - before);
      h.el.hidden = h.at >= h.end;
      h.row.forEach((c, i) => {
        const s = h.at - (24 + i * GAP) * grounds[0].scale;
        const to = along(h.way, s);
        const was = c.x;
        const k = Math.min(1, dt * 7);
        for (const key of ["x", "y", "scale"]) c[key] += (to[key] - c[key]) * k;
        if (Math.abs(c.x - was) > 0.05) c.dir = Math.sign(c.x - was);
        c.pose("run");
        if (s >= h.end) c.el.hidden = true;
      });
      if (h.at - (24 + h.row.length * GAP) * grounds[0].scale >= h.end) {
        const { done } = h;
        clear();
        return done?.();
      }
    }
    h.show({ ...place(h), z: 2 });
  }
  // The place in the row of the one at i.
  const post = (i) => hen.spot + (30 + i * GAP) * grounds[0].scale;

  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000); // a hidden page stops where it is
    last = now;
    const called = hen && ["call", "all", "lead"].includes(hen.state);
    chicks.forEach((c) => {
      if (c.jump) leap(c, dt);
      else if (hen?.state === "lead" || hen?.state === "all") {
        if (hen.state === "all" && Math.abs(c.x - post(hen.row.indexOf(c))) > 1) run(c, post(hen.row.indexOf(c)), 0, dt, 300);
      } else if (called) {
        // To their mother, quickly.
        if (c.plane !== 0) {
          c.lag += dt;
          if (c.lag > 0.2 + (chicks.indexOf(c) % 4) * 0.2) (c.lag = 0), jumpTo(c, c.plane - 1);
        } else if (run(c, post(hen.row.indexOf(c)), 0, dt, 330) <= 1) c.dir = -1;
      } else follow(c, dt);
      if ((c.peep -= dt) < 0) {
        c.peep = between(8, 26);
        if (!called) c.say("peep!");
      }
      c.show({ ...place(c), z: c.jump ? 8 : called && c.plane === 0 ? 2 : zOf(c.plane) });
    });
    if (hen) stepHen(dt);
    if (chicks.length || hen) requestAnimationFrame(frame);
    else running = false;
  }

  function clear() {
    for (const c of chicks) c.el.remove();
    chicks = [];
    hen?.el.remove();
    hen = null;
  }

  return {
    hatch,
    fetch,
    clear,
    get all() {
      return chicks;
    },
    get hen() {
      return hen;
    },
  };
}
