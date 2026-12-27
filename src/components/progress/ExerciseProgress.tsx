import { useState } from 'react';
import { ProgressChart } from './Charts';
import { PRHistory } from './PRHistory';
import { useExerciseHistory } from '../../hooks/useAnalytics';
import styles from './ExerciseProgress.module.css';

interface ExerciseProgressProps {
  exerciseId: string;
  /** Offer to include the parent exercise's sets */
  hasParent: boolean;
}

/** Charts and records for one exercise, shown on its page */
export function ExerciseProgress({ exerciseId, hasParent }: ExerciseProgressProps) {
  const [includeWarmups, setIncludeWarmups] = useState(false);
  const [includeVariations, setIncludeVariations] = useState(false);

  const history = useExerciseHistory(exerciseId, {
    includeWarmups,
    includeParentVariations: includeVariations,
  });

  return (
    <section className={styles.container}>
      <h2 className="section-title">Progress</h2>
      <div className={styles.filters}>
        <label className={`${styles.toggle} ${!includeWarmups ? styles.toggleOn : ''}`}>
          <input
            type="checkbox"
            checked={!includeWarmups}
            onChange={(e) => setIncludeWarmups(!e.target.checked)}
          />
          <span>Exclude warmups</span>
        </label>
        {hasParent && (
          <label className={`${styles.toggle} ${includeVariations ? styles.toggleOn : ''}`}>
            <input
              type="checkbox"
              checked={includeVariations}
              onChange={(e) => setIncludeVariations(e.target.checked)}
            />
            <span>Include parent variations</span>
          </label>
        )}
      </div>

      {!history ? (
        <p className={`surface ${styles.empty}`}>No workout data for this exercise yet.</p>
      ) : (
        <>
          <div className={styles.summary}>
            <div className={`${styles.summaryItem} ${styles.summaryAccent}`}>
              <span className="stat-value">{history.totalSessions}</span>
              <span className="stat-label">Sessions</span>
            </div>
            <div className={styles.summaryItem}>
              <span className="stat-value">{history.totalSets}</span>
              <span className="stat-label">Total sets</span>
            </div>
          </div>

          <div className={styles.charts}>
            <ProgressChart data={history.weightOverTime} title="Weight over time" unit="kg" />
            <ProgressChart data={history.volumeOverTime} title="Volume over time" unit="kg" />
          </div>

          <PRHistory exerciseId={exerciseId} />
        </>
      )}
    </section>
  );
}
