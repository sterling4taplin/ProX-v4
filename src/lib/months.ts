// Month helpers (safe for server and browser).
// "This month" follows US Pacific time so months don't flip at 4pm.

export const APP_TIME_ZONE = "America/Los_Angeles";

/** Today's date in the app time zone, as YYYY-MM-DD. */
export function todayInAppZone(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** The current month as YYYY-MM. */
export function currentMonth(now = new Date()) {
  return todayInAppZone(now).slice(0, 7);
}

export function isMonthKey(value: string | undefined | null): value is string {
  return Boolean(value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value));
}

/** "2026-12" → "2026-12-01" (how plans store their month) */
export function monthStart(monthKey: string) {
  return `${monthKey}-01`;
}

/** Move a YYYY-MM month by n months. */
export function shiftMonth(monthKey: string, n: number) {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** "2026-12" → "December 2026" */
export function monthLabel(monthKey: string) {
  const [y, m] = monthKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** How far through this month we are (0–1); 1 for past months, 0 for future ones. */
export function monthElapsed(monthKey: string, now = new Date()) {
  const current = currentMonth(now);
  if (monthKey < current) return 1;
  if (monthKey > current) return 0;
  const [y, m] = monthKey.split("-").map(Number);
  const day = Number(todayInAppZone(now).slice(8, 10));
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return day / daysInMonth;
}

/** "Behind" = done is more than a quarter of the goal below the expected pace. */
export function isBehind(done: number, goal: number, elapsed: number) {
  if (goal <= 0) return false;
  return done / goal < elapsed - 0.25;
}

/** "2026-12-03" → "Thu, Dec 3" */
export function shortDate(isoDate: string) {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}
