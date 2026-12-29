import { describe, expect, it } from 'vitest';
import { planWorkoutImport, type WorkoutFile } from './workoutTransfer';
import type { Exercise, Session, SessionExercise, Set as WorkoutSet } from '../types';

const ex = (id: string, name: string) => ({ id, name } as Exercise);
const session = (id: string, extra: Partial<Session> = {}) =>
  ({ id, startedAt: 1, completedAt: 2, createdAt: 1, updatedAt: 2, ...extra } as Session);
const se = (id: string, sessionId: string, exerciseId: string) => ({ id, sessionId, exerciseId } as SessionExercise);
const set = (id: string, sessionExerciseId: string) => ({ id, sessionExerciseId } as WorkoutSet);

const local = (extra: Partial<Parameters<typeof planWorkoutImport>[1]> = {}) => ({
  sessionIds: new Set<string>(),
  exercises: [ex('bench', 'Bench Press')],
  templateIds: new Set<string>(),
  routineIds: new Set<string>(),
  ...extra,
});

describe('planWorkoutImport', () => {
  it('skips workouts that are already here', () => {
    const file: WorkoutFile = {
      exercises: [ex('bench', 'Bench Press')],
      sessions: [session('a'), session('b')],
      sessionExercises: [se('sa', 'a', 'bench'), se('sb', 'b', 'bench')],
      sets: [set('1', 'sa'), set('2', 'sb')],
    };
    const plan = planWorkoutImport(file, local({ sessionIds: new Set(['a']) }));
    expect(plan.sessions.map((s) => s.id)).toEqual(['b']);
    expect(plan.sets.map((s) => s.id)).toEqual(['2']);
    expect(plan.skippedExisting).toBe(1);
  });

  it('matches exercises by name before adding new ones', () => {
    const file: WorkoutFile = {
      exercises: [ex('other-id', ' bench press'), ex('curl', 'Curl')],
      sessions: [session('a')],
      sessionExercises: [se('s1', 'a', 'other-id'), se('s2', 'a', 'curl')],
      sets: [],
    };
    const plan = planWorkoutImport(file, local());
    expect(plan.sessionExercises.map((x) => x.exerciseId)).toEqual(['bench', 'curl']);
    expect(plan.newExercises.map((e) => e.id)).toEqual(['curl']);
    expect(plan.touchedExerciseIds).toEqual(['bench', 'curl']);
  });

  it('leaves out skipped, sick and unfinished days, and drops unknown template links', () => {
    const file: WorkoutFile = {
      exercises: [],
      sessions: [
        session('done', { templateId: 'gone', routineId: 'r' }),
        session('skip', { status: 'skipped' }),
        session('open', { completedAt: undefined }),
      ],
      sessionExercises: [],
      sets: [],
    };
    const plan = planWorkoutImport(file, local({ routineIds: new Set(['r']) }));
    expect(plan.sessions).toHaveLength(1);
    expect(plan.sessions[0]).toMatchObject({ id: 'done', templateId: undefined, routineId: 'r' });
  });
});
