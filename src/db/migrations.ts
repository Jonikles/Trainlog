/**
 * Database Migrations
 *
 * All schema changes are handled via Dexie versioning in db/index.ts.
 * This file contains upgrade logic for data migrations when schema changes,
 * plus the app's single startup entry point, initializeDatabase().
 *
 * Current schema version: SCHEMA_VERSION in db/index.ts
 *
 * Migration history:
 * - v1: Initial schema with exercises, routines, sessions, sessionExercises, sets, prs, settings
 * - v2: Added templates table, restructured routines, simplified sets, updated muscle groups
 * - v3: Templates now define individual sets (TemplateSet[]), removed theme setting
 * - v4: Added progressionMemberships to exercises (Overcoming Gravity progressions)
 * - v5: Added progressionId index to sessionExercises (progression slots in templates)
 * - v6: Added body measurements table (dropped again in v8)
 * - v7: Removed archive feature (isArchived) from exercises, templates, routines
 * - v8: Added setId index to prs (PR lookup/cleanup by set), dropped measurements table
 * - v9: Added tasks table
 * - v10: Added runs table (Strava sync / manual entry)
 * - v11: Added garminId index to runs (Garmin sync replaced Strava)
 */

import { db } from './index';
import type { Template, TemplateExercise, TemplateSet, Routine, RoutineDay, IntensityTechnique } from '../types';
import { autoSkipMissedWorkouts } from '../utils/autoSkip';
import { isBodyweightExercise } from '../utils/bodyweight';
import { rebuildExercisePRs } from '../utils/pr';

/**
 * Run any necessary migrations
 * Called on app startup (via initializeDatabase) before rendering
 */
async function runMigrations(force = false): Promise<void> {
  // Ensure database is open
  await db.open();

  // Check if we need to migrate old routines to templates
  await migrateRoutinesToTemplates();

  // Migrate templates to new set structure (v3)
  await migrateTemplateSets();

  // Cluster sets and circuits were removed as features
  await migrateRemovedClusterAndCircuit();

  await maintainExerciseLibraryIfNeeded(force);

  // Bodyweight sets used to be unable to earn reps records
  await backfillBodyweightRecords();

  // Tasks became reminders that show up on the exercise they belong to
  await migrateTasksToReminders();

  // Auto-skip scheduled workout days that passed with nothing logged
  await autoSkipMissedWorkouts();
}

let initPromise: Promise<void> | null = null;

/**
 * Single entry point for database startup: open → seed if fresh → migrate.
 *
 * Memoized at module level so concurrent calls (e.g. React StrictMode running
 * the init effect twice) share one run instead of seeding/migrating twice.
 * If it fails, the memo is cleared so a later call can retry.
 */
export function initializeDatabase(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      const fresh = await isFreshInstall();
      if (fresh) {
        const { seedDatabase } = await import('./seed');
        await seedDatabase();
      }
      await runMigrations();
    })();
    initPromise.catch(() => {
      initPromise = null;
    });
  }
  return initPromise;
}

/**
 * Exercise-library upkeep (progression exercises, duplicate cleanup, new
 * presets) only has something to do after an app update or an import, and it
 * needs the full preset list, a large file. So it runs once per build and the
 * file is not even loaded on an ordinary launch. `force` is for imports, whose
 * data may come from any older version.
 */
async function maintainExerciseLibraryIfNeeded(force: boolean): Promise<void> {
  const FLAG = 'migration:exerciseLibraryBuild';
  if (!force && (await db.settings.get(FLAG))?.value === __BUILD_ID__) return;

  const { maintainExerciseLibrary } = await import('./exerciseLibrary');
  await maintainExerciseLibrary();
  await db.settings.put({ key: FLAG, value: __BUILD_ID__, updatedAt: Date.now() });
}

/**
 * Bring freshly imported data up to date. initializeDatabase() only does its
 * work once per app launch, so an import has to ask for the migrations again;
 * without this an older backup stays in its old shape until the next launch.
 */
export function migrateImportedData(): Promise<void> {
  return runMigrations(true);
}

/**
 * Sets without a weight could not earn a reps record before, so bodyweight
 * exercises have none for their past workouts. Rebuild the records of every
 * bodyweight exercise that has history. Runs once, tracked by a settings flag.
 */
async function backfillBodyweightRecords(): Promise<void> {
  const FLAG = 'migration:bodyweightRepsRecords';
  if (await db.settings.get(FLAG)) return;

  const exercises = (await db.exercises.toArray()).filter(isBodyweightExercise);
  for (const exercise of exercises) {
    const used = await db.sessionExercises.where('exerciseId').equals(exercise.id).count();
    if (used > 0) await rebuildExercisePRs(exercise.id);
  }
  // Set the flag last: if this is interrupted it simply runs again, and a rebuild is repeatable
  await db.settings.put({ key: FLAG, value: true, updatedAt: Date.now() });
}

