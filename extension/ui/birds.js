// The birds that cross the sky, drawn as the farm's animals are: puffy, lit
// from the top left, and with a face that is turned to you.
//
// Songbirds go in loose little groups, all of a kind or mixed, a few quick
// beats up and then a dip with their wings folded. Geese keep a V, wings
// slow and one after another. A crow goes alone, and glides.
//
// Now and then a few songbirds land (createRoost): on the fence, the barn's
// roof or the search box. They hop about, look round, peck and chirp, and are
// off when the pointer or an animal gets close. From sunset a few of them
// sleep on the fence and the barn. Or one comes down on the back of an animal
// that stands about, and rides along until it runs.
//
// The crow sits on the scarecrow's hat, and minds nobody: not the pointer, not
// the animals. When the rancher has seen off the rest he comes over to shoo it
// away too (see "shoo" in animals.js); once he is indoors it is back.
//
// While they sleep an owl is up on the barn: it turns its head, all the way
// round if need be, and watches your pointer, or the rancher.
//
// Geese go one way in autumn and come back in spring, and there are few in
// between; in spring there are more robins about.

import { critter } from "./chicks.js";
import { edge, shaded } from "./shade.js";

const INK = "#1c0e24";
const BIRDS = {
  bluebird: { body: "#5b9be0", wing: "#3f7cc4", belly: "#f2a067", beak: "#4a3550" },
  robin: { body: "#8a6248", wing: "#6e4a36", belly: "#ee6a35", beak: "#ffb23e", bib: true },
  goldfinch: { body: "#ffd23f", wing: "#4a3550", belly: "#ffe88a", beak: "#ff9a3e", cap: "#4a3550", bar: "#fff4e2" },
  crow: { body: "#4d4360", wing: "#3a3049", belly: "#5c5172", beak: "#ffb23e", tuft: true },
  goose: { body: "#fff4e2", wing: "#e3d6c6", belly: "#fffaf2", beak: "#ff9a3e", neck: true },
};
export const SONGBIRDS = ["bluebird", "robin", "goldfinch"];

const between = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const n = (v) => Number(v.toFixed(1));

