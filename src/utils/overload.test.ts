import { describe, expect, it } from 'vitest';
import { calculateOverloadSuggestion } from './overload';
import type { Set } from '../types';

let n = 0;
function set(weight: number | undefined, reps: number | undefined, extra: Partial<Set> = {}): Set {
  return {
    id: `set${n++}`,
    sessionExerciseId: 'se',
    order: n,
    weight,
    reps,
    isWarmup: false,
    intensityTechnique: 'standard',
    createdAt: 0,
    ...extra,
  };
}

// These tests record what the code does today. The ones marked CURRENT BEHAVIOUR
// describe rules that are open questions, not rules known to be right.

describe('calculateOverloadSuggestion', () => {
  it('has nothing to say without previous sets', () => {
    expect(calculateOverloadSuggestion([], '8-12', undefined).type).toBe('no_data');
  });

  it('suggests more weight when every set reached the target', () => {
    const s = calculateOverloadSuggestion([set(100, 8), set(100, 8), set(100, 8)], '8', undefined);
    expect(s.type).toBe('increase_weight');
    expect(s.suggestedWeight).toBe(102.5);
  });

  it('uses the weight increment it is given', () => {
    const s = calculateOverloadSuggestion([set(100, 8)], '8', undefined, 5);
    expect(s.suggestedWeight).toBe(105);
  });

  it('CURRENT BEHAVIOUR: suggests more weight once every set reaches the bottom of a range', () => {
    const s = calculateOverloadSuggestion([set(100, 8), set(100, 8), set(100, 8)], '8-12', undefined);
    expect(s.type).toBe('increase_weight');
  });

  it('says to stay when only some sets reached the target', () => {
    const s = calculateOverloadSuggestion([set(100, 8), set(100, 7), set(100, 6)], '8', undefined);
    expect(s.type).toBe('same_weight');
    expect(s.setsHit).toBe(1);
    expect(s.totalSets).toBe(3);
  });

  it('CURRENT BEHAVIOUR: counts a lighter back-off set as a miss even when it reached the reps', () => {
    const s = calculateOverloadSuggestion([set(100, 8), set(90, 10), set(90, 10)], '8', undefined);
    expect(s.type).toBe('same_weight');
    expect(s.setsHit).toBe(1);
  });

  it('CURRENT BEHAVIOUR: suggests a deload after one session where no set reached the target', () => {
    const s = calculateOverloadSuggestion([set(100, 6), set(100, 5)], '8', undefined);
    expect(s.type).toBe('deload');
  });

  it('ignores warm-up sets', () => {
    const s = calculateOverloadSuggestion([set(40, 3, { isWarmup: true }), set(100, 8)], '8', undefined);
    expect(s.type).toBe('increase_weight');
    expect(s.totalSets).toBe(1);
  });

  it('suggests more reps for a reps-only exercise', () => {
    const s = calculateOverloadSuggestion([set(undefined, 10), set(undefined, 10)], '10', undefined, 2.5, ['reps']);
    expect(s.type).toBe('increase_reps');
  });
});
