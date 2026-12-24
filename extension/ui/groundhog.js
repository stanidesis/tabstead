// Groundhog Day on the farm (docs/holidays.md).
//
// All of February 2nd there is a burrow on the front field with a sign by it.
// Before dawn a groundhog sleeps in it. A little before it comes out (7:25,
// or once the sun is up) the animals gather round, and the rancher comes out
// in a top hat and knocks. The groundhog pops up, looks about and down: if
// the sun casts its shadow (the real weather at that hour decides; with the
// weather off the sky is clear, so it does) it dives back in, and it is six
// more weeks of winter; if not it climbs out, and it is an early spring. The
// rancher reads the forecast from a scroll, the animals droop or cheer, and
// the sign says it for the rest of the day. After a winter forecast the
// groundhog peeks out now and then; after a spring one it wanders about by
// its burrow until sunset, with crocuses up beside it.

import { emergence, groundhogDay, GATHER_SECONDS, sawShadow } from "../lib/holidays.js";
import { mix } from "../lib/sky.js";

const INK = "#1c0e24";
export const WORDS = { winter: "six more weeks of winter!", spring: "an early spring!" };
const SIGN = { waiting: ["GROUNDHOG", "DAY"], winter: ["6 MORE WEEKS", "OF WINTER"], spring: ["EARLY", "SPRING!"] };

// The burrow is drawn this big whatever the window, as the animals are.
export const K = 1.1;

// The groundhog, on a 40×40 frame, facing you, feet on y = 39.
function drawGroundhog() {
  const fur = "#9a6a3f";
  return `<svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
    <g class="whole">
      <ellipse cx="13.5" cy="38.6" rx="4.2" ry="2" fill="#6e4527"/><ellipse cx="26.5" cy="38.6" rx="4.2" ry="2" fill="#6e4527"/>
      <ellipse cx="20" cy="28" rx="12.5" ry="11.5" fill="${fur}" stroke="${mix(fur, INK, 0.45)}" stroke-width="0.8"/>
      <ellipse cx="20" cy="30.5" rx="7.6" ry="8" fill="#d8b083"/>
      <g class="paws"><ellipse cx="14.6" cy="23.6" rx="2.8" ry="2.2" fill="#6e4527"/><ellipse cx="25.4" cy="23.6" rx="2.8" ry="2.2" fill="#6e4527"/></g>
      <g class="head">
        <circle cx="11.6" cy="5.6" r="3" fill="#7a4f2c"/><circle cx="28.4" cy="5.6" r="3" fill="#7a4f2c"/>
        <circle cx="20" cy="12.5" r="10" fill="#a87444" stroke="${mix("#a87444", INK, 0.45)}" stroke-width="0.8"/>
        <circle cx="13.4" cy="15.4" r="1.8" fill="#ff8fa3" opacity="0.5"/><circle cx="26.6" cy="15.4" r="1.8" fill="#ff8fa3" opacity="0.5"/>
        <g class="eyes"><circle cx="16" cy="10.6" r="1.7" fill="${INK}"/><circle cx="24" cy="10.6" r="1.7" fill="${INK}"/></g>
        <ellipse cx="20" cy="16.6" rx="5.4" ry="3.9" fill="#e6c79b"/>
        <ellipse cx="20" cy="14.4" rx="2.1" ry="1.5" fill="#2a1a14"/>
        <rect x="18.5" y="18.4" width="3" height="3.2" rx="0.6" fill="#fffaf2" stroke="#c9b9a0" stroke-width="0.4"/>
      </g>
    </g>
  </svg>`;
}