/**
 * Tasks used to have two exercise links: "related to" and "remind me when doing".
 * Reminders now have one, so a task with only the first gets it as its reminder
 * exercise and shows up on that exercise and in the workout. Runs once.
 */
async function migrateTasksToReminders(): Promise<void> {
  const FLAG = 'migration:tasksToReminders';
  if (await db.settings.get(FLAG)) return;

  await db.transaction('rw', [db.tasks, db.settings], async () => {
    await db.tasks
      .filter((t) => !t.dueExerciseId && !!t.exerciseId)
      .modify((t) => { t.dueExerciseId = t.exerciseId; });
    await db.settings.put({ key: FLAG, value: true, updatedAt: Date.now() });
  });
}

/**
 * One-time cleanup after the cluster-set technique and circuit grouping were removed:
 * cluster sets become standard sets (their primary reps are already in `reps`),
 * and circuits become supersets. Runs once, tracked by a settings flag.
 */
async function migrateRemovedClusterAndCircuit(): Promise<void> {
  const FLAG = 'migration:removedClusterCircuit';
  if (await db.settings.get(FLAG)) return;

  await db.transaction('rw', [db.sets, db.sessionExercises, db.templates, db.settings], async () => {
    await db.sets
      .filter((s) => (s.intensityTechnique as string) === 'cluster')
      .modify((s) => {
        s.intensityTechnique = 'standard';
        delete s.techniqueData;
      });

    await db.sessionExercises
      .filter((se) => (se.groupType as string) === 'circuit')
      .modify((se) => { se.groupType = 'superset'; });

    await db.templates.toCollection().modify((t) => {
      t.exercises = t.exercises.map((e) => ({
        ...e,
        groupType: e.groupType ? 'superset' : undefined,
        sets: e.sets.map((s) =>
          (s.intensityTechnique as string) === 'cluster' ? { ...s, intensityTechnique: 'standard' } : s
        ),
      }));
    });

    await db.settings.put({ key: FLAG, value: true, updatedAt: Date.now() });
  });
}

/**
 * Migrate v1 routines (which had embedded exercises) to v2 structure
 * - Create a template from each routine's exercises
 * - Update routine to reference the template
 */
async function migrateRoutinesToTemplates(): Promise<void> {
  // Check if migration is needed by looking for routines with old structure
  const routines = await db.routines.toArray();
  
  for (const routine of routines) {
    // Check if routine has old structure (exercises array instead of schedule)
    const oldRoutine = routine as unknown as {
      id: string;
      name: string;
      type: string;
      exercises?: Array<{
        exerciseId: string;
        order: number;
        groupId?: string;
        groupType?: 'superset' | 'circuit';
        groupOrder?: number;
        defaultSets?: number;
        defaultReps?: number | string;
        defaultWeight?: number;
        notes?: string;
      }>;
      scheduleDays?: number[];
      schedule?: RoutineDay[];
    };
    
    if (oldRoutine.exercises && oldRoutine.exercises.length > 0 && !oldRoutine.schedule) {
      console.log(`Migrating routine: ${routine.name}`);
      
      // Create a template from the routine's exercises
      const templateId = crypto.randomUUID();
      const now = Date.now();
      
      const templateExercises: TemplateExercise[] = oldRoutine.exercises.map((ex) => {
        const setCount = ex.defaultSets ?? 3;
        const targetReps = String(ex.defaultReps ?? '8-12');
        
        // Create individual TemplateSet entries (without targetReps - it's at exercise level now)
        const sets: TemplateSet[] = [];
        for (let i = 0; i < setCount; i++) {
          sets.push({
            order: i,
            isWarmup: false,
            intensityTechnique: 'standard',
          });
        }
        
        return {
          exerciseId: ex.exerciseId,
          order: ex.order,
          sets: sets,
          targetReps: targetReps, // Now at exercise level
          weight: ex.defaultWeight,
          groupId: ex.groupId,
          groupType: ex.groupType ? 'superset' : undefined,
          groupOrder: ex.groupOrder,
          notes: ex.notes,
        };
      });
      
      const template: Template = {
        id: templateId,
        name: routine.name,
        exercises: templateExercises,
        createdAt: now,
        updatedAt: now,
      };
      
      await db.templates.add(template);
      
      // Create new routine structure with schedule
      const schedule: RoutineDay[] = [];
      
      if (routine.type === 'fixed' && oldRoutine.scheduleDays) {
        // Create 7-day schedule with template on scheduled days
        for (let i = 0; i < 7; i++) {
          schedule.push({
            dayIndex: i,
            templateId: oldRoutine.scheduleDays.includes(i) ? templateId : undefined,
            label: oldRoutine.scheduleDays.includes(i) ? routine.name : 'Rest',
          });
        }
      } else if (routine.type === 'rolling') {
        // For rolling, create a single-day schedule with the template
        schedule.push({
          dayIndex: 0,
          templateId: templateId,
          label: routine.name,
        });
      } else {
        // Default: just one day with the template
        schedule.push({
          dayIndex: 0,
          templateId: templateId,
          label: routine.name,
        });
      }
      
      // Update routine with new structure
      const newRoutine: Routine = {
        id: routine.id,
        name: routine.name,
        type: routine.type,
        schedule: schedule,
        currentPosition: routine.currentPosition ?? 0,
        createdAt: routine.createdAt,
        updatedAt: now,
      };
      
      await db.routines.put(newRoutine);
      console.log(`Migrated routine ${routine.name} → template ${templateId}`);
    }
  }
}

