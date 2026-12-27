export type TimePeriod = '1W' | '1M' | '3M' | '6M' | '1Y' | 'ALL';

export const PERIOD_OPTIONS: readonly { value: TimePeriod; label: string }[] = [
  { value: '1W', label: '1W' },
  { value: '1M', label: '1M' },
  { value: '3M', label: '3M' },
  { value: '6M', label: '6M' },
  { value: '1Y', label: '1Y' },
  { value: 'ALL', label: 'All' },
];

/** Number of days a period covers (0 = all time) */
export function periodToDays(period: TimePeriod): number {
  switch (period) {
    case '1W': return 7;
    case '1M': return 30;
    case '3M': return 90;
    case '6M': return 182;
    case '1Y': return 365;
    case 'ALL': return 0;
  }
}
