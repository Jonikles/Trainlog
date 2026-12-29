import { db, SCHEMA_VERSION } from '../db';
import type { Exercise, Session, SessionExercise, Set as WorkoutSet } from '../types';
import { rebuildExercisePRs } from './pr';
import { isRealWorkout } from './session';

/**
 * Moving workouts between installs. Unlike a backup, this never replaces
 * anything: importing only adds workouts the app doesn't have yet. Templates,
 * routines, settings and runs are left out on purpose; cloud backup is the way
 * to move those.
 */

export interface WorkoutFile {
  exercises: Exercise[];
  sessions: Session[];
  sessionExercises: SessionExercise[];
  sets: WorkoutSet[];
}

export interface ImportPlan {
  sessions: Session[];
  sessionExercises: SessionExercise[];
  sets: WorkoutSet[];
  /** Exercises from the file that this install has no match for */
  newExercises: Exercise[];
  /** Exercises whose records need recomputing */
  touchedExerciseIds: string[];
  skippedExisting: number;
}

/**
 * Work out what to add. Workouts already here (same id) are skipped. An
 * exercise in the file is matched to a local one by id, then by name, and only
 * added when neither matches, so the same lift doesn't end up twice.
 * Links to templates and routines that don't exist here are dropped.
 */
export function planWorkoutImport(
  file: WorkoutFile,
  local: {
    sessionIds: Set<string>;
    exercises: Pick<Exercise, 'id' | 'name'>[];
    templateIds: Set<string>;
    routineIds: Set<string>;
  },
): ImportPlan {
  const localIds = new Set(local.exercises.map((e) => e.id));
  const localByName = new Map(local.exercises.map((e) => [e.name.trim().toLowerCase(), e.id]));
  const fileExercises = new Map(file.exercises.map((e) => [e.id, e]));

  const sessions = file.sessions.filter((s) => !local.sessionIds.has(s.id) && isRealWorkout(s));
  const skippedExisting = file.sessions.filter((s) => local.sessionIds.has(s.id)).length;
  const sessionIds = new Set(sessions.map((s) => s.id));

  const exerciseIdMap = new Map<string, string>();
  const newExercises: Exercise[] = [];
  const resolveExercise = (id: string): string | undefined => {
    if (exerciseIdMap.has(id)) return exerciseIdMap.get(id);
    let resolved: string | undefined;
    if (localIds.has(id)) resolved = id;
    else {
      const ex = fileExercises.get(id);
      const byName = ex ? localByName.get(ex.name.trim().toLowerCase()) : undefined;
      if (byName) resolved = byName;
      else if (ex) {
        newExercises.push({ ...ex, parentId: undefined, isPreset: false });
        resolved = ex.id;
      }
    }
    if (resolved) exerciseIdMap.set(id, resolved);
    return resolved;
  };

  const sessionExercises: SessionExercise[] = [];
  for (const se of file.sessionExercises) {
    if (!sessionIds.has(se.sessionId)) continue;
    const exerciseId = resolveExercise(se.exerciseId);
    if (!exerciseId) continue; // exercise unknown here and missing from the file
    sessionExercises.push({ ...se, exerciseId });
  }
  const seIds = new Set(sessionExercises.map((se) => se.id));
  const sets = file.sets.filter((s) => seIds.has(s.sessionExerciseId));

  return {
    sessions: sessions.map((s) => ({
      ...s,
      templateId: s.templateId && local.templateIds.has(s.templateId) ? s.templateId : undefined,
      routineId: s.routineId && local.routineIds.has(s.routineId) ? s.routineId : undefined,
    })),
    sessionExercises,
    sets,
    newExercises,
    touchedExerciseIds: [...new Set(sessionExercises.map((se) => se.exerciseId))],
    skippedExisting,
  };
}

/** Finished workouts with their exercises and sets, as JSON */
export async function exportWorkouts(): Promise<string> {
  const sessions = (await db.sessions.toArray()).filter(isRealWorkout);
  const sessionIds = sessions.map((s) => s.id);
  const sessionExercises = await db.sessionExercises.where('sessionId').anyOf(sessionIds).toArray();
  const sets = await db.sets.where('sessionExerciseId').anyOf(sessionExercises.map((se) => se.id)).toArray();
  const exerciseIds = [...new Set(sessionExercises.map((se) => se.exerciseId))];
  const exercises = (await db.exercises.bulkGet(exerciseIds)).filter((e): e is Exercise => e != null);
  return JSON.stringify(
    { kind: 'trainlog-workouts', version: SCHEMA_VERSION, exportedAt: Date.now(), exercises, sessions, sessionExercises, sets },
    null,
    2,
  );
}

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

/** Add the workouts from an exported file (a full backup file works too) */
export async function importWorkouts(json: string): Promise<{ success: boolean; message: string }> {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(json) as Record<string, unknown>;
  } catch {
    return { success: false, message: 'That file is not valid JSON' };
  }
  const file: WorkoutFile = {
    exercises: asArray<Exercise>(data.exercises).filter((e) => e?.id && e?.name),
    sessions: asArray<Session>(data.sessions).filter((s) => s?.id && typeof s.startedAt === 'number'),
    sessionExercises: asArray<SessionExercise>(data.sessionExercises).filter((se) => se?.id && se.sessionId && se.exerciseId),
    sets: asArray<WorkoutSet>(data.sets).filter((s) => s?.id && s.sessionExerciseId),
  };
  if (file.sessions.length === 0) return { success: false, message: 'No workouts found in that file' };

  let plan: ImportPlan;
  try {
    plan = await addPlannedWorkouts(file);
  } catch (err) {
    return { success: false, message: `Import failed: ${err instanceof Error ? err.message : String(err)}` };
  }

  for (const id of plan.touchedExerciseIds) await rebuildExercisePRs(id);

  const added = plan.sessions.length;
  const parts = [`Added ${added} workout${added === 1 ? '' : 's'}`];
  if (plan.skippedExisting > 0) parts.push(`${plan.skippedExisting} already here`);
  if (plan.newExercises.length > 0) parts.push(`${plan.newExercises.length} new exercise${plan.newExercises.length === 1 ? '' : 's'}`);
  return { success: true, message: parts.join(' · ') };
}

/** One transaction: either every workout in the plan is added or none is */
function addPlannedWorkouts(file: WorkoutFile): Promise<ImportPlan> {
  return db.transaction(
    'rw',
    [db.sessions, db.sessionExercises, db.sets, db.exercises, db.templates, db.routines],
    async () => {
      const plan = planWorkoutImport(file, {
        sessionIds: new Set((await db.sessions.toCollection().primaryKeys()) as string[]),
        exercises: await db.exercises.toArray(),
        templateIds: new Set((await db.templates.toCollection().primaryKeys()) as string[]),
        routineIds: new Set((await db.routines.toCollection().primaryKeys()) as string[]),
      });
      await db.exercises.bulkAdd(plan.newExercises);
      await db.sessions.bulkAdd(plan.sessions);
      await db.sessionExercises.bulkAdd(plan.sessionExercises);
      await db.sets.bulkAdd(plan.sets);
      return plan;
    },
  );
}
