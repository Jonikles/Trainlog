import { useState } from 'react';
import { useMuscleDistribution, useMuscleExerciseBreakdown } from '../../hooks/useStats';
import type { MuscleGroup } from '../../types/exercise';
import { formatMuscleGroup, formatCompactNumber } from '../common/format';
import { BodyMap } from './BodyMap';
import { MUSCLE_COLORS, MUSCLE_REGIONS, TIER_COLORS, TIER_LABELS, muscleTiers } from './muscleMap';
import styles from './Analytics.module.css';

interface MuscleHeatmapProps {
  days: number;
}

/** Body map coloured by sets per muscle, a tap-through exercise breakdown, and every muscle listed */
export function MuscleHeatmap({ days }: MuscleHeatmapProps) {
  const distribution = useMuscleDistribution(days);
  const [selected, setSelected] = useState<MuscleGroup | null>(null);
  const breakdown = useMuscleExerciseBreakdown(days, selected ? [selected] : null);

  if (!distribution || distribution.length === 0) {
    return (
      <div className={styles.chart}>
        <h3 className={styles.chartTitle}>Muscles</h3>
        <div className={styles.empty}>No workout data yet</div>
      </div>
    );
  }

  const tiers = muscleTiers(distribution);
  const byMuscle = new Map(distribution.map((d) => [d.muscleGroup as MuscleGroup, d]));
  const maxSets = Math.max(...distribution.map((d) => d.sets), 1);
  const colorFor = (m: MuscleGroup) => {
    const tier = tiers.get(m);
    return tier ? TIER_COLORS[tier - 1] : undefined;
  };
  const toggle = (m: MuscleGroup) => setSelected((prev) => (prev === m ? null : m));
  const selectedStats = selected ? byMuscle.get(selected) : undefined;
  const selectedColor = selected ? colorFor(selected) ?? MUSCLE_COLORS.body : undefined;

  return (
    <div className={styles.chart}>
      <h3 className={styles.chartTitle}>Muscles</h3>
      <p className={styles.chartHint}>Coloured by working sets. Tap a muscle to see which exercises hit it.</p>
      <div className={styles.heatmapBody}>
        <div className={styles.heatmapView}>
          <BodyMap view="front" colorFor={colorFor} selected={selected} onSelect={toggle} />
          <span className={styles.heatmapViewLabel}>Front</span>
        </div>
        <div className={styles.heatmapView}>
          <BodyMap view="back" colorFor={colorFor} selected={selected} onSelect={toggle} />
          <span className={styles.heatmapViewLabel}>Back</span>
        </div>
      </div>

      <div className={styles.heatmapLegend}>
        {TIER_LABELS.map((t) => (
          <div key={t.label} className={styles.legendItem}>
            <span className={styles.legendSwatch} style={{ backgroundColor: t.color }} />
            <span className={styles.legendLabel}>{t.label}</span>
          </div>
        ))}
        <div className={styles.legendItem}>
          <span className={styles.legendSwatch} style={{ backgroundColor: MUSCLE_COLORS.body }} />
          <span className={styles.legendLabel}>Not trained</span>
        </div>
      </div>

      {selected && (
        <div className={styles.drillDown}>
          <div className={styles.drillDownHeader}>
            <span className={styles.drillDownDot} style={{ backgroundColor: selectedColor }} />
            <span className={styles.drillDownTitle}>{formatMuscleGroup(selected)}</span>
            <span className={styles.drillDownVolume}>
              <span className="num">{selectedStats?.sets ?? 0}</span> sets
            </span>
            <button
              type="button"
              className={styles.drillDownClose}
              onClick={() => setSelected(null)}
              aria-label="Close"
            >
              ×
            </button>
          </div>
          {breakdown && breakdown.length > 0 ? (
            <div className={styles.drillDownList}>
              {breakdown.map((item) => (
                <div key={item.exerciseId} className={styles.drillDownItem}>
                  <div className={styles.drillDownExercise}>
                    <span className={styles.drillDownName}>{item.exerciseName}</span>
                    <span className={styles.drillDownSets}><span className="num">{item.sets}</span> sets</span>
                  </div>
                  <div className={styles.drillDownBar}>
                    <div
                      className={styles.drillDownBarFill}
                      style={{ width: `${item.percentage}%`, backgroundColor: selectedColor }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : breakdown === undefined ? null : (
            <div className={styles.drillDownEmpty}>Not trained in this period</div>
          )}
        </div>
      )}

      <div className={styles.muscleRegions}>
        {MUSCLE_REGIONS.map((region) => (
          <div key={region.label} className={styles.muscleRegion}>
            <span className={styles.muscleRegionLabel}>{region.label}</span>
            {region.muscles.map((m) => {
              const stats = byMuscle.get(m);
              const sets = stats?.sets ?? 0;
              return (
                <button
                  key={m}
                  type="button"
                  className={`${styles.muscleRow} ${selected === m ? styles.muscleRowSelected : ''}`}
                  onClick={() => toggle(m)}
                >
                  <span className={styles.muscleRowName}>{formatMuscleGroup(m)}</span>
                  <span className={styles.muscleRowBar}>
                    <span
                      className={styles.muscleRowFill}
                      style={{ width: `${(sets / maxSets) * 100}%`, backgroundColor: colorFor(m) }}
                    />
                  </span>
                  <span className={`num ${styles.muscleRowSets}`}>{sets}</span>
                  <span className={`num ${styles.muscleRowVolume}`}>
                    {stats && stats.volume > 0 ? `${formatCompactNumber(stats.volume)} kg` : ''}
                  </span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
