// Works out the date of Lunar New Year for a run of years, from the moon and
// the sun, the way the Chinese calendar does (in China's time, UTC+8), and
// prints the table that lib/holidays.js keeps. Run it again to extend the
// table when its test says it is running out:
//
//   node scripts/lunar-table.mjs 2026 2125
//
// The rules (see Helmer Aslaksen, "The Mathematics of the Chinese Calendar"):
// a month begins on the day of a new moon; the winter solstice is always in
// the 11th month; when there are 13 months from one 11th month to the next,
// the first of them with no principal solar term (the sun at a multiple of
// 30°) is a leap month. New Year is the start of the 1st month: two months
// after the 11th, or three if the 11th or 12th was doubled.
//
// The moon and sun follow Jean Meeus, "Astronomical Algorithms" (chapters 25
// and 49), good to a minute or so: enough unless a new moon or a term falls
// within minutes of midnight in China. Checked against the Hong Kong
// Observatory's published calendar for 2026–2100 (see test/model.test.js).

const RAD = Math.PI / 180;
const CHINA = 8 / 24; // days ahead of UTC

// TT − UT in days (Espenak and Meeus).
export function deltaT(year) {
  const t = year - 2000;
  const s = year < 2050 ? 62.92 + 0.32217 * t + 0.005589 * t * t : -20 + 32 * ((year - 1820) / 100) ** 2 - 0.5628 * (2150 - year);
  return s / 86400;
}

// The instant of the new moon of lunation k (k = 0 near 2000-01-06), as a
// Julian Day in TT (Meeus ch. 49).
export function newMoonTT(k) {
  const T = k / 1236.85;
  let jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T * T - 0.00000015 * T ** 3 + 0.00000000073 * T ** 4;
  const E = 1 - 0.002516 * T - 0.0000074 * T * T;
  const M = (2.5534 + 29.1053567 * k - 0.0000014 * T * T - 0.00000011 * T ** 3) * RAD;
  const Mp = (201.5643 + 385.81693528 * k + 0.0107582 * T * T + 0.00001238 * T ** 3 - 0.000000058 * T ** 4) * RAD;
  const F = (160.7108 + 390.67050284 * k - 0.0016118 * T * T - 0.00000227 * T ** 3 + 0.000000011 * T ** 4) * RAD;
  const O = (124.7746 - 1.56375588 * k + 0.0020672 * T * T + 0.00000215 * T ** 3) * RAD;
  jde +=
    -0.4072 * Math.sin(Mp) + 0.17241 * E * Math.sin(M) + 0.01608 * Math.sin(2 * Mp) + 0.01039 * Math.sin(2 * F) + 0.00739 * E * Math.sin(Mp - M) -
    0.00514 * E * Math.sin(Mp + M) + 0.00208 * E * E * Math.sin(2 * M) - 0.00111 * Math.sin(Mp - 2 * F) - 0.00057 * Math.sin(Mp + 2 * F) +
    0.00056 * E * Math.sin(2 * Mp + M) - 0.00042 * Math.sin(3 * Mp) + 0.00042 * E * Math.sin(M + 2 * F) + 0.00038 * E * Math.sin(M - 2 * F) -
    0.00024 * E * Math.sin(2 * Mp - M) - 0.00017 * Math.sin(O) - 0.00007 * Math.sin(Mp + 2 * M) + 0.00004 * Math.sin(2 * Mp - 2 * F) +
    0.00004 * Math.sin(3 * M) + 0.00003 * Math.sin(Mp + M - 2 * F) + 0.00003 * Math.sin(2 * Mp + 2 * F) - 0.00003 * Math.sin(Mp + M + 2 * F) +
    0.00003 * Math.sin(Mp - M + 2 * F) - 0.00002 * Math.sin(Mp - M - 2 * F) - 0.00002 * Math.sin(3 * Mp + M) + 0.00002 * Math.sin(4 * Mp);
  // Planetary arguments.
  const A = [
    [299.77, 0.107408, -0.009173, 0.000325], [251.88, 0.016321, 0, 0.000165], [251.83, 26.651886, 0, 0.000164], [349.42, 36.412478, 0, 0.000126],
    [84.66, 18.206239, 0, 0.00011], [141.74, 53.303771, 0, 0.000062], [207.14, 2.453732, 0, 0.00006], [154.84, 7.30686, 0, 0.000056],
    [34.52, 27.261239, 0, 0.000047], [207.19, 0.121824, 0, 0.000042], [291.34, 1.844379, 0, 0.00004], [161.72, 24.198154, 0, 0.000037],
    [239.56, 25.513099, 0, 0.000035], [331.55, 3.592518, 0, 0.000023],
  ];
  for (const [a, b, c, w] of A) jde += w * Math.sin((a + b * k + c * T * T) * RAD);
  return jde;
}

