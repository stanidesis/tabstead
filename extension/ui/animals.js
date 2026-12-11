// Farm animals that drop in from the top of the page, land on whatever is
// below them, and wander about: along the tops of the page's elements, off
// their edges, and around the field at the bottom. Now and then one stops to
// graze, look at you, hop or nap. You can pick one up and drop it.
//
// The page marks elements animals may stand on with `data-perch`, and gives
// the shape of the ground as a function of x.

const NS = "http://www.w3.org/2000/svg";
const INK = "#1c0e24";

// Every animal is drawn on the same 64×56 frame, facing right, feet on y=54:
// four legs, a puffy body, and a round head that faces you.
const SPECIES = {
  sheep: { body: "#fff4e2", head: "#4b3550", legs: "#4b3550", muzzle: "#6a4c70", ears: "side", wool: true, tail: "puff", scale: 0.95, speed: 22, says: "baa" },
  cow: { body: "#fffaf2", head: "#fffaf2", legs: "#fffaf2", muzzle: "#f7b6c2", ears: "side", horns: "small", spots: "#2a1b2e", tail: "tuft", scale: 1.05, speed: 18, says: "moo" },
  bull: { body: "#8a5433", head: "#8a5433", legs: "#6e4127", muzzle: "#e9c9a0", ears: "side", horns: "big", ring: true, tail: "tuft", scale: 1.15, speed: 16, says: "hmph" },
  horse: { body: "#d19455", head: "#d19455", legs: "#b97b40", muzzle: "#f0cfa0", ears: "up", mane: "#5b3216", tail: "long", scale: 1.12, speed: 34, tall: true, says: "neigh" },
  dog: { body: "#efc078", head: "#efc078", legs: "#efc078", muzzle: "#fff1d6", ears: "flop", earColor: "#a8672f", tail: "wag", tongue: true, scale: 0.82, speed: 40, says: "woof" },
  pig: { body: "#f7a9b8", head: "#f7a9b8", legs: "#ec8fa2", muzzle: "#ee8298", ears: "up", snout: true, tail: "curl", scale: 0.88, speed: 20, says: "oink" },
  goat: { body: "#e3dbcf", head: "#e3dbcf", legs: "#cfc5b6", muzzle: "#f6efe4", ears: "side", horns: "back", beard: true, tail: "puff", scale: 0.86, speed: 28, says: "meh" },
};
export const SPECIES_NAMES = Object.keys(SPECIES);

