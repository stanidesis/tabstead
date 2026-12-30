// Which holidays the farm keeps, and when. Everything goes by the clock on the
// wall in a time zone, the page's, so midnight on New Year's Eve is yours.
// See docs/holidays.md for what each one looks like.

import { placeFor, sunAt } from "./sky.js";

// The date and time on the wall in `timeZone` at `date`.
export function wallClock(date, timeZone) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" })
      .formatToParts(date)
      .map((p) => [p.type, Number(p.value)])
  );
  const { year, month, day, hour, minute, second } = parts;
  return { year, month, day, hour, minute, second, weekday: new Date(Date.UTC(year, month - 1, day)).getUTCDay() };
}

// The day of the month of the nth `weekday` (0 = Sunday) in a month (1–12);
// n = -1 for the last one. nthWeekday(2026, 11, 4, 4) is Thanksgiving.
export function nthWeekday(year, month, weekday, n) {
  if (n > 0) {
    const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
    return 1 + ((weekday - first + 7) % 7) + (n - 1) * 7;
  }
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const last = new Date(Date.UTC(year, month - 1, days)).getUTCDay();
  return days - ((last - weekday + 7) % 7);
}

// Easter Sunday in the Gregorian calendar: { month, day }.
export function easter(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  return { month, day: ((h + l - 7 * m + 114) % 31) + 1 };
}

// New Year's Eve and Day.
//   eve: all of December 31st. `year` is the one coming, `toMidnight` the
//     seconds left in it.
//   day: all of January 1st. `year` is the new one, `sinceMidnight` the
//     seconds since it came.
// null on any other day, or with no date (the holidays are off).
export function newYear(date, timeZone) {
  if (!date) return null;
  const t = wallClock(date, timeZone);
  const seconds = t.hour * 3600 + t.minute * 60 + t.second + (date.getTime() % 1000) / 1000;
  if (t.month === 12 && t.day === 31) return { part: "eve", year: t.year + 1, toMidnight: 86_400 - seconds, hour: t.hour };
  if (t.month === 1 && t.day === 1) return { part: "day", year: t.year, sinceMidnight: seconds, hour: t.hour };
  return null;
}

// Groundhog Day: all of February 2nd. `year`, and `seconds` since midnight.
export function groundhogDay(date, timeZone) {
  if (!date) return null;
  const t = wallClock(date, timeZone);
  if (t.month !== 2 || t.day !== 2) return null;
  return { year: t.year, hour: t.hour, seconds: t.hour * 3600 + t.minute * 60 + t.second + (date.getTime() % 1000) / 1000 };
}

// Valentine's Day: all of February 14th. `year`, and `seconds` since midnight.
export function valentinesDay(date, timeZone) {
  if (!date) return null;
  const t = wallClock(date, timeZone);
  if (t.month !== 2 || t.day !== 14) return null;
  return { year: t.year, hour: t.hour, seconds: t.hour * 3600 + t.minute * 60 + t.second + (date.getTime() % 1000) / 1000 };
}

// At noon on Valentine's Day the rancher takes the scarecrow a flower.
export const VALENTINE_NOON = 12 * 3600;

// Presidents' Day: all of the third Monday in February. `year`, and `seconds`
// since midnight.
export function presidentsDay(date, timeZone) {
  if (!date) return null;
  const t = wallClock(date, timeZone);
  if (t.month !== 2 || t.day !== nthWeekday(t.year, 2, 1, 3)) return null;
  return { year: t.year, hour: t.hour, seconds: t.hour * 3600 + t.minute * 60 + t.second + (date.getTime() % 1000) / 1000 };
}

// At noon on Presidents' Day the cloth comes off the mountain, and falls for
// this long (seconds).
export const UNVEIL_NOON = 12 * 3600;
export const UNVEIL_SECONDS = 2.4;

// Whose faces are carved on the mountain, left to right: the four kinds of
// animal there are most of on the farm (`kinds`, one entry for each animal),
// ties and any missing made up in an order that is the same all year and
// different the next. `species`: every kind there is.
export function rushmoreFaces(kinds, year, species) {
  let seed = year * 7919 + 17;
  const next = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const order = [...species];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const count = {};
  for (const k of kinds) if (species.includes(k)) count[k] = (count[k] || 0) + 1;
  return order.sort((a, b) => (count[b] || 0) - (count[a] || 0)).slice(0, 4); // the sort keeps ties in order
}

// St. Patrick's Day: all of March 17th. `year`, and `seconds` since midnight.
export function patricksDay(date, timeZone) {
  if (!date) return null;
  const t = wallClock(date, timeZone);
  if (t.month !== 3 || t.day !== 17) return null;
  return { year: t.year, hour: t.hour, seconds: t.hour * 3600 + t.minute * 60 + t.second + (date.getTime() % 1000) / 1000 };
}

// On St. Patrick's Day the one who forgot to wear green makes up for it at
// noon, and they dance at 3:17 pm (3/17).
export const LUCKY_NOON = 12 * 3600;
export const JIG_AT = 15 * 3600 + 17 * 60;

// Where in the grass of the nearest field the four-leaf clover is hidden:
// how far across the page, and whether low down or up by the crest. The same
// all year, and somewhere else the next.
export function fourLeaf(year) {
  let seed = year * 7907 + 317;
  const next = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  next();
  return { x: 0.1 + next() * 0.74, low: next() < 0.5 };
}

// April Fools' Day: all of April 1st. `year`, and `seconds` since midnight.
export function foolsDay(date, timeZone) {
  if (!date) return null;
  const t = wallClock(date, timeZone);
  if (t.month !== 4 || t.day !== 1) return null;
  return { year: t.year, hour: t.hour, seconds: t.hour * 3600 + t.minute * 60 + t.second + (date.getTime() % 1000) / 1000 };
}

// On April Fools' Day there are visitors at 4:01 pm (4/1).
export const VISIT_AT = 16 * 3600 + 60;

