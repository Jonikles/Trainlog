import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { getSetVolume } from '../utils/volume';
import { getBodyweightLoads } from '../utils/bodyweight';
import { startOfWeek } from '../utils/runStats';
import { recentWeekStarts, weekLabel } from '../utils/weeks';
import { isRealWorkout, startOfLocalDay, startOfNextLocalDay } from '../utils/session';
import { loadStreaks, getActiveRoutineForStreaks } from './useStreaks';
import { useToday } from './useToday';
import type { Routine, Session } from '../types';

/**
 * Weekly volume data for charts
 */
export interface WeeklyVolumeData {
  weekStart: number;
  weekLabel: string;
  totalVolume: number;
  totalSets: number;
  sessionCount: number;
}

/**
 * Muscle group distribution
 */
export interface MuscleDistribution {
  muscleGroup: string;
  volume: number;
  sets: number;
  percentage: number;
}

/** Helper: compute a start-date timestamp from a days count (0 = all time → 0). */
function getStartDate(days: number): number {
  return days > 0 ? Date.now() - days * 24 * 60 * 60 * 1000 : 0;
}

/** Number of weekly buckets for a range in days (0 = all time → one year of weeks) */
function weeksForRange(days: number): number {
  return days > 0 ? Math.max(Math.ceil(days / 7), 4) : 52;
}

async function getWeekStartDay(): Promise<number> {
  const setting = await db.settings.get('weekStartDay');
  return typeof setting?.value === 'number' ? setting.value : 0;
}

/**
 * Get weekly volume over time, in calendar weeks starting on the user's
 * week-start day. The last bucket is the current, still-running week.
 * @param days Number of days to look back (0 = all time, capped at shown weeks).
 */
export function useWeeklyVolume(days: number) {
  return useLiveQuery(async () => {
    const weekStartDay = await getWeekStartDay();
    const starts = recentWeekStarts(weeksForRange(days), weekStartDay);

    // Get all completed sessions in range
    const sessions = await db.sessions
      .where('startedAt')
      .aboveOrEqual(starts[0])
      .filter(isRealWorkout)
      .toArray();

    if (sessions.length === 0) return [];

    // Get all sets for these sessions
    const sessionIds = sessions.map((s) => s.id);
    const allSessionExercises = await db.sessionExercises
      .where('sessionId')
      .anyOf(sessionIds)
      .toArray();

    const sessionExerciseIds = allSessionExercises.map((se) => se.id);
    const allSets = await db.sets
      .where('sessionExerciseId')
      .anyOf(sessionExerciseIds)
      .toArray();

    const weekData = new Map<number, WeeklyVolumeData>(
      starts.map((weekStart) => [
        weekStart,
        { weekStart, weekLabel: weekLabel(weekStart), totalVolume: 0, totalSets: 0, sessionCount: 0 },
      ])
    );

    // Each session's week bucket (undefined when it falls outside the shown weeks)
    const sessionWeek = new Map<string, WeeklyVolumeData | undefined>();
    for (const session of sessions) {
      const data = weekData.get(startOfWeek(session.startedAt, weekStartDay));
      sessionWeek.set(session.id, data);
      if (data) data.sessionCount += 1;
    }

    const seToSession = new Map(allSessionExercises.map((se) => [se.id, se.sessionId]));
    const loads = await getBodyweightLoads(allSessionExercises);
    for (const set of allSets) {
      if (set.isWarmup) continue;
      const sessionId = seToSession.get(set.sessionExerciseId);
      const data = sessionId ? sessionWeek.get(sessionId) : undefined;
      if (!data) continue;
      data.totalVolume += getSetVolume(set, loads.get(set.sessionExerciseId) ?? 0);
      data.totalSets += 1;
    }

    return Array.from(weekData.values());
  }, [days]);
}

/**
 * Get workout frequency (sessions per calendar week, starting on the user's
 * week-start day). The last week is the current one.
 */