// The sun's apparent longitude in degrees at a Julian Day in TT (Meeus ch. 25).
function sunLongitude(jde) {
  const T = (jde - 2451545) / 36525;
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) * RAD;
  const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M) + (0.019993 - 0.000101 * T) * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M);
  const O = (125.04 - 1934.136 * T) * RAD;
  return (((L0 + C - 0.00569 - 0.00478 * Math.sin(O)) % 360) + 360) % 360;
}

// When the sun reaches `degrees` near Julian Day `near` (TT).
function sunAt(degrees, near) {
  let jde = near;
  for (let i = 0; i < 20; i++) {
    const off = ((degrees - sunLongitude(jde) + 540) % 360) - 180;
    jde += off * (365.2422 / 360);
    if (Math.abs(off) < 1e-7) break;
  }
  return jde;
}

const yearOf = (jd) => new Date((jd - 2440587.5) * 86400000).getUTCFullYear();
// The day number in China (whole days since the epoch) of a moment in TT.
const chinaDay = (jdeTT) => Math.floor(jdeTT - deltaT(yearOf(jdeTT)) + CHINA - 2440587.5);
const dateOf = (day) => new Date(day * 86400000).toISOString().slice(0, 10);

// New moons as China days, from lunation k on.
const newMoonDay = (k) => chinaDay(newMoonTT(k));
const lunationNear = (jd) => Math.floor((jd - 2451550.09766) / 29.530588861);

// The day of the winter solstice in China in a year.
const solstice = (year) => chinaDay(sunAt(270, 2451545 + (year - 2000) * 365.2422 + 355));

// The 11th month containing that year's solstice: the lunation it starts on.
function eleventh(year) {
  const s = solstice(year);
  let k = lunationNear(2451545 + (year - 2000) * 365.2422 + 355) + 1;
  while (newMoonDay(k) > s) k--;
  return k;
}

// Whether the month from lunation k has a principal term in it.
function hasTerm(k) {
  const from = newMoonDay(k);
  const to = newMoonDay(k + 1);
  const mid = (newMoonTT(k) + newMoonTT(k + 1)) / 2;
  const term = Math.ceil(sunLongitude(newMoonTT(k)) / 30) * 30;
  const day = chinaDay(sunAt(term % 360, mid));
  return day >= from && day < to;
}

// Lunar New Year in a Gregorian year, "YYYY-MM-DD".
export function lunarNewYear(year) {
  const a = eleventh(year - 1);
  const b = eleventh(year);
  if (b - a === 12) return dateOf(newMoonDay(a + 2));
  // A leap month somewhere in these 13: does it come before New Year?
  const leap = [1, 2].find((i) => !hasTerm(a + i) && [...Array(i - 1).keys()].every((j) => hasTerm(a + 1 + j)));
  return dateOf(newMoonDay(a + (leap ? 3 : 2)));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [from = 2026, to = 2125] = process.argv.slice(2).map(Number);
  const out = [];
  for (let y = from; y <= to; y++) out.push(lunarNewYear(y).slice(5).replace("-", ""));
  console.log(`// ${from}–${to}, from scripts/lunar-table.mjs`);
  console.log(`const LUNAR_FROM = ${from};`);
  console.log(`const LUNAR = "${out.join(" ")}";`);
}
