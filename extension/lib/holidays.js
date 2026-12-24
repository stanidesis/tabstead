// Which holidays the farm keeps, and when. Everything goes by the clock on the
// wall in a time zone, the page's, so midnight on New Year's Eve is yours.
// See docs/holidays.md for what each one looks like.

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
// null on any other day.
export function newYear(date, timeZone) {
  const t = wallClock(date, timeZone);
  const seconds = t.hour * 3600 + t.minute * 60 + t.second + (date.getTime() % 1000) / 1000;
  if (t.month === 12 && t.day === 31) return { part: "eve", year: t.year + 1, toMidnight: 86_400 - seconds, hour: t.hour };
  if (t.month === 1 && t.day === 1) return { part: "day", year: t.year, sinceMidnight: seconds, hour: t.hour };
  return null;
}
