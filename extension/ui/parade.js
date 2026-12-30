// Animals strolling along the title bar of the Open/Find window, after its
// name. Only text: the title is written anew a few times a second.

import { christmas, easterDay, emergence, groundhogDay, halloween, holidayChoice, holidayShift, lunarMainDay, lunarNewYear, foolsDay, fathersDay, hanukkah, independenceDay, mothersDay, columbusDay, newYear, patricksDay, presidentsDay, sawShadow, thanksgiving, valentinesDay, veteransDay } from "../lib/holidays.js";

const ANIMALS = ["🐮", "🐶", "🐷", "🐔", "🐴", "🐰", "🐱", "🐭", "🐹", "🦊", "🐻", "🐼", "🐨", "🐸", "🐵", "🐯", "🦁", "🐺", "🐥", "🦄"];
// These are seen from the side and face left, so that going right they walk
// backwards: April Fools' Day.
const SIDE_ON = ["🐄", "🐖", "🐎", "🐕", "🐑", "🐐", "🐈", "🐇", "🐁", "🐂", "🐪", "🐘"];
// Steps from one end to the other. The title bar gives a title about 400 points
// of the window's 760 and cuts the middle out of a longer one: after
// "TabStead", 51 steps fit and 53 don't (Brave on macOS).
const TRACK = 46;
const WIDE = 3; // steps an animal takes up
const MOST = 3; // at a time
const TICK_MS = 120;

const STEP = "\u2002"; // ordinary spaces in a title are run together; these aren't
const END = "\u2800"; // looks empty but isn't a space, so the end of the track isn't trimmed off

// `random`: like Math.random. tick() moves everything on and returns the track.
// trail(): what an animal coming on now carries along behind it, or nothing
// (🎉 on New Year's Eve and Day). It takes up as much room as an animal.
// lead(): an animal to come on more often than the rest (the year's animal at
// Lunar New Year), or nothing. backwards(): whether those coming on now walk
// backwards.
export function createParade(random = Math.random, { trail = () => null, lead = () => null, backwards = () => false } = {}) {
  const between = (from, to) => from + Math.floor(random() * (to - from + 1));
  let bag = []; // everyone has a turn before anyone comes again
  let bagOf = ANIMALS; // who is in it
  let walking = []; // { animal, trail, wide, at, way: 1 | -1, pace, wait }
  let next = between(2, 6); // ticks until another may come

  // Whether something `wide` steps long fits at `at`, a step clear of everyone else.
  const free = (at, wide, but) => walking.every((w) => w === but || at + wide + 1 <= w.at || w.at + w.wide + 1 <= at);

  function enter() {
    const carried = trail() || null;
    const wide = carried ? 2 * WIDE : WIDE;
    const back = !!backwards();
    const way = back || random() < 0.5 ? 1 : -1;
    const at = way === 1 ? 0 : TRACK - wide;
    if (!free(at, wide)) return;
    const who = back ? SIDE_ON : ANIMALS;
    if (!bag.length || bagOf !== who) bag = (bagOf = who).filter((a) => walking.every((w) => w.animal !== a));
    const first = lead();
    const [animal] = first && walking.every((w) => w.animal !== first) && random() < 0.6 ? [first] : bag.splice(between(0, bag.length - 1), 1);
    walking.push({ animal, trail: carried, wide, at, way, back, pace: between(1, 4), wait: 1 });
  }

  function move(w) {
    if (--w.wait > 0) return;
    w.wait = w.pace;
    const whim = random();
    if (whim < 0.03) return void (w.wait = between(6, 22)); // stands about
    if (whim < 0.05 && !w.back) w.way = -w.way; // changes its mind
    else if (whim < 0.08) w.pace = between(1, 4);
    if (free(w.at + w.way, w.wide, w)) w.at += w.way;
    else if (!w.back && random() < 0.4) w.way = -w.way; // somebody is in the way
  }

  return {
    tick() {
      walking.forEach(move);
      walking = walking.filter((w) => w.at >= 0 && w.at <= TRACK - w.wide); // off either end
      if (--next <= 0) {
        if (walking.length < MOST) enter();
        next = between(8, 45);
      }
      let track = "";
      let at = 0;
      for (const w of [...walking].sort((a, b) => a.at - b.at)) {
        // What it carries comes behind it.
        const looks = !w.trail ? w.animal : w.way > 0 ? w.trail + w.animal : w.animal + w.trail;
        track += STEP.repeat(w.at - at) + looks;
        at = w.at + w.wide;
      }
      return track + STEP.repeat(TRACK - at) + END;
    },
  };
}

