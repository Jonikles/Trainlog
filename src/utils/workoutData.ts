import { db } from '../db';
import type { Session, SessionExercise, Set as WorkoutSet } from '../types';
import { getBodyweightLoads } from './bodyweight';
import { isRealWorkout } from './session';

/**
 * The sessions -> exercises -> sets reads that every statistic starts from,
 * kept in one place so a rule such as "warmups don't count" or "bodyweight
 * adds load" cannot be applied in one chart and forgotten in another.
 */

/**
 * Completed real workouts (not skipped or sick days) that started after
 * `since`; 0 means all time. `inclusive` also keeps one that started exactly
 * at `since`, for ranges that begin on a week boundary.
 */
export async function loadRealWorkouts(since: number, inclusive = false): Promise<Session[]> {
  if (since <= 0) return db.sessions.filter(isRealWorkout).toArray();
  const range = db.sessions.where('startedAt');
  return (inclusive ? range.aboveOrEqual(since) : range.above(since)).filter(isRealWorkout).toArray();
}

/** Every exercise entry of the given sessions */
export async function loadSessionExercises(sessions: Pick<Session, 'id'>[]): Promise<SessionExercise[]> {
  return db.sessionExercises
    .where('sessionId')
    .anyOf(sessions.map((s) => s.id))
    .toArray();
}

/**
 * The working (non-warmup) sets of the given exercise entries, plus the
 * bodyweight load to add per entry when working out volume (see getSetVolume).
 */
export async function loadWorkingSets(
  sessionExercises: Pick<SessionExercise, 'id' | 'exerciseId'>[]
): Promise<{ sets: WorkoutSet[]; loads: Map<string, number> }> {
  const sets = await db.sets
    .where('sessionExerciseId')
    .anyOf(sessionExercises.map((se) => se.id))
    .filter((s) => !s.isWarmup)
    .toArray();
  return { sets, loads: await getBodyweightLoads(sessionExercises) };
}
