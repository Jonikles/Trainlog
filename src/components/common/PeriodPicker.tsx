import { Segmented } from './Segmented';
import { PERIOD_OPTIONS, type TimePeriod } from './period';

/** The one time-range picker used by every chart screen */
export function PeriodPicker({ value, onChange }: { value: TimePeriod; onChange: (p: TimePeriod) => void }) {
  return <Segmented label="Time period" options={PERIOD_OPTIONS} value={value} onChange={onChange} />;
}
