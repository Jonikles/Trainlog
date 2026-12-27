/**
 * Exercise-library upkeep. Kept apart from migrations.ts so the preset data it
 * needs is only loaded when the upkeep actually runs (see
 * maintainExerciseLibraryIfNeeded there).
 */

import { db } from './index';
import type { Exercise } from '../types';
import { PROGRESSION_EXERCISES } from '../data/progression-exercises';
import { presetExercises } from './seed';

/**
 * Runs in one readwrite transaction so concurrent callers (StrictMode double
 * effects, multiple tabs) serialize instead of each inserting their own copy
 * of a "missing" exercise.
 */
export async function maintainExerciseLibrary(): Promise<void> {
  await db.transaction('rw', [db.exercises, db.sessionExercises, db.prs, db.templates, db.tasks], async () => {
    // Sync progression exercises (v4+)
    await migrateProgressionExercises();
    // Clean up any duplicate exercises from past bugs
    await deduplicateExercises();
    // Add any new preset exercises that don't exist yet (e.g. added in later app versions)
    await addNewPresetExercises();
  });
}

/**
 * Sync progression exercises (v4+) into an existing install.
 *
 * Runs on every startup and is cheap: one read of the exercises table, then only
 * writes what's missing or out of date. Adds any progression exercise whose name
 * doesn't exist yet (so newly defined progression exercises reach existing installs)
 * and updates memberships on existing exercises only when they differ.
 * Skips on fresh installs (seed handles it).
 */
async function migrateProgressionExercises(): Promise<void> {
  const existing = await db.exercises.toArray();
  if (existing.length === 0) return; // fresh install — seed will handle it

  const now = Date.now();
  const byName = new Map<string, Exercise>(); // lowercase name -> exercise
  for (const ex of existing) {
    const key = ex.name.toLowerCase();
    if (!byName.has(key)) byName.set(key, ex);
  }

  const toAdd: Exercise[] = [];
  let updated = 0;

  for (const def of PROGRESSION_EXERCISES) {
    const key = def.name.toLowerCase();
    const ex = byName.get(key);
    if (ex) {
      const same =
        JSON.stringify(ex.progressionMemberships ?? []) === JSON.stringify(def.progressionMemberships);
      if (same) continue;
      const hadMemberships = (ex.progressionMemberships?.length ?? 0) > 0;
      await db.exercises.update(ex.id, {
        progressionMemberships: def.progressionMemberships,
        progressionLevel: def.progressionMemberships[0]?.level,
        // First-time enrichment also aligns muscle groups / pattern with the
        // progression definition; later membership updates leave them alone.
        ...(hadMemberships ? {} : { muscleGroups: def.muscleGroups, movementPattern: def.movementPattern }),
        updatedAt: now,
      });
      updated++;
    } else {
      const newEx: Exercise = {
        id: crypto.randomUUID(),
        name: def.name,
        muscleGroups: def.muscleGroups,
        movementPattern: def.movementPattern,
        equipment: def.equipment,
        defaultFields: def.defaultFields,
        progressionLevel: def.progressionMemberships[0]?.level,
        progressionMemberships: def.progressionMemberships,
        isPreset: true,
        createdAt: now,
        updatedAt: now,
      };
      toAdd.push(newEx);
      byName.set(key, newEx);
    }
  }

  if (toAdd.length > 0) await db.exercises.bulkAdd(toAdd);
  if (updated > 0 || toAdd.length > 0) {
    console.log(`Progression sync: updated ${updated}, added ${toAdd.length} exercises`);
  }
}

/**
 * Remove duplicate exercises (same name, case-insensitive).
 * Keeps the one with progressionMemberships if available, otherwise the oldest.
 * Every reference to a removed duplicate (session exercises, PRs, template
 * exercises, and other exercises' parentId) is repointed to the kept exercise.
 * Template exercises pointing at an exercise that no longer exists for some other
 * reason can't be recovered and are left alone.
 * Runs on every startup to clean up any past duplication bugs.
 */
