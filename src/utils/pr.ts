import { db } from '../db';
import type { PR, PRType, Set } from '../types';
import { getPrimaryWeightAndReps } from './volume';
import {
  findBestCandidates,
  isPREligibleSet,
  replayExercisePRs,
  SET_PR_TYPES,
  type HistoricalSet,
  type MaxByType,
  type PRReplayBatch,
} from './prRules';
import { isRealWorkout } from './session';

async function getMaxByType(exerciseId: string): Promise<MaxByType> {
  const existingPRs = await db.prs.where('exerciseId').equals(exerciseId).toArray();
  return {
    weight: Math.max(0, ...existingPRs.filter((pr) => pr.type === 'weight').map((pr) => pr.value)),
    reps: Math.max(0, ...existingPRs.filter((pr) => pr.type === 'reps').map((pr) => pr.value)),
    e1rm: Math.max(0, ...existingPRs.filter((pr) => pr.type === 'e1rm').map((pr) => pr.value)),
  };
}

/**
 * PR-eligible sets of this exercise from previously completed real workouts.
 * `excludeSetIds` drops the sets currently being evaluated (in case their
 * session is already marked complete).
 */
async function getHistoricalSets(
  exerciseId: string,
  excludeSetIds: ReadonlySet<string>
): Promise<HistoricalSet[]> {
  const sessionExercises = await db.sessionExercises.where('exerciseId').equals(exerciseId).toArray();
  if (sessionExercises.length === 0) return [];

  const sessionIds = [...new Set(sessionExercises.map((se) => se.sessionId))];
  const sessions = await db.sessions.bulkGet(sessionIds);
  const completed = new Set(
    sessions.filter((s) => s != null && isRealWorkout(s)).map((s) => s!.id)
  );
  const seIds = sessionExercises.filter((se) => completed.has(se.sessionId)).map((se) => se.id);
  if (seIds.length === 0) return [];

  const sets = await db.sets.where('sessionExerciseId').anyOf(seIds).toArray();
  return sets
    .filter((s) => !excludeSetIds.has(s.id) && isPREligibleSet(s))
    .map((s) => getPrimaryWeightAndReps(s));
}

async function evaluate(sets: Set[], exerciseId: string) {
  // Existing records, fetched once so later sets in this session don't compare
  // against records this same session already broke.
  const [maxByType, history] = await Promise.all([
    getMaxByType(exerciseId),
    getHistoricalSets(exerciseId, new globalThis.Set(sets.map((s) => s.id))),
  ]);
  const { best, previousRepsAtTop } = findBestCandidates(sets, maxByType, history);
  const previousFor = (type: 'weight' | 'reps' | 'e1rm') => {
    const v = type === 'reps' ? previousRepsAtTop : maxByType[type];
    return v > 0 ? v : undefined;
  };
  return { best, previousFor };
}

/**
 * Detect and save PRs across every set of an exercise within a single session.
 * Ineligible sets (warmups, missing weight/reps, non-comparable techniques) are
 * ignored, so callers can pass all of the exercise's sets.
 *
 * A record is per exercise, not per set: if multiple sets in the same session each
 * beat the previous record, only the single best (highest) set produces one PR row
 * per type — not one row per qualifying set.
 */
export async function detectAndSaveExercisePRs(
  sets: Set[],
  exerciseId: string
): Promise<PR[]> {
  const { best, previousFor } = await evaluate(sets, exerciseId);

  const now = Date.now();
  const savedPRs: PR[] = [];

  for (const type of ['weight', 'reps', 'e1rm'] as const) {
    const candidate = best[type];
    if (!candidate) continue;

    const pr: PR = {
      id: crypto.randomUUID(),
      exerciseId,
      setId: candidate.setId,
      type,
      value: candidate.value,
      previousValue: previousFor(type),
      achievedAt: now,
      createdAt: now,
    };
    savedPRs.push(pr);
  }

  if (savedPRs.length > 0) await db.prs.bulkAdd(savedPRs);
  return savedPRs;
}

