const TIME_ZONE = "Asia/Kolkata";

const DATE_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: TIME_ZONE,
});

const LONG_DATE_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: TIME_ZONE,
});

const SHORT_WEEKDAY = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  timeZone: TIME_ZONE,
});

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: TIME_ZONE,
});

const MONTH_DAY_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  timeZone: TIME_ZONE,
});

export const WEEKDAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

/** Current calendar date in Asia/Kolkata, formatted as YYYY-MM-DD. */
export function todayInKolkata(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: TIME_ZONE,
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function dateOnlyToUtc(date: string): Date {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function formatDate(date: string | null | undefined, style: "short" | "long" = "short"): string {
  if (!date) return "—";
  const value = dateOnlyToUtc(date.slice(0, 10));
  return style === "long" ? LONG_DATE_FORMATTER.format(value) : DATE_FORMATTER.format(value);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  return DATE_TIME_FORMATTER.format(new Date(value));
}

export function formatMonthDay(date: string): string {
  return MONTH_DAY_FORMATTER.format(dateOnlyToUtc(date.slice(0, 10)));
}

export function formatTime(value: string | null | undefined): string {
  if (!value) return "—";
  const [hours, minutes] = value.split(":").map(Number);
  const suffix = hours >= 12 ? "PM" : "AM";
  const display = hours % 12 === 0 ? 12 : hours % 12;
  return `${display}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

export function formatTimeRange(start: string, end: string): string {
  return `${formatTime(start)} – ${formatTime(end)}`;
}

export function formatShortWeekday(date: string): string {
  return SHORT_WEEKDAY.format(dateOnlyToUtc(date.slice(0, 10)));
}

/** ISO weekday (1 = Monday ... 7 = Sunday) for a YYYY-MM-DD date. */
export function isoWeekday(date: string): number {
  const day = dateOnlyToUtc(date.slice(0, 10)).getUTCDay();
  return day === 0 ? 7 : day;
}

export function weekdayName(weekday: number): string {
  return WEEKDAY_NAMES[weekday - 1] ?? "—";
}

export function addDays(date: string, delta: number): string {
  const base = dateOnlyToUtc(date.slice(0, 10));
  base.setUTCDate(base.getUTCDate() + delta);
  return base.toISOString().slice(0, 10);
}

export function diffDays(from: string, to: string): number {
  return Math.round((dateOnlyToUtc(to).getTime() - dateOnlyToUtc(from).getTime()) / 86_400_000);
}

export function startOfWeek(date: string): string {
  const weekday = isoWeekday(date);
  return addDays(date, 1 - weekday);
}

export function weekDates(anchor: string): string[] {
  const start = startOfWeek(anchor);
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

export function lastNDates(count: number, end = todayInKolkata()): string[] {
  return Array.from({ length: count }, (_, index) => addDays(end, index - (count - 1)));
}

export function dateRangeLabel(from: string, to: string): string {
  if (from === to) return formatDate(from);
  return `${formatDate(from)} – ${formatDate(to)}`;
}

export function defaultRange(days = 14): { from: string; to: string } {
  return { from: addDays(todayInKolkata(), -(days - 1)), to: todayInKolkata() };
}

export function isWeekend(date: string): boolean {
  return isoWeekday(date) >= 6;
}

/** Parses a HH:MM[:SS] time into minutes from midnight. */
export function timeToMinutes(value: string): number {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

export function minutesToTime(value: number): string {
  const hours = Math.floor(value / 60);
  const minutes = value % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export { TIME_ZONE };
