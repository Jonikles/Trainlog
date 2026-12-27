import { describe, expect, it } from 'vitest';
import { computeStreaks } from './streak';
import type { Routine, Session } from '../types';

// Dec 2026: the 14th is a Monday
const day = (d: number, h = 18) => new Date(2026, 11, d, h).getTime();
const today = (d: number) => new Date(2026, 11, d).getTime();

let n = 0;
function session(d: number, status?: Session['status'], completed = true): Session {
  const startedAt = day(d);
  return {
    id: `s${n++}`,
    status,
    startedAt,
    completedAt: completed ? startedAt + 3600000 : undefined,
    createdAt: startedAt,
    updatedAt: startedAt,
  };
}

/** Fixed routine training Mon / Wed / Fri */
const fixedRoutine: Routine = {
  id: 'r1',
  name: 'MWF',
  type: 'fixed',
  schedule: [0, 1, 2, 3, 4, 5, 6].map((dayIndex) => ({
    dayIndex,
    templateId: [1, 3, 5].includes(dayIndex) ? `t${dayIndex}` : undefined,
  })),
  createdAt: day(1),
  updatedAt: day(1),
};

describe('computeStreaks without a routine', () => {
  it('returns zero with no sessions', () => {
    expect(computeStreaks([], undefined, today(20))).toEqual({ currentStreak: 0, longestStreak: 0 });
  });

  it('counts workouts, not days, and allows up to two rest days in a row', () => {
    const sessions = [session(14), session(15), session(18)]; // 16 and 17 are rest
    expect(computeStreaks(sessions, undefined, today(18))).toEqual({ currentStreak: 3, longestStreak: 3 });
  });

  it('breaks after three empty days and keeps the longest streak', () => {
    const sessions = [session(10), session(11), session(12), session(16)]; // 13, 14, 15 empty
    expect(computeStreaks(sessions, undefined, today(16))).toEqual({ currentStreak: 1, longestStreak: 3 });
  });

  it('counts two workouts on one day once', () => {
    expect(computeStreaks([session(14), session(14)], undefined, today(14)).currentStreak).toBe(1);
  });

  it('does not count today against the gap before it is over', () => {
    const sessions = [session(14)]; // 15 and 16 empty, today is the 17th
    expect(computeStreaks(sessions, undefined, today(17)).currentStreak).toBe(1);
    expect(computeStreaks(sessions, undefined, today(18)).currentStreak).toBe(0);
  });

  it('breaks on a skipped day', () => {
    const sessions = [session(14), session(15, 'skipped'), session(16)];
    expect(computeStreaks(sessions, undefined, today(16))).toEqual({ currentStreak: 1, longestStreak: 1 });
  });

  it('treats sick days as neutral: they neither count nor add to the gap', () => {
    const sessions = [session(10), session(11, 'sick'), session(12, 'sick'), session(13, 'sick'), session(14, 'sick'), session(15)];
    expect(computeStreaks(sessions, undefined, today(15))).toEqual({ currentStreak: 2, longestStreak: 2 });
  });

  it('ignores a workout still in progress', () => {
    expect(computeStreaks([session(14, undefined, false)], undefined, today(14)).currentStreak).toBe(0);
  });
});

describe('computeStreaks with a fixed routine', () => {
  it('lets rest days pass however many there are', () => {
    const sessions = [session(14), session(16), session(18), session(21)]; // Mon Wed Fri, weekend off, Mon
    expect(computeStreaks(sessions, fixedRoutine, today(21)).currentStreak).toBe(4);
  });

  it('breaks on a missed scheduled day', () => {
    const sessions = [session(14), session(18)]; // Wednesday the 16th missed
    expect(computeStreaks(sessions, fixedRoutine, today(18))).toEqual({ currentStreak: 1, longestStreak: 1 });
  });

  it('does not break on a scheduled day that is today and not done yet', () => {
    const sessions = [session(14), session(16)];
    expect(computeStreaks(sessions, fixedRoutine, today(18)).currentStreak).toBe(2); // Friday, not trained yet
  });

  it('uses the gap rule for days before the routine became active', () => {
    // Routine active from the 14th. Before that: Mon 7th trained, Wed 9th "scheduled" but
    // empty, Thu 10th trained. Under the schedule that would break; under the gap rule it does not.
    const sessions = [session(7), session(10), session(11), session(14)];
    const result = computeStreaks(sessions, fixedRoutine, today(14), { fixedScheduleSince: day(14) });
    expect(result.currentStreak).toBe(4);
  });
});
