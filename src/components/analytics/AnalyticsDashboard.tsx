import { useState, useRef } from 'react';
import { StatsCards } from './StatsCards';
import { VolumeChart } from './VolumeChart';
import { FrequencyChart } from './FrequencyChart';
import { MuscleChart } from './MuscleChart';
import { MuscleHeatmap } from './MuscleHeatmap';
import { ExportCard, type ExportCardHandle } from './ExportCard';
import { PageHeader, MoreMenuItem, PeriodPicker, periodToDays, type TimePeriod } from '../common';
import { StrengthStandards } from '../progress/StrengthStandards';
import { TrackedExercises } from '../progress/ProgressList';
import styles from './Analytics.module.css';

export type { TimePeriod };

export function AnalyticsDashboard() {
  const [period, setPeriod] = useState<TimePeriod>('3M');
  const days = periodToDays(period);
  const exportRef = useRef<ExportCardHandle>(null);

  return (
    <div className={styles.container}>
      <PageHeader
        title="Stats"
        menu={(close) => (
          <MoreMenuItem onClick={() => { close(); exportRef.current?.exportImage(); }}>
            Share as image
          </MoreMenuItem>
        )}
      />

      <div className={styles.period}>
        <PeriodPicker value={period} onChange={setPeriod} />
      </div>

      <StatsCards days={days} />

      <MuscleHeatmap days={days} />

      <div className={styles.chartsGrid}>
        <VolumeChart days={days} />
        <FrequencyChart days={days} />
        <MuscleChart days={days} />
      </div>

      <StrengthStandards />

      <TrackedExercises />

      <ExportCard ref={exportRef} days={days} period={period} />
    </div>
  );
}
