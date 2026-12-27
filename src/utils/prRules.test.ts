import { describe, expect, it } from 'vitest';
import type { Set } from '../types';
import { findBestCandidates, isPREligibleSet, replayExercisePRs } from './prRules';

let n = 0;
function set(weight: number | undefined, reps: number | undefined, extra: Partial<Set> = {}): Set {
  n++;
  return {
    id: `s${n}`,
    sessionExerciseId: 'se',
    order: n,
    weight,
    reps,
    isWarmup: false,
    intensityTechnique: 'standard',
    createdAt: n,
    ...extra,
  };
}

const NONE = { weight: 0, reps: 0, e1rm: 0 };

describe('isPREligibleSet', () => {
  it('needs a working set with reps; weight is optional', () => {
    expect(isPREligibleSet(set(100, 5))).toBe(true);
    expect(isPREligibleSet(set(100, 5, { isWarmup: true }))).toBe(false);
    expect(isPREligibleSet(set(undefined, 5))).toBe(true);
    expect(isPREligibleSet(set(100, undefined))).toBe(false);
  });

  it('only counts techniques with comparable numbers', () => {
    expect(isPREligibleSet(set(100, 5, { intensityTechnique: 'failure' }))).toBe(true);
    expect(isPREligibleSet(set(100, 5, { intensityTechnique: 'forcedreps' }))).toBe(true);
    expect(isPREligibleSet(set(100, 5, { intensityTechnique: 'dropset' }))).toBe(false);
    expect(isPREligibleSet(set(100, 5, { intensityTechnique: 'myoreps' }))).toBe(false);
    expect(isPREligibleSet(set(100, 5, { intensityTechnique: 'partials' }))).toBe(false);
  });
});

describe('findBestCandidates', () => {
  it('gives a first-ever set a weight and e1RM record but no reps record', () => {
    const s = set(100, 5);
    const { best } = findBestCandidates([s], NONE, []);
    expect(best.weight).toEqual({ value: 100, setId: s.id });
    expect(best.e1rm?.setId).toBe(s.id);
    expect(best.e1rm?.value).toBeCloseTo(100 * (1 + 5 / 30));
    expect(best.reps).toBeUndefined();
  });

  it('flags only the single best set when several beat the record', () => {
    const a = set(105, 5);
    const b = set(110, 3);
    const { best } = findBestCandidates([a, b], { weight: 100, reps: 0, e1rm: 0 }, [{ weight: 100, reps: 5 }]);
    expect(best.weight).toEqual({ value: 110, setId: b.id });
  });

  it('credits the set with more reps when two sets tie on a new top weight', () => {
    const a = set(110, 3);
    const b = set(110, 5);
    const { best } = findBestCandidates([a, b], { weight: 100, reps: 0, e1rm: 0 }, []);
    expect(best.weight?.setId).toBe(b.id);
  });

  it('counts a reps record only at the top weight', () => {
    const history = [{ weight: 100, reps: 5 }, { weight: 80, reps: 12 }];
    const max = { weight: 100, reps: 0, e1rm: 200 };
    const lighter = set(80, 15);
    expect(findBestCandidates([lighter], max, history).best.reps).toBeUndefined();

    const atTop = set(100, 6);
    const result = findBestCandidates([atTop], max, history);
    expect(result.best.reps).toEqual({ value: 6, setId: atTop.id });
    expect(result.previousRepsAtTop).toBe(5);
  });

  it('skips e1RM above 10 reps', () => {
    const { best } = findBestCandidates([set(60, 15)], NONE, []);
    expect(best.weight?.value).toBe(60);
    expect(best.e1rm).toBeUndefined();
  });

  it('ignores warmups and sets that do not beat anything', () => {
    const { best } = findBestCandidates(
      [set(150, 5, { isWarmup: true }), set(90, 5)],
      { weight: 100, reps: 0, e1rm: 150 },
      [{ weight: 100, reps: 5 }]
    );
    expect(best).toEqual({});
  });
});

