import { db } from '../db';
import type { Exercise, SessionExercise } from '../types';

/** Equipment where the lifter's own body is the load (any entered weight is added on top) */
const BODYWEIGHT_EQUIPMENT = ['bodyweight', 'rings'];

export function isBodyweightExercise(exercise: Pick<Exercise, 'equipment'> | undefined | null): boolean {
  return !!exercise?.equipment && BODYWEIGHT_EQUIPMENT.includes(exercise.equipment);
}

/** Kilograms to add to every set of this exercise when working out volume */
export function bodyweightLoad(exercise: Pick<Exercise, 'equipment'> | undefined | null, bodyweight: number): number {
  return isBodyweightExercise(exercise) && bodyweight > 0 ? bodyweight : 0;
}

/** The bodyweight entered in Settings (0 when not set) */
export async function getBodyweightSetting(): Promise<number> {
  const value = (await db.settings.get('bodyweight'))?.value;
  return typeof value === 'number' && value > 0 ? value : 0;
}

/**
 * Bodyweight load per session exercise id, for passing to getSetVolume.
 * Only bodyweight exercises get an entry. Uses today's bodyweight for all of
 * history: the app keeps one value, not a log of it.
 */
export async function getBodyweightLoads(
  sessionExercises: Pick<SessionExercise, 'id' | 'exerciseId'>[]
): Promise<Map<string, number>> {
  const loads = new Map<string, number>();
  const bodyweight = await getBodyweightSetting();
  if (bodyweight === 0 || sessionExercises.length === 0) return loads;

  const exerciseIds = [...new Set(sessionExercises.map((se) => se.exerciseId))];
  const exercises = await db.exercises.bulkGet(exerciseIds);
  const bodyweightIds = new Set(exercises.filter(isBodyweightExercise).map((e) => e!.id));
  for (const se of sessionExercises) {
    if (bodyweightIds.has(se.exerciseId)) loads.set(se.id, bodyweight);
  }
  return loads;
}