function draw(kind) {
  const s = SPECIES[kind];
  const legH = s.tall ? 17 : 13;
  const legY = 54 - legH;
  const o = `stroke="${INK}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"`;
  const leg = (x, cls, fill) => `<rect class="leg ${cls}" x="${x}" y="${legY}" width="6" height="${legH}" rx="3" fill="${fill}" ${o}/>`;
  const far = `color-mix(in srgb, ${s.legs} 78%, ${INK})`;
  const by = s.tall ? 27 : 31; // body centre

  const tail = {
    puff: `<circle cx="10" cy="${by - 3}" r="4.5" fill="${s.body}" ${o}/>`,
    tuft: `<path d="M12 ${by - 4} q-7 4 -5 13" fill="none" ${o}/><circle cx="7" cy="${by + 10}" r="2.6" fill="${s.spots || INK}" ${o}/>`,
    long: `<path d="M12 ${by - 5} q-10 2 -8 20 q5 -6 9 -12 z" fill="${s.mane}" ${o}/>`,
    wag: `<path d="M12 ${by - 4} q-7 -5 -5 -13" fill="none" stroke="${s.body}" stroke-width="4.5" stroke-linecap="round"/><path d="M12 ${by - 4} q-7 -5 -5 -13" fill="none" ${o} stroke-width="1.2" opacity="0"/>`,
    curl: `<path d="M12 ${by - 3} c-6 -1 -7 -8 -3 -8 c3 0 2 4 0 4" fill="none" stroke="${s.muzzle}" stroke-width="2.2" stroke-linecap="round"/>`,
  }[s.tail];

  const body = s.wool
    ? [[18, by - 5, 8], [27, by - 9, 9], [37, by - 8, 9], [44, by - 2, 8], [40, by + 6, 8], [30, by + 8, 9], [20, by + 5, 8], [14, by + 1, 6.5]]
        .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${s.body}" ${o}/>`)
        .join("") + `<ellipse cx="29" cy="${by}" rx="15" ry="10" fill="${s.body}"/>`
    : `<ellipse cx="30" cy="${by}" rx="19.5" ry="13.5" fill="${s.body}" ${o}/>`;
  const spots = s.spots
    ? `<g clip-path="url(#b-${kind})"><ellipse cx="22" cy="${by - 7}" rx="7" ry="5.5" fill="${s.spots}"/><ellipse cx="36" cy="${by + 6}" rx="8" ry="5" fill="${s.spots}"/><circle cx="14" cy="${by + 6}" r="4" fill="${s.spots}"/></g>`
    : "";

  const hy = s.tall ? 15 : 20; // head centre
  const ears = {
    side: `<ellipse class="ear" cx="39.5" cy="${hy - 3}" rx="5" ry="3" transform="rotate(-25 39.5 ${hy - 3})" fill="${s.earColor || s.head}" ${o}/><ellipse class="ear" cx="60.5" cy="${hy - 3}" rx="5" ry="3" transform="rotate(25 60.5 ${hy - 3})" fill="${s.earColor || s.head}" ${o}/>`,
    up: `<path class="ear" d="M42 ${hy - 6} l-1 -9 l8 5 z" fill="${s.head}" ${o}/><path class="ear" d="M58 ${hy - 6} l1 -9 l-8 5 z" fill="${s.head}" ${o}/>`,
    flop: `<path class="ear" d="M41 ${hy - 7} q-8 2 -5 14 q6 -2 8 -9 z" fill="${s.earColor}" ${o}/><path class="ear" d="M59 ${hy - 7} q8 2 5 14 q-6 -2 -8 -9 z" fill="${s.earColor}" ${o}/>`,
  }[s.ears];
  const horns = {
    small: `<path d="M44 ${hy - 9} q-3 -5 0 -7" fill="none" stroke="#f3e3c3" stroke-width="3" stroke-linecap="round"/><path d="M56 ${hy - 9} q3 -5 0 -7" fill="none" stroke="#f3e3c3" stroke-width="3" stroke-linecap="round"/>`,
    big: `<path d="M43 ${hy - 8} q-9 -3 -7 -12" fill="none" stroke="${INK}" stroke-width="5.6" stroke-linecap="round"/><path d="M57 ${hy - 8} q9 -3 7 -12" fill="none" stroke="${INK}" stroke-width="5.6" stroke-linecap="round"/><path d="M43 ${hy - 8} q-9 -3 -7 -12" fill="none" stroke="#f3e3c3" stroke-width="3.2" stroke-linecap="round"/><path d="M57 ${hy - 8} q9 -3 7 -12" fill="none" stroke="#f3e3c3" stroke-width="3.2" stroke-linecap="round"/>`,
    back: `<path d="M45 ${hy - 9} q-2 -8 -8 -8" fill="none" stroke="#b9a58c" stroke-width="3" stroke-linecap="round"/><path d="M55 ${hy - 9} q2 -8 8 -8" fill="none" stroke="#b9a58c" stroke-width="3" stroke-linecap="round"/>`,
  }[s.horns] || "";
  // A mane down the back of the neck (behind the head) and a forelock (in front of it).
  const mane = s.mane ? `<path d="M43 ${hy - 8} q-9 4 -8 17 q7 -3 9 -11 z" fill="${s.mane}" ${o}/>` : "";
  const forelock = s.mane ? `<path d="M45.5 ${hy - 9.5} q4.5 -4 9 0 q-1 5 -4.5 6.5 q-3.5 -1.5 -4.5 -6.5 z" fill="${s.mane}" ${o}/>` : "";
  const muzzle = s.snout
    ? `<ellipse class="muzzle" cx="50" cy="${hy + 4}" rx="5.5" ry="4" fill="${s.muzzle}" ${o}/><circle cx="48" cy="${hy + 4}" r="1" fill="${INK}"/><circle cx="52" cy="${hy + 4}" r="1" fill="${INK}"/>`
    : `<ellipse class="muzzle" cx="50" cy="${hy + 5}" rx="6.5" ry="4.5" fill="${s.muzzle}" ${o}/><circle cx="47.8" cy="${hy + 4.5}" r="0.9" fill="${INK}"/><circle cx="52.2" cy="${hy + 4.5}" r="0.9" fill="${INK}"/>`;
  const extras =
    (s.ring ? `<path d="M47.5 ${hy + 8} a2.6 2.6 0 0 0 5 0" fill="none" stroke="#ffb23e" stroke-width="1.6" stroke-linecap="round"/>` : "") +
    (s.beard ? `<path d="M47 ${hy + 9} q3 7 6 0 z" fill="${s.muzzle}" ${o}/>` : "") +
    (s.tongue ? `<path class="tongue" d="M49 ${hy + 8} q1.5 5 3 0 z" fill="#f47c8e" ${o} stroke-width="1"/>` : "");
  const eye = (x) =>
    `<g class="eye"><circle cx="${x}" cy="${hy - 1.5}" r="2.6" fill="#fff" ${o} stroke-width="1"/><circle class="pupil" cx="${x}" cy="${hy - 1.5}" r="1.5" fill="${INK}"/></g>`;

  return `<svg xmlns="${NS}" viewBox="0 0 64 56" width="64" height="56" aria-hidden="true">
    <defs><clipPath id="b-${kind}"><ellipse cx="30" cy="${by}" rx="19.5" ry="13.5"/></clipPath></defs>
    <g class="whole">
      ${leg(16, "l2", far)}${leg(37, "l1", far)}
      <g class="tail">${tail}</g>
      ${body}${spots}
      ${leg(21, "l1", s.legs)}${leg(42, "l2", s.legs)}
      <g class="head">
        ${mane}${ears}${horns}
        <circle cx="50" cy="${hy}" r="10.5" fill="${s.head}" ${o}/>
        ${s.spots ? `<path d="M41 ${hy - 4} q4 -8 10 -6 q-1 7 -6 8 z" fill="${s.spots}"/>` : ""}
        <circle cx="42.5" cy="${hy + 3}" r="2" fill="#ff8fa3" opacity="0.55"/><circle cx="57.5" cy="${hy + 3}" r="2" fill="#ff8fa3" opacity="0.55"/>
        ${forelock}${eye(46)}${eye(54)}
        ${muzzle}${extras}
      </g>
    </g>
  </svg>`;
}

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const GRAVITY = 1500; // px/s²
const W = 64;
const H = 56;

