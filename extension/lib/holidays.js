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
// null on any other day, or with no date (the holidays are off).
export function newYear(date, timeZone) {
  if (!date) return null;
  const t = wallClock(date, timeZone);
  const seconds = t.hour * 3600 + t.minute * 60 + t.second + (date.getTime() % 1000) / 1000;
  if (t.month === 12 && t.day === 31) return { part: "eve", year: t.year + 1, toMidnight: 86_400 - seconds, hour: t.hour };
  if (t.month === 1 && t.day === 1) return { part: "day", year: t.year, sinceMidnight: seconds, hour: t.hour };
  return null;
}

// ---- choosing ------------------------------------------------------------------
//
// Settings can turn the holidays off, or show one whatever the date, to see
// what it looks like. The choice is kept per browser in cfg.holidays:
//   { on: true, show: null }                       by the calendar (the default)
//   { on: false }                                  none
//   { on: true, show: "new-years-eve" }            that day, at the time it is now
//   { on: true, show: "new-years-eve@23:59:45" }   that day, from that moment
// Each one built is listed here, in calendar order, with the moments worth
// jumping to.
export const HOLIDAYS = [
  { id: "new-years-eve", name: "New Year's Eve", date: () => [12, 31], moments: [{ at: "23:59:45", name: "the countdown to midnight" }] },
  { id: "new-years-day", name: "New Year's Day", date: () => [1, 1] },
];

// What Settings offers, in order: { value, name }.
export function holidayChoices() {
  return HOLIDAYS.flatMap((h) => [{ value: h.id, name: h.name }, ...(h.moments || []).map((m) => ({ value: `${h.id}@${m.at}`, name: `${h.name}: ${m.name}` }))]);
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
export function holidayShift(choice, date, timeZone) {
  if (choice?.on === false) return null;
  const [id, at] = String(choice?.show || "").split("@");
  const holiday = HOLIDAYS.find((h) => h.id === id);
  if (!holiday) return { page: 0, holiday: 0 };
  const t = wallClock(date, timeZone);
  let [month, day] = holiday.date(t.year);
  let year = t.year;
  if (month < t.month || (month === t.month && day < t.day)) [month, day] = holiday.date(++year);
  const [hour, minute, second = 0] = at ? at.split(":").map(Number) : [t.hour, t.minute, t.second];
  const shift = instant(timeZone, year, month, day, hour, minute, second) + (at ? 0 : date.getTime() % 1000) - date.getTime();
  return at ? { page: shift, holiday: 0 } : { page: 0, holiday: shift };
}
