const DATE_FORMATS = {
  dateTime: { dateStyle: "medium", timeStyle: "short" },
  date: { dateStyle: "medium" },
  calendarDay: { dateStyle: "medium", timeZone: "UTC" },
  calendarWeekday: { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" },
  calendarMonth: { month: "short", timeZone: "UTC" },
  time: { timeStyle: "medium", hour12: false },
} satisfies Record<string, Intl.DateTimeFormatOptions>;

export function formatDate(date: string | Date, format: keyof typeof DATE_FORMATS = "dateTime"): string {
  return new Intl.DateTimeFormat(undefined, DATE_FORMATS[format]).format(new Date(date));
}

export function todayLocalDay(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${now.getFullYear()}-${month}-${day}`;
}

const RELATIVE_UNITS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ["year", 365 * 24 * 60 * 60],
  ["month", 30 * 24 * 60 * 60],
  ["week", 7 * 24 * 60 * 60],
  ["day", 24 * 60 * 60],
  ["hour", 60 * 60],
  ["minute", 60],
];

export function formatRelativeTime(date: string | Date): string {
  const seconds = (new Date(date).getTime() - Date.now()) / 1000;
  const format = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });

  for (const [unit, unitSeconds] of RELATIVE_UNITS) {
    if (Math.abs(seconds) >= unitSeconds) return format.format(Math.round(seconds / unitSeconds), unit);
  }

  return "just now";
}