// Facing right, on a 74×60 frame. light(hex): that colour as it is at this
// time of day. lands: with what it needs to sit as well as fly (.sat, .air),
// on a 74×74 frame with its feet at the bottom.
export function drawBird(kind, light = (hex) => hex, lands = false) {
  const s = Object.fromEntries(Object.entries(BIRDS[kind]).map(([k, v]) => [k, typeof v === "string" ? light(v) : v]));
  const part = (colour, width = 0.8) => `fill="shade(${colour})" stroke="${edge(colour)}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;
  const [x, y, r] = s.neck ? [56, 17, 8.2] : [45, 20, 9.6]; // its head
  const cheek = light("#ff8fa3");
  const feet = light("#e07a1c");
  const wing = (at, colour, bar) =>
    `<path d="M${at + 9} 25 C${at + 12} 14 ${at + 3} 3 ${at - 8} -2 Q${at - 11} 1 ${at - 8} 5 Q${at - 13} 6 ${at - 11} 11 Q${at - 15} 13 ${at - 11} 18 Q${at - 10} 25 ${at} 27 Q${at + 6} 28 ${at + 9} 25 Z" ${part(colour)}/>${bar ? `<path d="M${at - 7} 15 Q${at} 17 ${at + 7} 14" fill="none" stroke="${bar}" stroke-width="2.4" stroke-linecap="round"/>` : ""}`;
  const eye = (at) => `<g class="eye"><circle cx="${at}" cy="${y - 1.5}" r="2.6" ${part(light("#ffffff"), 0.5)}/><circle cx="${n(at + 0.4)}" cy="${y - 1.5}" r="1.5" fill="${INK}"/></g>`;
  const sat = (svg) => (lands ? `<g class="sat">${svg}</g>` : "");
  return shaded(`<svg viewBox="${lands ? "0 -19 74 74" : "0 0 74 60"}" aria-hidden="true"><g transform="translate(4 8)"><g class="whole">
      ${sat(`<path class="legs" d="M26 37 v9.4 m-3 0 h7.4 M33 37 v9.4 m-3 0 h7.4" stroke="${feet}" stroke-width="2" stroke-linecap="round" fill="none"/><path d="M15 27 L0 33 Q-1 37 3 38 L1 42 Q9 41 18 34 Z" ${part(s.wing)}/>`)}
      <g class="wing far air">${wing(33, `color-mix(in srgb, ${s.wing} 80%, ${INK})`)}</g>
      <g class="air"><path d="M15 27 L1 21 Q0 25 3 27 L1 31 Q8 35 17 33 Z" ${part(s.wing)}/>
      <path d="M17 37 l-6 2 M21 39 l-6 3" stroke="${feet}" stroke-width="2" stroke-linecap="round"/></g>
      ${s.neck ? `<path d="M38 25 L${x} ${y}" stroke="${edge(s.body)}" stroke-width="10.6" stroke-linecap="round"/><path d="M36 25 L${x} ${y}" stroke="${s.body}" stroke-width="9" stroke-linecap="round"/>` : ""}
      <ellipse cx="29" cy="28" rx="16.5" ry="11.5" ${part(s.body)}/><path d="M22 38 Q30 27 45 28 Q43 39 29 39.4 Q25 39.4 22 38 Z" fill="shade(${s.belly})"/>
      <g class="head">
        ${s.tuft ? `<path d="M${x - 3} ${y - 8} q-3 -6 -7 -6 q3 3 2 7 z M${x + 1} ${y - 8.6} q-1 -5 -5 -7 q2 4 1 7 z" ${part(s.wing, 0.6)}/>` : ""}
        <circle cx="${x}" cy="${y}" r="${r}" ${part(s.body)}/>
        ${s.cap ? `<path d="M${x - 7.6} ${y - 5.8} Q${x} ${y - 14.4} ${x + 7.6} ${y - 5.8} Q${x} ${y - 7.6} ${x - 7.6} ${y - 5.8} Z" fill="shade(${s.cap})"/>` : ""}
        ${s.bib ? `<path d="M${x - 7} ${y + 6.4} Q${x} ${y + 1} ${x + 8} ${y + 5} Q${x + 3} ${y + 9.6} ${x} ${y + 9.6} Q${x - 4} ${y + 9.4} ${x - 7} ${y + 6.4} Z" fill="shade(${s.belly})"/>` : ""}
        <circle cx="${n(x - 5.6)}" cy="${y + 3}" r="1.9" fill="${cheek}" opacity="0.6"/><circle cx="${x + 7}" cy="${y + 3}" r="1.7" fill="${cheek}" opacity="0.6"/>
        ${eye(n(x - 2.8))}${eye(n(x + 4.6))}
        ${s.neck ? `<path d="M${x - 2.4} ${y + 3} Q${x + 2} ${y + 0.4} ${x + 10} ${y + 3.6} Q${x + 3} ${y + 8} ${x - 2.4} ${y + 3} Z" ${part(s.beak, 0.6)}/>` : `<path d="M${x - 1.8} ${y + 2.6} Q${x + 1} ${y + 0.6} ${x + 3.8} ${y + 2.6} L${x + 1.6} ${y + 7.4} Z" ${part(s.beak, 0.6)}/>`}
      </g>
      <g class="wing air">${wing(27, s.wing, s.bar)}</g>
      ${sat(`<path d="M36 23 Q22 17 12 29 Q17 31 16 33 Q23 33 24 35 Q35 33 36 23 Z" ${part(s.wing)}/>${s.bar ? `<path d="M20 27.4 Q26 30 31.6 28.6" fill="none" stroke="${s.bar}" stroke-width="2" stroke-linecap="round"/>` : ""}`)}
    </g></g></svg>`);
}

// The owl, from the front, on a 74×74 frame with its feet at the bottom.
// .face slides across its head as it turns it.
function drawOwl() {
  const part = (colour, width = 0.8) => `fill="shade(${colour})" stroke="${edge(colour)}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;
  const [body, wing, pale] = ["#a9764a", "#80552f", "#f3dcb4"];
  const both = (svg) => `${svg}<g transform="translate(74 0) scale(-1 1)">${svg}</g>`;
  const eye = (x) => `<circle cx="${x}" cy="27" r="9.4" ${part(pale, 0.6)}/><g class="eye"><circle cx="${x}" cy="27" r="6.3" ${part("#ffc62e", 0.7)}/><g class="pupil"><circle cx="${x}" cy="27" r="3.7" fill="${INK}"/><circle cx="${x + 1.3}" cy="25.6" r="1.1" fill="#fff"/></g></g>`;
  const bars = [[31, 50], [37, 50], [43, 50], [34, 55.5], [40, 55.5], [31, 61], [37, 61], [43, 61]].map(([x, y]) => `M${x - 2} ${y} q2 2.6 4 0`).join(" ");
  return shaded(`<svg viewBox="0 0 74 74" aria-hidden="true"><defs><clipPath id="owl-head"><ellipse cx="37" cy="27" rx="19" ry="15.4"/></clipPath></defs><g class="whole">
      <g class="air">${both(`<g class="vane"><path d="M26 40 Q16 24 -6 26 Q-10 30 -6 34 Q-9 38 -4 41 Q-5 46 2 47 Q4 52 11 51 Q18 56 27 54 Z" ${part(wing)}/><path d="M22 43 Q12 33 0 34 M23 48 Q14 42 6 43" fill="none" stroke="${pale}" stroke-width="2" stroke-linecap="round" opacity="0.55"/></g>`)}</g>
      <path d="M30 64 L29 73 Q37 76 45 73 L44 64 Z" ${part(wing)}/>
      <ellipse cx="37" cy="51" rx="17" ry="19.5" ${part(body)}/><ellipse cx="37" cy="55" rx="11.4" ry="14" fill="shade(${pale})"/>
      <path d="${bars}" fill="none" stroke="${wing}" stroke-width="1.5" stroke-linecap="round" opacity="0.75"/>
      <g class="sat">${both(`<path d="M23 39 Q14 50 21 66 Q28 62 28 50 Q28 42 23 39 Z" ${part(wing)}/>`)}
      <path d="M29 72 v-3 M32 73 v-4 M35 72 v-3 M39 72 v-3 M42 73 v-4 M45 72 v-3" stroke="#e07a1c" stroke-width="2.4" stroke-linecap="round"/></g>
      <g class="head">${both(`<path d="M20 21 Q17 11 19 5 Q27 9 31 14 Z" ${part(wing, 0.7)}/>`)}
        <ellipse cx="37" cy="27" rx="19" ry="15.4" ${part(body)}/>
        <path d="M31 14.5 l1.6 4 M37 13.6 v4.4 M43 14.5 l-1.6 4" fill="none" stroke="${wing}" stroke-width="1.7" stroke-linecap="round"/>
        <g clip-path="url(#owl-head)"><g class="face">${eye(28.4)}${eye(45.6)}<path d="M34 28.6 Q37 26.4 40 28.6 L37 35.4 Z" ${part("#ffb23e", 0.6)}/></g></g>
      </g>
    </g></svg>`);
}

