import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTasksDueForExercises, completeTask, createTask } from '../../hooks/useTasks';
import { useExercise } from '../../hooks/useExercises';
import { db } from '../../db';
import type { Task } from '../../types';
import { QuickAddTask } from './QuickAddTask';
import styles from './TaskReminders.module.css';

function ReminderItem({ task, showExercise }: { task: Task; showExercise: boolean }) {
  const exercise = useExercise(showExercise ? task.dueExerciseId : undefined);

  return (
    <div className={styles.reminder}>
      <div className={styles.reminderContent}>
        <span className={styles.reminderText}>{task.text}</span>
        {exercise && <span className={styles.reminderExercise}>for {exercise.name}</span>}
      </div>
      <button className={styles.doneBtn} onClick={() => completeTask(task.id)} type="button">
        Done
      </button>
    </div>
  );
}

function ReminderBox({ tasks, showExercise, children, action, className = '' }: { tasks: Task[]; showExercise: boolean; children?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={`${styles.container} ${className}`}>
      <div className={styles.header}>
        <span className={styles.icon} aria-hidden="true">🔔</span>
        <span className={styles.title}>Reminders</span>
        {action}
      </div>
      {tasks.length > 0 && (
        <div className={styles.list}>
          {tasks.map((task) => (
            <ReminderItem key={task.id} task={task} showExercise={showExercise} />
          ))}
        </div>
      )}
      {children}
    </div>
  );
}

/** During a workout: reminders left for the exercises in it */
export function TaskReminders({ exerciseIds }: { exerciseIds: string[] }) {
  const tasks = useTasksDueForExercises(exerciseIds);
  if (tasks.length === 0) return null;
  return <ReminderBox tasks={tasks} showExercise />;
}

/** On the Today screen: reminders not tied to an exercise, and a way to add any reminder */
export function GeneralReminders({ className }: { className?: string }) {
  const [isAdding, setIsAdding] = useState(false);
  const tasks = useLiveQuery(
    () => db.tasks.filter((t) => !t.isCompleted && !t.dueExerciseId).toArray(),
    [],
  );
  if (!tasks) return null;
  return (
    <>
      <ReminderBox
        tasks={tasks}
        showExercise={false}
        className={className}
        action={
          <button type="button" className={styles.addBtn} onClick={() => setIsAdding(true)}>
            + Add
          </button>
        }
      />
      <QuickAddTask isOpen={isAdding} onClose={() => setIsAdding(false)} />
    </>
  );
}

/** On an exercise's page: its reminders, plus a field to add one */
export function ExerciseReminders({ exerciseId }: { exerciseId: string }) {
  const tasks = useTasksDueForExercises([exerciseId]);
  const [text, setText] = useState('');

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    await createTask({ text, exerciseId, dueExerciseId: exerciseId });
    setText('');
  };

  return (
    <ReminderBox tasks={tasks} showExercise={false}>
      <form className={styles.addRow} onSubmit={add}>
        <input
          className={styles.addInput}
          placeholder="Remind me next time…"
          aria-label="New reminder"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" className={styles.doneBtn} disabled={!text.trim()}>
          Add
        </button>
      </form>
    </ReminderBox>
  );
}
