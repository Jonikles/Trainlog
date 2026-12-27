import { describe, expect, it } from 'vitest';
import type { Set } from '../types';
import { bodyweightLoad, isBodyweightExercise } from './bodyweight';
import { getSetVolume } from './volume';

function set(extra: Partial<Set>): Set {
  return {
    id: 's',
    sessionExerciseId: 'se',
    order: 0,
    isWarmup: false,
    intensityTechnique: 'standard',
    createdAt: 0,
    ...extra,
  };
}

describe('isBodyweightExercise', () => {
  it('is true for bodyweight and rings equipment only', () => {
    expect(isBodyweightExercise({ equipment: 'bodyweight' })).toBe(true);
    expect(isBodyweightExercise({ equipment: 'rings' })).toBe(true);
    expect(isBodyweightExercise({ equipment: 'barbell' })).toBe(false);
    expect(isBodyweightExercise({ equipment: undefined })).toBe(false);
    expect(isBodyweightExercise(undefined)).toBe(false);
  });
});

describe('bodyweightLoad', () => {
  it('is the bodyweight for a bodyweight exercise and 0 otherwise', () => {
    expect(bodyweightLoad({ equipment: 'bodyweight' }, 80)).toBe(80);
    expect(bodyweightLoad({ equipment: 'barbell' }, 80)).toBe(0);
  });

  it('is 0 when no bodyweight is set', () => {
    expect(bodyweightLoad({ equipment: 'bodyweight' }, 0)).toBe(0);
  });
});

describe('getSetVolume with a bodyweight load', () => {
  it('counts a set with no weight as bodyweight × reps', () => {
    expect(getSetVolume(set({ reps: 10 }), 80)).toBe(800);
  });

  it('adds entered weight on top of bodyweight', () => {
    expect(getSetVolume(set({ weight: 20, reps: 5 }), 80)).toBe(500);
  });

  it('is unchanged without a load', () => {
    expect(getSetVolume(set({ weight: 100, reps: 5 }))).toBe(500);
    expect(getSetVolume(set({ reps: 10 }))).toBe(0);
  });

  it('adds bodyweight to every drop of a drop set', () => {
    const s = set({
      weight: 20,
      reps: 5,
      intensityTechnique: 'dropset',
      techniqueData: { drops: [{ weight: 20, reps: 5 }, { weight: 10, reps: 5 }, { weight: 0, reps: 5 }] },
    });
    expect(getSetVolume(s)).toBe(150);
    expect(getSetVolume(s, 80)).toBe(1350);
  });
});
