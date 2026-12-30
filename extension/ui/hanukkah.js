// Hanukkah on the farm (docs/holidays.md). What it all looks like is in
// menorah.js.
//
// At sundown each evening the rancher lights the helper from the barn's old
// lantern, and with it one lamp more than the night before, the newest first,
// from a ladder somebody pushes along for him. The old lantern had oil for one
// night. Every evening they have something to say about that, and on the eighth
// they dance. By day, or any time, there is a dreidel to play for chocolate
// coins. Double-click the barn and he brings out a bigger one.

import { dreidelLetters, dreidelTurn, hanukkah, lightingAt } from "../lib/holidays.js";
import { coin, coins, dreidel, dreidelSides, LADDER, ladder, lampAt, LANTERN, LETTER, MENORAH, oldLantern } from "./menorah.js";
import { shaded } from "./shade.js";

const n = (v) => v.toFixed(1);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const upTo = (many) => Array.from({ length: many }, (_, i) => i + 1);

const K = 1.15; // how big things are on the nearest field
const BURNT_OUT = 3600; // so long after midnight
const PURSE = 10; // coins each begins with
const HOLD = { x: 28, y: 39 }; // the flame of a lantern in his hand, from his feet
const KEPT = "tabstead.hanukkah"; // { year, you, pot, seats: [{ kind, coins }] }
const PUSHERS = ["bull", "horse", "cow", "pig", "sheep", "goat", "dog"];
const COUNT = ["", "that's one.", "two.", "three.", "four. halfway.", "five.", "six.", "seven. one to go.", "all eight."];

// What is said about the old lantern on each night, once the lamps are lit:
// "r" is him, a number one of those looking on. [who, words, how he stands]
const LINES = {
  1: [["r", "well, that's the last of the oil.", "peer"], [0, "is there any more?"], ["r", "not till next week. it's good for tonight."], [1, "and tomorrow?"], ["r", "…we'll see."]],
  2: [["r", "huh. it's still going.", "peer"], [0, "you said one night."], ["r", "it WAS one night."]],
  3: [["r", "all right. who filled it up?", "peer"], [0, "not me."], [1, "not me."], [2, "I don't have hands."], ["r", "…huh.", "scratch"]],
  4: [["r", "it can't still be…", "peer"], [0, "maybe don't look at it."], ["r", "why not?"], [1, "it might notice."]],
  5: [["r", "let's see how much is in there.", "peer"], ["r", "…it's empty.", "peer"], [0, "check again."], ["r", "still empty.", "peer"], [1, "nobody tell it."]],
  6: [["r", "the store got its oil in today."], [0, "did you buy some?"], ["r", "didn't like to interrupt.", "peer"]],
  7: [["r", "one more night. nobody breathe on it.", "peer"], [0, "ah…"], [0, "ah…"], [1, "NO—"], [0, "CHOO!"], ["r", "…it's still going.", "peer"], [1, "nobody move till tomorrow."]],
};

