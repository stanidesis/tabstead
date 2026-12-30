// Christmas on the farm (docs/holidays.md). What it all looks like is in tree.js
// and sleigh.js.
//
// From December 1st there is a tree, with one more ornament to hang on it every
// day. At 12:24 on the 24th the rancher reads out what everybody wants from
// Santa, and the pig wants to fly: sure, when pigs fly. After dark a sleigh lands
// on the barn, one reindeer short. At midnight they kneel, and then talk, for a
// minute, in whole sentences. In the morning there are presents, all of them
// knitted by the rancher's mother but two. Double-click the barn for a carol.

import { draw } from "./animals.js";
import { christmas, HOMEWARD_AT, lightsAt, LISTS_AT, PRESENTS_AT, sleighAt } from "../lib/holidays.js";
import { bigStar, createSleigh, poorly, reindeer } from "./sleigh.js";
import { shaded } from "./shade.js";
import { disguise, GIFT, gift, GIFTS, GLOBE, globe, KIND_OF, MUG, ORNAMENTS, SNOWMAN, snowman, TREE, tree, wrapping } from "./tree.js";

const n = (v) => v.toFixed(1);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const KEPT = "tabstead.christmas"; // { year, hung, star, opened: [who], pig: its skin }
const NICE = { sheep: "sheep", cow: "cow", bull: "bull", horse: "horse", dog: "dog", pig: "pig", goat: "goat", rancher: "rancher" };

// What is in the letters: what he reads out, and what the one who wrote it has
// to add. The pig's comes last.
const LETTERS = [
  ["sheep", "the sheep wants a sweater.", "a REAL one."],
  ["goat", "the goat… ate its letter.", "*munch*"],
  ["dog", "the dog wants the ball.", "THE ball."],
  ["cow", "the cow wants grass.", "any grass."],
  ["horse", "the horse wants a carrot. or world peace.", "in that order."],
  ["bull", "the bull says he doesn't need anything.", "socks."],
];
// What they make of what his mother made.
const OPENS = {
  sheep: ["a sweater!", "…this is wool.", "whose wool is this?"],
  cow: ["a sweater!", "four sleeves!", "she thinks of everything."],
  bull: ["…a sweater.", "it's a bit snug.", "I'll never take it off."],
  horse: ["a sweater!", "a bit short in the neck.", "aren't they all."],
  dog: ["is it the ball?", "…it's a sweater.", "I LOVE it."],
  pig: ["a sweater!", "it goes with the goggles.", "best Christmas ever."],
  goat: ["a sweater!", "*munch*", "delicious. thank her for me."],
};
// At midnight.
const SPEECHES = {
  horse: "At last. I have had something to say since the first of April.",
  cow: "I should like to put on record that the grass this year was superb.",
  goat: "Looking back, I regret nothing that I have eaten.",
  dog: "I know that it is only a ball. I have always known. I love it regardless.",
  bull: "I have never once been angry. It is simply my face.",
  sheep: "One is told to count us. One is never asked how that makes us feel.",
  pig: "One sees things rather differently from up there.",
};