/**
 * Migrate v2 templates (sets: number, reps: string) to v3 (sets: TemplateSet[], targetReps on exercise)
 */
async function migrateTemplateSets(): Promise<void> {
  const templates = await db.templates.toArray();
  
  for (const template of templates) {
    let needsMigration = false;
    
    // Check each exercise to see if it has old structure
    const migratedExercises: TemplateExercise[] = template.exercises.map((exercise) => {
      // Check if exercise has old structure (sets as number, separate reps field)
      const oldExercise = exercise as unknown as {
        exerciseId: string;
        order: number;
        sets?: number | TemplateSet[] | Array<{ targetReps?: string; order: number; isWarmup: boolean; intensityTechnique: IntensityTechnique }>;
        reps?: string;
        targetReps?: string;
        weight?: number;
        intensityTechnique?: IntensityTechnique;
        groupId?: string;
        groupType?: 'superset' | 'circuit';
        groupOrder?: number;
        notes?: string;
      };
      
      // If sets is a number (old v1 format), convert to TemplateSet[]
      if (typeof oldExercise.sets === 'number') {
        needsMigration = true;
        const setCount = oldExercise.sets;
        const targetReps = oldExercise.reps ?? '8-12';
        const technique = oldExercise.intensityTechnique ?? 'standard';
        
        const templateSets: TemplateSet[] = [];
        for (let i = 0; i < setCount; i++) {
          templateSets.push({
            order: i,
            isWarmup: false,
            intensityTechnique: technique,
          });
        }
        
        return {
          exerciseId: oldExercise.exerciseId,
          order: oldExercise.order,
          sets: templateSets,
          targetReps: targetReps,
          weight: oldExercise.weight,
          groupId: oldExercise.groupId,
          groupType: oldExercise.groupType ? 'superset' : undefined,
          groupOrder: oldExercise.groupOrder,
          notes: oldExercise.notes,
        } as TemplateExercise;
      }
      
      // If sets have targetReps (old v2 format with per-set targetReps), migrate
      if (Array.isArray(oldExercise.sets) && oldExercise.sets.length > 0) {
        const firstSet = oldExercise.sets[0];
        if ('targetReps' in firstSet && firstSet.targetReps) {
          needsMigration = true;
          const targetReps = firstSet.targetReps;
          const migratedSets: TemplateSet[] = oldExercise.sets.map((s) => ({
            order: s.order,
            isWarmup: s.isWarmup,
            intensityTechnique: s.intensityTechnique,
          }));
          
          return {
            exerciseId: oldExercise.exerciseId,
            order: oldExercise.order,
            sets: migratedSets,
            targetReps: targetReps,
            weight: oldExercise.weight,
            groupId: oldExercise.groupId,
            groupType: oldExercise.groupType ? 'superset' : undefined,
            groupOrder: oldExercise.groupOrder,
            notes: oldExercise.notes,
          } as TemplateExercise;
        }
      }
      
      return exercise;
    });
    
    if (needsMigration) {
      console.log(`Migrating template sets: ${template.name}`);
      await db.templates.put({
        ...template,
        exercises: migratedExercises,
        updatedAt: Date.now(),
      });
    }
  }
}

/**
 * Check if this is a fresh install (no data)
 * Opens the DB if not already open.
 */
async function isFreshInstall(): Promise<boolean> {
  await db.open();
  const exerciseCount = await db.exercises.count();
  return exerciseCount === 0;
}
