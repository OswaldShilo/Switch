export const inr = (amount: number | string): string =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(amount));

/** "2027-01-01" as "Fri, 1 Jan". Read as UTC so the day can't shift. */
export const dayLabel = (iso: string): string =>
  new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));

/** A moment in Indian time: "23 Dec, 9:42 pm". */
export const timeLabel = (iso: string): string =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' }).format(new Date(iso));

/** "2026-12" as "Dec", or "December 2026" when long. */
export const monthLabel = (ym: string, long = false): string =>
  new Intl.DateTimeFormat('en-GB', { month: long ? 'long' : 'short', year: long ? 'numeric' : undefined, timeZone: 'UTC' }).format(new Date(`${ym.slice(0, 7)}-01T00:00:00Z`));

export const daysBetween = (from: string, to: string): number => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