// Whether an egg has been found on a new tab this Easter (see easter.js).
function hatched(year) {
  try {
    const kept = JSON.parse(localStorage.getItem("tabstead.easter"));
    return kept?.year === year && kept.found.length > 0;
  } catch {
    return false;
  }
}

export function startParade() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const name = document.title;
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  // The holidays as Settings has them: off, by the calendar, or one shown.
  let shift = { page: 0, holiday: 0 };
  let air = { place: undefined, forecast: null }; // the weather, if it is on, for the groundhog's forecast
  const load = async () => {
    const { cfg, weather } = await chrome.storage.local.get(["cfg", "weather"]);
    const on = cfg?.weather?.on && cfg.weather.place;
    air = { place: on ? cfg.weather.place : undefined, forecast: on ? weather?.forecast || null : null };
    shift = holidayShift(holidayChoice(cfg), new Date(), timeZone, air.place);
  };
  load();
  chrome.storage.onChanged.addListener((changes) => (changes.cfg || changes.weather) && load());
  const holidayNow = () => shift && new Date(Date.now() + shift.page + shift.holiday);
  // 🎉 on New Year's, 🧧 at Lunar New Year, 💕 on Valentine's Day, 🎩 on
  // Presidents' Day, 🍀 on St. Patrick's Day, an egg at Easter (a chick
  // once one has been found), 💐 on Mother's Day, 👔 on
  // Father's Day, 🎆 on Independence Day, 🎄 in December up to Christmas; on Groundhog Day, once the forecast is out, what it is.
  const trail = () => {
    const at = holidayNow();
    if (newYear(at, timeZone)) return "🎉";
    const lny = lunarNewYear(at, timeZone);
    if (valentinesDay(at, timeZone) && !lunarMainDay(lny)) return "💕";
    if (presidentsDay(at, timeZone) && !lunarMainDay(lny)) return "🎩";
    if (lny) return "🧧";
    if (patricksDay(at, timeZone)) return "🍀";
    const easter = easterDay(at, timeZone);
    if (easter?.part === "day") return hatched(easter.year) ? "🐣" : "🥚";
    if (mothersDay(at, timeZone)) return "💐";
    if (fathersDay(at, timeZone)) return "👔";
    if (independenceDay(at, timeZone)?.part === "day") return "🎆";
    if (columbusDay(at, timeZone)) return "⛵";
    if (halloween(at, timeZone)?.part === "day") return "🎃";
    if (veteransDay(at, timeZone)) return "🎖️";
    if (thanksgiving(at, timeZone)?.part === "day") return "🥧";
    const xmas = christmas(at, timeZone);
    if (xmas && xmas.part !== "advent") return "🎄";
    if (hanukkah(at, timeZone, air.place)) return "🕎";
    if (xmas) return "🎄";
    const gd = groundhogDay(at, timeZone);
    if (!gd) return null;
    const out = emergence(gd.year, timeZone, air.place);
    return at.getTime() >= out + 7000 ? (sawShadow(air.forecast, out) ? "❄️" : "🌱") : null;
  };
  const parade = createParade(Math.random, { trail, lead: () => lunarNewYear(holidayNow(), timeZone)?.animal.emoji, backwards: () => foolsDay(holidayNow(), timeZone) });
  setInterval(() => (document.title = `${name} ${parade.tick()}`), TICK_MS);
}