// One of the songbirds; in spring it is mostly robins.
const songbird = (season) => (season === "spring" && Math.random() < 0.4 ? "robin" : pick(SONGBIRDS));

// How each lot flies. size: across, next to the frame it is drawn on. row,
// side: how far each is behind and beside the one before. beat: seconds; for
// songbirds and crows the whole of a few beats and a glide.
const WAYS = {
  songbirds: { count: [2, 5], size: [0.51, 0.78], row: [44, 66], side: [16, 40], seconds: [15, 22], beat: [1.25, 1.7], drift: 0.12 },
  geese: { count: [5, 9], size: [0.61, 0.85], row: [50, 54], side: [25, 28], seconds: [26, 34], beat: [1.1, 1.1], drift: 0.05 },
  crow: { count: [1, 1], size: [0.72, 0.94], row: [0, 0], side: [0, 0], seconds: [18, 24], beat: [3, 3.6], drift: 0.16 },
};
const lot = (season) => {
  if (Math.random() < 0.16) return "crow";
  return Math.random() < ({ spring: 0.42, autumn: 0.42 }[season] ?? 0.1) ? "geese" : "songbirds";
};

// Sends some across `layer`, y down the page or wherever, and returns them;
// they are gone once over.
export function flyBy({ layer, light, season, way = lot(season), count, fromLeft, seconds, y = innerHeight * between(0.09, 0.36) }) {
  fromLeft ??= way === "geese" && season === "autumn" ? true : way === "geese" && season === "spring" ? false : Math.random() < 0.5;
  const w = WAYS[way];
  const u = Math.max(0.7, Math.min(1.35, innerHeight / 800));
  const size = between(...w.size) * u; // they are far off or near
  const many = count ?? Math.round(between(...w.count));
  const dir = fromLeft ? 1 : -1;
  const flock = document.createElement("div");
  flock.className = `flock ${way}`;
  if (!fromLeft) flock.classList.add("leftward");
  const all = songbird(season);
  const mixed = Math.random() < 0.5;
  const beat = between(...w.beat);
  let back = 0;
  for (let i = 0; i < many; i++) {
    const kind = way === "geese" ? "goose" : way === "crow" ? "crow" : mixed ? SONGBIRDS[(SONGBIRDS.indexOf(all) + i) % 3] : all;
    const row = Math.ceil(i / 2);
    const dx = -dir * row * between(...w.row) * size;
    const dy = (i % 2 ? 1 : -1) * row * between(...w.side) * size;
    back = Math.max(back, Math.abs(dx));
    const bird = document.createElement("div");
    bird.className = `bird ${kind}`;
    // In a V each beats a little after the one in front of it; else any how.
    const mine = way === "geese" ? beat : beat * between(0.92, 1.08);
    const late = way === "geese" ? 10 * beat - row * 0.16 : between(0, 4);
    bird.style.cssText = `left:${n(dx - 37 * size)}px; top:${n(dy - 30 * size)}px; width:${n(74 * size)}px; height:${n(60 * size)}px; --beat:${mine.toFixed(2)}s; --late:-${late.toFixed(2)}s`;
    bird.innerHTML = drawBird(kind, light);
    flock.append(bird);
  }
  layer.append(flock);
  const over = 60 * size;
  const [from, to] = fromLeft ? [-over, innerWidth + back + over] : [innerWidth + over, -back - over];
  const drift = between(-0.5, 0.5) * innerHeight * w.drift;
  const flight = flock.animate([{ transform: `translate(${n(from)}px, ${n(y)}px)` }, { transform: `translate(${n(to)}px, ${n(y + drift)}px)` }], { duration: (seconds ?? between(...w.seconds)) * 1000, easing: "linear" });
  flight.finished.then(() => flock.remove(), () => flock.remove());
  return flock;
}

