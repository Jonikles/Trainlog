import { describe, expect, it } from 'vitest';
import { recentWeekStarts } from './weeks';
import { startOfWeek } from './runStats';

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();

describe('recentWeekStarts', () => {
  it('ends with the calendar week that contains now', () => {
    // Wednesday 16 Dec 2026, weeks starting Monday
    const starts = recentWeekStarts(4, 1, at(2026, 12, 16));
    expect(starts.map((s) => new Date(s).getDate())).toEqual([23, 30, 7, 14]);
    expect(new Date(starts[3]).getDay()).toBe(1);
    expect(new Date(starts[3]).getHours()).toBe(0);
  });

  it('follows the week-start setting', () => {
    const sunday = recentWeekStarts(1, 0, at(2026, 12, 16))[0];
    expect(new Date(sunday).getDay()).toBe(0);
    expect(new Date(sunday).getDate()).toBe(13);
  });

  it('puts a workout on the first day of the week in that week, not the one before', () => {
    const now = at(2026, 12, 16);
    const starts = recentWeekStarts(4, 1, now);
    const mondayMorning = at(2026, 12, 14, 6);
    const sundayNight = at(2026, 12, 13, 23);
    expect(startOfWeek(mondayMorning, 1)).toBe(starts[3]);
    expect(startOfWeek(sundayNight, 1)).toBe(starts[2]);
  });

  it('keeps every start at local midnight across a daylight-saving change', () => {
    // Spans late March and late October, when clocks change in Europe and the US
    for (const now of [at(2026, 4, 8), at(2026, 11, 11)]) {
      for (const s of recentWeekStarts(8, 1, now)) {
        const d = new Date(s);
        expect(d.getHours()).toBe(0);
        expect(d.getDay()).toBe(1);
      }
    }
  });
});
