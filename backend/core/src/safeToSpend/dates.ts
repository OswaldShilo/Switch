const DAY = 86_400_000;

/** Calendar dates as whole day numbers, so time zones can't shift them. */
export const toDay = (iso: string): number => Math.round(Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) / DAY);
export const toIso = (day: number): string => new Date(day * DAY).toISOString().slice(0, 10);
export const weekday = (day: number): number => new Date(day * DAY).getUTCDay();

/** Months counted from year 0, so consecutive months differ by one. */
export const monthIndex = (day: number): number => {
  const d = new Date(day * DAY);
  return d.getUTCFullYear() * 12 + d.getUTCMonth();
};
export const daysInMonth = (month: number): number => new Date(Date.UTC(Math.floor(month / 12), (month % 12) + 1, 0)).getUTCDate();

/** The given day of a month, or its last day when the month is shorter. */
export const dayInMonth = (month: number, dom: number): number =>
  Date.UTC(Math.floor(month / 12), month % 12, Math.min(dom, daysInMonth(month))) / DAY;

export function lastWorkingDay(month: number): number {
  let day = dayInMonth(month, 31);
  while (weekday(day) === 0 || weekday(day) === 6) day--;
  return day;
}

export const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
