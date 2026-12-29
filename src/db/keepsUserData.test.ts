import 'fake-indexeddb/auto';
import { beforeAll, describe, expect, it } from 'vitest';
import { db } from './index';
import { initializeDatabase, migrateImportedData } from './migrations';
import type { Exercise, Routine, Session, SessionExercise, Set, Template } from '../types';

/**
 * Guard against an app update wiping the user's own data. Startup code
 * (migrations and exercise-library upkeep) runs on every update; it may add
 * things but must never remove or rewrite the user's routines, templates,
 * custom exercises or workouts. If this test fails, the change would lose
 * someone's data on their next update.
 */

const DAY = 24 * 60 * 60 * 1000;
const longAgo = Date.now() - 400 * DAY;

const myExercise = {
  id: 'my-exercise',
  name: 'My Own Cable Thing',
  equipment: 'cable',
  muscleGroups: ['mid-chest'],
  isPreset: false,
  createdAt: longAgo,
  updatedAt: longAgo,
} as unknown as Exercise;

const template: Template = {
  id: 'my-template',
  name: 'Push Day',
  exercises: [
    {
      exerciseId: 'my-exercise',
      order: 1,
      targetReps: '8-12',
      sets: [
        { order: 1, isWarmup: false, intensityTechnique: 'standard' },
        { order: 2, isWarmup: false, intensityTechnique: 'standard' },
      ],
    },
  ],
  createdAt: longAgo,
  updatedAt: longAgo,
};

const routines: Routine[] = [
  {
    id: 'my-fixed-routine',
    name: 'My Week',
    type: 'fixed',
    schedule: Array.from({ length: 7 }, (_, dayIndex) =>
      dayIndex === 1 ? { dayIndex, templateId: 'my-template' } : dayIndex === 3 ? { dayIndex, run: true } : { dayIndex }
    ),
    createdAt: longAgo,
    updatedAt: longAgo,
  },
  {
    id: 'my-rolling-routine',
    name: 'My Rotation',
    type: 'rolling',
    schedule: [{ dayIndex: 0, templateId: 'my-template' }, { dayIndex: 1 }],
    currentPosition: 1,
    createdAt: longAgo,
    updatedAt: longAgo,
  },
];

const session: Session = {
  id: 'my-workout',
  templateId: 'my-template',
  startedAt: longAgo,
  completedAt: longAgo + 3600_000,
  createdAt: longAgo,
  updatedAt: longAgo,
};
const entry: SessionExercise = { id: 'my-entry', sessionId: 'my-workout', exerciseId: 'my-exercise', order: 1, createdAt: longAgo };
const set: Set = {
  id: 'my-set',
  sessionExerciseId: 'my-entry',
  order: 1,
  weight: 40,
  reps: 10,
  isWarmup: false,
  intensityTechnique: 'standard',
  createdAt: longAgo,
};

describe('app updates keep the user data', () => {
  beforeAll(async () => {
    // A phone that already has the app: the presets are seeded, then the user adds their own things
    await initializeDatabase();
    await db.exercises.add(myExercise);
    await db.templates.add(template);
    await db.routines.bulkAdd(routines);
    await db.sessions.add(session);
    await db.sessionExercises.add(entry);
    await db.sets.add(set);

    // The next update runs every startup step, including the full exercise-library upkeep
    await migrateImportedData();
  });

  it('keeps templates unchanged', async () => {
    expect(await db.templates.get('my-template')).toEqual(template);
  });

  it('keeps routines, including run days', async () => {
    const fixed = await db.routines.get('my-fixed-routine');
    expect(fixed?.schedule).toEqual(routines[0].schedule);
    const rolling = await db.routines.get('my-rolling-routine');
    expect(rolling?.schedule).toEqual(routines[1].schedule);
    expect(rolling?.currentPosition).toBe(1);
  });

  it('keeps custom exercises', async () => {
    expect(await db.exercises.get('my-exercise')).toMatchObject({ name: 'My Own Cable Thing', isPreset: false });
  });

  it('keeps workouts and their sets', async () => {
    expect(await db.sessions.get('my-workout')).toMatchObject({ templateId: 'my-template', completedAt: session.completedAt });
    expect(await db.sessionExercises.get('my-entry')).toMatchObject({ exerciseId: 'my-exercise' });
    expect(await db.sets.get('my-set')).toMatchObject({ weight: 40, reps: 10 });
  });

  it('keeps the database name, which holds all data on the phone', () => {
    expect(db.name).toBe('GymTrackerDB');
  });
});
