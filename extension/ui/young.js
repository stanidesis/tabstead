// The little ones on Mother's Day (docs/holidays.md).
//
// Some of the animals (never a bull) are mothers for the day, each with one
// to three young in her own colours. They trail about after her in single
// file, up on the page's boxes too, nap when she does and run when she runs;
// the last of a line dawdles. One can be sent to fetch a flower, which its
// mother puts in her crown. They aren't of the farm's own animals: they don't
// count towards how many there can be, and don't grow up.

import { draw } from "./animals.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const between = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const SMALL = 0.52; // next to a grown one
const MOST = 4; // mothers
const LITTERS = [2, 3, 1, 2];
const TOP = 8; // in front of everything that stands on a field
const W = 64;
const H = 56;

// The flower one carries in its mouth, in the head of draw().
const posy = (y) => `<g class="posy"><path d="M47 ${y + 1} Q56 ${y + 2.5} 65 ${y - 2}" fill="none" stroke="#4c8f34" stroke-width="2" stroke-linecap="round"/><g style="fill:var(--posy)" stroke="#4a2238" stroke-opacity="0.35" stroke-width="0.5">${[0, 72, 144, 216, 288].map((a) => `<circle cx="${(66 + Math.sin((a * Math.PI) / 180) * 3.6).toFixed(1)}" cy="${(y - 3 - Math.cos((a * Math.PI) / 180) * 3.6).toFixed(1)}" r="3.1"/>`).join("")}</g><circle cx="66" cy="${y - 3}" r="2.4" fill="#ffc52e"/></g>`;

