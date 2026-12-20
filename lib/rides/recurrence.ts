const SOUTH_AFRICA_TIME_ZONE = "Africa/Johannesburg";

function datePartsInSouthAfrica(value: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: SOUTH_AFRICA_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return { year: Number(part("year")), month: Number(part("month")), day: Number(part("day")) };
}

export function southAfricanDate(value: string | Date) {
  const parts = datePartsInSouthAfrica(value instanceof Date ? value : new Date(value));
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

export function addCalendarDays(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function isoWeekday(date: string) {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return weekday === 0 ? 7 : weekday;
}

export function southAfricanMidnight(date: string) {
  return new Date(`${date}T00:00:00+02:00`).toISOString();
}

export function southAfricanDayEnd(date: string) {
  return southAfricanMidnight(addCalendarDays(date, 1));
}

function easterSunday(year: number) {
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
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function publicHolidaysForYear(year: number) {
  const fixedDates = [
    `${year}-01-01`,
    `${year}-03-21`,
    `${year}-04-27`,
    `${year}-05-01`,
    `${year}-06-16`,
    `${year}-08-09`,
    `${year}-09-24`,
    `${year}-12-16`,
    `${year}-12-25`,
    `${year}-12-26`,
  ];
  const easter = easterSunday(year);
  const dates = new Set([
    ...fixedDates,
    addCalendarDays(easter, -2),
    addCalendarDays(easter, 1),
  ]);
  for (const date of [...dates]) {
    if (isoWeekday(date) === 7) dates.add(addCalendarDays(date, 1));
  }
  return dates;
}

export function southAfricanPublicHolidaysBetween(startDate: string, endDate: string) {
  const firstYear = Number(startDate.slice(0, 4));
  const lastYear = Number(endDate.slice(0, 4));
  const holidays = new Set<string>();
  for (let year = firstYear; year <= lastYear; year += 1) {
    for (const date of publicHolidaysForYear(year)) {
      if (date >= startDate && date <= endDate) holidays.add(date);
    }
  }
  return holidays;
}

export function southAfricanClockMinutes(value: string) {
  const parts = new Intl.DateTimeFormat("en-ZA", {
    timeZone: SOUTH_AFRICA_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(value));
  const hour = Number(parts.find((part) => part.type === "hour")?.value);
  const minute = Number(parts.find((part) => part.type === "minute")?.value);
  return hour * 60 + minute;
}
