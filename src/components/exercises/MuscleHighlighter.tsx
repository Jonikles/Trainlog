import type { MuscleGroup } from '../../types/exercise';
import { BodyMap } from '../analytics/BodyMap';
import { MUSCLE_COLORS } from '../analytics/muscleMap';
import styles from './MuscleHighlighter.module.css';

interface MuscleHighlighterProps {
  muscleGroups: MuscleGroup[];
}

export function MuscleHighlighter({ muscleGroups }: MuscleHighlighterProps) {
  if (muscleGroups.length === 0) return null;
  const worked = new Set(muscleGroups);
  const colorFor = (m: MuscleGroup) => (worked.has(m) ? MUSCLE_COLORS.highlight : undefined);

  return (
    <div className={styles.container}>
      <span className={styles.sectionLabel}>Muscles Worked</span>
      <div className={styles.views}>
        <div className={styles.view}>
          <BodyMap view="front" colorFor={colorFor} />
          <span className={styles.viewLabel}>Front</span>
        </div>
        <div className={styles.view}>
          <BodyMap view="back" colorFor={colorFor} />
          <span className={styles.viewLabel}>Back</span>
        </div>
      </div>
    </div>
  );
}
