// Thanksgiving on the farm (docs/holidays.md). What it all looks like is in
// turkey.js.
//
// On the day a turkey struts about. Click it, or wait for half past the hour,
// and the rancher comes running with a net, which goes wrong in one of four
// ways, in turn. At four the animals lay a table, and it turns out that he was
// only trying to give it an invitation. They say what they are thankful for
// until it is dark, and nod off. On Friday it is asleep on what is left.
// Double-click the barn and they hold a parade.

import { CHASES, DINNER_AT, dinnerHours, thanksgiving } from "../lib/holidays.js";
import { draw, drawRancher } from "./animals.js";
import { critter } from "./chicks.js";
import { shaded } from "./shade.js";
import { CARD, CHAIR, drawTurkey, INVITATION, LEAF, LEAVES, TABLE, table } from "./turkey.js";

const NS = "http://www.w3.org/2000/svg";
const n = (v) => v.toFixed(1);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const SIZE = 60; // the turkey's frame
const K = 1.15; // how big things are on the nearest field
const LEAD = 24; // seconds before four that they begin to lay the table
const DOZE = 40; // seconds between one nodding off and the next
const KEPT = "tabstead.thanksgiving"; // { year, tries }
export const SCHEMES = ["net", "hay", "ride", "crow"];

// What they are thankful for, each kind in its own order.
const THANKS = {
  cow: ["grass.", "more grass.", "the grass by the fence."],
  sheep: ["also grass.", "what the cow said.", "sweaters. …wait."],
  bull: ["nobody wearing red.", "this. I'm not crying.", "soft hay."],
  horse: ["long legs, short winters.", "a good wind.", "sugar lumps."],
  dog: ["YOU! and YOU! and YOU!", "the ball.", "under the table."],
  pig: ["seconds.", "thirds.", "mud, obviously."],
  goat: ["the tablecloth. delicious.", "tin cans.", "whatever this was."],
};
const FIRST = ["cow", "sheep"]; // so that it makes sense
const PONDERS = ["quack. (nobody asked about the pie.)", "quack. (it was me.)"];

