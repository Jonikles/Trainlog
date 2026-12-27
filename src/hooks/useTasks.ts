import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';

/**
 * Get tasks due for any of the given exercise IDs (for workout reminders)
 */
export function useTasksDueForExercises(exerciseIds: string[]) {
  return useLiveQuery(async () => {
    if (exerciseIds.length === 0) return [];

    const dueTasks = await db.tasks.where('dueExerciseId').anyOf(exerciseIds).toArray();

    // Booleans aren't indexable in IndexedDB, so completion is filtered here
    return dueTasks.filter((t) =>
      !t.isCompleted &&
      t.dueExerciseId &&
      exerciseIds.includes(t.dueExerciseId)
    );
  }, [exerciseIds.join(',')]) ?? [];
}

export async function createTask(input: {
  text: string;
  sessionId?: string;
  exerciseId?: string;
  dueExerciseId?: string;
}): Promise<string> {
  const id = crypto.randomUUID();
  const now = Date.now();

  await db.tasks.add({
    id,
    text: input.text.trim(),
    sessionId: input.sessionId,
    exerciseId: input.exerciseId,
    dueExerciseId: input.dueExerciseId,
    isCompleted: false,
    createdAt: now,
  });

  return id;
}

export async function completeTask(id: string): Promise<void> {
  await db.tasks.update(id, {
    isCompleted: true,
    completedAt: Date.now(),
  });
}