// ---- the ones that land ----

const SAYS = { bluebird: ["tweet!", "chirp!"], robin: ["cheer up!", "tweet!"], goldfinch: ["potato chip!", "tweet!"], crow: ["caw!"], owl: ["hoo-hoo!", "hoo!"] };
const WIDE = 74; // their frame
const MOST = 4; // by day, at once
const SHY = 74; // px: the pointer is too close
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Riding along: what an animal can be doing for one to come to it, and for one
// to stay on. When it hops ("fall") the bird flutters over it and comes down
// again; anything else is too much for it.
const STANDS = ["graze", "look", "nap", "stand"];
const CALM = [...STANDS, "walk", "land", "fall", "nuzzle", "pair", "watch", "shiver", "swelter"];
// Where the feet go on an animal's back, just behind its middle, when it faces
// `side` (1 right, -1 left, or on the way round). See draw() in animals.js.
function backOf(a, side = a.dir) {
  const top = a.species.wool ? 15.5 : a.species.tall ? 15.7 : 19.7;
  return { x: a.x - 10 * side * a.scale, y: a.y - (56 - top) * a.scale, k: 0.5 * a.depth, z: a.z ?? 8 };
}

// layer: the animals'. spots(): where one can sit just now, [{ key, place:
// "fence", "roof", "box", "hat" (the crow's) or "peak" (the owl's), x, y (its feet), k (its size), z }]. farm(): the
// animals, or null. awake(): whether it is day for birds. rough(): rain or
// snow, which they sit out elsewhere. season(): see seasonAt(). on(): whether they may land at all.
// still: with nothing to move.
export function createRoost({ layer, spots, farm, awake, rough, on, season, still }) {
  let birds = []; // { kind, c, key, place, x, y, k, z, dir, state: "in" | "sat" | "out", … }
  let running = false;
  let last = 0;
  let settled = false; // those that were here already when the page opened
  let next = performance.now() + between(8, 20) * 1000;
  const want = 2 + Math.floor(Math.random() * 3); // that sleep here
  let grudge = false; // the crow has been shooed off, and will be back
  let crowAt = Infinity; // when
  let owlAt = null; // when the owl comes, this evening
  let hushed = false; // Memorial Day, for a minute
  const pointer = { x: -1e4, y: -1e4, at: -1e9 };
  addEventListener("pointermove", (e) => Object.assign(pointer, { x: e.clientX, y: e.clientY, at: performance.now() }), { passive: true });

  const sat = () => birds.filter((b) => b.state === "sat");
  const small = () => birds.filter((b) => SONGBIRDS.includes(b.kind));
  const about = (kind) => birds.some((b) => b.kind === kind && b.state !== "out");
  const show = (b) => b.c.show({ x: b.x, y: b.y, scale: b.k, dir: b.kind === "owl" ? 1 : b.dir, z: b.state === "sat" ? b.z : 8 });

  // ---- what they are shy of ----
  const byPointer = (s) => performance.now() - pointer.at < 1500 && Math.hypot(s.x - pointer.x, s.y - 16 * s.k * 2 - pointer.y) < SHY;
  // An animal that is on the same thing or right behind it, or the rancher.
  // room: how much further off it still counts.
  function byAnimal(s, room = 0) {
    const f = farm();
    if (!f) return null;
    const close = (a, wide) => Math.abs(a.x - s.x) < wide && a.y > s.y - 30 && a.y < s.y + 52;
    if (f.rancher && (close(f.rancher, 100) || (s.place === "roof" && Math.abs(f.rancher.x - s.x) < 110))) return f.rancher;
    return f.animals.find((a) => close(a, 16 + 24 * a.scale + room)) || null;
  }
  const taken = (s, but) => birds.some((b) => b !== but && b.state !== "out" && Math.hypot(b.x1 - s.x, b.y1 - s.y) < WIDE * 0.42 * (b.k + s.k));
  // The backs one could come down on: not a dog's, and not a little one's.
  const backs = () =>
    (farm()?.animals ?? [])
      .filter((a) => a.kind !== "dog" && a.grown > 0.9 && STANDS.includes(a.state) && a.x > 60 && a.x < innerWidth - 60 && !birds.some((b) => b.on === a && b.state !== "out"))
      .map((a) => ({ key: `back-${a.id}`, place: "back", on: a, ...backOf(a) }));
  const free = (but, room) => [...spots(), ...(awake() ? backs() : [])].filter((s) => !taken(s, but) && (["hat", "peak"].includes(s.place) || (!byPointer(s) && !(s.on ? farm().rancher : byAnimal(s, room)))));

  function add(kind, s) {
    const c = critter(layer, `visitor ${kind}`, kind === "owl" ? drawOwl() : drawBird(kind, undefined, true), WIDE);
    const b = { kind, c, dir: Math.random() < 0.5 ? 1 : -1, state: "sat", idle: between(0.4, 2), stay: between(25, 70), peek: 0 };
    c.el.style.setProperty("--late", `-${between(0, 7).toFixed(2)}s`);
    sit(b, s);
    birds.push(b);
    return b;
  }
  // x1, y1: where it sits, or is on its way to.
  function sit(b, s) {
    Object.assign(b, { key: s.key, place: s.place, on: s.on, x: s.x, y: s.y, x1: s.x, y1: s.y, k: s.k, z: s.z });
  }
  // Along a bow from where it is to x, y in so many seconds.
  function fly(b, state, [x, y], [cx, cy], seconds) {
    Object.assign(b, { state, t: 0, seconds, from: [b.x, b.y], bend: [cx, cy], to: [x, y] });
  }

  // Some come down together, next to each other, somewhere or on `at` (a
  // place); on an animal's back, one; on the hat, the crow, and on the peak, at
  // night, the owl, if asked for.
  // Returns how many.
  function arrive(many = pick([1, 1, 2, 2, 3]), at = null) {
    const all = free(null, 60);
    const dark = !awake();
    const places = (at ? [at] : ["fence", "fence", "fence", "box", "box", "roof", "back", "back", "back"]).filter((p) => !(dark ? ["box", "hat"] : ["peak"]).includes(p) && all.some((s) => s.place === p));
    if (!places.length) return 0;
    const place = pick(places);
    const first = pick(all.filter((s) => s.place === place));
    const near = all.filter((s) => s.place === place).sort((a, b) => Math.abs(a.x - first.x) - Math.abs(b.x - first.x));
    const lone = { hat: "crow", peak: "owl" }[place];
    const kind = lone || songbird(season());
    const alike = lone || Math.random() < 0.6;
    const side = first.x < innerWidth * 0.3 ? 1 : first.x > innerWidth * 0.7 ? -1 : pick([1, -1]); // 1: flying left, from the right
    if (place === "back") many = Math.min(many, 1);
    let came = 0;
    for (const s of near) {
      if (came >= many) break;
      if (taken(s)) continue;
      const b = add(alike ? kind : SONGBIRDS[(SONGBIRDS.indexOf(kind) + came) % 3], s);
      b.x = side > 0 ? innerWidth + 50 + came * 46 : -50 - came * 46;
      b.y = innerHeight * between(0.06, 0.3) + came * 14;
      b.dir = -side;
      const far = Math.hypot(b.x - s.x, b.y - s.y);
      fly(b, "in", [s.x, s.y], [s.x + side * 150, s.y + 6], clamp(far / 250, 1.6, 5) + came * 0.25);
      show(b);
      came++;
    }
    run();
    return came;
  }
  // Off, away from what it was (an x), or wherever it likes.
  function leave(b, from) {
    if (b.state === "out") return;
    const dir = from === undefined || from === b.x ? pick([1, -1]) : Math.sign(b.x - from);
    b.dir = dir;
    const x = dir > 0 ? innerWidth + 60 : -60;
    fly(b, "out", [x, innerHeight * between(0.04, 0.2)], [b.x + dir * 70, b.y - 50], clamp(Math.abs(x - b.x) / 330, 1, 4));
  }
  // Whether the animal it is on, or on its way to, will still have it; if not
  // it is off.
  function carried(b) {
    const a = b.on;
    const f = farm();
    if (!f?.animals.includes(a) || a.state === "leave") leave(b);
    else if (!CALM.includes(a.state)) fright(b, f.rancher?.x);
    else if (f.rancher && Math.abs(f.rancher.x - b.x) < 100) fright(b, f.rancher.x);
    return b.state !== "out";
  }
  // One takes fright and the ones beside it go with it.
  function fright(b, from) {
    b.c.say("!");
    leave(b, from);
    for (const o of sat()) if (SONGBIRDS.includes(o.kind) && Math.abs(o.x - b.x) < 150 && Math.abs(o.y - b.y) < 60 && !(o.goes > 0)) Object.assign(o, { goes: between(0.08, 0.45), after: from });
  }

  // ---- sitting about ----
  function hop(b, to) {
    b.dir = Math.sign(to.x - b.x) || b.dir;
    b.hop = { t: 0, x: b.x, y: b.y, s: to };
    Object.assign(b, { x1: to.x, y1: to.y });
    b.c.pose("hop");
  }
  const beside = (b, room) => free(b, room).filter((s) => s.place === b.place && Math.abs(s.x - b.x) > 8 && Math.abs(s.x - b.x) < 58);
  function idle(b, dt) {
    if (b.goes > 0 && (b.goes -= dt) <= 0) return leave(b, b.after);
    if (b.hop) {
      b.hop.t = Math.min(1, b.hop.t + dt / 0.26);
      const { t, x, y, s } = b.hop;
      b.x = x + (s.x - x) * t;
      b.y = y + (s.y - y) * t - Math.sin(Math.PI * t) * 20 * b.k;
      if (t === 1) {
        b.hop = null;
        sit(b, s);
        b.c.pose("sit");
      }
      return;
    }
    if (!awake()) {
      // Asleep. The pointer beside one gets it to open an eye.
      if (b.place === "box") return leave(b);
      if ((b.peek -= dt) <= 0 && byPointer(b)) b.peek = 2.2;
      if (b.idle > 0) b.idle -= dt;
      else b.c.pose(b.peek > 0 ? "peek" : "sleep");
      return;
    }
    if (["sleep", "peek"].includes(b.c.el.dataset.pose)) {
      if (b.woke === undefined) b.woke = between(0, 6);
      if ((b.woke -= dt) > 0) return;
      Object.assign(b, { woke: undefined, stay: between(10, 40), idle: between(1, 3) });
      b.c.pose("sit");
      return b.c.say(pick(SAYS[b.kind]));
    }
    if (byPointer(b)) return fright(b, pointer.x);
    const a = byAnimal(b, 14);
    if (a) {
      // Out of the way of one that strolls by, if there is room; else away.
      const calm = a !== farm().rancher && !["flee", "hurry", "held", "fall", "land", "leave", "roll", "charge"].includes(a.state);
      const to = calm && beside(b, 14).filter((s) => Math.sign(s.x - b.x) === Math.sign(b.x - a.x)).sort((p, q) => Math.abs(q.x - a.x) - Math.abs(p.x - a.x))[0];
      if (to) return hop(b, to);
      if (!calm || byAnimal(b)) return fright(b, a.x);
    }
    if ((b.stay -= dt) < 0) return leave(b);
    if ((b.idle -= dt) > 0) return;
    b.idle = between(1.1, 3.6);
    const what = Math.random();
    if (what < 0.32) {
      const to = pick(beside(b, 14));
      if (to) return hop(b, to);
    }
    if (what < 0.5) b.dir = -b.dir;
    b.c.pose(what < 0.5 ? "sit" : what < 0.72 ? "look" : what < 0.88 ? "peck" : "sit");
    if (what >= 0.88) b.c.say(pick(SAYS[b.kind]));
  }
  // The crow on the hat: it looks at whoever comes near, and stays.
  function lord(b, dt) {
    if (!awake() || (b.stay -= dt) < 0) return leave(b);
    b.mute = (b.mute ?? 0) - dt;
    if (b.eyeing) return; // the rancher
    if (byPointer(b)) {
      if (Math.abs(pointer.x - b.x) > 6) b.dir = Math.sign(pointer.x - b.x);
      b.c.pose("stare");
      if (b.mute <= 0) b.c.say(pick(["caw?", "…"]));
      Object.assign(b, { mute: Math.max(b.mute, 6), idle: 1.4 });
      return;
    }
    if ((b.idle -= dt) > 0) return;
    b.idle = between(1.3, 3.8);
    const what = Math.random();
    if (what < 0.2) b.dir = -b.dir;
    b.c.pose(what < 0.4 ? "sit" : what < 0.62 ? "look" : what < 0.84 ? "peck" : "sit");
    if (what >= 0.84) b.c.say(pick(SAYS.crow));
  }
  // The owl on the barn.
  function keep(b, dt) {
    if (awake()) return leave(b);
    b.mute = (b.mute ?? 0) - dt;
    // Its eyes go to what moves: your pointer when it isn't far, or the rancher.
    const man = farm()?.rancher;
    const eyes = b.y - 47 * b.k;
    const moving = performance.now() - pointer.at < 2500 && Math.hypot(pointer.x - b.x, pointer.y - eyes) < 340;
    const [x, y] = moving ? [pointer.x, pointer.y] : man ? [man.x, man.y - 50 * man.scale] : [];
    if (x !== undefined) {
      const [dx, dy] = [x - b.x, y - eyes];
      const far = Math.hypot(dx, dy) || 1;
      b.c.el.style.setProperty("--px", `${((dx / far) * 2.4).toFixed(1)}px`);
      b.c.el.style.setProperty("--py", `${((dy / far) * 2).toFixed(1)}px`);
      b.c.pose(dx < -45 ? "left" : dx > 45 ? "right" : "sit");
      if (moving && far < SHY * 0.8 && b.mute <= 0) (b.c.say("hoo?"), (b.mute = 8));
      b.idle = 1.2;
      return;
    }
    if ((b.idle -= dt) > 0) return;
    for (const v of ["--px", "--py"]) b.c.el.style.removeProperty(v);
    const what = Math.random();
    const spins = what >= 0.6 && what < 0.74 && b.c.el.dataset.pose === "sit";
    b.idle = spins ? 2.4 : between(1.6, 4.4);
    b.c.pose(what < 0.25 ? "left" : what < 0.5 ? "right" : spins ? "spin" : "sit");
    if (what >= 0.8) b.c.say(pick(SAYS.owl));
  }
  const crow = () => birds.find((b) => b.kind === "crow" && b.state === "sat");
  // For the rancher: where the crow is, if it is; how it looks at him (at x)
  // when he shouts; and how it goes in the end.
  function pest() {
    const b = crow();
    if (!b) return null;
    return {
      x: b.x,
      stare(x) {
        Object.assign(b, { eyeing: true, dir: Math.sign(x - b.x) || 1, stay: Math.max(b.stay, 10) });
        b.c.pose("stare");
        b.c.say("caw?");
      },
      go(x) {
        b.c.say("caw!");
        leave(b, x);
        grudge = true;
      },
    };
  }

  // On an animal's back.
  function ride(b, dt) {
    if (b.goes > 0 && (b.goes -= dt) <= 0) return leave(b, b.after);
    if (!carried(b)) return;
    if (byPointer(b)) return fright(b, pointer.x);
    if (!awake() || (b.stay -= dt) < 0) return leave(b);
    const a = b.on;
    // When the animal turns round, a hop to what is now the back of it.
    b.side ??= a.dir;
    const turning = b.side !== a.dir;
    if (turning) {
      b.dir = a.dir;
      b.side = clamp(b.side + (a.dir * 2 * dt) / 0.32, -1, 1);
    }
    const hops = a.state === "fall";
    if (hops && !b.hops && Math.random() < 0.4) b.c.say("whoa!");
    b.hops = hops;
    b.up = clamp((b.up ?? 0) + (hops ? 70 : -45) * dt, 0, 15);
    b.sink = (b.sink ?? 0) + ((a.state === "nap" ? 7 : 0) - (b.sink ?? 0)) * Math.min(1, dt * 9); // it lies lower
    const at = backOf(a, b.side);
    Object.assign(b, at, { y: at.y + b.sink * a.scale - b.up - (1 - b.side ** 2) * 13 * b.k * 2 });
    Object.assign(b, { x1: b.x, y1: b.y });
    if (hops || b.up > 0 || turning) {
      b.c.pose(hops ? "fly" : b.up > 0 ? "land" : "hop");
      b.idle = Math.min(b.idle, 0.3);
      return;
    }
    if (["fly", "land", "hop"].includes(b.c.el.dataset.pose)) b.c.pose("sit");
    if ((b.idle -= dt) > 0) return;
    b.idle = between(1.1, 3.4);
    const what = Math.random();
    if (what < 0.1) b.dir = -b.dir;
    b.c.pose(what < 0.35 ? "sit" : what < 0.58 ? "look" : what < 0.86 ? "peck" : "sit");
    if (what >= 0.86) b.c.say(pick(SAYS[b.kind]));
  }
  function wing(b, dt) {
    if (b.state === "in" && b.on) {
      // It may have walked on meanwhile.
      if (!carried(b)) return;
      const { x, y } = backOf(b.on);
      b.to = [x, y];
      Object.assign(b, { x1: x, y1: y });
    }
    b.t = Math.min(1, b.t + dt / b.seconds);
    // Slowing down to land; getting faster on the way out.
    const e = b.state === "in" ? 1 - (1 - b.t) ** 1.7 : b.t ** 1.35;
    const at = (i) => (1 - e) ** 2 * b.from[i] + 2 * e * (1 - e) * b.bend[i] + e * e * b.to[i];
    [b.x, b.y] = [at(0), at(1)];
    b.c.pose(b.state === "in" && (1 - b.t) * b.seconds < 0.5 ? "land" : "fly");
    if (b.t < 1) return;
    if (b.state === "out") {
      b.c.el.remove();
      birds = birds.filter((o) => o !== b);
      return;
    }
    b.state = "sat";
    b.idle = between(0.8, 2.4);
    b.c.pose("sit");
  }
  // Still, unless what it is on is gone.
  function stay(b) {
    if (b.on && !carried(b)) return;
    if (!["sleep", "peek"].includes(b.c.el.dataset.pose)) b.c.pose("sit");
  }
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); // a hidden page stops where it is
    last = now;
    for (const b of [...birds]) {
      if (b.state === "sat" && hushed && !b.hop && !(b.on && b.on.state === "fall")) stay(b);
      else if (b.state === "sat") (b.on ? ride : b.kind === "crow" ? lord : b.kind === "owl" ? keep : idle)(b, dt);
      else wing(b, dt);
      show(b);
    }
    if (birds.length) requestAnimationFrame(frame);
    else running = false;
  }
  function run() {
    if (running || still || !birds.length) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }

  function tick() {
    if (document.hidden) return;
    const may = on() && !rough();
    if (!may && !still) {
      for (const b of birds) if (b.state !== "out") leave(b);
      return;
    }
    // What they sit on may have moved, or be gone.
    if (birds.length) {
      const now = new Map(spots().map((s) => [s.key, s]));
      for (const b of sat()) {
        if (b.hop || b.on) continue;
        const s = now.get(b.key);
        if (s) sit(b, s);
        else if (still) b.gone = true;
        else leave(b);
      }
    }
    const night = !awake();
    if (still) {
      // One or two on the fence or the barn, and that is all.
      for (const b of birds) if (b.gone || !may) b.c.el.remove();
      birds = birds.filter((b) => !b.gone && may);
      if (!night) for (const b of birds.filter((b) => b.kind === "owl")) b.c.el.remove();
      if (!night) birds = small();
      if (may && night) owl();
      if (may) here(2);
      for (const b of birds) {
        b.c.pose(night && b.kind !== "owl" ? "sleep" : "sit");
        show(b);
      }
      return;
    }
    if (grudge && !farm()?.rancher) {
      grudge = false;
      crowAt = performance.now() + between(4, 9) * 1000;
    }
    if (performance.now() > crowAt) {
      crowAt = Infinity;
      if (!about("crow")) arrive(1, "hat");
    }
    if (hushed) return; // nobody comes
    const many = small().filter((b) => b.state !== "out").length;
    if (night) {
      if (!settled) {
        // They have been asleep for a while when the page opens.
        owl();
        here(want);
        for (const b of small()) b.c.pose("sleep");
        for (const b of birds) show(b);
        run();
      } else if (many < want && performance.now() > next) {
        arrive(1); // home for the night
        next = performance.now() + between(5, 14) * 1000;
      }
      owlAt ??= performance.now() + between(3, 12) * 1000;
      if (!about("owl") && performance.now() > owlAt) arrive(1, "peak");
    } else if (performance.now() > next) {
      const visit = Math.random() < 0.25 && !about("crow") && arrive(1, "hat");
      if (!visit && many < MOST) arrive(Math.min(MOST - many, pick([1, 1, 2, 2, 3])));
      next = performance.now() + between(35, 90) * 1000;
    }
    if (!night) owlAt = null;
    settled = true;
  }
  // The owl simply there.
  function owl() {
    const s = spots().find((s) => s.place === "peak");
    if (s && !about("owl")) add("owl", s);
  }
  // So many of them simply here.
  function here(many) {
    const first = SONGBIRDS.indexOf(songbird(season()));
    for (let have = small(); have.length < many; have = small()) {
      const all = spots().filter((s) => ["fence", "roof"].includes(s.place) && !taken(s));
      // Side by side, mostly.
      const next = have.length ? all.filter((s) => s.place === have[0].place).sort((a, b) => Math.abs(a.x - have[0].x) - Math.abs(b.x - have[0].x))[0] : null;
      const s = next && (still || Math.random() < 0.7) ? next : pick(all.filter((s) => s.place === "fence")) || pick(all);
      if (!s) return;
      add(SONGBIRDS[(first + have.length) % 3], s).idle = 0;
    }
  }

  setInterval(tick, 1000);
  setTimeout(tick, 60); // once the farm has been drawn
  return {
    arrive,
    pest,
    // For a while they all sit still, or do again as they like.
    hush: (on) => (hushed = on),
    // Those on it, or on their way to it, are off. No place: all of them.
    scare(place, from) {
      for (const b of birds) if (!place || b.place === place) leave(b, from);
    },
    get all() {
      return birds;
    },
  };
}