// now(), timeZone: the clock the holidays go by (null when off). layer: the
// animals' layer. sky: the birds'. farm(): the animals. barn(): { door }.
// grounds: the fields, furthest first, [y(x)]. crow(), pond(): the x of the
// scarecrow, and { x, y } above the duck. light(hex, keep): a colour in the
// light there is. dark(): it is night. tabs(): how many you have. pumpkin(c): a
// drawing of one. place(): the sky's. redraw(): draw the scene again. still:
// with nothing to move.
export function startThanksgiving({ now, timeZone, layer, sky, farm, barn, grounds, crow, pond, light, dark, tabs, pumpkin, place, redraw, still }) {
  let was = null; // "year part", while it is that week
  let kept = { tries: 0 };
  let last = null; // seconds into the day, the last time it was looked at
  let duty = null; // what is going on: { name, end(), … }: "chase", "dinner", "parade" or "hat"
  let bird = null; // the turkey
  let spread = null; // the table: { el, looks, x1, wide, seats, y, tilt }
  let leaves = null;
  let posed = null; // with nothing to move: him, at the table
  let hours = null;

  const today = () => thanksgiving(now(), timeZone);
  function times(year) {
    const { lat, lon } = place();
    const key = `${year} ${lat} ${lon}`;
    if (hours?.key !== key) hours = { key, ...dinnerHours(year, timeZone, { lat, lon }) };
    return hours;
  }
  function recall(year) {
    let old = null;
    try {
      old = JSON.parse(localStorage.getItem(KEPT));
    } catch {}
    kept = { tries: old?.year === year ? Number(old.tries) || 0 : 0 };
  }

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

  // ---- the turkey ----

  // It walks up and down the nearest field, unless go() sends it somewhere or
  // hold() keeps it where it is; at() puts it somewhere, and by(dt) there on.
  function hatch(x) {
    const c = critter(layer, "turkey", shaded(drawTurkey()), SIZE);
    const t = { el: c.el, x, y: grounds[2](x) + 4, dir: 1, z: 6, pose: "stand", until: 0, clock: 0, trip: null, by: null, held: false };
    const pose = (what) => c.pose((t.pose = what));
    Object.assign(t, {
      say: c.say,
      set: (what, dir) => (dir && (t.dir = dir), pose(what)),
      wear: (what, on = true) => t.el.classList.toggle(what, on),
      // Off to x at so many px a second; there(): it has arrived.
      go(x, speed, there, how = speed > 90 ? "run" : "walk") {
        t.held = true;
        t.by = null;
        t.trip = { x: clamp(x, -60, innerWidth + 60), speed, there };
        pose(how);
      },
      // In a bound to wherever to() says.
      hop(to, seconds, lift, there) {
        const from = { x: t.x, y: t.y };
        let since = 0;
        t.held = true;
        t.trip = null;
        pose("hop");
        t.by = (dt) => {
          since += dt;
          const f = Math.min(1, since / seconds);
          const at = to();
          t.dir = Math.sign(at.x - from.x) || t.dir;
          t.x = from.x + (at.x - from.x) * f;
          t.y = from.y + (at.y - from.y) * f - Math.sin(f * Math.PI) * lift;
          if (f >= 1) (t.by = null), there?.();
        };
      },
      hold: (what = "stand", dir) => ((t.held = true), (t.trip = null), t.set(what, dir)),
      free() {
        Object.assign(t, { held: false, trip: null, by: null, z: 6, until: t.clock + 1.5 });
        pose("stand");
      },
      gone() {
        cancelAnimationFrame(frame);
        t.el.remove();
      },
    });
    t.el.addEventListener("click", tapped);
    let before = performance.now();
    let frame = 0;
    (function run(at) {
      const dt = clamp((at - before) / 1000, 0, 0.05);
      before = at;
      t.clock += dt;
      if (t.by) t.by(dt);
      else if (t.trip) {
        const dx = t.trip.x - t.x;
        if (Math.abs(dx) > 1) t.dir = Math.sign(dx);
        t.x += Math.sign(dx) * Math.min(Math.abs(dx), t.trip.speed * dt);
        t.y = grounds[2](t.x) + 4;
        if (Math.abs(t.trip.x - t.x) < 0.5) {
          const { there } = t.trip;
          t.trip = null;
          pose("stand");
          there?.();
        }
      } else if (!t.held) {
        t.y = grounds[2](t.x) + 4;
        if (!still) idle();
      }
      c.show({ x: t.x, y: t.y, scale: K, dir: t.dir, z: t.z });
      frame = requestAnimationFrame(run);
    })(before);
    function idle() {
      const asleep = dark();
      if (asleep !== (t.pose === "sleep")) (t.until = t.clock + 4), pose(asleep ? "sleep" : "stand");
      if (asleep || t.clock < t.until) return;
      const roll = Math.random();
      if (roll < 0.5) {
        const x = clamp(t.x + rand(80, 300) * (Math.random() < 0.5 ? -1 : 1), innerWidth * 0.08, innerWidth * 0.84);
        return t.go(x, 34, () => t.free());
      }
      if (roll < 0.75) return pose("peck"), void (t.until = t.clock + rand(2, 4.5));
      if (roll < 0.9) {
        // Look at that.
        pose("strut");
        t.until = t.clock + 4;
        if (Math.random() < 0.6) t.say("gobble gobble!");
        return;
      }
      t.dir = -t.dir;
      pose("stand");
      t.until = t.clock + rand(1, 3);
    }
    return t;
  }
  function tapped() {
    const p = today();
    if (!p || !bird) return;
    if (p.part === "after" || (p.part === "day" && p.seconds >= times(p.year).over)) return bird.say(pick(["five more minutes.", "zzz… pie…", "zzz… gobble…"]));
    if (duty?.name === "dinner") return bird.say(duty.seated ? pick(["gobble!", "more pie?", "best net ever."]) : "gobble?");
    if (duty || still) return bird.say("gobble!");
    if (dark()) return bird.say("zzz…");
    if (!chase()) bird.say("gobble!");
  }

  // ---- after the turkey ----

  function chase() {
    const f = farm();
    const p = today();
    if (!f || !bird || still || duty || f.rancher || dark() || p?.part !== "day" || p.seconds > DINNER_AT - LEAD - 45) return false;
    const t = bird;
    const w = innerWidth;
    const scheme = SCHEMES[(p.year + kept.tries) % SCHEMES.length];
    const me = begin("chase", () => {
      layer.querySelectorAll(".dropped-card").forEach((el) => el.remove());
      if (bird !== t) return;
      t.wear("in-hay", false);
      t.wear("as-crow", false);
      t.free();
    });
    me.scheme = scheme;
    kept.tries++;
    localStorage.setItem(KEPT, JSON.stringify({ year: p.year, tries: kept.tries }));
    const says = (words, face, state = "told") => f.tell(state, words, face);
    const reach = Math.max(barn().door.x + 70, 40); // where he gets to the field
    // He comes running, with the net.
    const comes = (at, begun, words) => {
      if (!f.send(barn().door, { at, look: "with-net dashing", seconds: Math.max(1.1, Math.abs(at - reach) / 250), begun: () => (f.rancher?.el.classList.remove("dashing"), begun()) })) return me.end();
      f.rancherSay(words);
    };
    const runs = (x, seconds, begun) => {
      f.rancher?.el.classList.add("dashing");
      f.sendTo(x, { seconds, begun: () => (f.rancher?.el.classList.remove("dashing"), begun?.()) });
    };
    t.hold("startled");
    t.say("gobble!?");
    ({ net, hay, ride, crow: asCrow })[scheme]();
    return true;

    // It doesn't even move out of the way until the last moment.
    function net() {
      const x = clamp(t.x, w * 0.36, w * 0.72);
      me.later(0.9, () => (Math.abs(x - t.x) > 4 ? t.go(x, 190, () => t.hold("strut", 1)) : t.hold("strut", 1)));
      comes(x - 210, () => {
        says("…easy…", 1);
        f.rancher.el.classList.add("sneaking");
        me.later(1, () => f.sendTo(x - 66, { seconds: 3.4, begun: () => {
          f.rancher.el.classList.remove("sneaking");
          says("…easy…", 1);
          me.later(1.1, swing);
        } }));
      }, "I see you!");
      function swing() {
        f.tell("swing", "HA!", 1);
        me.later(0.24, () => t.hop(() => ({ x: x + 74, y: grounds[2](x + 74) + 4 }), 0.55, 46, () => t.hold("stand", -1)));
        me.later(0.62, () => {
          f.rancher?.el.classList.remove("with-net");
          f.rancher?.el.classList.add("netted");
          drop();
        });
        me.later(1.4, () => says("got it! …it's dark.", 1));
        me.later(3.6, () => t.go(x - 6, 42, () => t.hold("read", -1)));
        me.later(5.6, () => t.say("gobble?"));
        me.later(6.8, () => f.tell("crouch", "not till four o'clock!", 1));
        me.later(8, () => (layer.querySelector(".dropped-card")?.remove(), f.rancher?.el.classList.add("card-back"), says(null, 1)));
        me.later(8.4, () => t.go(x + 130, 60, () => t.hold("strut", -1)));
        me.later(10, () => f.rancherSay("…a little help?"));
        me.later(12, me.end);
      }
      function drop() {
        const el = document.createElement("div");
        el.className = "dropped-card";
        el.innerHTML = shaded(CARD);
        layer.append(el);
        el.style.transform = `translate(${n(x - 48)}px, ${n(grounds[2](x - 38) - 12)}px)`;
      }
    }

    // A haystack, with feet.
    function hay() {
      const x = clamp(t.x < w * 0.45 ? t.x + 260 : t.x - 260, w * 0.34, w * 0.6);
      const creep = (dx, speed = 70) => t.go(t.x + dx, speed, () => t.hold("hidden", 1), "tiptoe");
      me.later(0.8, () => t.go(x, 300, () => (t.wear("in-hay"), t.hold("hidden", 1))));
      comes(x - 104, () => {
        says("where did it go?", 1);
        me.later(1.8, () => f.tell("peer", null, -1));
        me.later(2.2, () => creep(52));
        me.later(3.6, () => says("hmm.", 1));
        me.later(5, () => f.tell("peer", "here, turkey…", -1));
        me.later(5.4, () => creep(52));
        me.later(7, () => says("…was that always there?", 1));
        me.later(9.2, () => f.sendTo(x + 44, { seconds: 1.6, begun: () => {
          says("must be the light.", -1);
          me.later(1.9, () => creep(230, 150));
          me.later(2.4, () => f.tell("lean", null, -1)); // on what isn't there any more
          me.later(3, () => (f.tell("sprawl", "oof."), t.say("tee hee.")));
          me.later(5, () => (says("I've been had by a haystack.", 1), t.wear("in-hay", false), t.hold("strut", -1)));
          me.later(6.2, () => t.say("gobble gobble!"));
          me.later(8, me.end);
        } }));
      }, "come back here!");
    }

    // On somebody's back.
    function ride() {
      const x = clamp(w * 0.5, 200, w - 260);
      const from = Math.max(x - 250, 60);
      const big = ["cow", "bull", "horse", "sheep", "pig", "goat", "dog"];
      const ask = () => {
        if (me.mount) return;
        for (const a of free(f).filter((a) => a.grown > 0.8).sort((a, b) => big.indexOf(a.kind) - big.indexOf(b.kind)))
          if (f.employ(a, { x: from, plane: 2, face: 1, speed: 260, there: up, lost })) return me.who.push((me.mount = a));
      };
      const lost = (a) => (me.drop(a), me.end());
      const saddle = (a, low = 0) => ({ x: a.x - 5 * a.dir * a.scale, y: a.y - (33 - low) * a.scale });
      ask();
      me.later(1, () => (ask(), !me.mount && me.end()));
      me.later(0.7, () => t.go(from - 46, 330, () => ((me.near = true), t.hold("stand", 1), up())));
      function up() {
        const a = me.mount;
        if (!me.near || me.up || a?.state !== "posted") return;
        me.up = true;
        t.hop(() => saddle(a), 0.5, 30, () => {
          t.hold("sit", 1);
          t.z = 7;
          t.by = () => ((t.dir = a.dir), Object.assign(t, saddle(a, t.pose === "flat" ? 3 : 0)));
          me.riding = true;
          on();
        });
      }
      // Walks a along to x, and there() once it is there.
      const walk = (to, speed, how, there) => {
        const a = me.mount;
        f.steer(a, (a, dt) => {
          const dx = to - a.x;
          a.x += Math.sign(dx) * Math.min(Math.abs(dx), speed * dt);
          a.y = grounds[2](a.x);
          if (Math.abs(to - a.x) > 0.5) return f.put(a, how, Math.sign(dx));
          f.put(a, "posted");
          there?.();
          there = null;
        }, lost, 1);
      };
      const others = (words) => {
        const b = free(f).filter((b) => b !== me.mount).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
        if (b) f.say(b, words);
      };
      comes(x, () => ((me.here = true), says("here, turkey turkey…", 1), on()), "where's that turkey?");
      function on() {
        if (!me.riding || !me.here || me.on) return;
        me.on = true;
        walk(x - 84, 74, "trudge", () => {
          me.later(0.4, () => others("behind you!"));
          me.later(1.6, () => (t.set("flat"), says(null, -1)));
          me.later(2.1, () => f.say(me.mount, me.mount.species.says + "."));
          me.later(3.4, () => says(`mornin', ${me.mount.kind}.`, -1));
          me.later(5.2, () => (says("here, turkey turkey…", 1), t.set("sit")));
          me.later(6.4, () => f.tell("peer", null, -1));
          me.later(6.6, () => walk(x + 118, 100, "trudge", () => {
            t.set("strut");
            t.say("gobble gobble!");
            me.later(0.8, () => f.tell("startled", "HEY!", 1));
            me.later(1.6, () => walk(Math.min(w - 90, x + 420), 250, "hurry", () => {
              t.hop(() => ({ x: Math.min(w - 50, me.mount.x + 70), y: grounds[2](Math.min(w - 50, me.mount.x + 70)) + 4 }), 0.5, 24, () => t.hold("strut", -1));
              t.z = 6;
              f.say(me.mount, "what turkey?");
            }));
            me.later(2.4, () => says("you were in on it!", 1));
            me.later(6, me.end);
          }));
        });
      }
    }

    // There have always been two of them.
    function asCrow() {
      const at = crow();
      const x = at - 88;
      me.later(0.8, () => t.go(x, 340, () => (t.wear("as-crow"), t.hold("crow", -1))));
      comes(x - 84, () => {
        says("evenin'.", 1);
        me.later(1.8, () => says("…were there always two of you?", 1));
        me.later(4.6, () => says("seen a turkey go by?", 1));
        me.later(6.4, () => t.set("crow-point"));
        me.later(7.6, () => f.tell("tip", "much obliged.", 1));
        me.later(9.4, () => runs(Math.max(60, x - 470), 2, () => {
          says("…wait a minute.", -1);
          me.later(0.4, () => t.set("crow"));
          me.later(1.6, () => (says(null, 1), t.wear("as-crow", false), t.hold("strut", -1)));
          me.later(2.2, () => t.say("gobble gobble!"));
          me.later(3.2, () => says("it had a MOUSTACHE and everything!", 1));
          me.later(6, me.end);
        }));
      }, "stop that turkey!");
    }
  }

  // ---- dinner ----

  // Where the table goes: as many places as there is room for, and his.
  function lay() {
    const many = clamp(farm()?.kinds().length ?? 5, 2, clamp(Math.floor((innerWidth * 0.92 - 200) / 74), 2, 8));
    const gap = 74;
    const wide = 62 + gap * many + 40;
    const x1 = clamp(innerWidth * 0.5 - (wide + 80) / 2, 14, Math.max(14, innerWidth - wide - 90));
    const seats = Array.from({ length: many + 1 }, (_, i) => 40 + i * gap);
    const [left, right] = [x1, x1 + wide].map((x) => grounds[2](x) + 25);
    return { x1, wide, seats, many, y: left, tilt: (Math.atan2(right - left, wide) * 180) / Math.PI };
  }
  const chairAt = () => {
    const x = spread.x1 + spread.wide + CHAIR.x;
    return { x: x + 1, y: spread.y + Math.tan((spread.tilt * Math.PI) / 180) * (x - spread.x1) - CHAIR.seat - 5 };
  };
  const seatX = (i) => spread.x1 + spread.seats[i];
  // The i-th place, with its head over its plate; the rest stand behind.
  const where = (i, a) => (i < spread.many ? { x: seatX(i) - (i < spread.many / 2 ? 1 : -1) * 18 * a.species.scale * K, plane: 2, face: i < spread.many / 2 ? 1 : -1 } : { x: spread.x1 + 20 + (((i - spread.many) * 61) % spread.wide), plane: 1, face: 1 });
  const tableY = (dx) => spread.y + Math.tan((spread.tilt * Math.PI) / 180) * dx - TABLE;
  // How much is on it now; null when it isn't out.
  function levelAt(p) {
    if (!p || !farm()) return null;
    if (p.part === "after") return 2;
    if (p.part !== "day") return null;
    const { dark, over } = times(p.year);
    if (p.seconds >= over) return 2;
    if (p.seconds >= dark) return 1;
    return p.seconds >= DINNER_AT || (duty?.name === "dinner" && duty.laid) ? 0 : null;
  }
  function serve(p) {
    const level = levelAt(p);
    if (level === null) return void (spread?.el.remove(), (spread = null));
    if (!spread || spread.w !== innerWidth || spread.h !== innerHeight) {
      const el = spread?.el ?? layer.appendChild(Object.assign(document.createElement("div"), { className: "feast" }));
      const again = !!spread;
      spread = { ...lay(), el, looks: "", w: innerWidth, h: innerHeight };
      if (again && duty?.name === "dinner" && duty.places) duty.places(); // everyone moves up
    }
    const looks = `${level} ${light("#8a8a8a", 0.3)} ${spread.many}`;
    if (looks === spread.looks) return;
    spread.looks = looks;
    const c = (hex, keep = 0) => light(hex, Math.max(keep, 0.4));
    const { el, x1, y, tilt } = spread;
    el.dataset.level = level;
    el.style.transform = `translate(${n(x1 - 30)}px, ${n(y - 120)}px) rotate(${tilt.toFixed(2)}deg)`;
    el.innerHTML = shaded(table({ ...spread, level, c, middle: pumpkin(c) }));
  }

  // live: it begins now; else they have been at it for a while.
  function dinner(live) {
    const f = farm();
    const t = bird;
    if (!f || !t) return;
    duty?.end();
    const me = begin("dinner", () => {
      layer.classList.remove("dining");
      invitation?.remove();
      if (bird === t) t.wear("napkined", false), t.free();
    });
    let invitation = null;
    me.laid = !live;
    layer.classList.add("dining");
    const p = today();
    me.laid = true;
    serve(p);
    if (live) spread.el.classList.add("laying"), me.later(12, () => spread?.el.classList.remove("laying"));

    const his = () => seatX(spread.many);
    const nodded = () => Math.floor(((today()?.seconds ?? 0) - times(p.year).dark) / DOZE); // how many are asleep by now
    const lines = new Map(); // how often each has had a turn
    // Everyone to a place at the table, the rest behind it.
    const seated = () => {
      for (const a of free(f)) {
        const taken = (s) => me.who.some((b) => b.job?.seat === s);
        const at = Array.from({ length: 40 }, (_, i) => i).filter((i) => !taken(i)).sort((i, j) => (i >= spread.many) - (j >= spread.many) || (i < spread.many ? Math.abs(seatX(i) - a.x) - Math.abs(seatX(j) - a.x) : i - j))[0];
        const spot = where(at, a);
        if (at !== undefined && f.employ(a, { ...spot, seat: at, speed: 210, lost: me.drop })) me.who.push(a);
      }
    };
    me.places = () => {
      for (const a of me.who) if (a.job) Object.assign(a.job, where(a.job.seat, a)), f.employ(a, a.job);
      if (me.seated) Object.assign(t, chairAt());
      if (f.rancher) f.sendTo(his(), { seconds: 0.6, begun: () => f.tell("told", null, 1) });
    };
    const order = () => me.who.filter((a) => a.state === "posted" || a.state === "munch").sort((a, b) => a.job.seat - b.job.seat);
    const heed = () => {
      seated();
      const at = nodded();
      const row = [...me.who].sort((a, b) => (a.job?.seat ?? 0) - (b.job?.seat ?? 0));
      row.forEach((a, i) => {
        if (!["posted", "munch", "nap"].includes(a.state)) return;
        if (i < at) f.put(a, "nap");
        else if (a.state !== "nap" && me.seated) f.put(a, Math.random() < 0.45 ? "munch" : "posted");
      });
      const r = f.rancher;
      if (!me.seated || me.out) return;
      if (!r) return sit();
      if (me.who.length && at > me.who.length) {
        // He is the last of them; and it looks after his hat.
        if (r.state !== "nap") f.tell("nap", me.full ? null : "just resting my eyes…", 1), (me.full = true);
        if (at > me.who.length + 1) hatOff();
      }
      r.until = Infinity;
      if (today().seconds >= times(p.year).over - 12) goodnight();
    };
    const hatOff = () => {
      if (me.hat) return;
      me.hat = true;
      f.rancher?.el.classList.add("hatless");
      t.wear("in-hat");
      t.say(pick(["more pie for me.", "suits me."]));
    };
    const heeding = setInterval(() => (duty === me ? heed() : clearInterval(heeding)), 1500);
    const sit = () => f.send(barn().door, { at: his(), now: true, begun: () => f.tell("told", null, 1) });
    const toChair = () => {
      Object.assign(t, chairAt(), { z: 8, dir: -1 });
      t.wear("napkined");
      t.hold("dine", -1);
      t.y = chairAt().y;
    };

    // One after another, and then round again.
    let round = 0;
    function thanks() {
      if (me.out) return;
      const row = order();
      if (!row.length) return me.later(20, thanks);
      const time = round++; // as it is now: the lines are said later
      row.sort((a, b) => (FIRST.indexOf(b.kind) >= 0) - (FIRST.indexOf(a.kind) >= 0) || (FIRST.includes(a.kind) && FIRST.indexOf(a.kind) - FIRST.indexOf(b.kind)));
      const says = [[() => f.tell("told", time ? "anybody else?" : "what's everybody thankful for?", -1), 3]];
      const many = tabs();
      row.slice(0, 7).forEach((a, i, all) => {
        const mine = i === all.length - 1 && time % 3 === 0;
        says.push([() => {
          if (!me.who.includes(a) || a.state === "nap") return;
          const turn = lines.get(a.kind) ?? 0;
          if (!mine) lines.set(a.kind, turn + 1);
          f.put(a, "posted");
          f.say(a, mine ? (many ? (many === 1 ? "your one tab." : many === 2 ? "both of your tabs." : `all ${many} of your tabs.`) : "no tabs open. so tidy.") : THANKS[a.kind][turn % THANKS[a.kind].length]);
        }, 3]);
      });
      if (!time) says.push([() => t.say("gobble."), 2.4], [() => f.tell("told", "you're welcome.", 1), 3]);
      says.push([() => { const { x, y } = pond(); call(x, y, PONDERS[time % PONDERS.length]); }, 3.4]);
      says.push([() => f.tell("told", time % 2 ? "that's my line." : "me? this. every one of you.", -1), 4]);
      let at = 0;
      for (const [what, lasts] of says) me.later(at, () => !me.out && nodded() <= me.who.length && what()), (at += lasts);
      me.later(at + rand(7, 11), thanks);
    }

    if (!live) {
      me.seated = true;
      toChair();
      sit();
      heed();
      for (const [i, a] of me.who.entries()) if (i >= nodded() && a.state === "trudge" && a.plane === a.job.plane) a.x = a.job.x; // they were there already
      // Once most of them are there.
      const waits = (tries) => (tries && order().length < Math.min(5, f.animals.length) ? me.later(1, () => waits(tries - 1)) : thanks());
      me.later(3, () => waits(9));
      return;
    }

    // Everybody comes; it keeps its distance.
    const { x } = barn().door;
    call(x + 20, barn().door.y - 70, "ding ding ding! dinner!");
    me.later(0.3, seated);
    for (let at = 1.5; at < 12; at += 1.5) me.later(at, seated);
    const far = Math.min(innerWidth - 40, chairAt().x + 210);
    t.go(far, 240, () => t.hold("stand", -1));
    ["corn!", "pie!", "more pie!", "who brought carrots?", "PIE!"].forEach((what, i) => me.later(3.5 + i * 1.4, () => { const row = order(); if (row.length) f.say(row[i % row.length], what); }));
    const comes = () => {
      if (!f.send(barn().door, { at: his(), look: "with-card", seconds: 4, begun: asks })) me.later(1, comes);
    };
    me.later(6, comes);
    function asks() {
      f.tell("offer", "turkey! hold on!", 1);
      me.later(1.6, () => t.say("gobble?"));
      me.later(2.6, () => f.tell("offer", "I've been trying to give you this all day.", 1));
      me.later(4.4, () => t.go(chairAt().x + 62, 46, () => {
        t.hold("read", -1);
        me.later(0.5, reads);
      }));
    }
    function reads() {
      invitation = document.createElement("div");
      invitation.className = "invitation";
      invitation.setAttribute("role", "status");
      invitation.innerHTML = INVITATION;
      layer.append(invitation);
      const at = chairAt();
      invitation.style.left = `${n(clamp(at.x - 130, 12, innerWidth - 272))}px`;
      invitation.style.top = `${n(clamp(at.y - 290, 12, innerHeight - 200))}px`;
      me.later(6.5, () => {
        invitation.remove();
        f.rancher?.el.classList.remove("with-card");
        f.tell("told", null, 1);
        t.hold("stand", -1);
        t.say("…oh.");
      });
      me.later(8.4, () => t.hop(chairAt, 0.6, 34, () => {
        toChair();
        me.seated = true;
        for (const a of me.who) me.later(rand(0, 1.2), () => f.say(a, pick(["hooray!", "sit by me!", "yay!", "gobble!", "pass the corn!"])));
      }));
      me.later(9.6, () => f.tell("told", "happy Thanksgiving.", 1));
      me.later(13, thanks);
    }
    // At the end of the evening.
    function goodnight() {
      me.out = true;
      hatOff();
      f.tell("told", "…whuh? what a dinner.", 1);
      me.later(2.6, () => f.tell("scratch", "…did I come out with a hat?", -1));
      me.later(6, () => f.sendIn());
      me.later(8, () => t.hop(() => bed(), 0.7, 40, () => nest()));
      me.later(9, () => {
        for (const a of [...me.who]) me.let(a, "nap", rand(20, 60));
        me.end();
        nest();
      });
    }
    return me;
  }
  // On the table, where the pumpkin was between them.
  const bed = () => {
    const dx = (spread.seats[1] + spread.seats[2] || spread.wide) / 2 + 30;
    return { x: spread.x1 + dx, y: tableY(dx) + 9 };
  };
  function nest() {
    if (!bird || !spread) return;
    bird.wear("in-hat");
    bird.hold("sleep", 1);
    Object.assign(bird, bed(), { z: 8 });
  }

  // On Friday he misses his hat.
  function hat() {
    const f = farm();
    if (!f || !bird || !spread || still || duty || f.rancher) return false;
    const me = begin("hat");
    if (!f.send(barn().door, { at: bed().x - 78, look: "hatless", begun: () => {
      f.tell("scratch", "has anybody seen my—", 1);
      me.later(2.4, () => f.tell("gaze", null, 1));
      me.later(3.4, () => bird?.say("zzz… gobble… zzz"));
      me.later(5.2, () => f.tell("told", "…it looks better on you.", 1));
      me.later(8, me.end);
    } })) return me.end(), false;
    f.rancherSay("now where did I…");
    return true;
  }

  // ---- the parade ----

  function parade() {
    const f = farm();
    const p = today();
    if (!f || still || duty || f.rancher || p?.part !== "day") return false;
    const next = [...CHASES, DINNER_AT - LEAD].find((at) => at > p.seconds);
    if ((next && next - p.seconds < 55) || p.seconds > DINNER_AT - LEAD) return false;
    const w = innerWidth;
    const start = clamp(w * 0.2, 130, 320);
    const gap = 72;
    const crew = clamp(free(f).length, 0, Math.max(2, Math.min(4, Math.floor(w / 260))));
    if (crew < 2) return false;
    const box = document.createElement("div");
    const lines = document.createElementNS(NS, "svg");
    const me = begin("parade", () => {
      cancelAnimationFrame(frame);
      box.remove();
      lines.remove();
    });
    let frame = 0;
    const size = clamp(innerHeight * 0.27, 170, 260) / 64;
    const b = { x: start + ((crew - 1) * gap) / 2, up: 0, puff: 0, turn: 0, sway: 0 }; // the balloon: `up` above where it is held
    const grown = free(f).filter((a) => a.grown > 0.8);
    const join = () => {
      for (const a of free(f).filter((a) => a.grown > 0.8).sort((a, b) => Math.abs(a.x - start) - Math.abs(b.x - start))) {
        if (me.who.length >= crew) return;
        const place = Array.from({ length: crew }, (_, i) => i).find((i) => !me.who.some((o) => o.job?.place === i));
        if (f.employ(a, { x: start + place * gap, plane: 2, face: 1, speed: 270, place, lost: me.drop })) me.who.push(a);
      }
    };
    if (!grown.length) return me.end(), false;
    if (!f.send(barn().door, { at: start + crew * gap + 36, begun: () => f.tell("told", "is everybody holding on?", -1) })) return me.end(), false;
    f.rancherSay("it's parade time!");
    join();
    me.later(1.5, join);
    me.later(3, join);
    me.later(5.5, inflate);

    const hold = () => innerHeight * 0.2 + 56 * size * 0.5; // how high over the field it floats
    function inflate() {
      for (const a of [...me.who]) if (a.state !== "posted") me.let(a), me.drop(a);
      if (me.who.length < 2) return me.end();
      me.who.sort((a, b) => a.x - b.x);
      // It is of the lightest of them, who doesn't know what is coming.
      const star = [...me.who].sort((a, b) => a.species.scale - b.species.scale)[0];
      me.star = star;
      box.className = "balloon";
      box.innerHTML = `${draw(star.kind, star.skin, { bare: true })}<span class="says"></span>`;
      box.style.width = `${n(64 * size)}px`;
      box.style.height = `${n(56 * size)}px`;
      lines.setAttribute("class", "ropes");
      layer.append(lines, box);
      b.x = (me.who[0].x + me.who.at(-1).x) / 2;
      me.later(0.6, () => f.say(me.who.find((a) => a !== star), "fffffff…"));
      me.later(2, () => f.say(me.who.find((a) => a !== star), "FFFFFFF…"));
      me.later(3.6, () => f.say(star, "that's ME!"));
      me.later(5, march);
      const began = performance.now();
      let before = began;
      (function run(at) {
        const dt = clamp((at - before) / 1000, 0, 0.05);
        before = at;
        const since = (at - began) / 1000;
        b.puff = Math.min(1, since / 3.4);
        const middle = me.who.length ? me.who.reduce((sum, a) => sum + a.x, 0) / me.who.length : b.x;
        if (!me.loose) b.x += (middle - 16 - b.x) * Math.min(1, dt * 2.2);
        else {
          b.vx = Math.min(90, (b.vx ?? 40) + 30 * dt);
          b.up += (b.rise = Math.min(me.away ? 170 : 46, (b.rise ?? 0) + 60 * dt)) * dt;
          b.x += b.vx * dt;
          b.turn = Math.min(16, b.turn + 5 * dt);
        }
        b.y = grounds[2](clamp(b.x, 0, w)) - hold() * (0.25 + 0.75 * b.puff) - b.up + Math.sin(since * 1.7) * 5;
        const k = 0.12 + 0.88 * b.puff;
        box.style.transform = `translate(${n(b.x - 32 * size)}px, ${n(b.y - 28 * size)}px) rotate(${n(b.turn + Math.sin(since * 1.3) * 2.5)}deg) scale(${k.toFixed(3)})`;
        lines.innerHTML = me.who.map((a, i) => {
          const from = { x: a.x + 14 * a.dir * a.scale, y: a.y - 26 * a.scale };
          const to = { x: b.x + ((i + 0.5) / me.who.length - 0.5) * 34 * size * k, y: b.y + 13 * size * k };
          return `<path d="M${n(from.x)} ${n(from.y)} Q${n((from.x + to.x) / 2 + 8)} ${n((from.y + to.y) / 2 + (me.loose ? 0 : 12))} ${n(to.x)} ${n(to.y)}"/>`;
        }).join("");
        frame = requestAnimationFrame(run);
      })(began);
    }
    function march() {
      const far = Math.min(w - 150, w * 0.72);
      const from = me.who[0].x;
      const run = Math.max(60, far - from - crew * gap);
      const pace = clamp(run / 9, 40, 74);
      let gone = 0;
      f.tell("told", "and… march!", 1);
      f.sendTo(Math.min(w - 40, f.rancher.x + run), { seconds: run / pace, begun: gust });
      const places = me.who.map((a) => a.x);
      me.who.forEach((a, i) => f.steer(a, (a, dt) => {
        if (a === me.star && me.loose) return up(a);
        if (!me.halted) gone = Math.max(gone, a.x - places[i]);
        a.x += me.halted ? 0 : pace * dt;
        a.y = grounds[2](a.x);
        f.put(a, me.halted ? "posted" : "trudge", 1);
      }, (a) => (me.drop(a), me.who.length < 2 && !me.loose && me.end())));
      const watching = () => pick(free(f).filter((a) => a.state !== "nap"));
      me.later(2, () => { const a = watching(); if (a) f.say(a, "ooooh!"); });
      me.later(4.6, () => f.say(me.star, "am I that round?"));
      me.later(6.4, () => { const a = watching(); if (a) f.say(a, "bigger than last year!"); });
    }
    function gust() {
      me.halted = true;
      f.tell("startled", "hold on tight!", -1);
      me.later(1.1, () => {
        // The others let go. It doesn't think of that.
        me.loose = true;
        for (const a of me.who.filter((a) => a !== me.star)) f.say(a, pick(["whoa!", "oops.", "I let go."])), me.let(a), me.drop(a);
      });
      me.later(2, () => f.say(me.star, "uh-oh."));
      me.later(3, () => f.tell("told", "LET GO!", Math.sign(b.x - (f.rancher?.x ?? 0)) || 1));
      me.later(4.2, () => {
        me.away = true;
        const a = me.star;
        me.drop(a);
        if (a.job) f.release(a);
      });
      me.later(4.6, () => f.admire(6));
      me.later(6.4, () => f.tell("told", "there it goes. same as last year."));
      me.later(8, () => me.star && f.say(me.star, "bye, me!"));
      me.later(10, me.end);
    }
    // Off its feet, on the end of its rope.
    function up(a) {
      a.aloft = true;
      a.x += ((b.vx ?? 0) * 0.8) / 60;
      const y = grounds[2](a.x) - b.up;
      a.y = Math.min(a.y, y);
      f.put(a, "dangle");
    }
    return true;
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
    says.style.left = `${n(clamp(x, 110, innerWidth - 110))}px`;
    says.style.top = `${n(y)}px`;
    setTimeout(() => box.remove(), 3000);
  }

  // ---- leaves ----

  function scatter(on) {
    if (!on || still) return void (leaves?.remove(), (leaves = null));
    if (!leaves) {
      leaves = document.createElement("div");
      leaves.className = "drifting";
      leaves.innerHTML = Array.from({ length: 12 }, (_, i) => `<i style="--x:${((i * 37 + 11) % 100)}%; --for:${(15 + ((i * 7) % 11)).toFixed(0)}s; --late:-${(i * 3.7).toFixed(1)}s; --beat:${(2.2 + (i % 4) * 0.5).toFixed(1)}s"><svg viewBox="-9 -10 18 18" data-leaf="${i % LEAVES.length}"><path d="${LEAF}" fill="currentColor"/></svg></i>`).join("");
      sky.append(leaves);
    }
    for (const el of leaves.querySelectorAll("svg")) el.style.color = light(LEAVES[el.dataset.leaf]);
  }

  // ---- the day ----

  function tick() {
    const p = today();
    const f = farm();
    layer.classList.toggle("thanks-time", p?.part === "day");
    const key = p ? `${p.year} ${p.part}` : null;
    if (key !== was) {
      duty?.end();
      was = key;
      last = null;
      if (p) recall(p.year);
      bird?.gone();
      bird = null;
      redraw();
    }
    scatter(!!p);
    serve(p);
    // It is there all day on Thursday, and on Friday.
    const wanted = p && f && barn() && p.part !== "week";
    if (!wanted && bird) bird.gone(), (bird = null);
    if (wanted && !bird) bird = hatch(rand(innerWidth * 0.42, innerWidth * 0.7));
    pose(p);
    if (!wanted) return void (last = null);
    const { dark, over } = times(p.year);
    const after = p.part === "after" || p.seconds >= over;
    if (after && !duty && spread) nest();
    if (p.part !== "day") return;
    if (still) return;
    if (document.hidden) return void (last = null);
    const from = last;
    last = p.seconds;
    if (from === null || last < from || last - from > 3) return;
    const passes = (moment) => moment > from && moment <= last;
    if (passes(DINNER_AT - LEAD)) dinner(true);
    else if (!duty && !f.rancher && f.animals.length && p.seconds > DINNER_AT - LEAD && p.seconds < over - 20) dinner(false);
    else if (CHASES.some(passes)) chase();
  }
  // With nothing to move he is at the table all the same, and so is it.
  function pose(p) {
    if (!still) return;
    if (bird && spread && p.part === "day" && p.seconds < times(p.year).over) {
      bird.wear("napkined");
      bird.hold("dine", -1);
      Object.assign(bird, chairAt(), { z: 8 });
      if (!posed) {
        posed = document.createElement("div");
        posed.className = "animal rancher posed";
        posed.dataset.dir = "right";
        posed.innerHTML = drawRancher();
        layer.append(posed);
      }
      // And so is everyone there is room for, asleep one by one once it is dark.
      const asleep = (p.seconds - times(p.year).dark) / DOZE;
      const row = farm()?.animals.slice(0, spread.many) ?? [];
      row.forEach((a, i) => {
        const { x, plane, face } = where(i, a);
        Object.assign(a, { x, plane, perch: null });
        farm().put(a, i < asleep ? "nap" : "stand", face);
      });
      posed.dataset.state = asleep > row.length ? "nap" : "told";
      const at = seatX(spread.many);
      const k = 1.12 * K;
      posed.style.zIndex = 6;
      posed.style.setProperty("--scale", k.toFixed(3));
      posed.style.transform = `translate(${n(at - 24 * k)}px, ${n(grounds[2](at) - 64 * k)}px)`;
    } else posed?.remove(), (posed = null);
  }
  queueMicrotask(tick); // once the page has what this returns, to draw from
  setInterval(tick, 200);

  return {
    get now() {
      return today();
    },
    // For the scene: the harvest is out.
    get state() {
      return today() && { harvest: true };
    },
    get duty() {
      return duty;
    },
    get turkey() {
      return bird;
    },
    get table() {
      return spread;
    },
    get tries() {
      return kept.tries;
    },
    chase,
    // Double-clicking the barn; true if something comes of it.
    call() {
      const p = today();
      if (!p || p.part === "week") return false;
      if (duty?.name === "dinner" && duty.seated && !duty.out) return farm()?.tell("told", "barn's fine. pass the corn.", -1) ?? false;
      if (p.part === "after" || p.seconds >= times(p.year).over) return hat();
      return parade();
    },
  };
}
