import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTasksDueForExercises, completeTask, createTask } from '../../hooks/useTasks';
import { useExercise } from '../../hooks/useExercises';
import { db } from '../../db';
import type { Task } from '../../types';
import { QuickAddTask } from './QuickAddTask';
import { Button, Modal } from '../common';
import { Icon } from '../common/Nav';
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

function ReminderBox({ tasks, showExercise, children }: { tasks: Task[]; showExercise: boolean; children?: React.ReactNode }) {
  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span className={styles.icon} aria-hidden="true">🔔</span>
        <span className={styles.title}>Reminders</span>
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

/**
 * The bell next to Settings on Today: opens a window with every open
 * reminder, general ones first, and a way to add one. The badge counts them.
 */
export function RemindersButton() {
  const [isOpen, setIsOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const tasks = useLiveQuery(async () => {
    const open = await db.tasks.filter((t) => !t.isCompleted).toArray();
    // General reminders first, then the ones waiting on an exercise; newest first within each
    return open.sort((a, b) => Number(!!a.dueExerciseId) - Number(!!b.dueExerciseId) || b.createdAt - a.createdAt);
  }, []) ?? [];

  const label = tasks.length > 0 ? `Reminders, ${tasks.length} open` : 'Reminders';
  return (
    <>
      <button type="button" className={`icon-btn ${styles.bellBtn}`} aria-label={label} title="Reminders" onClick={() => setIsOpen(true)}>
        <Icon name="bell" size={22} />
        {tasks.length > 0 && <span className={styles.badge} aria-hidden="true">{tasks.length > 9 ? '9+' : tasks.length}</span>}
      </button>
      <Modal isOpen={isOpen} onClose={() => setIsOpen(false)} title="Reminders">
        {tasks.length === 0 ? (
          <p className={styles.empty}>No reminders. Add one for today, or for the next time you do an exercise.</p>
        ) : (
          <div className={styles.list}>
            {tasks.map((task) => (
              <ReminderItem key={task.id} task={task} showExercise />
            ))}
          </div>
        )}
        <Button variant="secondary" className={styles.addReminder} onClick={() => setIsAdding(true)}>
          + Add reminder
        </Button>
      </Modal>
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