async function deduplicateExercises(): Promise<void> {
  const all = await db.exercises.toArray();
  const nameGroups = new Map<string, typeof all>();

  for (const ex of all) {
    const key = ex.name.toLowerCase();
    const group = nameGroups.get(key);
    if (group) {
      group.push(ex);
    } else {
      nameGroups.set(key, [ex]);
    }
  }

  const remap = new Map<string, string>(); // duplicate id -> kept id
  for (const [, group] of nameGroups) {
    if (group.length <= 1) continue;

    // Sort: prefer one with progressionMemberships, then oldest (lowest createdAt)
    group.sort((a, b) => {
      const aHasProg = (a.progressionMemberships?.length ?? 0) > 0 ? 1 : 0;
      const bHasProg = (b.progressionMemberships?.length ?? 0) > 0 ? 1 : 0;
      if (aHasProg !== bHasProg) return bHasProg - aHasProg; // prefer with progression
      return a.createdAt - b.createdAt; // prefer oldest
    });

    const keep = group[0];
    for (let i = 1; i < group.length; i++) {
      const dup = group[i];
      // If the duplicate has progressionMemberships that the keeper doesn't, merge them
      if (dup.progressionMemberships?.length && !keep.progressionMemberships?.length) {
        await db.exercises.update(keep.id, {
          progressionMemberships: dup.progressionMemberships,
          progressionLevel: dup.progressionLevel,
        });
        keep.progressionMemberships = dup.progressionMemberships;
      }
      remap.set(dup.id, keep.id);
    }
  }

  if (remap.size === 0) return;
  const dupIds = [...remap.keys()];
  const resolve = (id: string) => remap.get(id) ?? id;

  // Reassign session references and PRs
  await db.sessionExercises
    .where('exerciseId')
    .anyOf(dupIds)
    .modify((se) => { se.exerciseId = resolve(se.exerciseId); });
  await db.prs
    .where('exerciseId')
    .anyOf(dupIds)
    .modify((pr) => { pr.exerciseId = resolve(pr.exerciseId); });

  // Reassign tasks tied to a duplicate (as context or as the exercise they are due on)
  await db.tasks
    .where('exerciseId')
    .anyOf(dupIds)
    .modify((t) => { t.exerciseId = resolve(t.exerciseId!); });
  await db.tasks
    .where('dueExerciseId')
    .anyOf(dupIds)
    .modify((t) => { t.dueExerciseId = resolve(t.dueExerciseId!); });

  // Reassign variations whose parent was a duplicate
  await db.exercises
    .where('parentId')
    .anyOf(dupIds)
    .modify((ex) => {
      const parent = resolve(ex.parentId!);
      ex.parentId = parent === ex.id ? undefined : parent;
    });

  // Reassign template exercises
  const templates = await db.templates.toArray();
  for (const t of templates) {
    if (!t.exercises.some((te) => remap.has(te.exerciseId))) continue;
    await db.templates.update(t.id, {
      exercises: t.exercises.map((te) =>
        remap.has(te.exerciseId) ? { ...te, exerciseId: resolve(te.exerciseId) } : te
      ),
    });
  }

  await db.exercises.bulkDelete(dupIds);
  console.log(`Deduplication: removed ${dupIds.length} duplicate exercises`);
}

/**
 * Add any preset exercises defined in seed.ts that don't exist in the DB yet
 * (presetExercises includes NEW_FAMILY_EXERCISES — the exercise-family variants).
 * Lets new presets (e.g. Kelso Shrug) reach existing installs, not just fresh ones.
 */
async function addNewPresetExercises(): Promise<void> {
  const existing = await db.exercises.toArray();
  if (existing.length === 0) return; // fresh install — seed will handle it

  const existingNames = new Set(existing.map((e) => e.name.toLowerCase()));

  const now = Date.now();
  const toAdd: Exercise[] = [];
  for (const def of presetExercises) {
    const key = def.name.toLowerCase();
    if (existingNames.has(key)) continue;
    existingNames.add(key); // guard against duplicate names within presetExercises
    toAdd.push({
      id: crypto.randomUUID(),
      name: def.name,
      muscleGroups: def.muscleGroups,
      movementPattern: def.movementPattern,
      equipment: def.equipment,
      defaultFields: def.defaultFields,
      isPreset: true,
      createdAt: now,
      updatedAt: now,
    });
  }

  if (toAdd.length > 0) {
    await db.exercises.bulkAdd(toAdd);
    console.log(`Added ${toAdd.length} new preset exercise(s): ${toAdd.map((e) => e.name).join(', ')}`);
  }
}