// now(), timeZone: the clock the holidays go by (null when off). layer: the
// animals' layer. farm(): the animals. barn(): { door, box, ridge: { x, y }, k }.
// grounds: the fields, furthest first, [y(x)]. light(hex, keep): a colour in the
// light there is. place(): the sky's. cards(): the box the workspace cards are
// in, if there are any. overhead(x1, x2): how far down the page's own things
// come there. moon(): where it is, if you can see it. lying(): whether there is
// snow on the ground. dawn(): whether the sun isn't up yet. trying(): whether
// it is only being shown, from Settings: then nothing is kept. busy(): somebody
// else needs the rancher. redraw(): draw the scene again. still: with nothing to
// move.
export function startChristmas({ now, timeZone, layer, farm, barn, grounds, light, place, cards, overhead, moon, lying, dawn, trying, busy, redraw, still }) {
  let was = null; // "year", while it is on
  let kept = null;
  let last = null; // seconds into the day, the last time it was looked at
  let seen = null; // { time, day }: when it was last looked at
  let duty = null; // what is going on: { name, end(), … }
  let due = null; // { name, since }: what is to begin as soon as he is free
  let hours = null;
  let drawn = null; // what the scene was last drawn with
  let fresh = 0; // the ornament that has just gone up
  let flies = null; // the sleigh, passing over later in the evening
  let nextPass = 0;
  let missing = null; // the farm there was when the pig left it
  let shakes = 0;
  const openers = new Set(); // animals opening their present
  const things = new Map(); // what stands about: name → { el, looks }

  const today = () => christmas(now(), timeZone);
  function at(p) {
    const { lat, lon } = place();
    const key = `${p.year} ${p.day} ${lat} ${lon}`;
    if (hours?.key !== key) hours = { key, lights: lightsAt(p.year, p.day, timeZone, { lat, lon }), sleigh: sleighAt(p.year, timeZone, { lat, lon }) };
    return hours;
  }
  // Whether something of the day has been, and isn't about to be, or going on.
  const past = (p, name, when) => p.seconds >= when && due?.name !== name && duty?.name !== name;
  const flown = (p) => p.part === "day" || (p.part === "eve" && past(p, "sleigh", at(p).sleigh)); // the pig's or the presents' to have
  const away = (p) => p.part === "eve" && flown(p) && !past(p, "home", HOMEWARD_AT); // the pig is up there, and the reindeer down here
  function lit(p) {
    if (duty?.lights !== undefined) return duty.lights;
    return past(p, "lights", at(p).lights) || (p.day > 1 && p.hour < 12 && dawn());
  }
  const hung = (p) => (p.part === "day" ? 24 : Math.min(p.day, kept?.hung ?? 0));

  // Where everything stands.
  function spots() {
    const w = innerWidth;
    const u = clamp(innerHeight / 800, 0.7, 1.35);
    const box = cards();
    const from = box ? box.right : (w + 880) / 2;
    const room = w - from;
    // On the hill to the right of the workspace cards, as big as there is room for.
    let x = w - room / 2;
    let foot = grounds[0](x) + 8 * u;
    const top = overhead(x - TREE.half * 0.4 * u, x + TREE.half * 0.4 * u);
    let k = Math.min(1.12 * u, (room - 12) / (2 * TREE.half), (foot - top - 16) / 326);
    let field = 0;
    if (k < 0.42) {
      // Or else on the nearest field, under them.
      field = 2;
      x = w * 0.66;
      ({ k, y: foot } = stands(x, 326, 0.62 * u, TREE.half, box, u));
    }
    const small = Math.max(0.68 * u, Math.min(k, 1.05 * u)); // the presents
    const gifts = GIFTS.map((who, i) => ({ who, x: x + (i - 4) * Math.max(20 * small, (TREE.half * 1.72 * k) / 8), y: foot + (i % 2 ? 14 : 8) * u, k: small * (who === "you" ? 1.12 : 1) }));
    const man = { x: w * (field ? 0.8 : 0.74) };
    Object.assign(man, stands(man.x, 112, 0.92 * u, 40, box, u));
    return { u, tree: { x, y: foot, k, field, half: TREE.half * k }, gifts, globe: { x: gifts[4].x, y: gifts[4].y + 2 * u, k: 0.72 * u }, man };
  }
  // On the nearest field, but below the cards: nearer, and smaller if it has to be.
  function stands(x, tall, k, half, box, u) {
    let y = grounds[2](x) + 12 * u;
    if (box && x + half * k > box.left && x - half * k < box.right) {
      y = clamp(box.bottom + 8 + tall * k, y, innerHeight - 18);
      k = Math.max(0.24, Math.min(k, (y - box.bottom - 6) / tall));
    }
    return { k, y };
  }

  function recall(year) {
    let old = null;
    try {
      old = trying() ? null : JSON.parse(localStorage.getItem(KEPT));
    } catch {}
    const good = old?.year === year && Number.isInteger(old.hung) && Array.isArray(old.opened);
    const p = today();
    // Only being shown: with a few left to hang.
    kept = good ? old : { year, hung: trying() && p ? (p.part === "advent" ? Math.max(0, p.day - 4) : 24) : 0, star: false, opened: [], pig: null };
  }
  const keep = () => !trying() && localStorage.setItem(KEPT, JSON.stringify(kept));

  // Something that goes on for a while, and can be called off, as at Hanukkah:
  // wait() and until() never come back after end().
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
        layer.classList.remove("xm-learned", "xm-looking-up", "xm-flicker");
        layer.querySelectorAll(".xm-wire, .xm-lyric, .xm-item, .xm-pop").forEach((el) => el.remove());
        for (const a of f?.animals ?? []) a.bubble.classList.remove("xm-held");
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
  const free = (f) => f.animals.filter((a) => !a.job && !a.errand && a.grown > 0.5);
  const one = (me, kind) => me.who.find((a) => a.kind === kind && a.job);
  // `many` seats from x on, so far apart, on the nearest field and the one behind
  // it in turn; the kinds in `first` get theirs before the others.
  function seated(me, { x, gap = 58, many, first = [], face = -1, both = true }) {
    const f = me.f;
    const taken = (i) => me.who.some((a) => a.job?.seat === i);
    const rank = (a) => (first.includes(a.kind) ? first.indexOf(a.kind) : 99);
    // One of each first.
    const line = free(f).sort((a, b) => rank(a) - rank(b));
    const others = line.filter((a, i) => line.findIndex((b) => b.kind === a.kind) !== i || me.who.some((b) => b.kind === a.kind));
    for (const a of [...line.filter((a) => !others.includes(a)), ...others]) {
      const seat = Array.from({ length: many }, (_, i) => i).find((i) => !taken(i));
      if (seat === undefined) break;
      if (f.employ(a, { x: clamp(x + seat * gap, 34, innerWidth - 34), plane: both && seat % 2 ? 1 : 2, face, speed: 250, seat, lost: me.drop })) me.who.push(a);
    }
  }
  const come = (me, how, times = 6, every = 1) => (async () => { for (let i = 0; i < times; i++) seated(me, how), await me.wait(every); })();
  const row = (me) => me.who.filter((a) => a.job && a.state !== "trudge").sort((a, b) => a.job.seat - b.job.seat);
  // Where a crowd by the barn begins: past what else there may be.
  const besideBarn = () => clamp(innerWidth * 0.31, 250, innerWidth - 330);
  const step = (x, seconds) => new Promise((done) => farm().sendTo(x, { seconds, begun: done }) || done());

  // Words that belong to no animal.
  function call(x, y, what, seconds = 3) {
    const box = document.createElement("div");
    box.className = "calls";
    const says = document.createElement("span");
    says.className = "says show slow";
    says.textContent = what;
    box.append(says);
    layer.append(box);
    const half = says.offsetWidth / 2 + 8;
    says.style.left = `${n(clamp(x, half, innerWidth - half))}px`;
    says.style.top = `${n(Math.max(8, y))}px`;
    setTimeout(() => box.remove(), seconds * 1000);
    return says;
  }
  // A card above something you clicked. what: its name, more: the rest.
  function card(x, y, what, more, small) {
    layer.querySelector(".xm-says")?.remove();
    const el = document.createElement("div");
    el.className = "xm-says";
    if (what) el.append(Object.assign(document.createElement("b"), { textContent: what }));
    if (more) el.append(more);
    if (small) el.append(Object.assign(document.createElement("small"), { textContent: small }));
    layer.append(el);
    const { offsetWidth: wide, offsetHeight: tall } = el;
    el.style.left = `${n(clamp(x - wide / 2, 8, innerWidth - wide - 8))}px`;
    el.style.top = `${n(Math.max(8, y - tall))}px`;
    clearTimeout(card.timer);
    card.timer = setTimeout(() => el.remove(), 4200 + (more?.length ?? 0) * 25);
  }

  // ---- what stands about ----

  // One thing on the page: made once, drawn again when `looks` changes; markup
  // null: it isn't there.
  function thing(name, looks, markup, { x, y, wide, tall, drop = 0, k, cls = "", onClick }) {
    let it = things.get(name);
    if (!it) {
      const el = layer.appendChild(Object.assign(document.createElement("div"), { className: `xm-${name.split("-")[0]}${cls ? ` ${cls}` : ""}` }));
      if (onClick) el.addEventListener("click", onClick);
      things.set(name, (it = { el, looks: null }));
    }
    if (it.looks !== looks) {
      it.looks = looks;
      const drawing = markup(); // "": the caller fills it
      it.el.innerHTML = drawing && shaded(drawing);
    }
    it.el.style.width = `${n(wide * k)}px`;
    it.el.style.transform = `translate(${n(x - (wide * k) / 2)}px, ${n(y - (tall - drop) * k)}px)`;
    return it.el;
  }
  const away_ = (name) => (things.get(name)?.el.remove(), things.delete(name));

  function furnish(p) {
    const s = spots();
    const shade = light("#8a8a8a", 0.3);
    const on = lit(p);
    const many = hung(p);
    const t = thing("tree", `${shade} ${on} ${many} ${kept.star && p.part === "day"} ${lying()}`, () => tree({ c: light, hung: many, fresh, star: kept.star && p.part === "day", on, snow: lying() }), {
      ...s.tree, wide: TREE.wide, tall: TREE.tall, drop: 10, onClick: tapTree,
    });
    fresh = 0;
    t.style.zIndex = s.tree.field ? 6 : 2;

    // The presents, once Santa has been.
    const left = flown(p) || duty?.dropped;
    s.gifts.forEach((g, i) => {
      const name = `gift-${g.who}`;
      const open = kept.opened.includes(g.who);
      if (!left || (open && g.who === "you")) return away_(name);
      const el = thing(name, `${shade} ${open}`, () => (open ? wrapping(g.who, light) : gift(g.who, light)), { ...g, wide: GIFT.wide, tall: GIFT.tall, drop: 3, onClick: () => tapGift(g.who) });
      el.classList.toggle("open", open);
      el.classList.toggle("waits", !open && p.part === "day" && g.who === "you");
      el.style.zIndex = s.tree.field ? 7 : 3;
      el.style.setProperty("--late", `${(i * 0.17).toFixed(2)}s`);
      if (duty?.dropped && !el.classList.contains("lands")) el.classList.add("lands");
    });
    if (left && kept.opened.includes("you")) thing("globe", shade, () => globe(light), { ...s.globe, wide: GLOBE.wide, tall: GLOBE.tall, onClick: shake }).style.zIndex = s.tree.field ? 7 : 3;
    else away_("globe");

    // A snowman, if there is snow to make one of.
    const real = lying();
    const man = things.get("snowman");
    if (man && man.real !== real) away_("snowman");
    const el = thing("snowman", `${shade} ${real}`, () => (real ? snowman(light) : ""), { ...s.man, wide: SNOWMAN.wide, tall: SNOWMAN.tall, drop: 3, onClick: tapSnowman });
    things.get("snowman").real = real;
    if (!real && !el.childElementCount) {
      const [low, high] = ["0-plain-nothing", "2-plain-nothing"].map((skin) => draw("sheep", skin, { bare: true }));
      el.innerHTML = `<div class="xm-stack lower">${low}</div><div class="xm-stack upper">${high}${shaded(disguise(light))}</div>`;
      el.querySelector(".lower").style.bottom = "0";
      el.querySelector(".upper").style.bottom = "41%";
    }
    if (!real) el.style.height = `${n((SNOWMAN.tall - 3) * s.man.k)}px`;

    // The reindeer with a cold.
    const b = barn();
    if ((duty?.resting ?? away(p)) && b) {
      const k = 0.86 * s.u;
      thing("deer", "", () => "", { x: b.box.right - 6 * s.u, y: grounds[0](b.box.right) + 7 * s.u, wide: 64, tall: 56, k, onClick: sneeze });
      const deer = things.get("deer").el;
      if (!deer.childElementCount) deer.innerHTML = reindeer({ cold: true }) + poorly();
    } else away_("deer");
    // The star.
    const starry = b && ((p.part === "eve" && (still ? flown(p) : p.seconds >= at(p).sleigh)) || (p.part === "day" && p.hour < 12 && dawn()));
    if (starry) {
      const k = 0.8 * s.u;
      const el = thing("over-barn", "", () => "", { x: b.ridge.x, y: Math.max(66 * s.u, b.ridge.y - 104 * s.u) + 160 * k, wide: 200, tall: 260, k });
      el.className = `xm-over-barn${duty?.bright ? " bright" : ""}`;
      if (!el.childElementCount) el.innerHTML = bigStar;
    } else away_("over-barn");
  }

  // ---- the tree ----

  function tapTree(e) {
    const p = today();
    if (!p) return;
    const s = spots().tree;
    const above = (i) => {
      const el = things.get("tree").el.querySelector(`[data-orn="${i}"]`);
      const b = el?.getBoundingClientRect();
      return b ? [b.x + b.width / 2, b.y - 6] : [s.x, s.y - 200 * s.k];
    };
    const put = things.get("tree").el;
    if (p.part === "day" && !kept.star) {
      kept.star = true;
      keep();
      fresh = 25;
      furnish(p);
      card(s.x, s.y - 250 * s.k, "the star", "that's all of them. merry Christmas.");
      const f = farm();
      f?.admire(3);
      return;
    }
    const due = p.part === "day" ? 24 : p.day;
    const i = Number(e?.target?.closest?.("[data-orn]")?.dataset.orn) || 0;
    if (hung(p) < due) {
      kept.hung = hung(p) + 1;
      keep();
      fresh = kept.hung;
      furnish(p);
      show(kept.hung, p, true);
      return;
    }
    if (i === 25) return card(...above(25), "the star", "straight, for once.");
    if (i) return show(i, p);
    card(s.x, s.y - 210 * s.k, "that's all for today", p.day === 24 ? "the star goes up in the morning." : `the next one is for tomorrow. ${24 - p.day} to go.`);
    put.querySelectorAll(".xm-orn").forEach((el) => Math.random() < 0.4 && swing(el));
  }
  const swing = (el) => (el.classList.remove("swings"), void el.getBoundingClientRect(), el.classList.add("swings"));
  function show(i, p, isNew = false) {
    const s = spots().tree;
    const [what, says] = ORNAMENTS[i - 1];
    const el = things.get("tree").el.querySelector(`[data-orn="${i}"]`);
    if (!el) return;
    if (!isNew) swing(el);
    const b = el.closest("svg").getBoundingClientRect();
    const spot = el.parentElement.getAttribute("transform").match(/-?[\d.]+/g).map(Number);
    const more = isNew && hung(p) < p.day ? `${hung(p)} of 24. ${p.day - hung(p)} more to hang today` : `${i} of 24`;
    card(b.x + (spot[0] + TREE.half + 6) * s.k, b.y + (spot[1] + 316) * s.k, what, says, more);
    // It is somebody you know.
    const kind = KIND_OF[i];
    const a = isNew && kind && farm()?.animals.find((a) => a.kind === kind && !a.job);
    if (a) setTimeout(() => farm()?.say(a, kind === "bull" ? "I didn't pose." : "that's me!"), 900);
  }

  function tapSnowman() {
    const el = things.get("snowman").el;
    const s = spots().man;
    const [x, y] = [s.x, s.y - 142 * s.k];
    shakes = 0;
    if (things.get("snowman").real) return void call(x, y, pick(["it's not supposed to be anybody.", "he says he doesn't see it.", "it has a kinder face."]));
    el.classList.remove("sways");
    void el.offsetWidth;
    el.classList.add("sways");
    call(x, y, pick(["we're a snowman.", "brr. so cold. because of being snow.", "nothing to see here. just snow.", "don't make me laugh.", "…is it snowing yet?", "my turn on top tomorrow."]));
  }

  function sneeze() {
    const it = things.get("deer");
    if (!it) return;
    const b = barn();
    it.el.classList.remove("sneezes");
    void it.el.offsetWidth;
    it.el.classList.add("sneezes");
    call(b.box.right + 6, grounds[0](b.box.right) - 58 * spots().u, pick(["a-CHOO!", "a-CHOO! …sorry.", "I'b fide.", "thang you for the blanked.", "is thad a pig?"]));
  }

  // ---- the lights ----

  // He switches them on, and nothing happens. It is never the goat.
  async function lights() {
    const f = farm();
    const me = begin("lights");
    me.lights = false;
    const from = besideBarn();
    const goatAt = clamp(from + 288, 200, innerWidth - 60);
    if (!f.animals.some((a) => a.kind === "goat")) f.bring("goat");
    // The goat has something already.
    const wire = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    wire.setAttribute("class", "xm-wire");
    let plug = null;
    const chew = () => {
      if (plug?.job) return;
      const goat = free(f).find((a) => a.kind === "goat");
      if (goat && f.employ(goat, { x: goatAt, plane: 2, face: -1, speed: 260, seat: -1, there: (a) => f.put(a, "munch"), lost: (a) => (me.drop(a), (plug = null)) })) (plug = goat), me.who.push(goat);
    };
    me.each = () => {
      const b = barn();
      if (!b || !plug || !["munch", "posted"].includes(plug.state)) return void (wire.innerHTML = "");
      if (!wire.isConnected) layer.append(wire);
      const [x1, y1] = [b.box.right - 10, b.box.bottom - 4];
      const [x2, y2] = [plug.x + plug.dir * 24 * plug.scale, plug.y - 27 * plug.scale];
      const low = Math.max(y1, y2) + 34;
      wire.innerHTML = me.mended ? "" : `<path d="M${n(x1)} ${n(y1)} C${n(x1 + 30)} ${n(low)} ${n(x2 - 90)} ${n(low + 8)} ${n(x2)} ${n(y2)}" fill="none" stroke="#e8803a" stroke-width="2.6" stroke-linecap="round"/><g transform="translate(${n(x2)} ${n(y2)}) rotate(-30)"><rect x="-2" y="-4" width="10" height="8" rx="2" fill="#e8803a"/><path d="M8 -2 h5 M8 2 h5" stroke="#d9d2c4" stroke-width="1.6"/></g>`;
    };
    chew();
    const him = from + 40;
    if (!f.send(barn().door, { at: him, seconds: 3, begun: () => (me.there = true) })) return me.end();
    f.rancherSay("lights, everybody!");
    come(me, { x: him + 62, gap: 42, many: 3, face: -1 }, 5);
    (async () => { for (let i = 0; i < 8; i++) chew(), await me.wait(0.6); })();
    await me.until(() => me.there, 14);
    if (!f.rancher) return me.end();
    f.tell("told", "three… two… one…", -1);
    await me.wait(2.2);
    f.tell("clap", "ta-da!", -1);
    await me.wait(2);
    const says = (i, words) => {
      const line = row(me).filter((a) => a !== plug);
      if (line.length) f.say(line[i % line.length], words);
    };
    says(0, "ooh. …where?");
    await me.wait(2);
    f.rancher?.el.classList.add("with-string");
    f.tell("told", "one of these bulbs is loose.", 1);
    await me.wait(2.4);
    for (const words of ["not this one.", "not this one.", "not this one."]) f.tell("told", words), await me.wait(1.15);
    says(1, "it's the goat.");
    await me.wait(1.7);
    f.tell("told", "it's not ALWAYS the goat.", 1);
    await me.wait(2.6);
    f.rancher?.el.classList.remove("with-string");
    f.tell("peer", "…", 1);
    await me.wait(1.6);
    if (plug) f.say(plug, pick(["it's spicy.", "tingly.", "you left it out."]));
    await me.wait(1.7);
    f.tell("told", "it's the goat.", 1);
    await me.wait(1.5);
    if (plug) await step(plug.x - 46, 1.1);
    f.tell("told", "give me that.", 1);
    await me.wait(0.9);
    me.mended = true;
    if (plug) f.put(plug, "posted");
    await me.wait(0.5);
    me.lights = true;
    layer.classList.add("xm-flicker");
    redraw();
    await me.wait(0.7);
    layer.classList.remove("xm-flicker");
    f.tell("told", null, -1);
    says(0, "oooh.");
    says(2, "ahh.");
    await me.wait(2.4);
    f.tell("told", "…every year.", -1);
    await me.wait(2.2);
    me.end();
  }

  // ---- 12:24, the letters ----

  async function lists() {
    const f = farm();
    const me = begin("lists");
    const him = besideBarn();
    if (!f.animals.some((a) => a.kind === "pig")) f.bring("pig", kept.pig ? { skin: kept.pig } : {});
    const first = ["pig", ...LETTERS.map(([kind]) => kind)];
    const many = clamp(Math.floor((innerWidth - him - 100) / 60), 2, 5);
    if (!f.send(barn().door, { at: him, seconds: 3.4, look: "with-letters", begun: () => (me.there = true) })) return me.end();
    f.rancherSay("mail for Santa! last call!");
    come(me, { x: him + 70, gap: 60, many, first }, 8);
    await me.until(() => me.there && row(me).length >= Math.min(3, many) && one(me, "pig"), 14);
    if (!f.rancher) return me.end();
    f.tell("told", "let's see what we've got.", 1);
    await me.wait(2.4);
    for (const [kind, words, more] of LETTERS.filter(([kind]) => one(me, kind)).slice(0, 3)) {
      f.tell("told", words, 1);
      await me.wait(2.4 + words.length * 0.02);
      if (one(me, kind)) f.say(one(me, kind), more);
      await me.wait(1.7);
    }
    f.tell("told", "and the pig wants…", 1);
    await me.wait(2);
    f.tell("peer", "…to fly.", 1);
    await me.wait(1.4);
    const pig = () => one(me, "pig");
    if (pig()) f.say(pig(), "just the once.");
    await me.wait(2.2);
    f.tell("hoot", "HA! sure!", 1);
    await me.wait(1.7);
    f.tell("hoot", "when pigs fly!", 1);
    for (const a of row(me)) if (a !== pig() && Math.random() < 0.6) me.wait(rand(0.2, 1)).then(() => f.say(a, pick(["ha!", "hee hee.", `${a.species.says}!`])));
    await me.wait(3);
    if (pig()) f.say(pig(), "…so, soon?");
    await me.wait(2.4);
    f.tell("told", "I'll put it in with the others.", 1);
    await me.wait(2.4);
    f.sendIn();
    for (const a of [...me.who]) if (a !== pig()) me.let(a);
    // It looks up for a while.
    layer.classList.add("xm-looking-up");
    await me.wait(5);
    me.end();
  }

  // ---- the sleigh ----

  // s along a smooth line through points [x, y, q], in so many seconds; its nose
  // goes where it is going. each(f): f of the way.
  async function fly(wait, s, points, seconds, { ease = (f) => f, level = false, each } = {}) {
    const on = (f) => {
      const t = clamp(f, 0, 1) * (points.length - 1);
      const i = Math.min(points.length - 2, Math.floor(t));
      const g = t - i;
      const [a, b, c, d] = [points[i - 1] ?? points[i], points[i], points[i + 1], points[i + 2] ?? points[i + 1]];
      return [0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * g + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * g * g + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * g ** 3));
    };
    const began = performance.now();
    s.el.classList.add("flies");
    for (let f = 0; f < 1; ) {
      f = Math.min(1, (performance.now() - began) / 1000 / seconds);
      const e = ease(f);
      const [x, y, q] = on(e);
      const [x2, y2] = on(Math.min(1, e + 0.02));
      if (Math.abs(x2 - x) > 0.5) s.dir = Math.sign(x2 - x);
      const slope = (Math.atan2(y2 - y, Math.abs(x2 - x) || 1) * 180) / Math.PI;
      const to = clamp(slope, -38, 38) * (level ? 1 - f : 1);
      s.tilt += (to - s.tilt) * 0.16;
      Object.assign(s, { x, y: y + Math.sin(performance.now() / 260) * 2.4, q });
      s.draw();
      each?.(f);
      await wait(0.014);
    }
  }
  // Words that keep up with it.
  function shout(s, who, words, seconds = 2.2) {
    const { x, y } = s.at(who);
    const says = call(x, y - 12, words, seconds);
    const box = says.parentElement;
    const follow = () => {
      if (!box.isConnected || !s.el.isConnected) return;
      const to = s.at(who);
      const half = says.offsetWidth / 2 + 8;
      says.style.left = `${n(clamp(to.x, half, innerWidth - half))}px`;
      says.style.top = `${n(Math.max(8, to.y - 12))}px`;
      requestAnimationFrame(follow);
    };
    follow();
  }
  const pilot = (skin) => draw("pig", skin || "0-plain-nothing", { bare: true, flies: true });

  async function visit() {
    const f = farm();
    const b = barn();
    const w = innerWidth;
    const h = innerHeight;
    const { u, tree: fir } = spots();
    const s = createSleigh(layer);
    let real = null; // the pig, while it is hidden
    const me = begin("sleigh", () => {
      s.el.remove();
      if (real) (real.el.style.opacity = ""), (real.el.style.pointerEvents = "");
    });
    if (!f.animals.some((a) => a.kind === "pig")) f.bring("pig", kept.pig ? { skin: kept.pig } : {});
    const from = besideBarn();
    const many = clamp(Math.floor((w - from - 70) / 60), 3, 5);
    const how = { x: from, gap: 60, many, first: ["pig"] };
    come(me, how, 9);
    const pig = () => one(me, "pig");
    const others = () => row(me).filter((a) => a.kind !== "pig");
    const says = (i, words) => others().length && f.say(others()[i % others().length], words);

    // Over the page, and round, and down onto the barn.
    const q = 0.6 * u;
    const roof = [b.ridge.x + 38 * u, b.ridge.y + 5 * u, q];
    me.wait(1.4).then(() => says(0, "did you hear bells?"));
    await me.wait(1.6);
    layer.classList.add("xm-looking-up");
    await fly(me.wait, s, [[w + 180, h * 0.16, 0.6 * u], [w * 0.62, h * 0.2, 0.68 * u], [w * 0.3, h * 0.13, 0.66 * u], [-200, h * 0.2, 0.62 * u]], 3.6);
    says(1, "is that…?");
    s.tilt = 0;
    shout(s, "santa", "whoa! whoa! WHOA!", 2.4);
    await fly(me.wait, s, [[-190, roof[1] - 150 * u, q], [-70, roof[1] - 96 * u, q], roof], 2.1, { ease: (f) => 1 - (1 - f) ** 1.8, level: true });
    s.el.classList.remove("flies");
    s.tilt = 0;
    for (const dy of [5, -3, 1, 0]) (s.y = roof[1] + dy), s.draw(), await me.wait(0.05);
    Object.assign(s, { x: roof[0], y: roof[1] });
    s.draw();
    layer.classList.remove("xm-looking-up");
    await me.wait(0.9);
    const speaks = (who, words, seconds = 2.6) => (shout(s, who, words, seconds), me.wait(seconds - 0.1));
    await speaks("lead", "a-CHOO!", 1.8);
    await speaks("santa", "bless you. that's the ninth.");
    await speaks("lead", "I'b fide.", 1.9);
    await speaks("santa", "you're staying here, my friend.");
    // Everybody else takes a step back.
    await me.until(pig, 6);
    await speaks("santa", "so I'm one short. can anybody here fly?", 3.2);
    for (const a of others()) f.employ(a, { ...a.job, x: clamp(a.job.x + (a.job.x < (pig()?.x ?? 0) ? -26 : 34), 34, w - 34), plane: 1, face: -1, speed: 70 });
    me.wait(0.6).then(() => says(0, "not me."));
    me.wait(1.3).then(() => says(1, "I have a thing."));
    await me.wait(2.6);
    if (pig()) f.say(pig(), "…me?");
    await me.wait(1.8);
    says(2, "that's a PIG.");
    await me.wait(1.8);
    await speaks("santa", "it says here somebody asked.", 2.8);

    // The one goes up and the other comes down.
    me.resting = false;
    const skin = pig()?.skin ?? kept.pig ?? "0-plain-nothing";
    const seat = s.at("lead");
    const up = pig();
    if (up) {
      f.say(up, "!!!");
      await me.wait(0.7);
      await new Promise((done) => {
        const start = { t: 0 };
        const foot = clamp(b.box.right + 30 * u, 60, w - 60);
        const ok = f.steer(up, (a, dt) => {
          if (start.t >= 1) return; // it is in front of the sleigh now
          if (!start.jump) {
            const dx = foot - a.x;
            a.x += Math.sign(dx) * Math.min(Math.abs(dx), 260 * dt);
            a.y = grounds[2](a.x);
            f.put(a, "hurry", Math.sign(dx) || -1);
            if (Math.abs(dx) < 3) start.jump = { x: a.x, y: a.y };
            return;
          }
          start.t = Math.min(1, start.t + dt / 0.9);
          const to = { x: seat.x - 6 * u, y: s.y - 2 };
          a.aloft = true;
          a.x = start.jump.x + (to.x - start.jump.x) * start.t;
          a.y = start.jump.y + (to.y - start.jump.y) * start.t - Math.sin(Math.PI * start.t) * 90 * u;
          f.put(a, "hurry", a.x > to.x ? -1 : 1);
          if (start.t > 0.45) s.el.querySelector(".lead").classList.add("empty"), (me.resting = true);
          if (start.t >= 1) done();
        }, () => (me.drop(up), done()), 6);
        if (!ok) done();
      });
      if (f.animals.includes(up)) {
        real = up;
        up.el.style.opacity = "0";
        up.el.style.pointerEvents = "none";
      }
    }
    me.resting = true;
    s.front = pilot(skin);
    s.el.querySelector(".lead").classList.remove("empty");
    s.el.querySelector(".lead").classList.add("pig");
    kept.pig = skin;
    keep();
    furnish(today());
    await me.wait(0.6);
    sneeze();
    await me.wait(1.5);
    await speaks("lead", "bless you.", 1.6);
    await speaks("santa", "ready? what do they call you?", 2.4);
    await speaks("lead", "oink.", 1.4);
    // Down first, and then up.
    shout(s, "santa", "on, Dasher! on, OINK!", 2.4);
    await me.wait(1.5);
    layer.classList.add("xm-looking-up");
    const duck = () => others().forEach((a) => a.job && f.put(a, "kneel"));
    let ducked = false;
    let said = false;
    await fly(me.wait, s, [roof, [roof[0] + 90 * u, roof[1] - 12 * u, q * 1.05], [Math.max(w * 0.2, roof[0] + 190 * u), h * 0.72, 0.85 * u], [w * 0.36, grounds[2](w * 0.36) - 58 * u, 1 * u], [w * 0.55, h * 0.62, 1 * u], [w * 0.75, h * 0.3, 0.95 * u], [w + 240, h * 0.08, 0.8 * u]], 5.2, {
      ease: (f) => f ** 1.35,
      each: (part) => {
        if (part > 0.34 && !said) (said = true), shout(s, "lead", "aaaaAAAAAH!", 2.6);
        if (part > 0.42 && !ducked) (ducked = true), duck(), says(0, "DUCK!");
        if (part > 0.68 && ducked === true) (ducked = "up"), others().forEach((a) => a.job && f.put(a, "posted"));
      },
    });
    says(1, "…huh.");
    await me.wait(0.8);
    says(0, "it's FLYING!");

    // He has missed it. Nearly.
    const him = clamp(from + 30, 150, w - 200);
    await me.until(() => !f.rancher, 5);
    f.send(b.door, { at: him, seconds: 3, look: "with-cocoa", begun: () => (me.there = true) });
    if (f.rancher) f.rancherSay("what's all the racket?");
    const see = moon();
    const over = see ? [see.x, see.y + 16 * u] : [w * 0.5, h * 0.17];
    s.tilt = 0;
    me.wait(1.1).then(() => shout(s, "lead", "wheeeEEEE!", 2.2));
    await fly(me.wait, s, [[w + 200, h * 0.26, 0.5 * u], [over[0] + 160, over[1] + 14, 0.5 * u], [...over, 0.5 * u], [over[0] - 170, over[1] + 10, 0.5 * u], [-190, h * 0.24, 0.5 * u]], 4.6);
    await me.until(() => me.there, 10);
    f.tell("told", "I was having my cocoa.", 1);
    await me.wait(2.2);
    // Low over his head, and over the tree.
    s.tilt = 0;
    let dropped = false;
    let seen = false;
    me.wait(0.5).then(() => shout(s, "lead", "HI, BOSS!", 2));
    await fly(me.wait, s, [[-220, h * 0.4, 0.9 * u], [him, h * 0.42, 0.95 * u], [w * 0.6, h * 0.2, 0.9 * u], [fir.x, Math.max(90 * u, fir.y - 360 * fir.k), 0.85 * u], [w + 240, h * 0.1, 0.8 * u]], 4.4, {
      each: () => {
        if (!seen && s.x > him - 40) (seen = true), f.tell("peer", null, 1), spill(me);
        if (!dropped && s.x > fir.x - 30) (dropped = me.dropped = true), furnish(today());
      },
    });
    layer.classList.remove("xm-looking-up");
    call(w - 150, h * 0.2, "…and to all a good night!", 3.4);
    if (real) {
      const a = real;
      real = null;
      me.drop(a);
      f.leave(a);
      missing = f;
    }
    await me.wait(2.4);
    f.tell("told", "…", 1);
    await me.wait(1.8);
    says(0, "you did say.");
    await me.wait(2.2);
    f.tell("scratch", "…I did say.", 1);
    await me.wait(3);
    me.end();
    nextPass = performance.now() + rand(80, 140) * 1000;
  }
  // His cocoa.
  function spill(me) {
    const r = me.f.rancher;
    if (!r?.el.classList.contains("with-cocoa")) return;
    r.el.classList.remove("with-cocoa");
    const k = r.scale;
    const [x, y] = [r.x + (r.dir > 0 ? 19 : -29) * k, r.y - 47 * k];
    const el = layer.appendChild(Object.assign(document.createElement("div"), { className: "xm-item falls", innerHTML: shaded(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -4 20 16" aria-hidden="true">${MUG}</svg>`) }));
    el.style.cssText = `width:${n(20 * k)}px; left:${n(x)}px; top:${n(y)}px; --down:${n(38 * k)}px`;
    me.wait(0.6).then(() => call(x + 20, y + 26 * k, "*crash*", 1.6));
    me.wait(4).then(() => el.remove());
  }
  // Later that evening.
  async function passing() {
    const s = (flies = createSleigh(layer));
    s.front = pilot(kept.pig);
    s.el.querySelector(".lead").classList.add("pig");
    const wait = (seconds) => new Promise((done) => setTimeout(done, seconds * 1000));
    const [w, h] = [innerWidth, innerHeight];
    const { u } = spots();
    const way = Math.random() < 0.5 ? 1 : -1;
    const x = (f) => (way > 0 ? f * w : w - f * w);
    const see = moon();
    const y = h * rand(0.12, 0.22);
    const q = 0.46 * u;
    const line = [[x(0) - way * 180, y + 20, q], [x(0.35), y - 12, q], [x(0.68), y + 8, q], [x(1) + way * 180, y - 30, q]];
    if (see) line.splice(1, 2, [see.x - way * 220, see.y + 26 * u, q], [see.x, see.y + 14 * u, q], [see.x + way * 220, see.y + 4 * u, q]);
    s.el.classList.add("far");
    wait(rand(1.6, 3)).then(() => s.el.isConnected && Math.random() < 0.7 && shout(s, "lead", pick(["wheeee!", "oink! oink! oink!", "I can see the farm!", "again!"]), 2.4));
    await fly((seconds) => (s.el.isConnected ? wait(seconds) : new Promise(() => {})), s, line, 7.5);
    s.el.remove();
    if (flies === s) flies = null;
  }

  // Ten to twelve: it is dropped off.
  async function home() {
    const f = farm();
    const [w, h] = [innerWidth, innerHeight];
    const { u } = spots();
    const b = barn();
    const s = createSleigh(layer);
    s.front = pilot(kept.pig);
    s.el.querySelector(".lead").classList.add("pig");
    const me = begin("home", () => s.el.remove());
    me.resting = true;
    layer.classList.add("xm-looking-up");
    me.wait(0.8).then(() => shout(s, "santa", "this is your stop!", 2.2));
    let off = false;
    await fly(me.wait, s, [[w + 220, h * 0.2, 0.7 * u], [w * 0.7, h * 0.3, 0.8 * u], [w * 0.45, h * 0.36, 0.8 * u], [b.box.right + 60 * u, b.ridge.y - 30 * u, 0.62 * u], [b.ridge.x + 30 * u, b.ridge.y - 40 * u, 0.6 * u]], 4.6, {
      ease: (f) => 1 - (1 - f) ** 1.5,
      each: () => {
        if (off || s.x > w * 0.5) return;
        off = true;
        const { x, y } = s.at("lead");
        s.el.querySelector(".lead").classList.add("empty");
        const pig = f.bring("pig", { skin: kept.pig ?? "0-plain-nothing", x, y, onGround: false, plane: 2 });
        if (pig) (pig.through = true), (pig.vy = -260), f.say(pig, "wheee!"), me.wait(2.6).then(() => f.say(pig, "best. night. EVER."));
      },
    });
    me.resting = false;
    s.front = reindeer();
    s.el.querySelector(".lead").classList.remove("empty", "pig");
    furnish(today());
    shout(s, "lead", "all better!", 1.8);
    await me.wait(1.4);
    shout(s, "santa", "merry Christmas!", 2.6);
    await fly(me.wait, s, [[s.x, s.y, 0.6 * u], [-60, h * 0.3, 0.6 * u], [-260, h * 0.16, 0.55 * u]], 1.6, { ease: (f) => f ** 1.5 });
    me.end();
  }

  // ---- midnight ----

  async function midnight() {
    const f = farm();
    const w = innerWidth;
    const me = begin("midnight");
    const many = clamp(Math.floor((w - 160) / 96), 3, 7);
    const gap = Math.min(128, (w - 200) / Math.max(1, many - 1));
    const how = { x: w / 2 - ((many - 1) * gap) / 2, gap, many };
    come(me, how, 10, 1.4);
    await me.wait(2);
    me.bright = true;
    await me.until(() => today()?.part === "day", 70);
    for (const a of row(me)) f.put(a, "kneel");
    // Nobody says anything.
    await me.wait(11);
    for (const a of [...me.who]) if (a.job) f.put(a, "posted");
    await me.wait(1.6);
    layer.classList.add("xm-learned");
    const line = row(me);
    const speaker = (i) => line[i % Math.max(1, line.length)];
    const told = [];
    for (const kind of Object.keys(SPEECHES)) {
      const a = line.find((a) => a.kind === kind);
      if (!a || told.length > 5) continue;
      told.push(a);
      if (a.job) f.say(a, SPEECHES[kind]);
      await me.wait(4.7);
    }
    const last = told.at(-1) ?? speaker(0);
    const other = line.find((a) => a !== last) ?? last;
    if (other?.job) f.say(other, "And he is good to us. We ought to tell him so more often.");
    await me.wait(4.6);
    // The door.
    let caught = false;
    const spot = clamp(barn().door.x + 74, 60, w - 60);
    await me.until(() => !f.rancher, 4);
    f.send(barn().door, { at: spot, seconds: 1.4, plane: 0, look: "with-lantern", begun: () => (caught = true) });
    await me.until(() => caught, 8);
    layer.classList.remove("xm-learned");
    f.tell("told", "who's out here?", 1);
    await me.wait(2.6);
    if (other?.job) f.say(other, "…moo.".replace("moo", other.species.says));
    await me.wait(1.8);
    for (const a of line) if (a !== other && a.job) me.wait(rand(0, 0.7)).then(() => a.job && f.say(a, `${a.species.says}.`));
    await me.wait(2.2);
    f.tell("scratch", "…thought I heard somebody.", 1);
    await me.wait(3);
    f.tell("told", "merry Christmas, you lot.", 1);
    await me.wait(2.8);
    me.end();
  }

  // ---- the presents ----

  function tapGift(who) {
    const p = today();
    if (!p || kept.opened.includes(who)) return;
    const g = spots().gifts.find((g) => g.who === who);
    const el = things.get(`gift-${who}`)?.el;
    const top = g.y - 48 * g.k;
    if (p.part !== "day" || p.seconds < PRESENTS_AT) {
      el?.classList.add("shaken");
      setTimeout(() => el?.classList.remove("shaken"), 500);
      return card(g.x, top, who === "you" ? "for you" : `for the ${NICE[who]}`, p.part === "day" ? "it's the middle of the night. not till six." : "not till morning!");
    }
    if (duty && duty.name !== "photo") return;
    const opened = () => {
      kept.opened.push(who);
      keep();
      furnish(today());
    };
    if (who === "you") {
      if (el.classList.contains("pops")) return;
      el.classList.add("pops");
      setTimeout(() => (opened(), things.get("globe")?.el.classList.add("snows"), card(g.x, top - 30 * g.k, "for you", "from everybody. it's here! it's all of us! shake it.")), still ? 0 : 650);
      return;
    }
    if (who === "rancher") return void (still ? (opened(), redraw(), card(g.x, top, "for the rancher", "a photograph of a pig, in the air. it's signed, S.")) : photo(g, el, opened));
    const f = farm();
    const note = () => card(g.x, top - 78 * g.k, `for the ${who}`, who === "goat" ? "a sweater. it was a sweater." : "a sweater.", "knitted by the rancher's mother");
    if (still || !f) return opened(), note();
    if (openers.has(who)) return;
    const a = free(f).find((a) => a.kind === who) ?? (f.animals.some((a) => a.kind === who) ? null : f.bring(who, who === "pig" && kept.pig ? { skin: kept.pig } : {}));
    if (!a) return f.animals.some((a) => a.kind === who) ? undefined : (opened(), note());
    openers.add(who);
    const { tree: fir } = spots();
    const plane = fir.field;
    const x = clamp(g.x - 25 * g.k, 34, innerWidth - 62);
    let done = false;
    const over = () => (openers.delete(who), (done = true));
    const wait = (seconds) => new Promise((go) => setTimeout(() => !done && a.job && today() && farm() === f && go(), seconds * 1000));
    const go = async () => {
      f.say(a, "for me?");
      el?.classList.add("shaken");
      await wait(1.5);
      el?.classList.remove("shaken");
      el?.classList.add("pops");
      await wait(0.6);
      opened();
      const [first, then, end] = OPENS[who];
      if (who !== "goat") a.el.classList.add("xm-wool");
      f.say(a, first);
      if (kept.opened.filter((o) => o !== "you" && o !== "rancher").length === 1) note();
      await wait(2);
      if (who === "goat") f.put(a, "munch"), a.el.classList.add("xm-wool");
      f.say(a, then);
      await wait(2.2);
      f.put(a, "posted");
      f.say(a, end);
      await wait(1.8);
      over();
      f.release(a);
    };
    // It may have to drop in first, or be in the middle of a hop.
    let started = false;
    const ask = (left) => {
      if (done || !today() || farm() !== f || !f.animals.includes(a)) return over();
      const off = f.employ(a, { x, plane, face: 1, speed: 330, there: () => started || ((started = true), go()), lost: over });
      if (!off) left ? setTimeout(() => ask(left - 1), 200) : over();
    };
    ask(40);
    a.opening = over;
  }
  // His.
  async function photo(g, el, opened) {
    const f = farm();
    if (!f || duty || f.rancher || busy()) return;
    const me = begin("photo");
    const { tree: fir } = spots();
    const x = clamp(g.x - 40 * g.k, 40, innerWidth - 88);
    if (!f.send(barn().door, { at: x, seconds: 4.2, plane: fir.field, begun: () => (me.there = true) })) return me.end();
    f.rancherSay("is there one for me?");
    await me.until(() => me.there, 16);
    if (!f.rancher) return me.end();
    f.tell("told", "\u201cto the rancher, from S.\u201d", 1);
    await me.wait(2.4);
    el?.classList.add("pops");
    f.tell("peer", "it's a…", 1);
    await me.wait(1.4);
    opened();
    f.rancher?.el.classList.add("with-photo");
    f.tell("told", "…", 1);
    await me.wait(2.4);
    const pig = free(f).find((a) => a.kind === "pig");
    if (pig) f.say(pig, "I didn't say anything.");
    await me.wait(2.4);
    f.tell("told", "…it's a good photograph.", 1);
    await me.wait(2.6);
    f.tell("told", "I'm hanging it up.", -1);
    await me.wait(1.4);
    f.sendIn(1.8);
    await me.until(() => !f.rancher, 40);
    me.end();
  }

  // Shake it, and you have shaken the lot.
  function shake() {
    const it = things.get("globe");
    if (!it || it.el.classList.contains("shaken")) return;
    it.el.classList.remove("snows");
    void it.el.offsetWidth;
    it.el.classList.add("shaken", "snows");
    layer.querySelector(".xm-says")?.remove();
    setTimeout(() => it.el.classList.remove("shaken"), 800);
    shakes++;
    const f = farm();
    const { globe: g } = spots();
    if (still || !f) return;
    const jolt = { duration: 860, easing: "ease-in-out", composite: "add" };
    const way = shakes % 2 ? 1 : -1;
    for (const { el } of [...f.animals, ...(f.rancher ? [f.rancher] : [])]) {
      const far = rand(16, 30) * way;
      // On top of where it is, whichever way it faces.
      const lurch = [0, 1, -0.8, 0.3, 0].map((f, i) => ({ transform: `translate(${n(far * f)}px, ${i % 2 ? -5 : 0}px) rotate(${n(far * f * 0.5)}deg)` }));
      el.animate(lurch, jolt);
    }
    if (!things.get("snowman")?.real) things.get("snowman")?.el.classList.remove("sways"), void it.el.offsetWidth, things.get("snowman")?.el.classList.add("sways");
    const awake = f.animals.filter((a) => a.state !== "held");
    if (shakes === 4 && awake.length) return void setTimeout(() => farm() === f && f.say(pick(awake), "it's you, isn't it?"), 700);
    if (shakes === 7) return void setTimeout(() => card(g.x, g.y - 82 * g.k, null, "please put us down."), 700);
    for (const a of awake) if (Math.random() < 0.4) setTimeout(() => farm() === f && f.say(a, pick(["whoa!", "earthquake!", "what was THAT?", "steady!", `${a.species.says}?!`])), rand(50, 600));
  }

  // ---- a carol ----

  async function carol() {
    const f = farm();
    const p = today();
    const w = innerWidth;
    const glows = lit(p);
    const me = begin("carol");
    me.lights = glows;
    const many = clamp(Math.floor((w - 220) / 62), 3, 6);
    const middle = clamp(w * 0.5, 210, w - 210);
    const him = middle - (many * 58) / 2 - 24;
    const how = { x: him + 78, gap: 58, many, first: ["goat"] };
    if (!f.animals.some((a) => a.kind === "goat")) f.bring("goat");
    if (!f.send(barn().door, { at: him, seconds: 3.4, look: "with-baton", begun: () => (me.there = true) })) return me.end();
    f.rancherSay("places, everybody!");
    come(me, how, 8);
    await me.until(() => me.there && row(me).length >= Math.min(4, many) && one(me, "goat"), 13);
    if (!f.rancher) return me.end();
    f.tell("told", "and a one, and a two…", 1);
    await me.wait(2.2);
    const sheet = layer.appendChild(Object.assign(document.createElement("div"), { className: "xm-lyric" }));
    sheet.style.left = `${n(middle + 10)}px`;
    sheet.style.top = `${n(grounds[1](middle) - 58)}px`;
    // A line, a word at a time; everybody sings, or `who` does.
    const line = async (words, beat, by = null) => {
      sheet.innerHTML = "";
      const parts = words.map((word) => sheet.appendChild(Object.assign(document.createElement("i"), { textContent: `${word} ` })));
      for (const [i, el] of parts.entries()) {
        el.classList.add("sung");
        by?.(i);
        await me.wait(beat);
      }
      await me.wait(0.25);
    };
    const choir = (on) => row(me).forEach((a) => a.job && f.put(a, on ? "sing" : "posted"));
    const goat = () => one(me, "goat");
    const sings = (words) => (i) => {
      const singers = row(me).filter((a) => a !== goat());
      if (singers.length) f.say(singers[i % singers.length], words[i]);
    };
    f.tell("conduct", null, 1);
    choir(true);
    await line(["deck", "the", "halls", "with", "boughs", "of", "holly"], 0.34);
    let fa = ["fa", "la", "la", "la", "la,", "la", "la", "la", "la"];
    await line(fa, 0.27, sings(fa));
    choir(true);
    await line(["'tis", "the", "season", "to", "be", "jolly"], 0.38);
    const cow = one(me, "cow") ?? row(me).find((a) => a !== goat());
    fa = ["fa", "la", "la", "la", "la,", "la", "la", "la", cow?.species.says ?? "moo"];
    await line(fa, 0.27, (i) => (i < 8 ? sings(fa)(i) : cow?.job && f.say(cow, fa[8])));
    await me.wait(0.5);
    choir(true);
    await line(["troll", "the", "ancient", "Yuletide", "carol"], 0.42);
    fa = ["fa", "la", "la", "la", "la,", "la", "la", "la"];
    await line(fa, 0.27, sings(fa));
    // One more la.
    choir(false);
    const singer = goat();
    if (singer) {
      f.put(singer, "sing");
      sheet.innerHTML = `<i class="sung"></i>`;
      const held = { on: true };
      (async () => {
        for (let i = 1; held.on && i < 60 && singer.job; i++) {
          const long = `l${"a".repeat(Math.min(26, i))}`;
          singer.bubble.classList.remove("show");
          singer.bubble.classList.add("xm-held");
          singer.bubble.textContent = sheet.firstChild.textContent = long;
          if (singer.state !== "sing") f.put(singer, "sing");
          await me.wait(0.17);
        }
      })();
      await me.wait(2.2);
      f.tell("told", "…and stop.", 1);
      await me.wait(1.5);
      f.tell("told", "STOP.", 1);
      await me.wait(1);
      const near = row(me).find((a) => a !== singer);
      if (near) f.say(near, "it's got the lungs for it.");
      if (glows) layer.classList.add("xm-flicker");
      await me.wait(1.5);
      // A bulb can only take so much.
      layer.classList.remove("xm-flicker");
      const b = barn();
      const pop = layer.appendChild(Object.assign(document.createElement("div"), { className: "xm-pop", innerHTML: `<svg viewBox="-30 -30 60 60"><path d="M0 -24 L5 -7 L22 -10 L9 2 L17 18 L0 9 L-17 18 L-9 2 L-22 -10 L-5 -7 Z" fill="#fff3b8" stroke="#ffb23e" stroke-width="2"/></svg>` }));
      Object.assign(pop.style, { left: `${n(b.ridge.x)}px`, top: `${n(b.ridge.y)}px` });
      me.popped = true;
      call(b.ridge.x, b.ridge.y - 34, "*pop*", 1.6);
      me.lights = false;
      redraw();
      await me.wait(0.7);
      held.on = false;
      await me.wait(0.25);
      singer.bubble.classList.remove("xm-held");
      if (singer.job) f.put(singer, "posted");
      sheet.remove();
      await me.wait(1.2);
      if (singer.job) f.say(singer, "…la.");
      await me.wait(1.8);
    }
    sheet.remove();
    f.tell("told", "from the top.", 1);
    await me.wait(1.8);
    const wry = row(me).find((a) => a !== goat());
    if (wry) f.say(wry, "without the goat.");
    await me.wait(2.2);
    if (glows) {
      me.lights = true;
      redraw();
    }
    f.tell("told", "merry Christmas!", 1);
    for (const a of row(me)) me.wait(rand(0.2, 1)).then(() => a.job && f.say(a, pick(["merry Christmas!", `${a.species.says}!`])));
    await me.wait(2.6);
    me.end();
  }

  // ---- the days ----

  const EVENTS = { lights, lists, sleigh: visit, home, midnight };
  function begins(p) {
    const t = at(p);
    return [["lights", t.lights], ...(p.part === "eve" ? [["lists", LISTS_AT], ["sleigh", t.sleigh], ["home", HOMEWARD_AT], ["midnight", 86_400 - 24]] : [])];
  }
  function tidyUp() {
    duty?.end();
    flies?.el.remove();
    flies = null;
    for (const name of [...things.keys()]) away_(name);
    layer.querySelectorAll(".xm-says").forEach((el) => el.remove());
    const f = farm();
    for (const a of f?.animals ?? []) a.el.classList.remove("xm-wool"), a.opening && a.job && (a.opening(), f.release(a));
    openers.clear();
  }

  function tick() {
    const p = today();
    const f = farm();
    layer.classList.toggle("xm-time", !!p);
    layer.classList.toggle("xm-hats", !!p && p.part !== "advent");
    layer.classList.toggle("xm-day", p?.part === "day");
    const key = p ? `${p.year} ${trying()}` : null;
    if (key !== was) {
      tidyUp();
      was = key;
      last = due = null;
      shakes = 0;
      seen = null;
      if (p) recall(p.year);
      drawn = null;
      nextPass = performance.now() + rand(16, 30) * 1000;
      if (!p) redraw();
    }
    if (!p) return;
    // Another moment, chosen in Settings.
    const time = now().getTime();
    if (Math.abs(time - (seen?.time ?? time)) > 90_000) (last = due = null), duty?.end(), flies?.el.remove(), (flies = null);
    if (trying() && seen && seen.day !== p.day) recall(p.year);
    seen = { time, day: p.day };
    // First of all whether something is to begin: else it would look for a
    // moment as if it had been.
    const from = last;
    const watched = !still && !document.hidden && f && barn();
    last = watched ? p.seconds : null;
    if (!watched) due = null;
    else if (from !== null && last - from < 3)
      for (const [name, when] of begins(p)) if (from < when && last >= when) {
        if (duty) duty.end();
        due = { name, since: last };
      }
    layer.classList.toggle("xm-knitted", kept.opened.length > 0);
    const looks = `${lit(p)} ${p.part} ${kept.opened.includes("rancher")} ${Object.values(spots().tree).map(Math.round)}`;
    if (looks !== drawn) (drawn = looks), redraw();
    if (barn()) furnish(p);
    if (p.part === "day" && f) for (const a of f.animals) if (kept.opened.includes(a.kind) && !openers.has(a.kind)) a.el.classList.add("xm-wool");
    // It can't be here as well.
    const pig = away(p) && !duty && f && missing !== f && f.animals.find((a) => a.kind === "pig");
    if (pig) (missing = f), (kept.pig ??= pig.skin), f.leave(pig);
    if (still || document.hidden || !f || !barn()) return;
    if (due) {
      // As soon as he is free; and if he isn't, it is as if it had been.
      const { name, since } = due;
      if (!busy() && f.animals.length && (!f.rancher || name === "midnight" || name === "home")) (due = null), EVENTS[name]();
      else if (last - since > 90 || last < since) due = null;
      return;
    }
    // Somebody has to want to fly.
    if (!duty && (p.part === "day" || (p.part === "eve" && !flown(p))) && f.kinds().length && !f.kinds().includes("pig") && Math.random() < 0.02) f.bring("pig", kept.pig ? { skin: kept.pig } : {});
    if (away(p) && !duty && !flies && performance.now() > nextPass) {
      nextPass = performance.now() + rand(150, 290) * 1000;
      passing();
    }
    if (!duty && Math.random() < 1 / 1400) {
      const a = pick(free(f).filter((a) => ["walk", "graze", "look"].includes(a.state)));
      const day = p.part === "day" ? ["merry Christmas!", p.hour >= 6 && kept.opened.length < GIFTS.length ? "presents!" : "ho ho ho."] : p.part === "eve" ? ["is it tomorrow yet?", "I've been good.", "I've been mostly good."] : [`${25 - p.day} more ${p.day === 24 ? "sleep" : "sleeps"}!`];
      if (a) f.say(a, pick(day));
    }
  }
  // Another page has hung one, or opened one.
  addEventListener("storage", (e) => e.key === KEPT && was && today() && recall(today().year));
  queueMicrotask(tick); // once the page has what this returns, to draw from
  setInterval(tick, 200);

  return {
    get now() {
      return today();
    },
    // For the scene: whether the lights are on, where the tree is, and whether
    // his present hangs on the barn.
    get state() {
      const p = today();
      return p && kept && { lights: lit(p), tree: spots().tree, photo: p.part === "day" && kept.opened.includes("rancher") && duty?.name !== "photo" };
    },
    get duty() {
      return duty;
    },
    get kept() {
      return kept;
    },
    get spots() {
      return spots();
    },
    // Seconds until something begins, or since (less than 0 before it).
    into(name) {
      const p = today();
      const when = p && Object.fromEntries(begins(p))[name];
      return when === undefined || !p ? null : p.seconds - when;
    },
    pass: () => away(today() ?? {}) && !flies && passing(),
    // Double-clicking the barn; true if something comes of it.
    call() {
      const p = today();
      const f = farm();
      if (!p || !f || still || duty || due || f.rancher || busy()) return false;
      if (begins(p).some(([, when]) => p.seconds < when && when - p.seconds < 45)) return false;
      carol();
      return true;
    },
  };
}
