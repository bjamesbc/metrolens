import type { Frequency } from './frequency.js';

const STARTS_PERIOD: Record<Frequency, (day: Date) => boolean> = {
  weekly: (day) => day.getUTCDay() === 1,
  monthly: (day) => day.getUTCDate() === 1,
  quarterly: (day) => day.getUTCDate() === 1 && day.getUTCMonth() % 3 === 0,
  annual: (day) => day.getUTCDate() === 1 && day.getUTCMonth() === 0,
};

/**
 * Whether a date (YYYY-MM-DD) is the first day of a period: a Monday for a week, and the 1st of
 * the month, quarter or year for the others. False for a date that does not exist.
 */
export function isPeriodStart(frequency: Frequency, date: string): boolean {
  const day = new Date(`${date}T00:00:00Z`);
  // JavaScript reads April 31 as May 1, so a date exists only if it comes back unchanged.
  const exists = !Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === date;
  return exists && STARTS_PERIOD[frequency](day);
}