// The burrow and its sign, for the scene, at x on the ground line y(x). phase:
// "waiting", "winter" or "spring" (crocuses up). c: a colour in the light.
// snowy: whether snow is lying.
export function burrow({ x, y, phase, c, snowy }) {
  const k = K;
  const n = (v) => v.toFixed(1);
  const base = hole(x, y).base;
  const earth = snowy ? mix("#8a5a35", "#f6faff", 0.55) : "#8a5a35";
  const mound = `<path d="M${n(x - 30 * k)} ${n(base)} Q${n(x - 18 * k)} ${n(base - 15 * k)} ${n(x)} ${n(base - 15.5 * k)} Q${n(x + 18 * k)} ${n(base - 15 * k)} ${n(x + 30 * k)} ${n(base)} Z" fill="shade(${c(earth)})"/>
    <ellipse cx="${n(x)}" cy="${n(base - 11 * k)}" rx="${n(11.5 * k)}" ry="${n(4.4 * k)}" fill="${c("#2a1a14", 0.3)}"/>
    ${[[-22, -3, 2.2], [19, -4, 2.6], [25, -1.5, 1.8], [-15, -1, 1.6]].map(([dx, dy, r]) => `<circle cx="${n(x + dx * k)}" cy="${n(base + dy * k)}" r="${n(r * k)}" fill="shade(${c(earth)})"/>`).join("")}`;
  // The sign, to the right of the burrow, low enough to stay under the cards.
  const sx = x + 46 * k;
  const [l1, l2] = SIGN[phase];
  const board = `<rect x="${n(sx - 1.6 * k)}" y="${n(base - 34 * k)}" width="${n(3.2 * k)}" height="${n(34 * k)}" fill="shade(${c("#7a4f2c")})"/>
    <rect x="${n(sx - 34 * k)}" y="${n(base - 46 * k)}" width="${n(68 * k)}" height="${n(23 * k)}" rx="${n(3 * k)}" fill="shade(${c("#d9a86a")})" stroke="${c("#5b3216")}" stroke-width="${n(1.1 * k)}"/>
    <text x="${n(sx)}" y="${n(base - 36.6 * k)}" text-anchor="middle" font-size="${n(7 * k)}" font-weight="800" fill="${c("#4a2a14", 0.3)}" style="font-family: var(--font)">${l1}</text>
    <text x="${n(sx)}" y="${n(base - 27.6 * k)}" text-anchor="middle" font-size="${n(7 * k)}" font-weight="800" fill="${c("#4a2a14", 0.3)}" style="font-family: var(--font)">${l2}</text>`;
  const crocus = (dx, petal, h) => {
    const cx = x + dx * k;
    const top = base - h * k;
    return `<path d="M${n(cx)} ${n(base)} V${n(top + 3 * k)}" stroke="${c("#4c8f34")}" stroke-width="${n(1.4 * k)}"/>
      <path d="M${n(cx)} ${n(top + 4 * k)} q${n(-4.4 * k)} ${n(-3 * k)} ${n(-2 * k)} ${n(-8.5 * k)} q${n(2 * k)} ${n(2 * k)} ${n(2 * k)} ${n(2 * k)} q0 0 ${n(2 * k)} ${n(-2 * k)} q${n(2.4 * k)} ${n(5.5 * k)} ${n(-2 * k)} ${n(8.5 * k)} z" fill="shade(${c(petal)})"/>`;
  };
  const crocuses = phase === "spring" ? crocus(27, "#a46be0", 11) + crocus(33, "#ffd35a", 9) + crocus(38.5, "#fff4e2", 8) : "";
  return `<g class="burrow" data-phase="${phase}">${mound}${board}${crocuses}</g>`;
}

// Where the hole is: base, the foot of the mound; lip, the front edge of the
// hole, which the groundhog comes up from behind.
export function hole(x, y) {
  const base = y + 6 * K;
  return { base, lip: base - 9.6 * K, centre: base - 11 * K };
}

