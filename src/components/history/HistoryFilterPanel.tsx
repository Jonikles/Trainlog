import { useMemo } from 'react';
import { Input, Select, FilterBar, type ActiveFilter } from '../common';
import type { HistoryFilters } from './useHistoryFilters';
import { formatDateInputValue } from '../common/format';
import styles from './SessionHistory.module.css';

interface HistoryFilterPanelProps {
  filters: HistoryFilters;
}

const SORT_OPTIONS = [
  { value: 'date-desc', label: 'Newest first' },
  { value: 'date-asc', label: 'Oldest first' },
  { value: 'duration-desc', label: 'Longest first' },
  { value: 'duration-asc', label: 'Shortest first' },
  { value: 'prs-desc', label: 'Most PRs first' },
];

const DATE_OPTIONS = [
  { value: 'week', label: 'Past week' },
  { value: 'month', label: 'Past month' },
  { value: '3months', label: 'Past 3 months' },
  { value: '6months', label: 'Past 6 months' },
  { value: 'year', label: 'Past year' },
  { value: 'custom', label: 'Custom range…' },
];

const PR_LABELS: Record<string, string> = {
  any: 'Any PR', none: 'No PR', weight: 'Weight PR', reps: 'Reps PR', progression: 'Progression',
};

function rangeLabel(name: string, min: string, max: string): string {
  if (min && max) return `${name} ${min}–${max}`;
  return min ? `${name} ≥ ${min}` : `${name} ≤ ${max}`;
}