export function useWorkoutFrequency(days: number) {
  return useLiveQuery(async () => {
    const weekStartDay = await getWeekStartDay();
    const starts = recentWeekStarts(weeksForRange(days), weekStartDay);

    const sessions = await db.sessions
      .where('startedAt')
      .aboveOrEqual(starts[0])
      .filter(isRealWorkout)
      .toArray();

    const weekCounts = starts.map((weekStart) => ({ weekStart, weekLabel: weekLabel(weekStart), count: 0 }));
    const index = new Map(starts.map((weekStart, i) => [weekStart, i]));
    for (const session of sessions) {
      const i = index.get(startOfWeek(session.startedAt, weekStartDay));
      if (i != null) weekCounts[i].count += 1;
    }

    const totalSessions = sessions.length;
    const avgPerWeek = totalSessions / weekCounts.length;
    const currentWeekCount = weekCounts[weekCounts.length - 1]?.count ?? 0;

    return {
      weeks: weekCounts,
      totalSessions,
      avgPerWeek: Math.round(avgPerWeek * 10) / 10,
      currentWeekCount,
    };
  }, [days]);
}

/**
 * Get muscle group volume distribution.
 * @param days Number of days to look back (0 = all time).
 */
export function useMuscleDistribution(days: number) {
  return useLiveQuery(async () => {
    const startDate = getStartDate(days);

    // Get completed sessions
    let sessions;
    if (startDate > 0) {
      sessions = await db.sessions
        .where('startedAt')
        .above(startDate)
        .filter(isRealWorkout)
        .toArray();
    } else {
      sessions = await db.sessions
        .filter(isRealWorkout)
        .toArray();
    }

    if (sessions.length === 0) return [];

    const sessionIds = sessions.map((s) => s.id);
    const sessionExercises = await db.sessionExercises
      .where('sessionId')
      .anyOf(sessionIds)
      .toArray();

    // Get exercises
    const exerciseIds = [...new Set(sessionExercises.map((se) => se.exerciseId))];
    const exercises = await db.exercises.bulkGet(exerciseIds);
    const exerciseMap = new Map(exercises.filter(Boolean).map((e) => [e!.id, e!]));

    // Get sets
    const seIds = sessionExercises.map((se) => se.id);
    const sets = await db.sets
      .where('sessionExerciseId')
      .anyOf(seIds)
      .filter((s) => !s.isWarmup)
      .toArray();

    // Map sets to session exercises
    const seMap = new Map(sessionExercises.map((se) => [se.id, se]));
    const loads = await getBodyweightLoads(sessionExercises);

    // Accumulate by muscle group
    const muscleData = new Map<string, { volume: number; sets: number }>();

    for (const set of sets) {
      const se = seMap.get(set.sessionExerciseId);
      if (!se) continue;
      const exercise = exerciseMap.get(se.exerciseId);
      if (!exercise?.muscleGroups) continue;

      const volume = getSetVolume(set, loads.get(set.sessionExerciseId) ?? 0);

      for (const muscle of exercise.muscleGroups) {
        const existing = muscleData.get(muscle) ?? { volume: 0, sets: 0 };
        existing.volume += volume;
        existing.sets += 1;
        muscleData.set(muscle, existing);
      }
    }

    const totalVolume = Array.from(muscleData.values()).reduce((sum, d) => sum + d.volume, 0);

    const distribution: MuscleDistribution[] = Array.from(muscleData.entries())
      .map(([muscleGroup, data]) => ({
        muscleGroup,
        volume: data.volume,
        sets: data.sets,
        percentage: totalVolume > 0 ? Math.round((data.volume / totalVolume) * 100) : 0,
      }))
      .sort((a, b) => b.volume - a.volume);

    return distribution;
  }, [days]);
}

/**
 * Consistency: % of weeks (calendar weeks starting on weekStartDay) that were
 * "consistent", measured from max(period start, first real workout) — weeks
 * before the user ever trained don't count against them.
 *
 * - Active fixed routine with scheduled days: a week is consistent when the
 *   number of days with a real workout is >= the scheduled days in that week
 *   (only counting days inside the measured range, up to today; today only
 *   counts once it's done; sick days are excused). Weeks with nothing required
 *   are left out.
 * - Otherwise: >= 3 real workouts in the week (fewer if the first week is
 *   partial). The current in-progress week only counts once it's met.
 */