// now(): the clock the holidays go by (null when they are off). layer: the
// animals' layer. farm(), barn(): the animals, and the barn's door. spot():
// the burrow, { x, y } of its ground line, or null. ground(x): the front
// field's ground line. place(): where the sky is. forecast(): the weather, or
// null. sunX(): where the sun is across the page. dark(): the sun is down.
// redraw(): draw the scene again. z: the front field's z-index.
export function startGroundhog({ now, timeZone, layer, farm, barn, spot, ground, place, forecast, sunX, dark, redraw, still, z }) {
  const pit = document.createElement("div"); // clipped at the hole's lip
  pit.className = "groundhog-pit";
  const inHole = document.createElement("div");
  inHole.className = "groundhog";
  inHole.innerHTML = drawGroundhog();
  pit.append(inHole);
  const walker = document.createElement("div");
  walker.className = "groundhog walker";
  walker.innerHTML = drawGroundhog();
  const says = document.createElement("span");
  says.className = "says";
  says.style.cssText = "position:absolute;left:50%;top:-14px";
  walker.append(says);
  const shadow = document.createElement("div");
  shadow.className = "groundhog-shadow";
  const zzz = document.createElement("div");
  zzz.className = "groundhog-zzz";
  zzz.textContent = "z";
  const all = [shadow, pit, walker, zzz];
  for (const el of all) el.style.zIndex = z;

  let day = null; // { year, at: when it comes out, shadow }
  let shown = null; // what the scene has: "waiting" | "winter" | "spring" | null
  let done = new Set(); // what has happened today: gather, rancher, knock, proclaim, react, disperse
  let peekUntil = 0;
  let nextPeek = 0;
  let roam = { x: null, until: 0, hidden: 0 };

  function verdict() {
    return day.shadow ? "winter" : "spring";
  }

  // The part of the show at s seconds from its coming out.
  function pose(s) {
    if (s < 0) return "asleep";
    if (s < 1.2) return "peek";
    if (s < 2.2) return "up";
    if (s < 3.2) return "left";
    if (s < 4.2) return "right";
    if (s < 5.5) return "down-look";
    if (day.shadow) return s < 6.4 ? "fright" : "in";
    return s < 6.6 ? "climb" : "out";
  }

  function place_(x, y) {
    const box = hole(x, y);
    const w = 40 * K;
    pit.style.left = `${x - w / 2}px`;
    pit.style.top = `${box.lip - 44 * K}px`;
    pit.style.width = `${w}px`;
    pit.style.height = `${44 * K}px`;
    zzz.style.left = `${x + 4 * K}px`;
    zzz.style.top = `${box.centre - 22 * K}px`;
    return box;
  }

  function setPose(el, value) {
    if (el.dataset.pose !== value) el.dataset.pose = value;
  }

  function hideAll() {
    for (const el of all) el.remove();
  }

  // The shadow on the ground, away from the sun: long, as it is low.
  function showShadow(x, base, on) {
    shadow.hidden = !on;
    if (!on) return;
    const away = sunX() < x ? 1 : -1;
    const length = 92 * K;
    shadow.style.left = `${away > 0 ? x : x - length}px`;
    shadow.style.top = `${base - 12 * K}px`;
    shadow.style.width = `${length}px`;
    shadow.style.height = `${9 * K}px`;
    shadow.dataset.away = away > 0 ? "right" : "left";
  }

  function tick() {
    const date = now();
    const gd = groundhogDay(date, timeZone);
    const where = gd && spot();
    if (!gd || !where) {
      if (day || shown) {
        day = null;
        shown = null;
        hideAll();
        farm()?.disperse();
        redraw();
      }
      return;
    }
    if (!day || day.year !== gd.year) {
      done = new Set();
      day = { year: gd.year };
    }
    day.at = emergence(gd.year, timeZone, place());
    day.shadow = sawShadow(forecast(), day.at); // the hour it came out, whenever it is asked
    const s = (date.getTime() - day.at) / 1000;

    // The sign, and the crocuses.
    const phase = s >= 7 ? verdict() : "waiting";
    if (phase !== shown) {
      shown = phase;
      redraw();
    }
    for (const el of all) if (!el.isConnected) layer.append(el);
    const box = place_(where.x, where.y);

    const f = farm();
    const live = !still && !document.hidden;
    // The gathering, the rancher and what they make of it.
    if (!still && f) {
      if (s >= -GATHER_SECONDS && s < 14 && !done.has("gather")) {
        done.add("gather");
        // Leaving room for the rancher, and for the sign to be read.
        f.gather(where.x, { clear: [[where.x - 62 * K, where.x - 42 * K], [where.x + 12 * K, where.x + 80 * K]] });
      }
      if (s >= 14 && done.has("gather") && !done.has("disperse")) {
        done.add("disperse");
        f.disperse();
      }
      const b = barn();
      if (live && b && s >= -36 && s < -22 && !done.has("rancher")) {
        done.add("rancher");
        f.attend(b.door, { at: where.x - 52 * K, facing: where.x });
      }
      if (live && s >= -4 && s < 0 && !done.has("knock") && f.knock()) done.add("knock");
      if (s >= 7 && s < 12 && !done.has("proclaim")) {
        done.add("proclaim");
        if (live) {
          f.proclaim(WORDS[verdict()]);
          f.react(day.shadow ? "droop" : "cheer");
        }
      }
    }

    // The groundhog.
    let p = pose(s);
    const night = dark();
    if (p === "in" || (p === "out" && night)) {
      // In its burrow: asleep after dark; by day, after a winter forecast, it
      // peeks out now and then.
      p = night ? "asleep" : "in";
      if (!night && day.shadow) {
        const t = date.getTime();
        if (still) p = "peek";
        else if (t < peekUntil) p = "peek";
        else if (t >= nextPeek) {
          peekUntil = t + 3200;
          nextPeek = t + 25_000 + Math.random() * 20_000;
        }
      }
    }
    if (p === "out") return roamAbout(where, box, date.getTime());
    walker.hidden = true;
    pit.hidden = false;
    setPose(inHole, p);
    zzz.hidden = p !== "asleep";
    showShadow(where.x, box.base, day.shadow && ["up", "left", "right", "down-look", "fright"].includes(p));
  }

  // Out and about by its burrow after an early spring; back in if the
  // rancher goes after the animals.
  function roamAbout(where, box, t) {
    pit.hidden = true;
    zzz.hidden = true;
    shadow.hidden = true;
    walker.hidden = false;
    const chased = ["chase", "out"].includes(farm()?.rancher?.state) && farm()?.rancher?.plan !== "attend";
    if (chased) roam.hidden = t + 6000;
    if (t < roam.hidden) {
      pit.hidden = false;
      walker.hidden = true;
      setPose(inHole, "in");
      roam.x = null;
      return;
    }
    if (roam.x == null) {
      roam.x = where.x - 24 * K; // beside its burrow, clear of the sign
      roam.until = t + 3000;
      move(roam.x, 0);
    }
    if (still || t < roam.until) return;
    if (Math.random() < 0.45) {
      setPose(walker, "sit");
      roam.until = t + 2500 + Math.random() * 5000;
      if (Math.random() < 0.15) say("♪");
      return;
    }
    const to = Math.max(30, Math.min(innerWidth - 30, where.x + (Math.random() * 2 - 1) * 170 * K));
    const seconds = Math.abs(to - roam.x) / 34;
    walker.dataset.dir = to > roam.x ? "right" : "left";
    setPose(walker, "walk");
    move(to, seconds);
    roam.x = to;
    roam.until = t + seconds * 1000 + 200;
  }

  function move(x, seconds) {
    walker.style.transition = seconds ? `transform ${seconds.toFixed(2)}s linear` : "none";
    walker.style.transform = `translate(${x - 20 * K}px, ${ground(x) - 39 * K}px)`;
    if (!seconds) setPose(walker, "sit");
  }

  function say(text) {
    says.textContent = text;
    says.classList.remove("show");
    void says.offsetWidth;
    says.classList.add("show");
  }

  setTimeout(tick); // once the page has this to hand
  const timer = setInterval(tick, 250);
  addEventListener("resize", () => {
    roam.x = null;
    tick();
  });
  return {
    // For the scene: "waiting", "winter", "spring", or null on other days.
    get phase() {
      return shown;
    },
    // For the rancher and the parade: the forecast once it has been read out.
    get forecast() {
      return shown && shown !== "waiting" ? shown : null;
    },
    get day() {
      return day;
    },
    stop() {
      clearInterval(timer);
      hideAll();
    },
  };
}
