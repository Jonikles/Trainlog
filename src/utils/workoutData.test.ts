import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../db';
import type { Exercise, Session, SessionExercise, Set } from '../types';
import { loadRealWorkouts, loadSessionExercises, loadWorkingSets } from './workoutData';

const session = (id: string, startedAt: number, extra: Partial<Session> = {}): Session => ({
  id,
  startedAt,
  completedAt: startedAt + 1,
  createdAt: startedAt,
  updatedAt: startedAt,
  ...extra,
});
const entry = (id: string, sessionId: string, exerciseId: string): SessionExercise => ({
  id,
  sessionId,
  exerciseId,
  order: 1,
  createdAt: 1,
});
const set = (id: string, sessionExerciseId: string, isWarmup = false): Set => ({
  id,
  sessionExerciseId,
  order: 1,
  weight: 50,
  reps: 5,
  isWarmup,
  intensityTechnique: 'standard',
  createdAt: 1,
});
const exercise = (id: string, equipment: string) =>
  ({ id, name: id, equipment, muscleGroups: [], isPreset: false, createdAt: 1, updatedAt: 1 }) as unknown as Exercise;

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await db.sessions.bulkAdd([
    session('old', 100),
    session('edge', 200),
    session('new', 300),
    session('skipped', 310, { status: 'skipped' }),
    session('sick', 320, { status: 'sick' }),
    session('running', 330, { completedAt: undefined }),
  ]);
  await db.exercises.bulkAdd([exercise('bench', 'barbell'), exercise('pullup', 'bodyweight')]);
  await db.sessionExercises.bulkAdd([
    entry('e1', 'new', 'bench'),
    entry('e2', 'new', 'pullup'),
    entry('e3', 'old', 'bench'),
  ]);
  await db.sets.bulkAdd([set('a', 'e1', true), set('b', 'e1'), set('c', 'e2'), set('d', 'e3')]);
});

const ids = (rows: { id: string }[]) => rows.map((r) => r.id).sort();

describe('loadRealWorkouts', () => {
  it('returns every finished workout for all time, leaving out skipped, sick and unfinished ones', async () => {
    expect(ids(await loadRealWorkouts(0))).toEqual(['edge', 'new', 'old']);
  });

  it('leaves out a workout that started exactly at the start unless asked to include it', async () => {
    expect(ids(await loadRealWorkouts(200))).toEqual(['new']);
    expect(ids(await loadRealWorkouts(200, true))).toEqual(['edge', 'new']);
  });
});

describe('loadSessionExercises', () => {
  it('returns only the entries of the given sessions', async () => {
    expect(ids(await loadSessionExercises([{ id: 'new' }]))).toEqual(['e1', 'e2']);
    expect(await loadSessionExercises([])).toEqual([]);
  });
});

describe('loadWorkingSets', () => {
  it('drops warmups and sets of other entries', async () => {
    const { sets } = await loadWorkingSets(await loadSessionExercises([{ id: 'new' }]));
    expect(ids(sets)).toEqual(['b', 'c']);
  });

  it('gives a bodyweight load only to bodyweight exercises, and only once a bodyweight is set', async () => {
    const entries = await loadSessionExercises([{ id: 'new' }]);
    expect((await loadWorkingSets(entries)).loads.size).toBe(0);

    await db.settings.put({ key: 'bodyweight', value: 80, updatedAt: 1 });
    const { loads } = await loadWorkingSets(entries);
    expect([...loads]).toEqual([['e2', 80]]);
  });
});