// layer: an element covering the page that the animals are put in.
// groundY(x): the y of the field's surface at x.
// count: how many animals to keep around. still: no movement at all.
export function startAnimals({ layer, groundY, count = 6, still = false, sleepy = () => false }) {
  const animals = [];
  let pointer = { x: innerWidth / 2, y: innerHeight / 2 };
  let running = true;
  let last = performance.now();
  let frame = 0;

  const perches = () =>
    [...document.querySelectorAll("[data-perch]")]
      .map((el) => ({ el, box: el.getBoundingClientRect() }))
      .filter((p) => p.box.width > 40 && p.box.height > 0);

  function setState(a, state, seconds) {
    a.state = state;
    a.el.dataset.state = state;
    a.until = seconds ? a.clock + seconds : Infinity;
  }

  function face(a, dir) {
    a.dir = dir;
    a.el.dataset.dir = dir > 0 ? "right" : "left";
  }

  function say(a, text) {
    a.bubble.textContent = text;
    a.bubble.classList.remove("show");
    void a.bubble.offsetWidth;
    a.bubble.classList.add("show");
  }

  function spawn(kind, { x, y, onGround = false } = {}) {
    kind ||= pick(SPECIES_NAMES);
    const species = SPECIES[kind];
    const el = document.createElement("div");
    el.className = `animal ${kind}`;
    el.innerHTML = draw(kind);
    const bubble = document.createElement("span");
    bubble.className = "says";
    el.append(bubble);
    el.style.setProperty("--scale", species.scale);
    const a = {
      kind,
      species,
      el,
      bubble,
      x: x ?? rand(40, innerWidth - 40),
      y: y ?? -rand(20, 300),
      vx: 0,
      vy: 0,
      dir: 1,
      perch: null,
      onGround: false,
      clock: 0,
      until: Infinity,
      landed: 0,
      state: "fall",
    };
    face(a, Math.random() < 0.5 ? 1 : -1);
    if (onGround) {
      a.y = groundY(a.x);
      a.onGround = true;
      setState(a, still ? pick(["stand", "graze"]) : "walk", rand(2, 6));
    } else {
      setState(a, "fall");
    }
    el.addEventListener("pointerdown", (e) => grab(a, e));
    layer.append(el);
    animals.push(a);
    place(a);
    return a;
  }

  function remove(a) {
    a.el.remove();
    animals.splice(animals.indexOf(a), 1);
  }

  function place(a) {
    const s = a.species.scale;
    a.el.style.transform = `translate(${a.x - (W * s) / 2}px, ${a.y - H * s}px)`;
  }

  // ---- being picked up -------------------------------------------------------

  function grab(a, e) {
    if (still) return;
    e.preventDefault();
    a.el.setPointerCapture(e.pointerId);
    a.perch = null;
    a.onGround = false;
    setState(a, "held");
    const s = a.species.scale;
    const grip = { dx: a.x - e.clientX, dy: a.y - e.clientY };
    let track = { x: e.clientX, y: e.clientY, t: performance.now(), vx: 0, vy: 0 };
    const move = (ev) => {
      const now = performance.now();
      const dt = Math.max(1, now - track.t) / 1000;
      track = { x: ev.clientX, y: ev.clientY, t: now, vx: (ev.clientX - track.x) / dt, vy: (ev.clientY - track.y) / dt };
      a.x = clamp(ev.clientX + grip.dx, (W * s) / 2, innerWidth - (W * s) / 2);
      a.y = ev.clientY + grip.dy;
      place(a);
    };
    const drop = () => {
      a.el.removeEventListener("pointermove", move);
      a.el.removeEventListener("pointerup", drop);
      a.el.removeEventListener("pointercancel", drop);
      a.vx = clamp(track.vx * 0.6, -700, 700);
      a.vy = clamp(track.vy * 0.6, -900, 900);
      setState(a, "fall");
    };
    a.el.addEventListener("pointermove", move);
    a.el.addEventListener("pointerup", drop);
    a.el.addEventListener("pointercancel", drop);
  }

  // ---- behaviour -------------------------------------------------------------

  function land(a, perch) {
    a.perch = perch;
    a.onGround = !perch;
    a.vx = 0;
    a.vy = 0;
    a.landed = a.clock;
    setState(a, "land", 0.28);
  }

  function decide(a) {
    if (sleepy() && Math.random() < 0.4) return setState(a, "nap", rand(9, 22)); // it's night
    const roll = Math.random();
    if (roll < 0.24) return setState(a, "graze", rand(2.5, 6));
    if (roll < 0.44) {
      setState(a, "look", rand(1.8, 4));
      if (Math.random() < 0.45) say(a, a.species.says);
      return;
    }
    if (roll < 0.52) return setState(a, "nap", rand(5, 11));
    if (roll < 0.62) {
      a.vy = -rand(260, 380);
      a.vx = a.dir * a.species.speed * 1.6;
      a.perch = null;
      a.onGround = false;
      return setState(a, "fall");
    }
    if (roll < 0.76) face(a, -a.dir);
    setState(a, "walk", rand(2.5, 8));
  }

  function step(a, dt, list) {
    a.clock += dt;
    if (a.state === "held") return;

    if (a.state === "fall") {
      const before = a.y;
      a.vy = Math.min(a.vy + GRAVITY * dt, 950);
      a.y += a.vy * dt;
      a.x += a.vx * dt;
      const half = (W * a.species.scale) / 2;
      if (a.x < half || a.x > innerWidth - half) {
        a.x = clamp(a.x, half, innerWidth - half);
        a.vx *= -0.5;
      }
      if (a.vy > 0) {
        // The highest thing we passed through on the way down.
        let hit = null;
        for (const p of list) {
          if (a.x < p.box.left + 4 || a.x > p.box.right - 4) continue;
          if (before <= p.box.top + 1 && a.y >= p.box.top && (!hit || p.box.top < hit.box.top)) hit = p;
        }
        const ground = groundY(a.x);
        if (hit && hit.box.top < ground) {
          a.y = hit.box.top;
          land(a, hit.el);
        } else if (a.y >= ground) {
          a.y = ground;
          land(a, null);
        }
      }
      return;
    }

    // Standing on something: stay on it as it moves, fall if it goes away.
    if (a.perch) {
      const p = list.find((q) => q.el === a.perch);
      if (!p || a.x < p.box.left - 2 || a.x > p.box.right + 2) {
        a.perch = null;
        a.vy = 0;
        return setState(a, "fall");
      }
      a.y = p.box.top;
      if (a.state === "walk") {
        a.x += a.dir * a.species.speed * dt;
        if (a.x <= p.box.left + 6 || a.x >= p.box.right - 6) {
          if (Math.random() < 0.6) {
            // Step off the edge.
            a.perch = null;
            a.vx = a.dir * a.species.speed * 1.2;
            a.vy = -90;
            return setState(a, "fall");
          }
          a.x = clamp(a.x, p.box.left + 7, p.box.right - 7);
          face(a, -a.dir);
        }
      }
    } else {
      if (a.state === "walk" || a.state === "leave") {
        a.x += a.dir * a.species.speed * (a.state === "leave" ? 1.5 : 1) * dt;
        const half = (W * a.species.scale) / 2;
        if (a.state === "leave") {
          if (a.x < -W || a.x > innerWidth + W) {
            remove(a);
            return spawn();
          }
        } else if (a.x < half + 6 || a.x > innerWidth - half - 6) {
          a.x = clamp(a.x, half + 7, innerWidth - half - 7);
          face(a, -a.dir);
        }
      }
      a.y = groundY(a.x);
      // After a good while in the field, wander off; a new one drops in.
      if (a.state === "walk" && a.clock - a.landed > a.stay) {
        face(a, a.x < innerWidth / 2 ? -1 : 1);
        return setState(a, "leave");
      }
    }

    if (a.clock >= a.until) {
      if (a.state === "land") return setState(a, "walk", rand(1.5, 5));
      decide(a);
    }
  }

  function tick(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    frame++;
    const list = perches();
    for (const a of [...animals]) {
      a.stay ??= rand(45, 110);
      if (!still) step(a, dt, list);
      else if (!a.perch) a.y = groundY(a.x);
      place(a);
      if (a.state === "look" || a.state === "held") {
        // Eyes follow the pointer.
        const dx = pointer.x - a.x;
        const dy = pointer.y - (a.y - 34 * a.species.scale);
        const d = Math.hypot(dx, dy) || 1;
        a.el.style.setProperty("--px", ((dx / d) * 1.1 * a.dir).toFixed(2) + "px");
        a.el.style.setProperty("--py", ((dy / d) * 1.1).toFixed(2) + "px");
      } else if (frame % 30 === 0) {
        a.el.style.removeProperty("--px");
        a.el.style.removeProperty("--py");
      }
    }
    requestAnimationFrame(tick);
  }

  const onMove = (e) => (pointer = { x: e.clientX, y: e.clientY });
  addEventListener("pointermove", onMove, { passive: true });

  // One of each to start with, as far as the count goes, then at random.
  const order = [...SPECIES_NAMES].sort(() => Math.random() - 0.5);
  for (let i = 0; i < count; i++) {
    const kind = order[i % order.length];
    if (still) spawn(kind, { x: ((i + 0.5) / count) * innerWidth, onGround: true });
    else setTimeout(() => running && spawn(kind, { y: -70 }), 250 + i * rand(450, 1100));
  }
  requestAnimationFrame((t) => {
    last = t;
    tick(t);
  });

  return {
    animals,
    stop() {
      running = false;
      removeEventListener("pointermove", onMove);
      for (const a of animals) a.el.remove();
      animals.length = 0;
    },
  };
}
