import { startOfWeek } from './runStats';

/**
 * Local-midnight starts of the last `weeks` calendar weeks, oldest first, with
 * the week containing `now` last. Stepping by calendar date keeps the buckets
 * right across daylight-saving changes.
 */
export function recentWeekStarts(weeks: number, weekStartDay: number, now = Date.now()): number[] {
  const current = new Date(startOfWeek(now, weekStartDay));
  const starts: number[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    starts.push(new Date(current.getFullYear(), current.getMonth(), current.getDate() - i * 7).getTime());
  }
  return starts;
}

/** Short chart label for a week, e.g. "Mar 3" */
export function weekLabel(weekStart: number): string {
  return new Date(weekStart).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
