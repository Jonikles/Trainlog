import { describe, expect, it } from 'vitest';
import { MUSCLE_REGIONS, muscleTiers } from './muscleMap';
import { BACK_SHAPES, FRONT_SHAPES } from './bodyMapShapes';
import type { MuscleGroup } from '../../types/exercise';

const ALL: MuscleGroup[] = [
  'calves', 'quads', 'hamstrings', 'glutes', 'adductors', 'abductors', 'lower-abs', 'upper-abs',
  'obliques', 'lower-chest', 'mid-chest', 'upper-chest', 'forearms', 'triceps', 'biceps',
  'brachioradialis', 'front-delts', 'side-delts', 'rear-delts', 'traps', 'rhomboids', 'lats-upper',
  'lats-lower', 'erector-spinae', 'neck',
];

describe('body map coverage', () => {
  it('draws every muscle group on the front or back', () => {
    const drawn = new Set([...FRONT_SHAPES, ...BACK_SHAPES].map((s) => s.muscle));
    expect(ALL.filter((m) => !drawn.has(m))).toEqual([]);
  });

  it('lists every muscle group exactly once', () => {
    expect(MUSCLE_REGIONS.flatMap((r) => r.muscles).sort()).toEqual([...ALL].sort());
  });
});

describe('muscleTiers', () => {
  it('ranks by sets and skips untrained muscles', () => {
    const tiers = muscleTiers([
      { muscleGroup: 'quads', sets: 20 },
      { muscleGroup: 'calves', sets: 3 },
      { muscleGroup: 'neck', sets: 0 },
    ]);
    expect(tiers.get('quads')).toBe(5);
    expect(tiers.get('calves')).toBe(1);
    expect(tiers.has('neck')).toBe(false);
  });
});