describe('bodyweight sets (no weight entered)', () => {
  it('earn a reps record when they beat the previous best reps', () => {
    const a = set(undefined, 10);
    const b = set(undefined, 12);
    const { best, previousRepsAtTop } = findBestCandidates([a, b], NONE, [{ weight: 0, reps: 9 }]);
    expect(best.reps).toEqual({ value: 12, setId: b.id });
    expect(previousRepsAtTop).toBe(9);
  });

  it('never earn a weight or e1RM record', () => {
    const { best } = findBestCandidates([set(undefined, 8)], NONE, [{ weight: 0, reps: 5 }]);
    expect(best.weight).toBeUndefined();
    expect(best.e1rm).toBeUndefined();
  });

  it('earn nothing the first time, with no earlier reps to beat', () => {
    const { best } = findBestCandidates([set(undefined, 8)], NONE, []);
    expect(best).toEqual({});
  });

  it('do not earn a reps record once the exercise has been done with added weight', () => {
    const { best } = findBestCandidates(
      [set(undefined, 20)],
      { weight: 10, reps: 0, e1rm: 12 },
      [{ weight: 10, reps: 5 }, { weight: 0, reps: 12 }]
    );
    expect(best.reps).toBeUndefined();
  });

  it('build a reps record history across workouts', () => {
    const prs = replayExercisePRs('pullup', [
      { achievedAt: 1, sets: [set(undefined, 8)] },
      { achievedAt: 2, sets: [set(undefined, 10)] },
      { achievedAt: 3, sets: [set(undefined, 9)] },
      { achievedAt: 4, sets: [set(undefined, 11)] },
    ]);
    expect(prs.map((p) => [p.type, p.value, p.previousValue, p.achievedAt])).toEqual([
      ['reps', 10, 8, 2],
      ['reps', 11, 10, 4],
    ]);
  });
});

describe('replayExercisePRs', () => {
  it('builds the record history in order, each workout judged against the ones before', () => {
    const first = set(100, 5);
    const second = set(100, 6);
    const third = set(105, 5);
    const prs = replayExercisePRs('ex', [
      { achievedAt: 1000, sets: [first] },
      { achievedAt: 2000, sets: [second] },
      { achievedAt: 3000, sets: [third] },
    ]);

    const summary = prs.map((p) => `${p.achievedAt}:${p.type}:${p.setId}`);
    expect(summary).toEqual([
      `1000:weight:${first.id}`,
      `1000:e1rm:${first.id}`,
      `2000:reps:${second.id}`,
      `2000:e1rm:${second.id}`,
      `3000:weight:${third.id}`,
      `3000:e1rm:${third.id}`,
    ]);
    expect(prs.find((p) => p.achievedAt === 3000 && p.type === 'weight')?.previousValue).toBe(100);
    expect(prs.find((p) => p.achievedAt === 2000 && p.type === 'reps')?.previousValue).toBe(5);
    expect(prs[0].previousValue).toBeUndefined();
  });

  it('drops a record once the set behind it is edited down', () => {
    // The second workout used to be 110kg and held the weight record; it now reads 90kg
    const prs = replayExercisePRs('ex', [
      { achievedAt: 1000, sets: [set(100, 5)] },
      { achievedAt: 2000, sets: [set(90, 5)] },
    ]);
    expect(prs.filter((p) => p.achievedAt === 2000)).toEqual([]);
    expect(Math.max(...prs.filter((p) => p.type === 'weight').map((p) => p.value))).toBe(100);
  });

  it('gives a record to a set that is edited up', () => {
    const raised = set(120, 5);
    const prs = replayExercisePRs('ex', [
      { achievedAt: 1000, sets: [set(100, 5)] },
      { achievedAt: 2000, sets: [raised] },
    ]);
    expect(prs.some((p) => p.type === 'weight' && p.setId === raised.id && p.value === 120)).toBe(true);
  });

  it('returns nothing for an exercise with no eligible sets', () => {
    expect(replayExercisePRs('ex', [{ achievedAt: 1, sets: [set(undefined, 10)] }])).toEqual([]);
  });
});