function computeConsistencyRate(
  allSessions: Session[],
  periodStart: number,
  today: number,
  weekStartDay: number,
  routine: Routine | undefined
): number {
  const real = allSessions.filter(isRealWorkout);
  if (real.length === 0) return 0;
  const firstReal = Math.min(...real.map((s) => s.startedAt));
  const effectiveStart = startOfLocalDay(Math.max(periodStart, firstReal));
  if (effectiveStart > today) return 0;

  const realDays = new Set(real.map((s) => startOfLocalDay(s.startedAt)));
  const sickDays = new Set(
    allSessions.filter((s) => s.status === 'sick').map((s) => startOfLocalDay(s.startedAt))
  );

  const scheduledWeekdays = new Set(
    routine?.type === 'fixed'
      ? routine.schedule.filter((d) => d.templateId).map((d) => d.dayIndex)
      : []
  );
  const useFixedRule = scheduledWeekdays.size > 0;
  const tomorrow = startOfNextLocalDay(today);

  // Align to the start of the week containing effectiveStart
  const first = new Date(effectiveStart);
  const offset = (first.getDay() - weekStartDay + 7) % 7;
  const weekCursor = new Date(first.getFullYear(), first.getMonth(), first.getDate() - offset);

  let totalWeeks = 0;
  let consistentWeeks = 0;

  while (weekCursor.getTime() <= today) {
    const weekStart = weekCursor.getTime();
    const weekEnd = new Date(weekCursor.getFullYear(), weekCursor.getMonth(), weekCursor.getDate() + 7).getTime();
    const rangeStart = Math.max(weekStart, effectiveStart);
    const rangeEnd = Math.min(weekEnd, tomorrow); // exclusive
    const isCurrentWeek = weekEnd > today;

    if (useFixedRule) {
      let required = 0;
      let hit = 0;
      const d = new Date(rangeStart);
      while (d.getTime() < rangeEnd) {
        const day = d.getTime();
        const done = realDays.has(day);
        if (done) hit++;
        if (scheduledWeekdays.has(d.getDay()) && !sickDays.has(day) && (day < today || done)) {
          required++;
        }
        d.setDate(d.getDate() + 1);
      }
      if (required > 0) {
        totalWeeks++;
        if (hit >= required) consistentWeeks++;
      }
    } else {
      const count = real.filter((s) => s.startedAt >= rangeStart && s.startedAt < rangeEnd).length;
      let daysAvailable = 0;
      const d = new Date(rangeStart);
      while (d.getTime() < weekEnd) {
        daysAvailable++;
        d.setDate(d.getDate() + 1);
      }
      const required = Math.min(3, daysAvailable);
      const met = count >= required;
      if (!isCurrentWeek || met) {
        totalWeeks++;
        if (met) consistentWeeks++;
      }
    }

    weekCursor.setDate(weekCursor.getDate() + 7);
  }

  return totalWeeks > 0 ? Math.round((consistentWeeks / totalWeeks) * 100) : 0;
}

/**
 * Get overall stats for a time period.
 * @param days Number of days to look back (0 = all time).
 */
export function useOverallStats(days: number) {
  const today = useToday();
  return useLiveQuery(async () => {
    const startDate = getStartDate(days);

    // One ordered read of all sessions serves the period stats, the streak and consistency
    const allSessions = await db.sessions.orderBy('startedAt').toArray();
    const sessions = allSessions.filter((s) => isRealWorkout(s) && s.startedAt > startDate);

    let prs;
    if (startDate > 0) {
      prs = await db.prs
        .where('achievedAt')
        .above(startDate)
        .toArray();
    } else {
      prs = await db.prs.toArray();
    }

    // Total volume
    const sessionIds = sessions.map((s) => s.id);
    const sessionExercises = await db.sessionExercises
      .where('sessionId')
      .anyOf(sessionIds)
      .toArray();
    const seIds = sessionExercises.map((se) => se.id);
    const sets = await db.sets
      .where('sessionExerciseId')
      .anyOf(seIds)
      .filter((s) => !s.isWarmup)
      .toArray();

    const loads = await getBodyweightLoads(sessionExercises);
    const totalVolume = sets.reduce((sum, s) => sum + getSetVolume(s, loads.get(s.sessionExerciseId) ?? 0), 0);
    const totalSets = sets.length;

    // Average session duration
    const durationsMs = sessions
      .map((s) => s.completedAt! - s.startedAt)
      .filter((d) => d > 0 && d < 12 * 60 * 60 * 1000); // cap at 12h to exclude outliers

    const avgDurationMin = durationsMs.length > 0
      ? Math.round(durationsMs.reduce((a, b) => a + b, 0) / durationsMs.length / 60000)
      : 0;

    // Streak (always computed from present, regardless of period) — shared logic
    // with useStreaks, measured in workouts.
    const { currentStreak } = await loadStreaks(today, allSessions);

    // Consistency
    const [{ routine }, weekStartSetting] = await Promise.all([
      getActiveRoutineForStreaks(),
      db.settings.get('weekStartDay'),
    ]);
    const weekStartDay = typeof weekStartSetting?.value === 'number' ? weekStartSetting.value : 0;
    const consistencyRate = computeConsistencyRate(
      allSessions,
      startDate > 0 ? startOfLocalDay(startDate) : 0,
      today,
      weekStartDay,
      routine
    );

    return {
      totalSessions: sessions.length,
      totalVolume: Math.round(totalVolume),
      totalSets,
      totalPRs: prs.length,
      currentStreak,
      avgDurationMin,
      consistencyRate,
    };
  }, [days, today]);
}