// A list in another order, the same one for the same seed.
function shuffled(list, seed) {
  const next = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  next();
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Whose sound each kind of animal makes on April Fools' Day: { cow: "dog" … }.
// Never its own, each sound once, the same all day and others the next year.
export function swappedSounds(year, species) {
  for (let i = 0; ; i++) {
    const order = shuffled(species, year * 7927 + i * 104_729);
    if (order.every((kind, j) => kind !== species[j])) return Object.fromEntries(species.map((kind, j) => [kind, order[j]]));
  }
}

// What can be wrong on the farm on April Fools' Day (see wrong things in
// ui/fools.js), and the five that are this year. `hidden`: those there is no
// seeing on this page (behind the workspace cards), whose turn goes to others.
export const WRONG_THINGS = ["duck", "carrots", "doughnut", "shades", "scarecrow", "pencil", "lollies", "rock", "fin"];
export function wrongThings(year, hidden = []) {
  const order = shuffled(WRONG_THINGS, year * 7933 + 888).filter((key) => !hidden.includes(key));
  // One thing at a time in the pond.
  const pond = order.filter((key) => key === "duck" || key === "fin");
  return order.filter((key) => key !== pond[1]).slice(0, 5);
}

// Easter: all of the Sunday, and the Saturday before, when the rabbit comes.
//   part: "eve" or "day". `month`, `day`: the Sunday's. `seconds` since midnight.
export function easterDay(date, timeZone) {
  if (!date) return null;
  const t = wallClock(date, timeZone);
  const { month, day } = easter(t.year);
  const eve = plusDays([month, day], -1, t.year);
  const part = t.month === month && t.day === day ? "day" : t.month === eve[0] && t.day === eve[1] ? "eve" : null;
  if (!part) return null;
  return { part, year: t.year, month, day, hour: t.hour, seconds: t.hour * 3600 + t.minute * 60 + t.second + (date.getTime() % 1000) / 1000 };
}

// The egg roll is at the time that reads like the date: 3:28 pm on March
// 28th. On April 1st that would be the April Fools' visitors, so it is at noon.
export function rollAt(year) {
  const { month, day } = easter(year);
  return month === 4 && day === 1 ? 12 * 3600 : (12 + month) * 3600 + day * 60;
}

// On the Saturday the rabbit comes as the sun gets low (epoch ms), and again
// every ten minutes, hiding three eggs each time.
export const EGGS = 12;
export const RABBIT_VISITS = 4;
export const RABBIT_EVERY = 10 * 60_000;
export function rabbitComes(year, timeZone, place = placeFor(timeZone)) {
  const { month, day } = easter(year);
  const [m, d] = plusDays([month, day], -1, year);
  return sunLow(year, m, d, timeZone, place, 3);
}

// Where eggs can be hidden (eggSpots() in ui/newtab.js), and the dozen places
// for a year, in the order they are hidden. `hidden`: those there is no seeing
// on this page, whose turn goes to others.
export const EGG_PLACES = ["roof", "tree", "bush", "far-grass", "hay-top", "hay-side", "rock", "mid-rock", "fence", "tulips", "far-tulips", "pond", "mid-grass", "mushrooms", "scarecrow", "near-rock", "corner-grass", "near-grass", "furrow", "far-furrow"];
export function eggPlaces(year, hidden = []) {
  return shuffled(EGG_PLACES, year * 7937 + 12).filter((key) => !hidden.includes(key)).slice(0, EGGS);
}

// Which kind of animal wins the egg roll: another one each year, of those
// there are on the farm. `species`: every kind there is.
export function rollWinner(kinds, year, species) {
  const order = species.map((_, i) => species[(year * 3 + i) % species.length]);
  return order.find((kind) => kinds.includes(kind)) || null;
}

// Mother's Day: all of the second Sunday of May. `seconds` since midnight.
export function mothersDay(date, timeZone) {
  if (!date) return null;
  const t = wallClock(date, timeZone);
  if (t.month !== 5 || t.day !== nthWeekday(t.year, 5, 0, 2)) return null;
  return { year: t.year, month: 5, day: t.day, hour: t.hour, seconds: t.hour * 3600 + t.minute * 60 + t.second + (date.getTime() % 1000) / 1000 };
}
// The family portrait is at the time that reads like the date: 5:09 pm on May 9th.
export const portraitAt = (year) => 17 * 3600 + nthWeekday(year, 5, 0, 2) * 60;
// How many flowers make a crown.
export const CROWN = 5;

// Father's Day: all of the third Sunday of June. `seconds` since midnight.
export function fathersDay(date, timeZone) {
  if (!date) return null;
  const t = wallClock(date, timeZone);
  if (t.month !== 6 || t.day !== nthWeekday(t.year, 6, 0, 3)) return null;
  return { year: t.year, month: 6, day: t.day, hour: t.hour, seconds: t.hour * 3600 + t.minute * 60 + t.second + (date.getTime() % 1000) / 1000 };
}
// The cookout is at the time that reads like the date: 6:20 pm on June 20th.
export const cookoutAt = (year) => 18 * 3600 + nthWeekday(year, 6, 0, 3) * 60;

// Independence Day: July 4th (part "day"), and the three days before it, when
// the farm is dressed for it already (part "lead"). `seconds` since midnight.
export function independenceDay(date, timeZone) {
  if (!date) return null;
  const t = wallClock(date, timeZone);
  if (t.month !== 7 || t.day > 4) return null;
  return { year: t.year, month: 7, day: t.day, part: t.day === 4 ? "day" : "lead", hour: t.hour, seconds: t.hour * 3600 + t.minute * 60 + t.second + (date.getTime() % 1000) / 1000 };
}
// The rancher's fireworks begin once it is dark: the sun 6° down (seconds
// since midnight). Where it doesn't get dark, at half past ten.
export function showAt(year, timeZone, place = placeFor(timeZone)) {
  const midnight = instant(timeZone, year, 7, 4, 0, 0, 0);
  const last = 22.5 * 3600;
  for (let s = 15 * 3600; s < last; s += 60) if (sunAt(new Date(midnight + s * 1000), place.lat, place.lon).altitude <= -6) return s;
  return last;
}
export const SHOW_SECONDS = 290; // how long it is, with the finale and what comes of it
export const FINALE = 252; // when he announces it, that far into the show

// Columbus Day: all of the second Monday of October. `seconds` since midnight.
export function columbusDay(date, timeZone) {
  if (!date) return null;
  const t = wallClock(date, timeZone);
  if (t.month !== 10 || t.day !== nthWeekday(t.year, 10, 1, 2)) return null;
  return { year: t.year, month: 10, day: t.day, hour: t.hour, seconds: t.hour * 3600 + t.minute * 60 + t.second + (date.getTime() % 1000) / 1000 };
}
export const VOYAGE_AT = 10 * 3600 + 12 * 60; // 10:12, for October 12, 1492
export const VOYAGE_SECONDS = 76; // until they are home again

// Halloween: October 31st (part "day"), and the week before it, when there are
// pumpkins to carve (part "lead"). `seconds` since midnight.
export function halloween(date, timeZone) {
  if (!date) return null;
  const t = wallClock(date, timeZone);
  if (t.month !== 10 || t.day < 24) return null;
  return { year: t.year, month: 10, day: t.day, part: t.day === 31 ? "day" : "lead", hour: t.hour, seconds: t.hour * 3600 + t.minute * 60 + t.second + (date.getTime() % 1000) / 1000 };
}
// They go trick-or-treating as it gets dark: the sun 4° down (seconds since
// midnight), between four and eight.
export function treatsAt(year, timeZone, place = placeFor(timeZone)) {
  const noon = instant(timeZone, year, 10, 31, 12, 0, 0); // not midnight: in Europe the clocks may go back that night
  for (let s = 16 * 3600; s < 20 * 3600; s += 60) if (sunAt(new Date(noon + (s - 12 * 3600) * 1000), place.lat, place.lon).altitude <= -4) return s;
  return 20 * 3600;
}
export const SCARE_AT = 22 * 3600 + 31 * 60; // 10:31 pm, for the date

// Memorial Day: all of the last Monday of May. `seconds` since midnight.
export function memorialDay(date, timeZone) {
  if (!date) return null;
  const t = wallClock(date, timeZone);
  if (t.month !== 5 || t.day !== nthWeekday(t.year, 5, 1, -1)) return null;
  return { year: t.year, month: 5, day: t.day, hour: t.hour, seconds: t.hour * 3600 + t.minute * 60 + t.second + (date.getTime() % 1000) / 1000 };
}
// At noon the flag goes from half-staff to the top. At three, a minute's silence.
export const MEMORIAL_NOON = 12 * 3600;
export const REMEMBRANCE_AT = 15 * 3600;
export const REMEMBRANCE_SECONDS = 60;
// The flag is out from sunrise to sunset: { up, down }, in seconds since
// midnight. Where the sun doesn't rise or set that day, from six to nine.
// place: { lat, lon }.
export function flagHours(year, timeZone, place = placeFor(timeZone)) {
  const { up, down } = sunUpDown([year, 5, nthWeekday(year, 5, 1, -1)], timeZone, place, 16);
  return { up: up ?? 6 * 3600, down: down ?? 21 * 3600 };
}
// Sunrise and sunset, in seconds since midnight; null where there is none that
// day. evening: the hour from which to look for sunset.
function sunUpDown([year, month, day], timeZone, place, evening) {
  const midnight = instant(timeZone, year, month, day, 0, 0, 0);
  const high = (seconds) => sunAt(new Date(midnight + seconds * 1000), place.lat, place.lon).altitude > -0.8;
  const first = (from, to, is) => {
    if (is(from)) return null;
    for (let t = from; t <= to; t += 60) if (is(t)) return t;
    return null;
  };
  return { up: first(2 * 3600, 11 * 3600, high), down: first(evening * 3600, 86_340, (t) => !high(t)) };
}
// When it moves, and between which heights (0 the foot of the pole, 1 the
// top): briskly to the top first and down to half in the morning, slowly up at
// noon and down at sunset. [when, seconds it takes, from, to]
export const flagMoves = ({ up, down }) => [
  [up, 6, 0, 1],
  [up + 8, 10, 1, 0.5],
  [MEMORIAL_NOON, 20, 0.5, 1],
  [down, 20, 1, 0],
];
// Where it is at `seconds`: { height }, or while it moves { from, to, since,
// lasts } as well; null when it is not out.
export function flagAt(seconds, hours, moves = flagMoves(hours)) {
  const last = moves.findLast(([at]) => seconds >= at);
  if (!last) return null;
  const [at, lasts, from, to] = last;
  const since = seconds - at;
  if (since < lasts) return { height: from + ((to - from) * since) / lasts, from, to, since, lasts };
  return to ? { height: to } : null;
}

// Veterans Day: all of November 11th. `seconds` since midnight.
export function veteransDay(date, timeZone) {
  if (!date) return null;
  const t = wallClock(date, timeZone);
  if (t.month !== 11 || t.day !== 11) return null;
  return { year: t.year, month: 11, day: 11, hour: t.hour, seconds: t.hour * 3600 + t.minute * 60 + t.second + (date.getTime() % 1000) / 1000 };
}
export const ELEVEN_AT = 11 * 3600; // the eleventh hour of the eleventh day of the eleventh month
// The flag is at the top from sunrise to sunset, as on any holiday; from eight
// to five where the sun doesn't do both that day.
export function veteransHours(year, timeZone, place = placeFor(timeZone)) {
  const { up, down } = sunUpDown([year, 11, 11], timeZone, place, 12.5);
  return up === null || down === null ? { up: 8 * 3600, down: 17 * 3600 } : { up, down };
}
export const RETREAT_SECONDS = 20; // it takes to come down
export const veteransMoves = ({ up, down }) => [
  [up, 8, 0, 1],
  [down, RETREAT_SECONDS, 1, 0],
];
// The campfire: lit once it is getting dark (the sun 4° down, between four and
// ten), until ten o'clock, or an hour and a quarter if that is later.
// { at, over }, in seconds since midnight.
export function campfire(year, timeZone, place = placeFor(timeZone)) {
  const at = darkAt([year, 11, 11], timeZone, place);
  return { at, over: Math.max(22 * 3600, at + 75 * 60) };
}
// When the sun is 4° down, or some other height, between four and ten in the
// afternoon.
function darkAt([year, month, day], timeZone, place, altitude = -4) {
  const noon = instant(timeZone, year, month, day, 12, 0, 0);
  let at = 16 * 3600;
  while (at < 22 * 3600 && sunAt(new Date(noon + (at - 12 * 3600) * 1000), place.lat, place.lon).altitude > altitude) at += 60;
  return at;
}

// Thanksgiving: the fourth Thursday of November ("day"), the day after
// ("after"), and the rest of that week, Monday to Sunday ("week"). `year`, and
// `seconds` since midnight.
export function thanksgiving(date, timeZone) {
  if (!date) return null;
  const t = wallClock(date, timeZone);
  const off = Math.round((Date.UTC(t.year, t.month - 1, t.day) - Date.UTC(t.year, 10, nthWeekday(t.year, 11, 4, 4))) / 86_400_000);
  if (off < -3 || off > 3) return null;
  return { year: t.year, month: t.month, day: t.day, part: off === 0 ? "day" : off === 1 ? "after" : "week", hour: t.hour, seconds: t.hour * 3600 + t.minute * 60 + t.second + (date.getTime() % 1000) / 1000 };
}
export const DINNER_AT = 16 * 3600;
// The rancher goes after the turkey by himself at half past every hour of
// that day, from half past eight to half past three.
export const CHASES = Array.from({ length: 8 }, (_, i) => (8.5 + i) * 3600);
// When dinner begins, when they start to nod off (it is dark, and they have had
// time to eat), and when it is over. In seconds since midnight.
export function dinnerHours(year, timeZone, place = placeFor(timeZone)) {
  const dark = Math.max(DINNER_AT + 20 * 60, darkAt([year, 11, nthWeekday(year, 11, 4, 4)], timeZone, place));
  return { at: DINNER_AT, dark, over: Math.max(21 * 3600, dark + 75 * 60) };
}

// ---- Hanukkah ----
//
// Eight nights from the 25th of Kislev, and a Hebrew day begins the evening
// before. The Hebrew calendar is worked out by its own arithmetic: the new moon
// each year starts from, and the rules for putting that off a day or two.
const HEBREW_EPOCH = -1_373_427; // days before January 1st of the year 1, to the first day of the first year
const UNIX_DAY = 719_163; // January 1st 1970, counted the same way
function hebrewDays(year) {
  const months = Math.floor((235 * year - 234) / 19);
  const parts = 12_084 + 13_753 * months;
  const days = months * 29 + Math.floor(parts / 25_920);
  return (3 * (days + 1)) % 7 < 3 ? days + 1 : days;
}
function hebrewNewYear(year) {
  const [before, at, after] = [year - 1, year, year + 1].map(hebrewDays);
  return HEBREW_EPOCH + at + (after - at === 356 ? 2 : at - before === 382 ? 1 : 0);
}
// [month, day] of the first evening in a year.
export function hanukkahDate(year) {
  const hebrew = year + 3761;
  const start = hebrewNewYear(hebrew);
  const heshvan = (hebrewNewYear(hebrew + 1) - start) % 10 === 5 ? 30 : 29;
  const eve = new Date((start + 30 + heshvan + 24 - 1 - UNIX_DAY) * 86_400_000);
  return [eve.getUTCMonth() + 1, eve.getUTCDate()];
}
// When the candles are lit on the nth evening (1–8), in seconds since midnight:
// at sunset; on a Friday a little before it, and on a Saturday not until it is
// dark. At half past four where the sun doesn't set.
const FRIDAY_EARLY = 18 * 60;
export function lightingAt(year, night, timeZone, place = placeFor(timeZone)) {
  const [month, day] = plusDays(hanukkahDate(year), night - 1, year);
  const y = month < 6 ? year + 1 : year;
  const { down } = sunUpDown([y, month, day], timeZone, place, 12.5);
  const sunset = down ?? 16.5 * 3600;
  const weekday = new Date(Date.UTC(y, month - 1, day)).getUTCDay();
  if (weekday === 5) return sunset - FRIDAY_EARLY;
  return weekday === 6 && down !== null ? Math.max(sunset + 1800, darkAt([y, month, day], timeZone, place, -8.5)) : sunset;
}
// From the morning before the first evening (day 0) until sunset on day 8.
// { year (the first evening's), day, night (the evening that day has, 1–8; null
// on day 8), weekday, hour, seconds since midnight }, or null.
const lastSunset = new Map(); // it is asked for many times a second
export function hanukkah(date, timeZone, place = placeFor(timeZone)) {
  if (!date) return null;
  const t = wallClock(date, timeZone);
  const year = t.month < 6 ? t.year - 1 : t.year; // it may run on into January
  const [month, first] = hanukkahDate(year);
  const day = Math.round((Date.UTC(t.year, t.month - 1, t.day) - Date.UTC(year, month - 1, first)) / 86_400_000);
  if (day < 0 || day > 8) return null;
  const seconds = t.hour * 3600 + t.minute * 60 + t.second + (date.getTime() % 1000) / 1000;
  if (day === 8) {
    const key = `${year} ${timeZone} ${place.lat} ${place.lon}`;
    if (!lastSunset.has(key)) lastSunset.set(key, sunUpDown([t.year, t.month, t.day], timeZone, place, 12.5).down ?? 16.5 * 3600);
    if (seconds >= lastSunset.get(key)) return null;
  }
  return { year, day, night: day < 8 ? day + 1 : null, weekday: t.weekday, hour: t.hour, seconds };
}
// What the letters on a dreidel's four sides stand for: a great miracle
// happened there; in Israel, here.
export const dreidelLetters = (timeZone) => ["nun", "gimel", "hei", ["Asia/Jerusalem", "Asia/Tel_Aviv", "Israel"].includes(timeZone) ? "pei" : "shin"];
// One turn: { pot, coins } after `letter` came up for somebody with `coins`.
export function dreidelTurn(letter, { pot, coins }) {
  if (letter === "gimel") return { pot: 0, coins: coins + pot };
  if (letter === "hei") return { pot: Math.floor(pot / 2), coins: coins + Math.ceil(pot / 2) };
  if (letter === "nun" || !coins) return { pot, coins };
  return { pot: pot + 1, coins: coins - 1 };
}

// ---- Christmas ----
//
// All of December up to the 25th: "advent" until the 23rd, then "eve" and
// "day". `day` is the day of the month, `seconds` since midnight.
export function christmas(date, timeZone) {
  if (!date) return null;
  const t = wallClock(date, timeZone);
  if (t.month !== 12 || t.day > 25) return null;
  return { year: t.year, day: t.day, part: t.day === 24 ? "eve" : t.day === 25 ? "day" : "advent", hour: t.hour, seconds: t.hour * 3600 + t.minute * 60 + t.second + (date.getTime() % 1000) / 1000 };
}
export const LISTS_AT = 12 * 3600 + 24 * 60; // 12:24 on 12/24: the letters to Santa are read out
export const HOMEWARD_AT = 23 * 3600 + 50 * 60; // that night the pig is brought back
export const PRESENTS_AT = 6 * 3600; // and not a minute before
// When the lights on the barn are switched on, on a day of December, and when
// the sleigh comes on the 24th, once it is properly dark: in seconds since
// midnight, between four and ten.
export const lightsAt = (year, day, timeZone, place = placeFor(timeZone)) => darkAt([year, 12, day], timeZone, place);
export const sleighAt = (year, timeZone, place = placeFor(timeZone)) => darkAt([year, 12, 24], timeZone, place, -10);

// Lunar New Year's own days, when it has the barn to itself: the Eve, the
// Day and the Lantern Festival. On its other days Valentine's Day or
// Presidents' Day, whose main day it is, wins the barn and the rancher.
export const lunarMainDay = (lny) => !!lny && [0, 1, 15].includes(lny.day);

// When the groundhog comes out (epoch ms): at 7:25 in the morning, the
// traditional hour, or if the sun isn't up by then, as soon as it is (by
// half past nine at the latest, for the far north). place: { lat, lon }, the
// sky's.
export function emergence(year, timeZone, place = placeFor(timeZone)) {
  const start = instant(timeZone, year, 2, 2, 7, 25, 0);
  for (let t = start; t <= start + 125 * 60_000; t += 60_000) if (sunAt(new Date(t), place.lat, place.lon).altitude >= 1) return t;
  return start + 125 * 60_000;
}

// Whether it sees its shadow at `at`: in sun, or a sun among a few clouds.
// The weather at that hour decides, however the sky looks later; with the
// weather turned off the sky is clear, so it always does.
export function sawShadow(forecast, at) {
  if (!forecast) return true;
  const hour = forecast.hours?.find((h) => at >= h.at && at < h.at + 3_600_000);
  const kind = hour?.kind ?? forecast.kind;
  return kind === "clear" || kind === "partly";
}

// Lunar New Year, by the Chinese calendar in China's time (as most calendars
// give it; Korea's Seollal is the same day, Vietnam's Tết a day apart in rare
// years). The dates come from scripts/lunar-table.mjs, which works them out
// from the moon and the sun; 2026–2100 agree with the Hong Kong Observatory's.
// "MMDD" for each year from LUNAR_FROM.
const LUNAR_FROM = 2026;
const LUNAR = "0217 0206 0126 0213 0203 0123 0211 0131 0219 0208 0128 0215 0204 0124 0212 0201 0122 0210 0130 0217 0206 0126 0214 0202 0123 0211 0201 0219 0208 0128 0215 0204 0124 0212 0202 0121 0209 0129 0217 0205 0126 0214 0203 0123 0211 0131 0219 0207 0127 0215 0205 0124 0212 0202 0122 0209 0129 0217 0206 0126 0214 0203 0124 0210 0130 0218 0207 0127 0215 0205 0125 0212 0201 0121 0209 0129 0217 0207 0128 0215 0204 0124 0212 0131 0219 0208 0129 0216 0206 0126 0214 0202 0122 0210 0130 0217 0207 0127 0215 0203";
const LUNAR_DATES = LUNAR.split(" ");
export const LUNAR_TO = LUNAR_FROM + LUNAR_DATES.length - 1;

// [month, day] of Lunar New Year in a year, or null outside the table.
export function lunarNewYearDate(year) {
  const mmdd = LUNAR_DATES[year - LUNAR_FROM];
  return mmdd ? [Number(mmdd.slice(0, 2)), Number(mmdd.slice(2))] : null;
}

// The year's animal: its name, emoji, and the farm's animals that are it.
const ZODIAC = [
  ["Rat", "🐀"], ["Ox", "🐂", "cow", "bull"], ["Tiger", "🐅"], ["Rabbit", "🐇"], ["Dragon", "🐉"], ["Snake", "🐍"],
  ["Horse", "🐎", "horse"], ["Goat", "🐐", "goat", "sheep"], ["Monkey", "🐒"], ["Rooster", "🐓"], ["Dog", "🐕", "dog"], ["Pig", "🐖", "pig"],
];
export function zodiac(year) {
  const [name, emoji, ...kinds] = ZODIAC[(((year - 4) % 12) + 12) % 12];
  return { name, emoji, kinds };
}

const plusDays = ([month, day], n, year) => {
  const d = new Date(Date.UTC(year, month - 1, day + n));
  return [d.getUTCMonth() + 1, d.getUTCDate()];
};

// The sixteen days, from New Year's Eve (day 0) to the Lantern Festival
// (day 15). { day, year (the one New Year falls in), animal, hour, seconds
// since midnight, toMidnight (seconds left in the day) }, or null.
export function lunarNewYear(date, timeZone) {
  if (!date) return null;
  const t = wallClock(date, timeZone);
  const start = lunarNewYearDate(t.year);
  if (!start) return null;
  const day = (Date.UTC(t.year, t.month - 1, t.day) - Date.UTC(t.year, start[0] - 1, start[1])) / 86_400_000 + 1;
  if (day < 0 || day > 15) return null;
  const seconds = t.hour * 3600 + t.minute * 60 + t.second + (date.getTime() % 1000) / 1000;
  return { day, year: t.year, animal: zodiac(t.year), hour: t.hour, seconds, toMidnight: 86_400 - seconds };
}

// On day 1, a procession every ten minutes while it is light: at :00, :10 …
export const PARADE_MINUTES = 10;

// When the sun goes down past 1° below the horizon on a day (epoch ms): the
// lanterns' hour. place: { lat, lon }.
export const dusk = (year, month, day, timeZone, place = placeFor(timeZone)) => sunLow(year, month, day, timeZone, place, -1);
// … or down to another height above it (degrees).
function sunLow(year, month, day, timeZone, place, altitude) {
  const from = instant(timeZone, year, month, day, 15, 0, 0);
  for (let t = from; t < from + 7 * 3_600_000; t += 60_000) if (sunAt(new Date(t), place.lat, place.lon).altitude <= altitude) return t;
  return from + 3 * 3_600_000;
}

// ---- choosing ------------------------------------------------------------------
//
// Settings can turn the holidays off, or show one whatever the date, to see
// what it looks like. The choice is kept per browser in cfg.holidays:
//   { on: true, show: null }                       by the calendar (the default)
//   { on: false }                                  none
//   { on: true, show: "new-years-eve" }            that day, at the time it is now
//   { on: true, show: "new-years-eve@23:59:45" }   that day, from that moment
// Each one built is listed here, in calendar order from New Year's Eve, with
// the moments worth jumping to: at(year, timeZone, place) is the time of day,
// `days` how many days from the date, if it isn't on it.
// about: what to expect, for Settings.
export const HOLIDAYS = [
  {
    id: "new-years-eve",
    name: "New Year's Eve",
    about: "Party hats on the animals and the coming year in pennants across the barn. A firework now and then, more as the evening goes on, and at midnight a big show and the rancher's party horn.",
    date: () => [12, 31],
    moments: [
      {
        key: "23:59:45",
        name: "the countdown to midnight",
        about: "Fifteen seconds to midnight: the animals stop and look up, the fireworks go off and they jump, and the rancher comes out to blow his party horn.",
        at: () => [23, 59, 45],
      },
    ],
  },
  {
    id: "new-years-day",
    name: "New Year's Day",
    about: "The morning after: confetti and dropped party hats in the grass, and animals that nap until noon. Double-click the barn for the party horn.",
    date: () => [1, 1],
  },
  {
    id: "groundhog-day",
    name: "Groundhog Day",
    about: "A burrow on the front field. In the morning the animals gather round, the rancher knocks in his top hat, and the groundhog comes up: if it sees its shadow, six more weeks of winter; if not, an early spring. The weather at that hour decides.",
    date: () => [2, 2],
    // As the animals begin to gather.
    moments: [{ key: "forecast", name: "the forecast", about: "A minute and a half before the groundhog comes up: the animals hurry over and gather round the burrow, the rancher comes out and knocks, and you find out whether it sees its shadow.", at: (year, timeZone, place) => clockAt(emergence(year, timeZone, place) - GATHER_SECONDS * 1000 - 5000, timeZone) }],
  },
  {
    id: "valentines-day",
    name: "Valentine's Day",
    about: "Red bows on the animals and paper hearts on the barn. Animals that meet nuzzle under a heart, sweethearts seek each other out and walk together, two ducks share the pond, and at noon the rancher takes the scarecrow a flower.",
    date: () => [2, 14],
    moments: [
      {
        key: "noon",
        name: "the rancher's valentine",
        about: "Ten seconds to noon: the rancher comes out with a red flower, walks over to the scarecrow and holds it out, and a heart pops up above them.",
        at: () => [11, 59, 50],
      },
    ],
  },
  {
    id: "presidents-day",
    name: "Presidents' Day",
    about: "Stovepipe hats, tricorns and the odd powdered wig on the animals, a sale on at the barn with the flag flying over it, and bunting on the fence. Out on the skyline a mountain stands under a cloth, and at noon it comes off: the faces of four of the farm's animals, carved in the rock.",
    date: (year) => [2, nthWeekday(year, 2, 1, 3)],
    moments: [
      {
        key: "noon",
        name: "the unveiling",
        about: "Half a minute to noon: the rancher comes out in his stovepipe hat and walks over to watch, the cloth drops from the mountain, he claps and the animals look up in wonder.",
        at: () => [11, 59, 30],
      },
    ],
  },
  {
    id: "lunar-new-years-eve",
    name: "Lunar New Year's Eve",
    about: "Red lanterns on the barn, red strips and 福 on its door, and red collars on the year's animals, from now until the Lantern Festival. At midnight the rancher sets off firecrackers and red and gold fireworks go up.",
    date: (year) => lunarNewYearDate(year) && plusDays(lunarNewYearDate(year), -1, year),
    moments: [{ key: "midnight", name: "midnight", about: "Fifteen seconds to midnight: the rancher lights a string of firecrackers by the barn, the animals jump at every bang, and red and gold fireworks go up.", at: () => [23, 59, 45] }],
  },
  {
    id: "lunar-new-year",
    name: "Lunar New Year",
    about: "Red paper from the firecrackers in the grass until noon. Every ten minutes while it is light, the rancher leads a parade across the field behind a lantern with the year's animal on it, that animal just ahead of him.",
    date: lunarNewYearDate,
    // A little before one comes by.
    moments: [{ key: "parade", name: "the parade", about: "Twenty seconds before a parade: the rancher comes out with his lantern on a pole and leads the animals across the field, the year's animal just ahead of him, and they cheer at the end.", at: () => [10, 9, 40] }],
  },
  {
    id: "lantern-festival",
    name: "the Lantern Festival",
    about: "The last of the sixteen days: lanterns along the fence, and from dusk, sky lanterns rising from the fields and drifting off, unless it's raining, snowing, foggy or very windy.",
    date: (year) => lunarNewYearDate(year) && plusDays(lunarNewYearDate(year), 14, year),
    moments: [
      {
        key: "dusk",
        name: "dusk",
        about: "Just before dusk on the fifteenth day: the lanterns on the barn and along the fence light up, and sky lanterns start to rise from the fields.",
        at: (year, timeZone, place) => {
          const [month, day] = plusDays(lunarNewYearDate(year), 14, year);
          return clockAt(dusk(year, month, day, timeZone, place) - 30_000, timeZone);
        },
      },
    ],
  },
  {
    id: "st-patricks-day",
    name: "St. Patrick's Day",
    about: "Green on every animal but one, which gets pinched until noon, when it turns up in the biggest hat on the farm. A rainbow comes down on a pot of gold that is gone as soon as anyone gets near, the pond is dyed green, and there is a four-leaf clover to find in the grass. Double-click the barn and the rancher goes for the gold.",
    date: () => [3, 17],
    // As they begin to line up.
    moments: [{ key: "dance", name: "the dance", about: "Half a minute to 3:17: the animals line up, the rancher comes out with his fiddle, and they step dance, hooves going like mad and the rest of them perfectly still, then take a bow.", at: () => [15, 16, 30] }],
  },
  {
    id: "april-fools-day",
    name: "April Fools' Day",
    about: "Every animal has a straw hat, a big fake moustache and somebody else's voice. Five things on the farm aren't as they should be, different ones each year: click one to put it right. Double-click the barn and it is the rancher who gets chased.",
    date: () => [4, 1],
    moments: [{ key: "visitors", name: "the visitors", about: "A few seconds to 4:01: something comes down out of the sky over the field, the animals gather round, and a cow goes up in its beam. Look closely at how it stays up.", at: () => [16, 0, 52] }],
  },
  {
    id: "easter",
    name: "Easter",
    about: "Bunny ears and flowered bonnets on the animals, daffodils in the grass, and a dozen painted eggs hidden round the farm, in other places each year. Click one and a chick hatches and follows an animal about; find them all and their mother comes for them. Double-click the barn for the rancher's idea of a rabbit.",
    date: (year) => [easter(year).month, easter(year).day],
    moments: [
      {
        key: "rabbit",
        name: "the rabbit",
        about: "Saturday evening, a few seconds before the rabbit comes with its basket and hides the first three eggs, hoping nobody looks.",
        days: -1,
        at: (year, timeZone, place) => clockAt(rabbitComes(year, timeZone, place) - 8000, timeZone),
      },
      {
        key: "roll",
        name: "the egg roll",
        about: "Half a minute before the race: the animals line up on the far hill, the rancher waves his flag, and they roll their eggs down to the nearest field with their noses. The winner gets a rosette.",
        at: (year) => [Math.floor((rollAt(year) - 30) / 3600), Math.floor((rollAt(year) - 30) / 60) % 60, 30],
      },
    ],
  },
  {
    id: "mothers-day",
    name: "Mother's Day",
    about: "Some of the animals are followed about by their little ones, a banner they painted hangs on the barn, and the duck has ducklings. Click a flower and a little one picks it and takes it to its mother, who wears it in her crown. Double-click the barn and the rancher's own mother has something to say.",
    date: (year) => [5, nthWeekday(year, 5, 0, 2)],
    moments: [
      {
        key: "portrait",
        name: "the portrait",
        about: "Half a minute before the family portrait: everyone lines up, the little ones won't stand still, and the rancher takes a photograph that hangs on the barn for the rest of the day.",
        at: (year) => [Math.floor((portraitAt(year) - 30) / 3600), Math.floor((portraitAt(year) - 30) / 60) % 60, 30],
      },
    ],
  },
  {
    id: "memorial-day",
    name: "Memorial Day",
    about: "A quiet day. Red poppies come up over the fields, and the flag beside the barn is at half-staff until noon. The animals go about as usual, but nobody shouts or runs. Click a poppy and one of them lays it at the foot of the flagpole; double-click the barn and the rancher does the same.",
    date: (year) => [5, nthWeekday(year, 5, 1, -1)],
    moments: [
      {
        key: "noon",
        name: "the flag at noon",
        about: "Half a minute before noon: the rancher comes out, takes off his hat, and raises the flag slowly from half-staff to the top.",
        at: () => [11, 59, 30],
      },
      {
        key: "remembrance",
        name: "the moment at 3:00",
        about: "Half a minute before three, the National Moment of Remembrance: for one minute the animals stop and face the flag, the birds sit still, and the rancher stands with his hat over his heart.",
        at: () => [14, 59, 30],
      },
    ],
  },
  {
    id: "fathers-day",
    name: "Father's Day",
    about: "The bulls are dads for the day, in tall socks and sandals, and everyone else has a crooked necktie. Click a bull for a joke. Click the fence, the silo, a hay bale, the scarecrow, the apple tree or the barn door, and a bull comes and fixes it, whether or not it was broken. Double-click the barn and the rancher mows the lawn.",
    date: (year) => [6, nthWeekday(year, 6, 0, 3)],
    moments: [
      {
        key: "cookout",
        name: "the cookout",
        about: "Half a minute before the cookout: one bull lights the grill, the others stand round it with their arms folded, and the rest line up for corn on the cob. Something is bound to flare up.",
        at: (year) => [Math.floor((cookoutAt(year) - 30) / 3600), Math.floor((cookoutAt(year) - 30) / 60) % 60, 30],
      },
    ],
  },
  {
    id: "independence-day",
    name: "Independence Day",
    about: "Bunting on the barn and the fence, and the silo painted as a giant firecracker. Click a slice of watermelon and an animal eats it and spits a seed, for the day's record. Click the sky for a firework. Double-click the barn for a very long declaration. Once it is dark, the rancher has fireworks of his own.",
    date: () => [7, 4],
    moments: [
      {
        key: "fireworks",
        name: "the fireworks",
        about: "Half a minute before the show, as soon as it is dark: the rancher comes out and lights them himself, about five minutes of them, and the animals have ear defenders on. The first one is a dud.",
        at: (year, timeZone, place) => hms(showAt(year, timeZone, place) - 30),
      },
      {
        key: "finale",
        name: "the finale",
        about: "The last of the show: the rancher lights one more fuse, and it isn't the one he thought it was.",
        at: (year, timeZone, place) => hms(showAt(year, timeZone, place) + FINALE - 12),
      },
    ],
  },
  {
    id: "columbus-day",
    name: "Columbus Day",
    about: "The Niña, the Pinta and the Santa María lie on the pond, and the animals are the crew. Click ten places on the farm to have them drawn on the map in the corner, and after dark click the sky for a constellation. Double-click the barn and the captain asks who sails with him. The voyage is at 10:12 am.",
    date: (year) => [10, nthWeekday(year, 10, 1, 2)],
    moments: [
      {
        key: "voyage",
        name: "the voyage",
        about: "Just before 10:12 am: the captain calls all hands, the farm turns into the ocean, and three ships cross it, through a storm and a crew that wants to turn back, until somebody sees land.",
        at: () => hms(VOYAGE_AT - 25),
      },
    ],
  },
  {
    id: "halloween",
    name: "Halloween",
    about: "Everyone is in costume: the sheep is a wolf, the dog a hot dog, the duck a swan. Click a pumpkin to carve it; there are some from October 24th, and after dark they glow. The scarecrow is not always where you left him. Double-click the barn for a ghost. They go trick-or-treating at dusk, and something happens at 10:31 pm.",
    date: () => [10, 31],
    moments: [
      {
        key: "treats",
        name: "trick or treat",
        about: "A few seconds before dusk: bats come out of the barn, and the animals go from one of your workspaces to the next with their pails. The barn is the last house, and what the rancher hands out there he comes to regret.",
        at: (year, timeZone, place) => hms(treatsAt(year, timeZone, place) - 14),
      },
      {
        key: "scare",
        name: "10:31",
        about: "Just before 10:31 pm: the pumpkins go out one by one, and the rancher comes out with a lantern to see about it.",
        at: () => hms(SCARE_AT - 10),
      },
    ],
  },
  {
    id: "veterans-day",
    name: "Veterans Day",
    about: "The rancher served, and wears his old uniform for the day. The animals have caps like his, more or less, and the big flag is up from sunrise to sunset. Click the mailbox by the barn and one of them posts him a thank-you letter; click the pile to read them. Double-click the barn and he marches them across the hill.",
    date: () => [11, 11],
    moments: [
      {
        key: "eleven",
        name: "11:00",
        about: "Just before the eleventh hour of the eleventh day of the eleventh month: the animals line up, and the rancher, who only came out to do his chores, finds that he has an inspection to do. Then something flies over.",
        at: () => hms(ELEVEN_AT - 22),
      },
      {
        key: "campfire",
        name: "the campfire",
        about: "Just before dark: the rancher lights a fire, an old friend from his unit drives over in his pickup, and the two of them tell stories until every last animal has nodded off.",
        at: (year, timeZone, place) => hms(campfire(year, timeZone, place).at - 14),
      },
    ],
  },
  {
    id: "thanksgiving",
    name: "Thanksgiving",
    about: "Hay bales, pumpkins and falling leaves all week. On the day a turkey struts about, and the animals have paper feathers like it. Click the turkey and the rancher runs after it with a net, which goes wrong in another way each time. Double-click the barn and the animals hold a parade, with a giant balloon of one of them.",
    date: (year) => [11, nthWeekday(year, 11, 4, 4)],
    moments: [
      {
        key: "chase",
        name: "after the turkey",
        about: "Just before half past two: the rancher comes running out of the barn with a net, as he does once an hour. The turkey has other ideas.",
        at: () => hms(CHASES[6] - 8),
      },
      {
        key: "dinner",
        name: "dinner",
        about: "Just before four: the animals lay a long table, with one chair left empty, and you find out what the rancher wanted with the turkey all day. Then they take turns to say what they are thankful for, until it is dark and they nod off one by one.",
        at: () => hms(DINNER_AT - 28),
      },
      {
        key: "leftovers",
        name: "the day after",
        about: "Ten in the morning on Friday: the turkey is asleep on what is left of dinner, in a hat that isn't its own. Double-click the barn, and somebody comes looking for it.",
        days: 1,
        at: () => [10, 0, 0],
      },
    ],
  },
  {
    id: "hanukkah",
    name: "Hanukkah",
    about: "Eight days. The animals have knitted themselves blue and white scarves and built a menorah out of fence posts and lanterns, and at sundown each evening the rancher climbs a ladder to light one more. Click the dreidel in the grass to play three of the animals for chocolate coins. Double-click the barn for a bigger dreidel, which he carved himself.",
    date: hanukkahDate,
    moments: [
      {
        key: "first",
        name: "the first night",
        about: "Just before the first lamp is lit: the rancher takes a light from the barn's old lantern, which has oil left for one more night. Or so he says.",
        at: (year, timeZone, place) => hms(lightingAt(year, 1, timeZone, place) - 8),
      },
      {
        key: "fifth",
        name: "the fifth night",
        about: "The same, four nights on: five lamps to light, and the old lantern is still going. The rancher has a look at how much oil there is in it.",
        days: 4,
        at: (year, timeZone, place) => hms(lightingAt(year, 5, timeZone, place) - 8),
      },
      {
        key: "eighth",
        name: "the eighth night",
        about: "The last night: all of the lamps are lit and shine in the pond, the rancher plays his fiddle and they all dance round in a circle. And then something is said about the lantern.",
        days: 7,
        at: (year, timeZone, place) => hms(lightingAt(year, 8, timeZone, place) - 8),
      },
    ],
  },
  {
    id: "christmas-tree",
    name: "the Christmas tree",
    about: "From the first of December there is a tree by the fields, and one more ornament to hang on it every day: click the tree. There is one for each of the year's holidays and one for each of the animals. If it hasn't snowed, two of the sheep do what they can about a snowman. Double-click the barn for a carol.",
    date: () => [12, 12],
    moments: [
      {
        key: "lights",
        name: "the lights",
        about: "Just before dark: the rancher switches on the lights on the barn and the fence, and nothing happens. One of the bulbs must be loose.",
        at: (year, timeZone, place) => hms(lightsAt(year, 12, timeZone, place) - 6),
      },
    ],
  },
  {
    id: "christmas-eve",
    name: "Christmas Eve",
    about: "Santa hats, and antlers on a string. At 12:24 the rancher reads out what everybody has asked Santa for, and one of them would like to fly. After dark a sleigh lands on the barn, and at midnight the animals have something to say.",
    date: () => [12, 24],
    moments: [
      {
        key: "lists",
        name: "the wish lists",
        about: "Just before 12:24: the rancher reads out the animals' letters to Santa, and laughs at one of them.",
        at: () => [12, 23, 54],
      },
      {
        key: "sleigh",
        name: "the sleigh",
        about: "Just before the sleigh comes: it lands on the barn with a reindeer that has a cold. Somebody has to take its place.",
        at: (year, timeZone, place) => hms(sleighAt(year, timeZone, place) - 6),
      },
      {
        key: "midnight",
        name: "midnight",
        about: "Half a minute to midnight: a star over the barn, and the animals kneel. They say that on Christmas Eve they can speak, for a minute. They already could. Not like this, though.",
        at: () => [23, 59, 32],
      },
    ],
  },
  {
    id: "christmas-day",
    name: "Christmas Day",
    about: "Presents under the tree, from six in the morning. Click one and the animal it is for comes and opens it; the rancher's mother has been knitting. One of them is for the rancher, and one is for you: a snow globe, to shake. Double-click the barn for a carol.",
    date: () => [12, 25],
    moments: [
      {
        key: "presents",
        name: "the presents",
        about: "Nine in the morning, and nothing opened yet.",
        at: () => [9, 0, 0],
      },
    ],
  },
];

// Before the groundhog comes out, the animals gather round its burrow.
export const GATHER_SECONDS = 75;

const clockAt = (ms, timeZone) => {
  const t = wallClock(new Date(ms), timeZone);
  return [t.hour, t.minute, t.second];
};

// What Settings offers, in order: { value, name, about }.
const hms = (seconds) => [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, Math.floor(seconds % 60)];
export function holidayChoices() {
  return HOLIDAYS.flatMap((h) => [
    { value: h.id, name: h.name, about: h.about },
    ...(h.moments || []).map((m) => ({ value: `${h.id}@${m.key}`, name: `${h.name}: ${m.name}`, about: m.about })),
  ]);
}

export const holidayChoice = (cfg) => ({ on: true, show: null, ...cfg?.holidays });

// The instant a wall-clock time in `timeZone` happens.
function instant(timeZone, year, month, day, hour, minute, second) {
  const want = Date.UTC(year, month - 1, day, hour, minute, second);
  let t = want;
  for (let i = 0; i < 3; i++) {
    const w = wallClock(new Date(t), timeZone);
    t += want - Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
  }
  return t;
}

// How to set the clocks for a choice, worked out once, at `date` (the page's
// now): { page, holiday } in milliseconds to add, page to the page's clock
// (sun, moon and all) and holiday to the clock the holidays go by. null when
// they are off.
//   By the calendar, nothing moves.
//   A holiday: its clock jumps to the coming one at the same time of day, and
//     runs on from there, so the eve rolls into the day at midnight.
//   A moment: the whole page jumps to it, sky and all, and runs on.
// place: where the sky is, for moments that go by the sun.
export function holidayShift(choice, date, timeZone, place) {
  if (choice?.on === false) return null;
  const [id, key] = String(choice?.show || "").split("@");
  const holiday = HOLIDAYS.find((h) => h.id === id);
  if (!holiday) return { page: 0, holiday: 0 };
  const t = wallClock(date, timeZone);
  let year = t.year;
  let [month, day] = holiday.date(year) || [0, 0];
  if (month < t.month || (month === t.month && day < t.day)) [month, day] = holiday.date(++year) || [0, 0];
  if (!month) return { page: 0, holiday: 0 }; // past the end of its table
  const moment = key && holiday.moments?.find((m) => m.key === key);
  if (moment?.days) [month, day] = plusDays([month, day], moment.days, year);
  const at = !!moment;
  const [hour, minute, second = 0] = moment ? moment.at(year, timeZone, place) : [t.hour, t.minute, t.second];
  const shift = instant(timeZone, year, month, day, hour, minute, second) + (at ? 0 : date.getTime() % 1000) - date.getTime();
  return at ? { page: shift, holiday: 0 } : { page: 0, holiday: shift };
}
