import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db';
import { Select, Button, Modal, PageHeader, FilterBar, type ActiveFilter } from '../common';
import { NAME_SORT_OPTIONS, nameSortLabel, type NameSort } from '../common/sort';
import { TrainTabs } from '../train/TrainTabs';
import { RoutineCard } from './RoutineCard';
import { RoutineForm, type RoutineFormData } from './RoutineForm';
import {
  useRoutines,
  createRoutine,
  type RoutineFilters,
} from '../../hooks/useRoutines';
import { useSetting } from '../../hooks/useSettings';
import { usePersistedState } from '../../hooks/usePersistedState';
import { useScrollRestore } from '../../hooks/useScrollRestore';
import type { RoutineType } from '../../types';
import styles from './RoutineList.module.css';


const DRAFT_ROUTINE_KEY = 'draftRoutineId';

export function RoutineList() {
  const navigate = useNavigate();
  useScrollRestore();
  const activeRoutineId = useSetting('activeRoutineId');
  const [searchQuery, setSearchQuery] = usePersistedState('routines.search', '');
  const [typeFilter, setTypeFilter] = usePersistedState<RoutineType | ''>('routines.type', '');
  const [sortOrder, setSortOrder] = usePersistedState<NameSort>('routines.sort', 'recent');

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const filters: RoutineFilters = {
    searchQuery,
    type: typeFilter || undefined,
  };

  const routines = useRoutines(filters);

  // Batch-fetch template names for all cards in one query
  const templateIdsKey = [
    ...new Set(routines.flatMap((r) => r.schedule.map((s) => s.templateId).filter((id): id is string => !!id))),
  ].sort().join(',');
  const templateNames = useLiveQuery(async () => {
    const ids = templateIdsKey ? templateIdsKey.split(',') : [];
    const templates = await db.templates.bulkGet(ids);
    const map = new Map<string, string>();
    for (const t of templates) if (t) map.set(t.id, t.name);
    return map;
  }, [templateIdsKey]);

  // If there's a draft routine in progress, redirect to it
  useEffect(() => {
    const draftId = sessionStorage.getItem(DRAFT_ROUTINE_KEY);
    if (draftId && routines.some((r) => r.id === draftId)) {
      navigate(`/routines/${draftId}`, { replace: true });
    }
  }, [routines, navigate]);

    const sortedRoutines = useMemo(() => {
        const list = [...routines];

        // Always put active routine first
        list.sort((a, b) => {
            if (a.id === activeRoutineId) return -1;
            if (b.id === activeRoutineId) return 1;

            switch (sortOrder) {
                case 'name-asc':
                    return a.name.localeCompare(b.name);
                case 'name-desc':
                    return b.name.localeCompare(a.name);
                case 'recent':
                default:
                    return b.updatedAt - a.updatedAt;
            }
        }); return list;
    }, [routines, sortOrder, activeRoutineId]);

  const handleCreate = async (data: RoutineFormData) => {
    setCreateError(null);
    try {
      const id = await createRoutine(data);
      setIsCreateModalOpen(false);
      // Mark as draft so navigating away and back returns here
      sessionStorage.setItem(DRAFT_ROUTINE_KEY, id);
      navigate(`/routines/${id}`);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create routine');
    }
  };

  const clearFilters = () => {
    setTypeFilter('');
    setSortOrder('recent');
  };

  const activeFilters: ActiveFilter[] = [];
  if (typeFilter) activeFilters.push({ key: 'type', label: typeFilter === 'fixed' ? 'Fixed' : 'Rolling', onRemove: () => setTypeFilter('') });
  if (sortOrder !== 'recent') activeFilters.push({ key: 'sort', label: nameSortLabel(sortOrder), onRemove: () => setSortOrder('recent') });

  return (
    <div className={styles.container}>
      <PageHeader
        title="Train"
        action={<Button size="sm" onClick={() => setIsCreateModalOpen(true)}>+ New</Button>}
      />
      <TrainTabs />

      <FilterBar
        search={searchQuery}
        onSearch={setSearchQuery}
        placeholder="Search routines"
        active={activeFilters}
        onClearAll={clearFilters}
        sheetTitle="Filter routines"
      >
        <Select
          label="Type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as RoutineType | '')}
          options={[
            { value: 'fixed', label: 'Fixed' },
            { value: 'rolling', label: 'Rolling' },
          ]}
          placeholder="All types"
        />
        <Select
          label="Sort by"
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value as NameSort)}
          options={NAME_SORT_OPTIONS}
        />
      </FilterBar>

      <div className={styles.toggleRow}>
        <span className={styles.count}>
          <span className="num">{routines.length}</span> routines
        </span>
      </div>

    <div className={styles.list}>
        {sortedRoutines.map((routine) => (
            <div
                key={routine.id}
                className={`${styles.cardWrapper} ${routine.id === activeRoutineId ? styles.activeWrapper : ''}`}
            >
                <RoutineCard
                    routine={routine}
                    templateNames={templateNames}
                    isActive={routine.id === activeRoutineId}
                    onClick={() => navigate(`/routines/${routine.id}`)}
                />
            </div>
        ))}
        {sortedRoutines.length === 0 && (
            <p className={styles.empty}>
                {searchQuery || typeFilter
                    ? 'No routines match your filters.'
                    : 'No routines yet. Create one to get started.'}
            </p>
        )}
    </div>

      {/* Create Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="New Routine"
      >
        <RoutineForm
          onSubmit={handleCreate}
          onCancel={() => setIsCreateModalOpen(false)}
          error={createError}
        />
      </Modal>
    </div>
  );
}