/**
 * Per-exercise breakdown for a set of muscle groups within a time period.
 * Returns exercises sorted by volume (descending), with volume, sets, and
 * percentage of the total for these muscles.
 */
export interface ExerciseBreakdownItem {
  exerciseId: string;
  exerciseName: string;
  volume: number;
  sets: number;
  percentage: number;
}

export function useMuscleExerciseBreakdown(
  days: number,
  muscleGroups: string[] | null
) {
  return useLiveQuery(
    async () => {
      if (!muscleGroups || muscleGroups.length === 0) return null;

      const startDate = getStartDate(days);

      let sessions;
      if (startDate > 0) {
        sessions = await db.sessions
          .where('startedAt')
          .above(startDate)
          .filter(isRealWorkout)
          .toArray();
      } else {
        sessions = await db.sessions
          .filter(isRealWorkout)
          .toArray();
      }

      if (sessions.length === 0) return [];

      const sessionIds = sessions.map((s) => s.id);
      const sessionExercises = await db.sessionExercises
        .where('sessionId')
        .anyOf(sessionIds)
        .toArray();

      // Get exercises
      const exerciseIds = [...new Set(sessionExercises.map((se) => se.exerciseId))];
      const exercises = await db.exercises.bulkGet(exerciseIds);
      const exerciseMap = new Map(exercises.filter(Boolean).map((e) => [e!.id, e!]));

      // Filter to only exercises that target any of the requested muscle groups
      const relevantExerciseIds = new Set<string>();
      for (const [id, ex] of exerciseMap) {
        if (ex.muscleGroups?.some((mg) => muscleGroups.includes(mg))) {
          relevantExerciseIds.add(id);
        }
      }

      // Get sets for relevant exercises
      const relevantSEs = sessionExercises.filter(
        (se) => relevantExerciseIds.has(se.exerciseId)
      );
      const seIds = relevantSEs.map((se) => se.id);
      const sets = await db.sets
        .where('sessionExerciseId')
        .anyOf(seIds)
        .filter((s) => !s.isWarmup)
        .toArray();

      const seMap = new Map(relevantSEs.map((se) => [se.id, se]));
      const loads = await getBodyweightLoads(relevantSEs);

      // Accumulate per exercise
      const exerciseData = new Map<string, { volume: number; sets: number }>();

      for (const set of sets) {
        const se = seMap.get(set.sessionExerciseId);
        if (!se) continue;
        const existing = exerciseData.get(se.exerciseId) ?? { volume: 0, sets: 0 };
        existing.volume += getSetVolume(set, loads.get(set.sessionExerciseId) ?? 0);
        existing.sets += 1;
        exerciseData.set(se.exerciseId, existing);
      }

      const totalVolume = Array.from(exerciseData.values()).reduce(
        (sum, d) => sum + d.volume,
        0
      );

      const result: ExerciseBreakdownItem[] = Array.from(exerciseData.entries())
        .map(([exerciseId, data]) => ({
          exerciseId,
          exerciseName: exerciseMap.get(exerciseId)?.name ?? 'Unknown',
          volume: Math.round(data.volume),
          sets: data.sets,
          percentage:
            totalVolume > 0
              ? Math.round((data.volume / totalVolume) * 100)
              : 0,
        }))
        .sort((a, b) => b.volume - a.volume);

      return result;
    },
    [days, muscleGroups?.join(',')]
  );
}
