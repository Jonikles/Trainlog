import type { PR, Set } from '../types';
import { calculateE1RM, isE1RMValid } from './e1rm';
import { getPrimaryWeightAndReps, isE1RMEligible } from './volume';

// The rules for weight / reps / e1RM personal records, with no database access,
// so they can be unit-tested and replayed over history.

/** The single best candidate value per PR type, and which set achieved it */
export type BestCandidates = Partial<Record<'weight' | 'reps' | 'e1rm', { value: number; setId: string }>>;

export type MaxByType = Record<'weight' | 'reps' | 'e1rm', number>;

/** Weight/reps of a previously completed, PR-eligible set of the same exercise */
export interface HistoricalSet {
  weight: number;
  reps: number;
}

const PR_ELIGIBLE_TECHNIQUES = ['standard', 'failure', 'forcedreps'];

/**
 * Whether a set can produce a weight/reps/e1RM PR: a working set (not warmup)
 * with reps, using a technique whose numbers are comparable. Weight is optional:
 * a bodyweight set counts as weight 0, so it can earn a reps record (never a
 * weight or e1RM one) as long as the exercise has not been done with added weight.
 * Shared by the save path, the live preview and the historical comparison.
 */
export function isPREligibleSet(set: Set): boolean {
  return (
    !set.isWarmup &&
    !!set.reps &&
    PR_ELIGIBLE_TECHNIQUES.includes(set.intensityTechnique ?? 'standard')
  );
}

/**
 * Find, across a set of exercise sets, the single best candidate per PR type
 * that beats the existing records. Shared by the save and preview paths so
 * eligibility and "best set wins" logic can't drift between them.
 *
 * A reps PR means more reps than ever before AT YOUR TOP WEIGHT (the higher of
 * the historical weight PR and any set in this batch), compared against the
 * most reps previously achieved at that weight or heavier. More reps at a
 * lighter weight isn't a meaningful record, and the first time at a brand-new
 * top weight is already a weight PR, so it doesn't also count as a reps PR.
 */
export function findBestCandidates(
  allSets: Set[],
  maxByType: MaxByType,
  history: HistoricalSet[]
): { best: BestCandidates; previousRepsAtTop: number } {
  const best: BestCandidates = {};
  const sets = allSets.filter(isPREligibleSet);

  let topWeight = maxByType.weight;
  for (const set of sets) {
    const { weight } = getPrimaryWeightAndReps(set);
    if (weight > topWeight) topWeight = weight;
  }

  let previousRepsAtTop = 0;
  for (const h of history) {
    if (h.weight >= topWeight && h.reps > previousRepsAtTop) previousRepsAtTop = h.reps;
  }

  for (const set of sets) {
    const { weight, reps } = getPrimaryWeightAndReps(set);
    if (reps <= 0) continue;

    if (
      weight > maxByType.weight &&
      (!best.weight ||
        weight > best.weight.value ||
        // same weight: credit the set with more reps
        (weight === best.weight.value && reps > getRepsOf(sets, best.weight.setId)))
    ) {
      best.weight = { value: weight, setId: set.id };
    }

    if (
      weight >= topWeight &&
      previousRepsAtTop > 0 &&
      reps > previousRepsAtTop &&
      (!best.reps || reps > best.reps.value)
    ) {
      best.reps = { value: reps, setId: set.id };
    }

    if (isE1RMValid(reps) && isE1RMEligible(set.intensityTechnique)) {
      const e1rm = calculateE1RM(weight, reps);
      if (e1rm > maxByType.e1rm && (!best.e1rm || e1rm > best.e1rm.value)) {
        best.e1rm = { value: e1rm, setId: set.id };
      }
    }
  }

  return { best, previousRepsAtTop };
}

function getRepsOf(sets: Set[], setId: string): number {
  const s = sets.find((x) => x.id === setId);
  return s ? getPrimaryWeightAndReps(s).reps : 0;
}

export const SET_PR_TYPES = ['weight', 'reps', 'e1rm'] as const;

/** One exercise's sets from one completed workout, and when that workout was completed */
export interface PRReplayBatch {
  achievedAt: number;
  sets: Set[];
}

/**
 * Recompute an exercise's weight / reps / e1RM records from its set history.
 * `batches` must be in chronological order. Each batch is judged against
 * everything before it, exactly as it would have been when that workout was
 * completed, so the result is what the records would be had the sets always
 * had their current values.
 */
export function replayExercisePRs(exerciseId: string, batches: PRReplayBatch[]): PR[] {
  const maxByType: MaxByType = { weight: 0, reps: 0, e1rm: 0 };
  const history: HistoricalSet[] = [];
  const prs: PR[] = [];

  for (const batch of batches) {
    const { best, previousRepsAtTop } = findBestCandidates(batch.sets, maxByType, history);

    for (const type of SET_PR_TYPES) {
      const candidate = best[type];
      if (!candidate) continue;
      const previous = type === 'reps' ? previousRepsAtTop : maxByType[type];
      prs.push({
        id: crypto.randomUUID(),
        exerciseId,
        setId: candidate.setId,
        type,
        value: candidate.value,
        previousValue: previous > 0 ? previous : undefined,
        achievedAt: batch.achievedAt,
        createdAt: batch.achievedAt,
      });
    }

    // Raise the running records only after the whole batch is judged, so sets in
    // one workout don't compete against records that same workout just set.
    for (const type of SET_PR_TYPES) {
      const candidate = best[type];
      if (candidate && candidate.value > maxByType[type]) maxByType[type] = candidate.value;
    }
    for (const set of batch.sets) {
      if (isPREligibleSet(set)) history.push(getPrimaryWeightAndReps(set));
    }
  }

  return prs;
}