// layer: the animals'. farm(): the animals. grounds: the fields, furthest
// first, { y(x), scale }. near: how big one is up on the page's boxes.
// crowned(i, colour): the i-th mother has been brought a flower of that
// colour; returns the colours in her crown and whether that completes it.
// still: with nothing to move.
export function createFamilies({ layer, farm, grounds, near = 1.15, crowned, still }) {
  let families = []; // { i, mother, kind, skin, little: [], exit, lost }
  let running = false;
  let last = 0;
  let posing = null; // for the portrait: null, "fidget" or "still"
  const FRONT = grounds.length - 1;

  // ---- where: a field, by its number, or one of the page's boxes ----
  const box = (loc) => loc.getBoundingClientRect();
  const isField = (loc) => typeof loc === "number";
  const topOf = (loc, x) => (isField(loc) ? grounds[loc].y(x) + 2 : box(loc).top);
  const depthOf = (loc) => (isField(loc) ? grounds[loc].scale : near);
  const locOf = (a) => a.perch || a.plane;
  function within(loc, x) {
    if (isField(loc)) return clamp(x, 12, innerWidth - 12);
    const b = box(loc);
    return clamp(x, b.left + 8, b.right - 8);
  }

  function say(c, text) {
    c.bubble.textContent = text;
    c.bubble.classList.remove("show");
    void c.bubble.offsetWidth;
    c.bubble.classList.add("show");
  }
  function pose(c, state) {
    if (c.el.dataset.state !== state) c.el.dataset.state = state;
  }
  function show(c) {
    const s = c.species.scale * SMALL * c.depth;
    c.scale = s;
    c.el.style.setProperty("--scale", s.toFixed(3));
    c.el.style.transform = `translate(${(c.x - (W * s) / 2).toFixed(1)}px, ${(c.y - H * s).toFixed(1)}px)`;
    const way = c.dir < 0 ? "left" : "right";
    if (c.el.dataset.dir !== way) c.el.dataset.dir = way;
    const z = c.jump || !isField(c.loc) ? TOP : 2 * c.loc + 1;
    if (c.z !== z) c.el.style.zIndex = c.z = z;
  }

  function born(f, i) {
    const m = f.mother;
    const [coat, marking] = m.skin.split("-");
    const skin = `${coat}-${Math.random() < 0.6 ? marking : pick(["plain", "socks", "patch"])}-${pick(["nothing", "nothing", "bow", "flower", "bell"])}`;
    const el = document.createElement("div");
    el.className = `animal little ${m.kind}`;
    el.dataset.skin = skin;
    el.innerHTML = draw(m.kind, skin);
    el.querySelector(".head").insertAdjacentHTML("beforeend", posy(m.kind === "horse" ? 21 : 26));
    const bubble = document.createElement("span");
    bubble.className = "says";
    el.append(bubble);
    layer.append(el);
    const c = { el, bubble, family: f, i, kind: m.kind, skin, species: m.species, x: m.x, y: m.y, dir: m.dir, loc: locOf(m), depth: depthOf(locOf(m)), off: 0, jump: null, lag: 0, idle: 0, calls: between(6, 20), dawdle: 0, dawdleAt: between(4, 12), task: null };
    if (!still) leap(c, c.loc, within(c.loc, m.x - m.dir * (26 + i * 18)));
    f.little.push(c);
    show(c);
  }

  // ---- getting about ----
  function leap(c, loc, toX) {
    const y = topOf(loc, toX);
    c.jump = { t: 0, x: c.x, y: c.y, depth: c.depth, to: loc, toX, seconds: 0.42 + Math.hypot(toX - c.x, y - c.y) / 900 };
  }
  function flying(c, dt) {
    const j = c.jump;
    j.t = Math.min(1, j.t + dt / j.seconds);
    const y = isField(j.to) || j.to.isConnected ? topOf(j.to, j.toX) : c.y;
    c.x = j.x + (j.toX - j.x) * j.t;
    c.y = j.y + (y - j.y) * j.t - Math.sin(Math.PI * j.t) * (24 + Math.abs(y - j.y) * 0.12);
    c.depth = j.depth + (depthOf(j.to) - j.depth) * j.t;
    pose(c, "fall");
    if (j.t < 1) return;
    c.loc = j.to;
    c.off = 0;
    c.jump = null;
  }
  // On towards x on what it stands on, no nearer than `gap`. Returns how far
  // it is off.
  function run(c, x, gap, dt, most = 150) {
    const off = Math.abs(x - c.x) - gap;
    if (off > (c.going ? 1 : 6)) {
      const speed = clamp(off * 2.2, 22, most) * c.depth;
      c.going = true;
      c.dir = Math.sign(x - c.x);
      c.x += c.dir * Math.min(off, speed * dt);
      pose(c, speed > 74 ? "hurry" : "walk");
    } else c.going = false;
    return off;
  }
  // What it does when there is nowhere to go: much as its mother does.
  function rest(c, m, dt) {
    if ((c.idle -= dt) > 0) return;
    c.idle = between(1.6, 4.5);
    if (m?.state === "nap") return pose(c, "nap");
    const what = pick(["look", "graze", "look", "stand"]);
    pose(c, what);
    if (Math.random() < 0.12 && !still) {
      c.idle = 1;
      leap(c, c.loc, c.x);
    }
  }

  function follow(c, dt) {
    const f = c.family;
    const m = f.mother;
    if (!m) {
      // She has run off the page: after her, and wait there.
      run(c, f.exit < 0 ? -60 : innerWidth + 60, 0, dt, 420);
      return;
    }
    if (["held", "fall", "lifted"].includes(m.state)) {
      if (Math.abs(m.x - c.x) > 6) c.dir = Math.sign(m.x - c.x);
      pose(c, "look");
      if (m.state === "held" && Math.random() < dt * 0.35) say(c, "mama!");
      return;
    }
    const loc = locOf(m);
    if (loc !== c.loc) {
      // Over to where she is, one after another.
      c.lag += dt;
      if (c.lag > 0.25 + c.i * 0.3) {
        c.lag = 0;
        leap(c, loc, within(loc, isField(loc) && isField(c.loc) ? c.x + c.dir * 12 : m.x - m.dir * (30 + c.i * 18)));
      } else pose(c, "look");
      return;
    }
    c.lag = 0;
    const line = f.little.filter((o) => !o.task);
    const at = line.indexOf(c);
    const ahead = at > 0 ? line[at - 1] : m;
    const fleeing = m.state === "flee";
    const napping = m.state === "nap";
    // The last one dawdles, till it finds itself alone.
    if (c.dawdles && !fleeing && !napping) {
      if (c.dawdle > 0) {
        c.dawdle -= dt;
        const far = Math.abs(m.x - c.x) > 230 * c.depth;
        if (c.dawdle > 0 && !far) return rest(c, null, dt);
        c.dawdle = 0;
        c.dawdleAt = between(12, 26);
        c.rush = 2.5;
        say(c, "wait!");
      } else if ((c.dawdleAt -= dt) < 0) {
        c.dawdle = between(5, 10);
        c.idle = 0;
        return;
      }
    }
    c.rush = Math.max(0, (c.rush || 0) - dt);
    const gap = napping ? (at > 0 ? 12 : 22) * c.depth : at > 0 ? 25 * c.depth : 24 * m.scale + 14 * c.depth;
    const off = run(c, ahead.x, gap, dt, fleeing ? 520 : c.rush ? 260 : 150);
    if (!c.going && off <= 6) rest(c, m, dt);
    if (napping && !c.going) pose(c, "nap");
  }

  // ---- fetching a flower ----
  // task: { x, y (its foot), field, colour, picked() }.
  function errand(c, dt) {
    const t = c.task;
    t.clock += dt;
    const m = c.family.mother;
    if (t.stage === "go") {
      if (c.loc !== t.field) return leap(c, t.field, within(t.field, isField(c.loc) ? c.x + Math.sign(t.x - c.x) * 14 : c.x));
      const side = Math.sign(t.x - c.x) || 1;
      const off = run(c, t.x, 13 * c.scale * 2, dt, 230);
      // Down off the crest of the field to where it grows.
      const down = clamp(1 - off / 150, 0, 1) * (t.y - grounds[t.field].y(c.x) - 2);
      c.off += clamp(down - c.off, -110 * dt, 110 * dt);
      if (off <= 1.5 && Math.abs(down - c.off) < 1.5) {
        c.dir = side;
        Object.assign(t, { stage: "pick", clock: 0 });
      }
    } else if (t.stage === "pick") {
      pose(c, "graze");
      if (t.clock < 0.75) return;
      t.picked();
      c.el.style.setProperty("--posy", t.colour);
      c.el.classList.add("carrying");
      Object.assign(t, { stage: "back", clock: 0 });
    } else {
      c.off += clamp(-c.off, -90 * dt, 90 * dt);
      if (!m || ["held", "fall", "lifted", "flee"].includes(m.state)) return follow(c, dt);
      const loc = locOf(m);
      if (loc !== c.loc) return leap(c, loc, within(loc, isField(loc) && isField(c.loc) ? c.x + Math.sign(m.x - c.x) * 14 : m.x - m.dir * 34));
      const off = run(c, m.x, 26 * m.scale + 12 * c.depth, dt, 230);
      if (off < 90 && !t.seen) t.seen = farm().attendTo(m, c.x, 4);
      if (off <= 1.5) give(c);
    }
  }
  function give(c) {
    const { colour } = c.task;
    const f = c.family;
    c.el.classList.remove("carrying");
    c.task = null;
    wear(f, crowned(f.i, colour, f.mother));
  }
  // The flowers in her crown. complete: that was the last it needed.
  function wear(f, { colours, complete = false } = {}) {
    const m = f.mother;
    if (!m || !colours) return;
    m.el.classList.toggle("crowned", colours.length > 0);
    m.el.querySelectorAll(".crown .fl").forEach((el, i) => {
      el.classList.toggle("on", i < colours.length);
      if (colours[i]) m.el.style.setProperty(`--f${i}`, colours[i]);
    });
    if (complete && !still) {
      // She has a nuzzle for each of them.
      farm().attendTo(m, f.little[0]?.x ?? m.x, 4);
      m.el.classList.add("fond");
      setTimeout(() => m.el.classList.remove("fond"), 4000);
      f.little.forEach((c, i) =>
        setTimeout(() => {
          if (c.jump || c.family.mother !== m) return;
          leap(c, c.loc, within(c.loc, m.x + m.dir * (30 + i * 16) * m.scale));
          farm()?.heart(c.x, c.y - 40 * c.scale, { big: i === 0 });
          if (i === 0) say(c, "mama!");
        }, 400 + i * 650)
      );
    }
  }

  // ---- the portrait ----
  function pose_(c, dt) {
    const m = c.family.mother;
    if (!m) return follow(c, dt);
    if (c.loc !== FRONT) return leap(c, FRONT, within(FRONT, m.x));
    const n = c.family.little.length;
    const place = (m.slot?.x ?? m.x) + (c.i - (n - 1) / 2) * 25 + 4;
    c.off += clamp(11 - c.off, -40 * dt, 40 * dt); // in front of her
    if (posing === "still") {
      c.dir = -1;
      return pose(c, c.blur ? "hurry" : "look");
    }
    // They can't stand still.
    if ((c.fidget = (c.fidget ?? between(1, 5)) - dt) < 0) {
      c.fidget = between(1.2, 4.2);
      if (Math.random() < 0.45) return leap(c, FRONT, c.x);
      c.stray = Math.random() < 0.6 ? between(-85, 85) : 0;
    }
    run(c, place + (c.stray || 0), 0, dt, 260);
    if (!c.going) {
      c.dir = -1;
      pose(c, "look");
    }
  }

  function step(c, dt) {
    if (!isField(c.loc) && !c.loc.isConnected) c.loc = FRONT; // the box is gone
    if (c.jump) flying(c, dt);
    else {
      if (posing && !c.task) pose_(c, dt);
      else if (c.task) errand(c, dt);
      else {
        c.off += clamp(-c.off, -60 * dt, 60 * dt);
        follow(c, dt);
      }
      if (!c.jump) {
        if (c.family.mother && !isField(c.loc)) c.x = within(c.loc, c.x);
        c.y = topOf(c.loc, c.x) + c.off;
        c.depth += (depthOf(c.loc) - c.depth) * Math.min(1, dt * 7);
      }
    }
    if ((c.calls -= dt) < 0) {
      c.calls = between(14, 40);
      if (c.family.mother && c.el.dataset.state !== "nap") say(c, Math.random() < 0.3 ? "mama!" : c.species.says);
    }
    show(c);
  }
  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000); // a hidden page stops where it is
    last = now;
    for (const f of families) for (const c of f.little) step(c, dt);
    if (families.length) requestAnimationFrame(frame);
    else running = false;
  }

  // ---- who the mothers are ----
  const fit = (a) => a.kind !== "bull" && a.grown >= 1 && !families.some((f) => f.mother === a) && !["fall", "held", "land", "flee", "leave", "creep", "lifted"].includes(a.state);
  // Called every so often: finds mothers among those that have come down, up
  // to about half the farm, and hers again when one that ran off is back.
  // crowns(i): the colours the i-th has so far.
  function tick(crowns) {
    const f = farm();
    if (!f) return clear();
    for (const fam of families) {
      if (fam.mother && !f.animals.includes(fam.mother)) {
        fam.exit = fam.mother.x < innerWidth / 2 ? -1 : 1;
        fam.mother = null;
        fam.lost = performance.now();
      }
      if (fam.mother) continue;
      const back = f.animals.find((a) => a.kind === fam.kind && a.skin === fam.skin && !families.some((o) => o.mother === a));
      const other = !back && performance.now() - fam.lost > 25_000 && !f.fled.length && f.animals.find(fit);
      if (!back && !other) continue;
      if (back) adopt(fam, back, crowns);
      else {
        // Gone for good: another is a mother instead.
        fam.little.forEach((c) => c.el.remove());
        fam.little = [];
        begin(fam, other, crowns);
      }
    }
    const able = f.kinds().filter((k) => k !== "bull").length;
    const want = Math.min(MOST, Math.ceil(able * 0.6));
    if (families.length < want && (posing === "fidget" || (!f.gathering && !f.rancher))) {
      const ready = f.animals.filter(fit);
      const down = ready.find((a) => !a.perch) || (f.animals.length >= f.kinds().length || still || posing ? ready[0] : null); // rather one on the grass
      if (down) {
        const fam = { i: families.length, little: [], lost: 0, exit: 1 };
        families.push(fam);
        begin(fam, down, crowns);
      }
    }
    if (still) stand();
    else if (families.length && !running) {
      running = true;
      last = performance.now();
      requestAnimationFrame(frame);
    }
  }
  function adopt(fam, a, crowns) {
    Object.assign(fam, { mother: a, kind: a.kind, skin: a.skin });
    a.stays = true; // she doesn't wander off the page
    wear(fam, { colours: crowns(fam.i) });
  }
  function begin(fam, a, crowns) {
    adopt(fam, a, crowns);
    const many = LITTERS[fam.i % LITTERS.length];
    for (let i = 0; i < many; i++) born(fam, i);
    if (many > 1) fam.little.at(-1).dawdles = true;
  }
  // With nothing moving they stand in a row behind her.
  function stand() {
    for (const f of families) {
      for (const c of f.little) {
        const m = f.mother;
        if (!m) continue;
        c.loc = locOf(m);
        c.depth = depthOf(c.loc);
        c.dir = m.dir;
        c.x = within(c.loc, m.x - m.dir * (26 * m.scale + (14 + c.i * 24) * c.depth));
        c.y = topOf(c.loc, c.x) + 4;
        pose(c, "stand");
        show(c);
      }
    }
  }

  // Sends one for a flower: the nearest that has nothing to carry, rather one
  // whose mother's crown isn't full. full(i): whether it is. False if none can.
  function send(flower, full) {
    const f = farm();
    const free = families.filter((fam) => fam.mother && !posing).flatMap((fam) => fam.little.filter((c) => !c.task));
    if (!f || !free.length) return false;
    const far = (c) => Math.hypot(c.x - flower.x, (c.y - flower.y) * 1.5) + (full(c.family.i) ? 1e5 : 0);
    const c = free.reduce((a, b) => (far(a) <= far(b) ? a : b));
    if (still) {
      flower.picked();
      wear(c.family, crowned(c.family.i, flower.colour, c.family.mother));
      return true;
    }
    c.dawdle = 0;
    c.task = { ...flower, stage: "go", clock: 0 };
    say(c, pick(["ooh!", "me!", "mine!"]));
    return true;
  }

  function clear() {
    for (const f of families) {
      for (const c of f.little) c.el.remove();
      if (f.mother) {
        f.mother.stays = false;
        f.mother.el.classList.remove("crowned", "fond");
      }
    }
    families = [];
    posing = null;
  }

  return {
    tick,
    send,
    clear,
    get all() {
      return families;
    },
    // null, "fidget" (in front of their mothers, more or less) or "still".
    set posing(value) {
      posing = value;
      const all = families.flatMap((f) => f.little);
      for (const c of all) c.blur = false;
      if (value === "still" && all.length) pick(all).blur = true; // there is always one
    },
    get posing() {
      return posing;
    },
  };
}