// now(), timeZone: the clock the holidays go by (null when off). layer: the
// animals' layer. farm(): the animals. barn(): { door }. grounds: the fields,
// furthest first, [y(x)]. light(hex, keep): a colour in the light there is.
// glow(): how much a lamp lights up, 0 to 1. place(): the sky's. cards(): the box
// the workspace cards are in, if there are any.
// redraw(): draw the scene again. still: with nothing to move.
export function startHanukkah({ now, timeZone, layer, farm, barn, grounds, light, glow, place, cards, redraw, still }) {
  let was = null; // "year", while it is on
  let kept = null;
  let last = null; // seconds into the day, the last time it was looked at
  let duty = null; // what is going on: { name, end(), … }: "lighting", "dreidel" or "giant"
  let due = null; // { night, since } while he can't come out to light them yet
  let oil = null; // the old lantern: { el, looks }
  let toy = null; // the dreidel in the grass
  let drawn = null; // what the scene was last drawn with
  let hours = null;
  const letters = dreidelLetters(timeZone);

  const today = () => hanukkah(now(), timeZone, place());
  // When the lamps are lit that day.
  function at(p) {
    const { lat, lon } = place();
    const key = `${p.year} ${p.night} ${lat} ${lon}`;
    if (hours?.key !== key) hours = { key, at: lightingAt(p.year, p.night, timeZone, { lat, lon }) };
    return hours.at;
  }
  const burning = (p) => !!p.night && p.seconds >= at(p) && !due;
  // Where everything stands: the menorah left of the cards, the old lantern
  // next to it, and the dreidel in the middle.
  function spots() {
    const w = innerWidth;
    const u = clamp(innerHeight / 800, 0.7, 1.35);
    let k = Math.min(u, (w * 0.3) / (2 * MENORAH.half));
    let x = Math.max(MENORAH.half * k + 10, w * 0.11);
    // Smaller where the workspace cards come down beside it, unless they leave
    // next to nothing.
    const box = cards();
    const free = box && box.bottom + 6 > grounds[2](x) + 10 * u - MENORAH.tall * k ? box.left - 6 : w;
    const fits = (free - 14) / (2 * MENORAH.half);
    if (x + MENORAH.half * k > free - 4 && fits > 0.5) (k = Math.min(k, fits)), (x = Math.min(x, free - 4 - MENORAH.half * k));
    const post = x + (MENORAH.half + 30) * k;
    // The old lantern: nearer, if it would hang in front of a card.
    let foot = grounds[2](post) + 6 * u;
    const under = box && post + 24 * k > box.left ? box.bottom + 4 + (LANTERN.tall - 8) * k - foot : 0;
    if (under > 0 && under < 48 * u) foot += under;
    return { u, k, x, y: grounds[2](x) + 10 * u, post, foot, him: post + LANTERN.x * k + 32, toy: clamp(w * 0.53, Math.min(post + 230, w - 180), w - 180) };
  }
  function lamps() {
    const p = today();
    if (!p) return null;
    if (duty?.lamps) return duty.lamps;
    if (p.day && p.seconds < BURNT_OUT) return { lit: upTo(p.day), helper: "lit" }; // still last night's
    return burning(p) ? { lit: upTo(p.night), helper: "lit" } : { lit: [], helper: "out" };
  }
  // The old lantern: "low", "lit", "dying" or "dry".
  function level(p) {
    if (duty?.oil) return duty.oil;
    if (p.day === 0 && !burning(p)) return "low";
    return p.day === 8 || (p.night === 8 && burning(p)) ? "dry" : "lit";
  }

  function recall(year) {
    let old = null;
    try {
      old = JSON.parse(localStorage.getItem(KEPT));
    } catch {}
    const good = old?.year === year && [old.you, old.pot].every((v) => Number.isInteger(v) && v >= 0) && Array.isArray(old.seats) && old.seats.every((s) => Number.isInteger(s?.coins));
    kept = good ? old : { year, you: PURSE, pot: 0, seats: [] };
  }
  const keep = () => localStorage.setItem(KEPT, JSON.stringify(kept));

  // Something that goes on for a while, and can be called off: end() puts back
  // whoever is in it. wait() and until() never come back after that. tidy():
  // what else there is to put away. each(dt): every frame.
  function begin(name, tidy = () => {}) {
    const f = farm();
    const timers = new Set();
    let frame = 0;
    const me = {
      name,
      f,
      who: [],
      each: null,
      wait: (seconds) => new Promise((done) => timers.add(setTimeout(done, seconds * 1000))),
      async until(what, most = 6) {
        for (let i = 0; i < most * 10 && !what(); i++) await me.wait(0.1);
      },
      drop: (a) => (me.who = me.who.filter((b) => b !== a)),
      let: (a, state, seconds) => (me.drop(a), a.job && (f.put(a, "posted"), f.release(a, state, seconds))),
      end() {
        if (duty !== me) return;
        duty = null;
        timers.forEach(clearTimeout);
        clearInterval(watch);
        cancelAnimationFrame(frame);
        for (const a of [...me.who]) me.let(a);
        tidy(me);
        f?.rancher?.el.classList.remove("up-ladder");
        f?.sendIn();
        redraw();
      },
    };
    const watch = setInterval(() => (farm() !== f || !today()) && me.end(), 250);
    let before = performance.now();
    duty = me;
    const run = (t) => {
      const dt = clamp((t - before) / 1000, 0, 0.05);
      before = t;
      me.each?.(dt);
      if (duty === me) frame = requestAnimationFrame(run);
    };
    frame = requestAnimationFrame(run);
    return me;
  }
  const quip = (f, words) => f.rancher && f.rancherSay(words);
  const free = (f) => f.animals.filter((a) => !a.job && !a.errand && a.grown > 0.5);

  // Words that belong to no animal.
  function call(x, y, what) {
    const box = document.createElement("div");
    box.className = "calls";
    const says = document.createElement("span");
    says.className = "says show slow";
    says.textContent = what;
    box.append(says);
    layer.append(box);
    says.style.left = `${n(clamp(x, 110, innerWidth - 110))}px`;
    says.style.top = `${n(y)}px`;
    setTimeout(() => box.remove(), 3000);
  }
  function note(x, y) {
    const el = document.createElement("div");
    el.className = "note";
    el.textContent = pick(["♪", "♫", "♩", "♬"]);
    el.style.cssText = `left:${x.toFixed(0)}px; top:${y.toFixed(0)}px; z-index:9; --drift:${rand(-14, 34).toFixed(0)}px`;
    layer.append(el);
    setTimeout(() => el.remove(), 2300);
  }

  // ---- the old lantern ----

  function hang(p) {
    if (!oil) {
      const el = layer.appendChild(Object.assign(document.createElement("div"), { className: "old-lantern" }));
      el.addEventListener("click", asked);
      oil = { el, looks: "" };
    }
    const s = spots();
    const g = glow();
    const looks = `${light("#8a8a8a", 0.3)} ${g.toFixed(2)}`;
    if (looks !== oil.looks) {
      oil.looks = looks;
      oil.el.innerHTML = shaded(oldLantern(light, g));
    }
    oil.el.dataset.oil = level(p);
    oil.el.style.width = `${n(LANTERN.wide * s.k)}px`;
    oil.el.style.transform = `translate(${n(s.post - (LANTERN.wide / 2) * s.k)}px, ${n(s.foot - (LANTERN.tall - 2) * s.k)}px)`;
  }
  function asked() {
    const p = today();
    if (!p || duty?.name === "lighting") return;
    const s = spots();
    const nights = burning(p) ? p.night : p.day;
    const words = { low: "about one night's worth in there.", lit: nights === 1 ? "still going, the next morning." : `${nights} nights on one night's oil.`, dry: "bone dry. it did its bit." }[level(p)];
    call(s.post + 10, s.foot - 6 * s.u - 92 * s.k, burning(p) && nights === 1 ? "tonight's the last of it." : words);
  }

  // ---- lighting them ----

  async function lighting(night) {
    const f = farm();
    const s = spots();
    const p = today();
    const { k } = s;
    const rig = { x: -60, to: null, speed: 90, up: 0, upTo: 0, rides: false, pusher: null, backing: false };
    const cart = Object.assign(document.createElement("div"), { className: "ladder", innerHTML: ladder(light) });
    cart.style.width = `${n(26 * k)}px`;
    const me = begin("lighting", () => cart.remove());
    me.lamps = { lit: [], helper: null };
    me.oil = night === 1 ? "low" : "lit";
    me.night = night;
    const r = () => f.rancher;
    redraw();
    me.each = (dt) => {
      const moving = rig.to !== null && Math.abs(rig.to - rig.x) > 0.5;
      if (moving) rig.x += Math.sign(rig.to - rig.x) * Math.min(Math.abs(rig.to - rig.x), rig.speed * dt);
      rig.moving = moving;
      const climbing = Math.abs(rig.upTo - rig.up) > 0.5;
      if (climbing) rig.up += Math.sign(rig.upTo - rig.up) * Math.min(Math.abs(rig.upTo - rig.up), 74 * k * dt);
      rig.climbing = climbing;
      cart.style.transform = `translate(${n(rig.x - 13 * k)}px, ${n(grounds[2](rig.x) + 8 * s.u - (LADDER + 4) * k)}px)`;
      cart.classList.toggle("rolling", moving);
      cart.style.setProperty("--way", rig.to < rig.x ? "reverse" : "normal");
      if (rig.rides && r()) {
        r().x = rig.x;
        r().y = grounds[2](rig.x) + 4 * s.u - rig.up;
        const how = climbing ? "climb" : "told";
        if (r().state !== how) f.tell(how, null, -1);
      }
    };
    const roll = async (x, speed = 90) => ((rig.to = x), (rig.speed = speed), await me.wait(0.05), await me.until(() => !rig.moving, 20));
    const climb = async (up) => ((rig.upTo = up), await me.wait(0.05), await me.until(() => !rig.climbing, 8));
    const walk = (x, seconds) => new Promise((done) => f.sendTo(x, { seconds, begun: done }) || done());

    // Everybody comes to watch, and somebody strong fetches the ladder.
    const crowd = () => me.who.filter((a) => a.job && a !== rig.pusher).sort((a, b) => a.job.seat - b.job.seat);
    const places = Math.min(night === 8 ? 6 : 5, Math.max(1, Math.floor((innerWidth - s.him - 90) / 50)));
    const come = () => {
      const able = free(f).filter((a) => a.grown > 0.8);
      if (!rig.pusher && !rig.done) {
        for (const a of able.sort((a, b) => PUSHERS.indexOf(a.kind) - PUSHERS.indexOf(b.kind))) {
          if (!f.employ(a, { x: 26, plane: 2, face: 1, speed: 240, there: fetch, lost: gone })) continue;
          rig.pusher = a;
          me.who.push(a);
          break;
        }
      }
      for (const a of free(f).sort((a, b) => a.x - b.x)) {
        const seat = Array.from({ length: places }, (_, i) => i).find((i) => !crowd().some((b) => b.job.seat === i));
        if (seat === undefined) break;
        if (f.employ(a, { x: s.him + 62 + seat * 50, plane: night === 8 || seat % 2 === 0 ? 2 : 1, face: -1, speed: 230, seat, lost: me.drop })) me.who.push(a);
      }
    };
    const gone = (a) => (me.drop(a), rig.pusher === a && (rig.pusher = null));
    function fetch(a) {
      if (rig.out) return;
      rig.out = true;
      layer.append(cart);
      f.steer(a, (a, dt) => {
        // Off the page for it, and back behind it.
        if (!rig.got) {
          a.x -= 120 * dt;
          a.y = grounds[2](a.x);
          f.put(a, "trudge", -1);
          if (a.x < -44) (rig.got = true), (rig.x = a.x + 40 * k);
          return;
        }
        const x = rig.x - 40 * k;
        a.x = x;
        a.y = grounds[2](x) + 2;
        f.put(a, rig.moving ? "trudge" : "posted", 1);
      }, gone, 3);
    }

    const opening = p.weekday === 5 ? "we light early on a Friday." : p.weekday === 6 ? "three stars. now we can." : night === 1 ? "first night, everybody!" : "it's time, everybody!";
    const sent = f.send(barn().door, { at: s.him, seconds: 4.4, look: "with-lantern snuffed", begun: () => (me.there = true) });
    if (!sent) return me.end();
    f.rancherSay(opening);
    come();
    (async () => { for (let i = 0; i < 5; i++) await me.wait(1.2), come(); })();
    await me.until(() => me.there, 14);
    if (!r()) return me.end();

    // A light for the helper, out of the old lantern.
    f.tell("told", night === 1 ? "just a light from the old lantern…" : "may I?", -1);
    await me.wait(1.6);
    r()?.el.classList.remove("snuffed");
    me.oil = "lit";
    await me.wait(1.3);
    // It is there by itself if nobody could be found to push it.
    await me.until(() => rig.got, 5);
    if (!rig.got) (rig.out = rig.got = true), layer.append(cart);
    const by = (i) => s.x + lampAt(i).x * k + HOLD.x + 3;
    const rolled = roll(by(night), 150);
    me.until(() => rig.x > 130, 4).then(() => rig.pusher && f.say(rig.pusher, "coming through!"));
    await walk(by(night), 2.6);
    await rolled;
    if (!r()) return me.end();
    r().el.classList.add("up-ladder");
    f.tell("climb", null, -1);
    rig.rides = true;
    const high = -lampAt(1).y * k + 7 * k - HOLD.y;
    await climb(Math.max(10, high));
    await me.wait(1.8); // a quiet moment
    for (let i = night; i >= 1; i--) {
      if (i < night) await roll(by(i), 60);
      await me.wait(0.55);
      me.lamps.lit = [...me.lamps.lit, i];
      redraw();
      if (i === night) for (const a of crowd()) if (Math.random() < 0.5) me.wait(rand(0.1, 0.8)).then(() => f.say(a, pick(["ooh.", "ahh.", "pretty."])));
      await me.wait(0.45);
    }
    // And the helper goes in its own place, above the rest.
    await roll(by(0), 60);
    await climb(Math.min(LADDER * k, Math.max(10, -lampAt(0).y * k + 7 * k - HOLD.y)));
    await me.wait(0.4);
    r()?.el.classList.remove("with-lantern");
    me.lamps.helper = "lit";
    redraw();
    await me.wait(0.5);
    await climb(0);
    if (!r()) return me.end();
    rig.rides = false;
    r().el.classList.remove("up-ladder");
    f.tell("told", COUNT[night], 1);
    if (rig.pusher) f.say(rig.pusher, "beep. beep. beep.");
    const away = roll(-70, 130);
    await me.wait(1.6);
    await walk(s.him, 2.6);
    f.tell("told", null, -1);
    await away;
    cart.remove();
    rig.done = true;
    if (rig.pusher) {
      const a = rig.pusher;
      rig.pusher = null;
      me.drop(a);
      const to = 60 + Math.random() * 60;
      // Back onto the page.
      f.steer(a, (a, dt) => {
        a.x += 90 * dt;
        a.y = grounds[2](a.x);
        f.put(a, "trudge", 1);
        if (a.x > to) f.release(a);
      }, () => {});
    }
    if (night === 8) await finale(me, s, crowd, come);
    else await talk(me, crowd, LINES[night]);
    if (night < 8) f.tell("told", "happy Hanukkah.", 1), await me.wait(2.6);
    me.end();
  }
  async function talk(me, crowd, lines) {
    for (const [who, words, how] of lines) {
      if (who === "r") me.f.tell(how ?? "told", words, how === "scratch" ? 1 : -1);
      else {
        const row = crowd();
        if (!row.length) continue;
        if (me.f.rancher && who === 0) me.f.tell("told", null, 1);
        me.f.say(row[who % row.length], words);
        if (words === "CHOO!") oil?.el.classList.add("sneezed"), me.wait(2).then(() => oil?.el.classList.remove("sneezed"));
      }
      await me.wait(1.5 + words.length * 0.045);
    }
  }

  // The eighth night: round and round, and then the old lantern.
  async function finale(me, s, crowd, come) {
    const f = me.f;
    const radius = MENORAH.half * s.k + 34;
    const middle = Math.max(s.x, radius + 28);
    f.admire(2);
    await me.wait(2.2);
    f.tell("told", "you know what this needs?", 1);
    await me.wait(1.8);
    const stand = Math.min(innerWidth - 40, middle + radius + 86);
    await new Promise((done) => f.sendTo(stand, { seconds: 1.6, begun: done }) || done());
    f.rancher?.el.classList.add("fiddling");
    f.tell("fiddle", "a one, a two…", -1);

    const ring = [];
    const began = performance.now();
    let turned = 0;
    const join = () => {
      for (const a of [...me.who, ...free(f)]) {
        if (ring.includes(a) || ring.length >= 8 || a.perch) continue;
        if (a.plane !== 2) {
          if (!a.job && f.employ(a, { x: middle + radius, plane: 2, face: -1, speed: 240, lost: me.drop })) me.who.push(a);
          else if (a.job && a.state === "posted") f.employ(a, { ...a.job, plane: 2 });
          continue;
        }
        const place = { a, near: false };
        if (!f.steer(a, (a, dt) => dances(a, dt), (a) => (me.drop(a), ring.splice(ring.indexOf(a), 1)), 0)) continue;
        a.round = place;
        ring.push(a);
        if (!me.who.includes(a)) me.who.push(a);
      }
    };
    function dances(a, dt) {
      const since = (performance.now() - began) / 1000;
      const angle = turned + (ring.indexOf(a) / Math.max(1, ring.length)) * 2 * Math.PI;
      const to = middle + Math.cos(angle) * radius;
      const front = Math.sin(angle);
      // To its place in the ring first, then round with it.
      const reach = a.round.near ? 520 : 300;
      const dx = to - a.x;
      a.x += Math.sign(dx) * Math.min(Math.abs(dx), reach * dt);
      if (Math.abs(dx) < 8) a.round.near = true;
      a.y = grounds[2](a.x) + 4 * s.u + front * 15 * s.u - Math.abs(Math.sin(since * 4.9 + ring.indexOf(a) * 0.4)) * 8;
      if (a.job) a.job.z = front > 0 ? 3 : 0;
      const way = me.way ?? 1;
      f.put(a, "trudge", front * way > 0 ? -1 : 1);
    }
    let sings = 0;
    const plain = me.each;
    me.each = (dt) => {
      plain?.(dt);
      me.pace = clamp((me.pace ?? 0) + ((me.way ?? 1) * (me.dancing ? 0.95 : 0) > (me.pace ?? 0) ? 1 : -1) * dt * 0.9, -0.95, 0.95);
      turned += me.pace * dt;
      if (f.rancher?.state === "fiddle" && (sings -= dt) < 0) (sings = rand(0.35, 0.7)), note(f.rancher.x - 22 * f.rancher.scale, f.rancher.y - 58 * f.rancher.scale);
    };
    me.dancing = true;
    join();
    for (let i = 0; i < 4; i++) await me.wait(1), join();
    for (const [i, words] of ["hey!", "round we go!", "hey!"].entries()) {
      const a = ring[(i * 3) % Math.max(1, ring.length)];
      if (a) f.say(a, words);
      await me.wait(2.4);
    }
    quip(f, "other way!");
    me.way = -1;
    await me.wait(2.6);
    for (const [i, words] of ["whoa!", "I'm dizzy.", "again! again!"].entries()) {
      const a = ring[(i * 2 + 1) % Math.max(1, ring.length)];
      if (a) f.say(a, words);
      await me.wait(2.4);
    }
    me.dancing = false;
    f.rancher?.el.classList.remove("fiddling");
    f.tell("told", "phew.", -1);
    for (const a of [...ring]) me.let(a, "look", 0.3);
    ring.length = 0;
    await me.wait(0.8);
    come();
    await me.wait(1.6);
    come();
    await new Promise((done) => f.sendTo(s.him, { seconds: 1.4, begun: done }) || done());
    await me.wait(0.8);

    // It has waited until they were done.
    me.oil = "dying";
    await me.wait(0.8);
    const one = (i) => crowd()[i % Math.max(1, crowd().length)];
    if (one(0)) f.say(one(0), "oh!");
    await me.wait(2.4);
    me.oil = "dry";
    await me.wait(2);
    f.tell("peer", "…bone dry.", -1);
    await me.wait(2.6);
    if (one(1)) f.say(one(1), "since when?");
    await me.wait(2.4);
    f.tell("peer", "…since the first night.", -1);
    await me.wait(3.6);
    if (one(0)) f.say(one(0), "huh.");
    await me.wait(2);
    f.tell("told", "happy Hanukkah, everybody.", 1);
    await me.wait(1.6);
    for (const a of crowd()) me.wait(rand(0, 0.9)).then(() => f.say(a, pick(["happy Hanukkah!", "hooray!", `${a.species.says}!`])));
    await me.wait(3);
  }

  // ---- a dreidel ----

  // size: how much bigger than its drawing. Its point is at x, y; `turn` in
  // quarters, `tilt` in degrees.
  function spinner(cls, size) {
    const el = layer.appendChild(Object.assign(document.createElement("div"), { className: `dreidel ${cls}` }));
    const t = { el, x: 0, y: 0, turn: 0, tilt: 0, size, looks: "", sides: null };
    let shown = null;
    t.draw = () => {
      const looks = light("#8a8a8a", 0.3);
      if (looks !== t.looks) (t.looks = looks), (el.innerHTML = dreidel((hex) => light(hex, 0.35))), (shown = null);
      if (shown !== t.turn) el.querySelector(".sides").innerHTML = dreidelSides((shown = t.turn), letters, (hex) => light(hex, 0.35));
      el.style.width = `${n(60 * t.size)}px`;
      el.style.transform = `translate(${n(t.x - 30 * t.size)}px, ${n(t.y - 91 * t.size)}px) rotate(${n(t.tilt)}deg)`;
    };
    // Up on its point for so many seconds, until it falls over with letters[i] up.
    t.spin = async (me, seconds, i, side = 1) => {
      const from = t.turn;
      const all = 4 * Math.round(seconds * 3.4) + ((((i - from) % 4) + 4) % 4);
      const tilted = t.tilt;
      for (let since = 0, before = performance.now(); since < seconds; ) {
        await me.wait(0.012);
        const at = performance.now();
        since += (at - before) / 1000;
        before = at;
        const f = Math.min(1, since / seconds);
        t.turn = from + all * (1 - (1 - f) ** 2.2);
        const up = Math.max(0, 1 - since / 0.22);
        t.tilt = tilted * up + Math.sin(since * 11) * (2 + 15 * f ** 5);
        t.sway = Math.sin(since * 2.3) * 7 * (1 - f);
        t.draw();
      }
      t.turn = i;
      await t.fall(me, side);
    };
    t.fall = async (me, side = 1) => {
      const from = t.tilt;
      for (const f of [0.15, 0.4, 0.75, 1.06, 0.97, 1]) await me.wait(0.045), (t.tilt = from + (69 * side - from) * f), t.draw();
    };
    return t;
  }

  // The one in the grass, where it was left; with the pot beside it.
  function lay() {
    if (!toy) {
      toy = spinner("toy", 0.62 * K);
      toy.turn = 1;
      toy.tilt = 69;
      toy.el.addEventListener("click", () => tapped());
    }
    if (duty?.name === "dreidel") return;
    const s = spots();
    Object.assign(toy, { x: s.toy + 18, y: grounds[2](s.toy) + 24 * s.u });
    toy.el.hidden = duty?.name === "giant" && duty.over;
    toy.draw();
  }
  function tapped() {
    const p = today();
    if (!p) return;
    if (still) return alone(p);
    if (duty?.name === "dreidel") return duty.tap();
    if (duty) return;
    if (p.night && at(p) - p.seconds < 12 && p.seconds < at(p)) return call(toy.x, toy.y - 70, "after we light them.");
    play(p);
  }
  const verdict = (box, letter, words) => {
    box.innerHTML = letter ? `<b>${LETTER[letter].sign}</b> <span>${LETTER[letter].name}: ${LETTER[letter].means}</span>` : `<span>${words}</span>`;
    box.classList.remove("show");
    void box.offsetWidth;
    box.classList.add("show");
  };

  // With nothing to move: your turn, and theirs, all at once.
  function alone(p) {
    if (kept?.year !== p.year) recall(p.year);
    const i = Math.floor(Math.random() * 4);
    if (!kept.pot) kept.pot = 4;
    Object.assign(kept, (({ pot, coins }) => ({ pot, you: coins || 3 }))(dreidelTurn(letters[i], { pot: kept.pot, coins: kept.you })));
    keep();
    toy.turn = i;
    toy.draw();
    layer.querySelector(".verdict")?.remove();
    const box = layer.appendChild(Object.assign(document.createElement("div"), { className: "verdict" }));
    Object.assign(box.style, { left: `${n(toy.x)}px`, top: `${n(toy.y - 64)}px` });
    verdict(box, null, `${LETTER[letters[i]].sign} ${LETTER[letters[i]].name}: ${LETTER[letters[i]].means}. you have ${kept.you}.`);
    setTimeout(() => box.remove(), 5000);
  }

  async function play(p) {
    const f = farm();
    if (!f) return;
    if (kept?.year !== p.year) recall(p.year);
    const s = spots();
    const piles = new Map(); // "you", "pot" or a number: { el, x, y }
    const box = layer.appendChild(Object.assign(document.createElement("div"), { className: "verdict" }));
    const me = begin("dreidel", () => {
      box.remove();
      layer.querySelectorAll(".pile, .tossed").forEach((el) => el.remove());
      keep();
      lay();
    });
    const floor = (x) => grounds[2](x);
    const PLACES = [[-180, 1], [-108, 1], [142, -1]];
    const table = { x: s.toy + 26, y: floor(s.toy) + 24 * s.u };
    Object.assign(toy, table);
    Object.assign(box.style, { left: `${n(table.x)}px`, top: `${n(table.y - 74)}px` });

    // Who plays: whoever did before, if they are about, and always the goat.
    while (kept.seats.length < 3) kept.seats.push({ kind: kept.seats.length ? null : "goat", coins: PURSE });
    if (!f.animals.some((a) => a.kind === "goat")) f.bring("goat");
    const invite = () => {
      const kinds = [...new Set(f.animals.map((a) => a.kind))];
      for (const seat of kept.seats) if (!kinds.includes(seat.kind)) seat.kind = kinds.find((kind) => !kept.seats.some((o) => o.kind === kind)) ?? seat.kind;
    };
    const player = (i) => me.who.find((a) => a.job?.seat === i);
    const come = () => {
      invite();
      kept.seats.forEach((seat, i) => {
        if (player(i)) return;
        const a = free(f).filter((a) => a.kind === seat.kind).sort((a, b) => Math.abs(a.x - s.toy) - Math.abs(b.x - s.toy))[0];
        if (a && f.employ(a, { x: s.toy + PLACES[i][0], plane: 2, face: PLACES[i][1], speed: 250, seat: i, lost: me.drop })) me.who.push(a);
      });
    };

    const pileAt = (key) => {
      if (key === "pot") return { x: s.toy - 28, y: floor(s.toy) + 28 * s.u };
      if (key === "you") return { x: s.toy + 12, y: Math.min(innerHeight - 26, floor(s.toy) + 66 * s.u) };
      const x = s.toy + PLACES[key][0] + PLACES[key][1] * 26;
      return { x, y: floor(x) + 24 * s.u };
    };
    const has = (key) => (key === "pot" ? kept.pot : key === "you" ? kept.you : kept.seats[key].coins);
    const show = (key) => {
      let pile = piles.get(key);
      if (!pile) {
        pile = { el: layer.appendChild(Object.assign(document.createElement("div"), { className: `pile${key === "you" ? " yours" : ""}` })) };
        pile.el.dataset.of = key;
        piles.set(key, pile);
      }
      const { x, y } = pileAt(key);
      const name = key === "pot" ? "pot" : key === "you" ? "you" : kept.seats[key].kind;
      pile.el.style.transform = `translate(${n(x)}px, ${n(y)}px)`;
      pile.el.innerHTML = `<svg viewBox="-50 -24 100 32" aria-hidden="true">${coins(has(key), (hex) => light(hex, 0.45))}</svg><span>${name} ${has(key)}</span>`;
    };
    const showAll = () => ["pot", "you", 0, 1, 2].forEach((key) => (typeof key !== "number" || player(key)) && show(key));
    // So many coins from one to another.
    const pay = async (from, to, many) => {
      if (many <= 0) return;
      const [a, b] = [pileAt(from), pileAt(to)];
      for (let i = 0; i < Math.min(many, 7); i++) {
        const el = layer.appendChild(Object.assign(document.createElement("div"), { className: "tossed", innerHTML: coin((hex) => light(hex, 0.45)) }));
        el.animate(
          [{ transform: `translate(${n(a.x - 8)}px, ${n(a.y - 8)}px)` }, { transform: `translate(${n((a.x + b.x) / 2 - 8)}px, ${n(Math.min(a.y, b.y) - 44)}px) rotate(200deg)` }, { transform: `translate(${n(b.x - 8)}px, ${n(b.y - 8)}px) rotate(360deg)` }],
          { duration: 420, delay: i * 45, easing: "ease-in-out", fill: "backwards" }
        ).finished.then(() => el.remove(), () => el.remove());
      }
      await me.wait(0.5);
    };
    const give = (key, by) => (key === "pot" ? (kept.pot += by) : key === "you" ? (kept.you += by) : (kept.seats[key].coins += by));
    const move = async (from, to, many) => (give(from, -many), show(from), await pay(from, to, many), give(to, many), show(to), keep());
    // Nothing to play for: one each.
    const ante = async () => {
      if (kept.pot) return;
      verdict(box, null, "everybody puts one in");
      await Promise.all(["you", 0, 1, 2].filter((key) => has(key) && (key === "you" || player(key))).map((key) => move(key, "pot", 1)));
    };
    const says = (i, words) => player(i) && f.say(player(i), words);

    async function turn(key) {
      box.classList.remove("show");
      me.turning = true;
      const i = Math.floor(Math.random() * 4);
      await toy.spin(me, 1.9, i, 1);
      me.turning = false;
      const letter = letters[i];
      verdict(box, letter);
      const had = has(key);
      const next = dreidelTurn(letter, { pot: kept.pot, coins: had });
      const won = next.coins - had;
      if (won > 0) await move("pot", key, won);
      else if (won < 0) await move(key, "pot", 1);
      if (key === "you") {
        if (won > 2) says(Math.floor(Math.random() * 3), pick(["beginner's luck.", "again?!", "how do you DO that?"]));
      } else {
        const goat = kept.seats[key].kind === "goat";
        says(key, won > 0 ? (letter === "gimel" ? "MINE!" : "half's all right.") : letter === "nun" ? "…nothing." : had ? "aw." : goat ? "I ate mine." : "I'm out.");
        await me.wait(1.3);
        // It doesn't see the point of keeping them.
        if (goat && won > 0 && player(key)) {
          f.put(player(key), "munch");
          give(key, -won);
          show(key);
          says(key, "*crunch*");
          await me.wait(1.8);
          if (player(key)) f.put(player(key), "posted"), says(key, pick(["the foil's the best bit.", "delicious."]));
          keep();
        }
      }
      await me.wait(1);
      await ante();
    }

    let tapped = null;
    me.tap = () => (tapped ? tapped(true) : !me.turning && says(Math.floor(Math.random() * 3), "wait your turn."));
    const yours = () => new Promise((done) => {
      tapped = (v) => ((tapped = null), done(v));
      me.wait(45).then(() => tapped?.(false));
    });
    come();
    (async () => { for (let i = 0; i < 12; i++) await me.wait(0.8), come(), showAll(); })();
    show("pot");
    show("you");
    await me.until(() => me.who.length === 3 && me.who.every((a) => a.state === "posted"), 6);
    showAll();
    await ante();
    // The click that began it was your first go.
    for (let go = true; go; go = await yours()) {
      box.classList.remove("beckons");
      await turn("you");
      if (!kept.you) {
        const rich = [0, 1, 2].filter((i) => player(i) && kept.seats[i].coins > 3).sort((a, b) => kept.seats[b].coins - kept.seats[a].coins)[0];
        if (rich !== undefined) says(rich, "here. have three of mine."), await move(rich, "you", 3);
        else (kept.you = 3), show("you"), verdict(box, null, "you find three in the grass"), keep();
        await me.wait(1.6);
      }
      for (const i of [0, 1, 2]) {
        if (!player(i)) come();
        if (player(i)?.state !== "posted") continue;
        says(i, pick(["my go.", "watch this.", "come on, gimel…", "big money."]));
        await me.wait(1);
        await turn(i);
      }
      verdict(box, null, "your go");
      box.classList.add("beckons");
    }
    says(0, "good game.");
    await me.wait(1.6);
    me.end();
  }

  // ---- the one he carved ----

  async function giant() {
    const f = farm();
    const p = today();
    const size = clamp(innerHeight / 560, 1.2, 1.9);
    const top = spinner("giant", 0.2);
    const me = begin("giant", () => top.el.remove());
    const r = () => f.rancher;
    const w = innerWidth;
    const start = clamp(w * 0.42, 150, w - 200);
    let holds = true; // he has it in front of him
    top.tilt = 0;
    me.each = () => {
      if (holds && r()) {
        const dir = r().dir;
        top.size = size * (r().scale / (1.12 * K)); // 1.12: he on the nearest field
        top.x = r().x + dir * (26 * r().scale + 30 * top.size);
        top.y = r().y + 3;
        top.el.style.zIndex = Number(r().z ?? 2);
        if (["stroll", "back", "out", "home"].includes(r().state)) top.tilt = Math.sin(performance.now() / 130) * 3;
        top.draw();
      }
    };
    if (!f.send(barn().door, { at: start, look: "shoving", begun: () => (me.there = true) })) return me.end();
    f.rancherSay("wait till you see THIS.");
    await me.until(() => me.there, 25);
    if (!r()) return me.end();
    holds = false;
    r().el.classList.remove("shoving");
    top.el.style.zIndex = 7;
    f.tell("told", "carved it myself.", 1);
    await me.wait(2.2);
    f.tell("told", "one good spin…", 1);
    await me.wait(1.4);
    f.tell("shove", null, 1);
    await me.wait(0.4);

    // It takes him along.
    const height = 27 + 58; // its shoulders, from the point, on its drawing
    let speed = 0;
    let since = 0;
    let vx = 0;
    let hop = 0;
    const from = { x: r().x, y: r().y };
    const ends = [Math.min(w - 90, w * 0.88), Math.max(110, w * 0.3), clamp(w * 0.56, 140, w - 140)];
    r().el.classList.add("up-ladder");
    f.tell("chase", "whoa—", 1);
    const shy = (a) => {
      if (a.job || a.plane !== 2 || a.perch || Math.abs(a.x - top.x) > 120 + Math.abs(vx) * 0.5) return;
      if (f.employ(a, { x: clamp(a.x + rand(-40, 40), 30, w - 30), plane: 1, speed: 260, there: () => me.wait(2.5).then(() => me.let(a)), lost: me.drop })) me.who.push(a), f.say(a, pick(["yikes!", "gangway!", "look out!"]));
    };
    me.each = (dt) => {
      since += dt;
      speed = me.slows ? Math.max(1.2, speed - 3.4 * dt) : Math.min(9, speed + 6 * dt);
      top.turn += speed * dt;
      const to = ends[0];
      if (to !== undefined) {
        vx += clamp((to - top.x) * 1.5 - vx, -340 * dt, 340 * dt);
        vx = clamp(vx, -230, 230);
        if (Math.abs(to - top.x) < 26 && ends.length > 1) ends.shift();
      }
      if (me.slows) vx *= 1 - 1.4 * dt;
      top.x += vx * dt;
      top.y = grounds[2](top.x) + 12;
      top.tilt = vx * 0.035 + Math.sin(since * 7) * (me.slows ? 7 : 2.4);
      top.draw();
      if (r() && !me.over) {
        hop = Math.min(1, hop + dt / 0.5);
        const lean = (top.tilt * Math.PI) / 180;
        const on = { x: top.x + Math.sin(lean) * height * top.size, y: top.y - Math.cos(lean) * height * top.size + 4 };
        r().x = from.x + (on.x - from.x) * hop;
        r().y = from.y + (on.y - from.y) * hop - Math.sin(hop * Math.PI) * 46;
        const way = Math.sign(Math.sin(since * 1.1)) || 1;
        if (r().dir !== way) f.tell(null, null, way);
      }
      if (!me.over) f.animals.forEach(shy);
    };
    await me.wait(2);
    quip(f, "how do you STOP it?");
    await me.wait(2.6);
    quip(f, "it's a VERY good dreidel!");
    await me.wait(2.4);
    me.slows = true;
    quip(f, "whoa… whoa… whoa…");
    await me.wait(2.4);
    if (!r()) return me.end();

    // Off he comes.
    const i = Math.random() < 0.4 ? 1 : Math.floor(Math.random() * 4);
    const side = top.x < w / 2 ? 1 : -1; // it falls towards the middle, and he the other way
    me.over = true;
    const lands = clamp(top.x - side * 96, 60, w - 60);
    const off = { x: r().x, y: r().y, t: 0 };
    f.tell("tumble", "aaah!", side);
    me.each = (dt) => {
      if (off.t >= 1 || !r()) return;
      off.t = Math.min(1, off.t + dt / 0.6);
      r().x = off.x + (lands - off.x) * off.t;
      r().y = off.y + (grounds[2](lands) - off.y) * off.t - Math.sin(off.t * Math.PI) * 40;
      if (off.t >= 1) f.tell("sprawl", "oof.");
    };
    top.turn = i;
    await top.fall(me, side);
    await me.wait(1.3);
    const box = layer.appendChild(Object.assign(document.createElement("div"), { className: "verdict big" }));
    const mid = { x: top.x + side * 60 * top.size, y: grounds[2](top.x) };
    Object.assign(box.style, { left: `${n(clamp(mid.x, 110, w - 110))}px`, top: `${n(mid.y - 62 * top.size)}px` });
    verdict(box, letters[i]);
    me.verdict = letters[i];
    await me.wait(1.4);
    r()?.el.classList.remove("up-ladder");
    if (letters[i] === "gimel") {
      f.tell("told", "gimel! that's everybody's!", side);
      shower(mid);
      await me.wait(0.5);
      for (const a of f.animals) if (!a.job && Math.random() < 0.7) me.wait(rand(0, 1.4)).then(() => f.say(a, pick(["mine!", "chocolate!", "WOW.", "gelt!"])));
      await me.wait(3);
    } else {
      f.tell("told", { nun: "nothing. figures.", hei: "half. …half of what?", shin: "put one in. …in WHAT?", pei: "put one in. …in WHAT?" }[letters[i]], side);
      await me.wait(2.8);
    }
    box.remove();
    f.tell("scratch", "next year, a smaller one.", side);
    await me.wait(2.4);
    // And home with it.
    top.tilt = 0;
    if (!r()) return me.end();
    r().el.classList.add("shoving");
    holds = true;
    me.each = () => {
      if (!r()) return me.end();
      const dir = r().dir;
      top.size = size * (r().scale / (1.12 * K));
      top.x = r().x + dir * (26 * r().scale + 30 * top.size);
      top.y = r().y + 3;
      top.el.style.zIndex = Number(r().z ?? 2);
      top.tilt = Math.sin(performance.now() / 130) * 3;
      top.draw();
    };
    f.sendIn();
    await me.until(() => !r(), 40);
    me.end();
  }
  // Coins out of nowhere.
  function shower({ x, y }) {
    for (let i = 0; i < 26; i++) {
      const el = layer.appendChild(Object.assign(document.createElement("div"), { className: "tossed", innerHTML: coin((hex) => light(hex, 0.45)) }));
      const to = clamp(x + rand(-230, 230), 20, innerWidth - 20);
      const down = grounds[2](to) + rand(4, 40);
      const high = rand(90, 210);
      el.animate(
        [
          { transform: `translate(${n(x)}px, ${n(y - 40)}px) scale(0.4)`, easing: "ease-out" },
          { transform: `translate(${n((x + to) / 2)}px, ${n(y - high)}px) scale(1.2) rotate(${rand(-300, 300).toFixed(0)}deg)`, easing: "ease-in", offset: 0.4 },
          { transform: `translate(${n(to)}px, ${n(down)}px) scale(1.1) rotate(0deg)`, offset: 0.8 },
          { transform: `translate(${n(to)}px, ${n(down)}px) scale(1.1)`, opacity: 1, offset: 0.96 },
          { transform: `translate(${n(to)}px, ${n(down)}px) scale(1.1)`, opacity: 0 },
        ],
        { duration: rand(3600, 5200), delay: rand(0, 500), fill: "both" }
      ).finished.then(() => el.remove(), () => el.remove());
    }
  }

  // ---- the days ----

  function tick() {
    const p = today();
    const f = farm();
    layer.classList.toggle("hanukkah-time", !!p);
    const key = p ? `${p.year}` : null;
    if (key !== was) {
      duty?.end();
      was = key;
      last = due = null;
      if (p) recall(p.year);
      drawn = null;
      oil?.el.remove();
      toy?.el.remove();
      layer.querySelectorAll(".verdict").forEach((el) => el.remove());
      oil = toy = null;
      if (!p) redraw();
    }
    if (!p) return;
    const seen = lamps();
    const looks = `${seen.lit.length} ${seen.helper} ${n(spots().x)}`;
    if (looks !== drawn) (drawn = looks), redraw();
    if (barn()) hang(p), lay();
    if (still) return;
    if (document.hidden) return void (last = due = null);
    const from = last;
    last = p.seconds;
    if (!p.night || !f || !barn()) return void (due = null);
    if (from !== null && from < at(p) && last >= at(p) && last - from < 3) {
      if (duty) duty.end();
      due = { night: p.night, since: last };
    }
    if (due) {
      // As soon as he is free; and if he isn't, they are lit all the same.
      const { night, since } = due;
      if (!f.rancher && f.animals.length) (due = null), lighting(night);
      else if (last - since > 40 || last < since) due = null;
      return;
    }
    if (!duty && Math.random() < 1 / 1500) {
      const a = pick(free(f).filter((a) => ["walk", "graze", "look"].includes(a.state) && a.plane === 2));
      if (a) f.say(a, "dreidel, anybody?");
    }
  }
  queueMicrotask(tick); // once the page has what this returns, to draw from
  setInterval(tick, 200);

  return {
    get now() {
      return today();
    },
    // For the scene: where the menorah is, and what is lit.
    get state() {
      const seen = lamps();
      return seen && { ...spots(), ...seen, glow: glow() };
    },
    get duty() {
      return duty;
    },
    get oil() {
      const p = today();
      return p && level(p);
    },
    get toy() {
      return toy;
    },
    get purse() {
      return kept;
    },
    // Seconds until the lamps are lit that day, or since (less than 0).
    get into() {
      const p = today();
      return p?.night ? p.seconds - at(p) : null;
    },
    // Double-clicking the barn; true if something comes of it.
    call() {
      const p = today();
      const f = farm();
      if (!p || !f || still) return false;
      if (duty?.name === "lighting") return f.rancher?.act === "told" && !!f.rancherSay("barn's fine. come and look.");
      if (duty?.name === "dreidel") duty.end();
      if (duty || due || f.rancher) return false;
      if (p.night && p.seconds < at(p) && at(p) - p.seconds < 50) return false;
      giant();
      return true;
    },
  };
}