/** Search plus the shared Filter sheet, with every applied filter shown as a chip */
export function HistoryFilterPanel({ filters: f }: HistoryFilterPanelProps) {
  // Today as YYYY-MM-DD for date input max constraint
  const todayStr = useMemo(() => formatDateInputValue(new Date()), []);

  const active: ActiveFilter[] = [];
  if (f.sortBy !== 'date-desc') {
    active.push({ key: 'sort', label: SORT_OPTIONS.find((o) => o.value === f.sortBy)?.label ?? f.sortBy, onRemove: () => f.setSortBy('date-desc') });
  }
  if (f.routineFilter) {
    const label = f.routineFilter === 'blank' ? 'Blank workouts' : f.routines.find((r) => r.id === f.routineFilter)?.name ?? 'Routine';
    active.push({ key: 'routine', label, onRemove: () => f.setRoutineFilter('') });
  }
  if (f.dateFilter) {
    const label = f.isCustomRange
      ? `${f.dateFrom || '…'} → ${f.dateTo || '…'}`
      : DATE_OPTIONS.find((o) => o.value === f.dateFilter)?.label ?? f.dateFilter;
    active.push({ key: 'date', label, onRemove: () => { f.setDateFilter(''); f.setDateFrom(''); f.setDateTo(''); } });
  }
  if (f.minDuration || f.maxDuration) {
    active.push({ key: 'dur', label: rangeLabel('Min', f.minDuration, f.maxDuration), onRemove: () => { f.setMinDuration(''); f.setMaxDuration(''); } });
  }
  if (f.minSets || f.maxSets) {
    active.push({ key: 'sets', label: rangeLabel('Sets', f.minSets, f.maxSets), onRemove: () => { f.setMinSets(''); f.setMaxSets(''); } });
  }
  if (f.prFilter) {
    const ex = f.prExerciseFilter ? f.exercisesWithPRs?.find((e) => e.id === f.prExerciseFilter)?.name : undefined;
    active.push({ key: 'pr', label: (PR_LABELS[f.prFilter] ?? f.prFilter) + (ex ? `: ${ex}` : ''), onRemove: () => { f.setPrFilter(''); f.setPrExerciseFilter(''); } });
  }
  if (f.exerciseFilters.length > 0) {
    active.push({
      key: 'ex',
      label: `${f.exerciseFilters.length} exercise${f.exerciseFilters.length === 1 ? '' : 's'}${f.exerciseFilters.length > 1 ? ` (${f.exerciseFilterMode})` : ''}`,
      onRemove: () => f.setExerciseFilters([]),
    });
  }

  const clearAll = () => {
    for (const a of active) a.onRemove();
  };

  return (
    <FilterBar
      search={f.searchQuery}
      onSearch={f.setSearchQuery}
      placeholder="Search workouts and runs"
      active={active}
      onClearAll={clearAll}
      sheetTitle="Filter and sort"
    >
      <div className={styles.prFilter}>
        <label className={styles.filterLabel}>Sort</label>
        <Select value={f.sortBy} onChange={(e) => f.setSortBy(e.target.value)} options={SORT_OPTIONS} />
      </div>
      <div className={styles.filterGrid}>
        <div className={styles.prFilter}>
          <label className={styles.filterLabel}>Routine</label>
          <Select
            value={f.routineFilter}
            onChange={(e) => f.setRoutineFilter(e.target.value)}
            options={[
              { value: 'blank', label: 'Blank Workouts' },
              ...f.routines.map((r) => ({ value: r.id, label: r.name })),
            ]}
            placeholder="All routines"
          />
        </div>
        <div className={styles.prFilter}>
          <label className={styles.filterLabel}>Date</label>
          <Select
            value={f.dateFilter}
            onChange={(e) => {
              f.setDateFilter(e.target.value);
              if (e.target.value !== 'custom') {
                f.setDateFrom('');
                f.setDateTo('');
              }
            }}
            options={DATE_OPTIONS}
            placeholder="All time"
          />
        </div>
      </div>

      {f.isCustomRange && (
        <div className={styles.customDateRow}>
          <div className={styles.dateField}>
            <label className={styles.filterLabel}>From</label>
            <Input
              type="date"
              value={f.dateFrom}
              onChange={(e) => f.setDateFrom(e.target.value)}
              max={f.dateTo || todayStr}
            />
          </div>
          <div className={styles.dateField}>
            <label className={styles.filterLabel}>To</label>
            <Input
              type="date"
              value={f.dateTo}
              onChange={(e) => f.setDateTo(e.target.value)}
              min={f.dateFrom || undefined}
              max={todayStr}
            />
          </div>
        </div>
      )}

      <div className={styles.filterGrid}>
        <div className={styles.rangeFilter}>
          <label className={styles.filterLabel}>Duration (min)</label>
          <div className={styles.rangeInputs}>
            <Input
              type="number"
              inputMode="numeric"
              placeholder="Min"
              value={f.minDuration}
              onChange={(e) => f.setMinDuration(e.target.value)}
              min={0}
            />
            <span className={styles.rangeSeparator}>–</span>
            <Input
              type="number"
              inputMode="numeric"
              placeholder="Max"
              value={f.maxDuration}
              onChange={(e) => f.setMaxDuration(e.target.value)}
              min={0}
            />
          </div>
        </div>
        <div className={styles.rangeFilter}>
          <label className={styles.filterLabel}>Sets</label>
          <div className={styles.rangeInputs}>
            <Input
              type="number"
              inputMode="numeric"
              placeholder="Min"
              value={f.minSets}
              onChange={(e) => f.setMinSets(e.target.value)}
              min={0}
            />
            <span className={styles.rangeSeparator}>–</span>
            <Input
              type="number"
              inputMode="numeric"
              placeholder="Max"
              value={f.maxSets}
              onChange={(e) => f.setMaxSets(e.target.value)}
              min={0}
            />
          </div>
        </div>
        <div className={styles.prFilter}>
          <label className={styles.filterLabel}>PR</label>
          <Select
            value={f.prFilter}
            onChange={(e) => {
              f.setPrFilter(e.target.value);
              if (!e.target.value || e.target.value === 'none') f.setPrExerciseFilter('');
            }}
            options={[
              { value: 'any', label: 'Any PR' },
              { value: 'none', label: 'No PR' },
              { value: 'weight', label: 'Weight PR' },
              { value: 'reps', label: 'Reps PR' },
              { value: 'progression', label: 'Progression' },
            ]}
            placeholder="All"
          />
        </div>
        {f.prFilter && f.prFilter !== 'none' && (
          <div className={styles.prFilter}>
            <label className={styles.filterLabel}>PR exercise</label>
            <Select
              value={f.prExerciseFilter}
              onChange={(e) => f.setPrExerciseFilter(e.target.value)}
              options={(f.exercisesWithPRs ?? []).map((ex) => ({ value: ex.id, label: ex.name }))}
              placeholder="All exercises"
            />
          </div>
        )}
      </div>

      {/* Exercise multi-select — collapsible chip section */}
      <div className={styles.exerciseFilterSection}>
        <button
          type="button"
          className={styles.exerciseFilterToggle}
          onClick={() => f.setIsExerciseFilterOpen(!f.isExerciseFilterOpen)}
          aria-expanded={f.isExerciseFilterOpen}
        >
          <span className={styles.exerciseFilterLabel}>
            Exercises{f.exerciseFilters.length > 0 ? `: ${f.exerciseFilters.length} selected` : ''}
          </span>
          <span className={styles.chevron} aria-hidden="true">{f.isExerciseFilterOpen ? '▲' : '▼'}</span>
        </button>

        {f.isExerciseFilterOpen && (
          <div className={styles.exerciseFilterDropdown}>
            {f.exerciseFilters.length > 1 && (
              <div className={styles.filterModeRow}>
                <span className={styles.filterModeLabel}>Match:</span>
                <div className={styles.filterModeToggle}>
                  <button
                    type="button"
                    className={`${styles.modeButton} ${f.exerciseFilterMode === 'any' ? styles.modeActive : ''}`}
                    onClick={() => f.setExerciseFilterMode('any')}
                  >
                    ANY
                  </button>
                  <button
                    type="button"
                    className={`${styles.modeButton} ${f.exerciseFilterMode === 'all' ? styles.modeActive : ''}`}
                    onClick={() => f.setExerciseFilterMode('all')}
                  >
                    ALL
                  </button>
                </div>
              </div>
            )}
            <Input
              placeholder="Search exercises..."
              value={f.exerciseSearchQuery}
              onChange={(e) => f.setExerciseSearchQuery(e.target.value)}
            />
            <div className={styles.exerciseChips}>
              {f.filteredExerciseChips.map((ex) => (
                <button
                  type="button"
                  key={ex.id}
                  className={`${styles.exerciseChip} ${f.exerciseFilters.includes(ex.id) ? styles.exerciseChipActive : ''}`}
                  onClick={() => f.toggleExerciseFilter(ex.id)}
                >
                  {ex.name}
                </button>
              ))}
              {f.filteredExerciseChips.length === 0 && (
                <span className={styles.noChips}>No exercises match</span>
              )}
            </div>
            {f.exerciseFilters.length > 0 && (
              <button
                type="button"
                className={styles.clearChipsBtn}
                onClick={() => { f.setExerciseFilters([]); f.setExerciseSearchQuery(''); }}
              >
                Clear exercise filters
              </button>
            )}
          </div>
        )}
      </div>

    </FilterBar>
  );
}
