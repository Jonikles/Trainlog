import { useState } from 'react';
import { Button, Input, Modal, Select } from '../common';
import { createTask } from '../../hooks/useTasks';
import { useExercises } from '../../hooks/useExercises';
import styles from './QuickAddTask.module.css';

interface QuickAddTaskProps {
  isOpen: boolean;
  onClose: () => void;
  sessionId?: string;
  /** Exercises in the current workout, offered first */
  suggestedExerciseIds?: string[];
}

/** Add a reminder for the next time you do an exercise (or for the Today screen) */
export function QuickAddTask({ isOpen, onClose, sessionId, suggestedExerciseIds = [] }: QuickAddTaskProps) {
  const [text, setText] = useState('');
  const [exerciseId, setExerciseId] = useState('');

  const exercises = useExercises() ?? [];

  const reset = () => {
    setText('');
    setExerciseId('');
  };

  const handleSubmit = async () => {
    if (!text.trim()) return;
    await createTask({
      text,
      sessionId,
      exerciseId: exerciseId || undefined,
      dueExerciseId: exerciseId || undefined,
    });
    reset();
    onClose();
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const suggested = new Set(suggestedExerciseIds);
  const options = [
    ...exercises.filter((ex) => suggested.has(ex.id)),
    ...exercises.filter((ex) => !suggested.has(ex.id)),
  ].map((ex) => ({ value: ex.id, label: ex.name }));

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Remind me next time">
      <div className={styles.form}>
        <Input
          placeholder="e.g. Go up to 62.5 kg"
          value={text}
          onChange={(e) => setText(e.target.value)}
          autoFocus
        />
        <Select
          label="Show it when I next do"
          value={exerciseId}
          onChange={(e) => setExerciseId(e.target.value)}
          options={options}
          placeholder="No exercise (show on Today)"
        />
        <div className={styles.actions}>
          <Button variant="ghost" onClick={handleClose}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!text.trim()}>
            Add reminder
          </Button>
        </div>
      </div>
    </Modal>
  );
}