/**
 * Detect PRs across every set of an exercise currently being logged in an active
 * session, WITHOUT saving to DB. Used to show live PR badges during a workout.
 *
 * Uses exactly the same eligibility and comparison as detectAndSaveExercisePRs:
 * if several sets each beat the previous record, only the single best set is
 * flagged — not every qualifying set.
 */
export async function previewExercisePRs(
  sets: Set[],
  exerciseId: string
): Promise<Map<string, PR[]>> {
  const { best, previousFor } = await evaluate(sets, exerciseId);

  const now = Date.now();
  const bySet = new Map<string, PR[]>();

  for (const type of ['weight', 'reps', 'e1rm'] as const) {
    const candidate = best[type];
    if (!candidate) continue;

    const pr: PR = {
      id: `preview-${candidate.setId}-${type}`,
      exerciseId,
      setId: candidate.setId,
      type,
      value: candidate.value,
      previousValue: previousFor(type),
      achievedAt: now,
      createdAt: now,
    };

    const list = bySet.get(candidate.setId) ?? [];
    list.push(pr);
    bySet.set(candidate.setId, list);
  }

  return bySet;
}

/**
 * Rebuild an exercise's weight / reps / e1RM records from its set history.
 *
 * Records are normally written once, when a workout is completed. Editing a
 * past workout changes the sets underneath them, so after such an edit the
 * records are recomputed from scratch. "Level Up" records are left alone.
 */
export async function rebuildExercisePRs(exerciseId: string): Promise<void> {
  await db.transaction('rw', [db.sessions, db.sessionExercises, db.sets, db.prs], async () => {
    const sessionExercises = await db.sessionExercises.where('exerciseId').equals(exerciseId).toArray();
    const sessions = await db.sessions.bulkGet([...new Set(sessionExercises.map((se) => se.sessionId))]);
    const sessionById = new Map(
      sessions.filter((s) => s != null && isRealWorkout(s)).map((s) => [s!.id, s!])
    );

    const completed = sessionExercises
      .filter((se) => sessionById.has(se.sessionId))
      .sort((a, b) => {
        const sa = sessionById.get(a.sessionId)!;
        const sb = sessionById.get(b.sessionId)!;
        return sa.startedAt - sb.startedAt || a.order - b.order;
      });

    const sets = completed.length > 0
      ? await db.sets.where('sessionExerciseId').anyOf(completed.map((se) => se.id)).toArray()
      : [];
    const setsBySessionExercise = new Map<string, Set[]>();
    for (const set of sets) {
      const list = setsBySessionExercise.get(set.sessionExerciseId) ?? [];
      list.push(set);
      setsBySessionExercise.set(set.sessionExerciseId, list);
    }

    const batches: PRReplayBatch[] = completed.map((se) => {
      const session = sessionById.get(se.sessionId)!;
      return {
        achievedAt: session.completedAt ?? session.startedAt,
        sets: (setsBySessionExercise.get(se.id) ?? []).sort((a, b) => a.order - b.order),
      };
    });

    const setPRTypes: readonly string[] = SET_PR_TYPES;
    await db.prs
      .where('exerciseId')
      .equals(exerciseId)
      .filter((pr) => setPRTypes.includes(pr.type))
      .delete();
    const rebuilt = replayExercisePRs(exerciseId, batches);
    if (rebuilt.length > 0) await db.prs.bulkAdd(rebuilt);
  });
}

/**
 * Format PR type for display
 */
export function formatPRType(type: PRType): string {
  switch (type) {
    case 'weight':
      return 'Weight';
    case 'reps':
      return 'Reps';
    case 'e1rm':
      return 'e1RM';
    case 'progression':
      return 'Level Up';
    default:
      return type;
  }
}

/**
 * Format PR value for display
 */
export function formatPRValue(type: PRType, value: number): string {
  switch (type) {
    case 'weight':
      return `${value}kg`;
    case 'reps':
      return `${value} reps`;
    case 'e1rm':
      return `${value.toFixed(1)}kg`;
    case 'progression':
      return `Lv.${value}`;
    default:
      return String(value);
  }
}
