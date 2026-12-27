import { useState, type ReactNode } from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import styles from './FilterBar.module.css';

export interface ActiveFilter {
  key: string;
  label: string;
  onRemove: () => void;
}

interface FilterBarProps {
  search: string;
  onSearch: (value: string) => void;
  placeholder: string;
  /** Filters currently applied, shown as removable chips under the search field */
  active?: ActiveFilter[];
  onClearAll?: () => void;
  /** Filter controls, shown in a sheet behind the Filter button. Omit for search only. */
  children?: ReactNode;
  sheetTitle?: string;
}

/** The one search-and-filter pattern every list uses */
export function FilterBar({
  search,
  onSearch,
  placeholder,
  active = [],
  onClearAll,
  children,
  sheetTitle = 'Filter',
}: FilterBarProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className={styles.bar}>
      <div className={styles.row}>
        <label className={styles.search}>
          <svg className={styles.searchIcon} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <span className="sr-only">{placeholder}</span>
          <input
            type="search"
            className={styles.input}
            placeholder={placeholder}
            value={search}
            onChange={(e) => onSearch(e.target.value)}
          />
          {search && (
            <button type="button" className={styles.clear} onClick={() => onSearch('')} aria-label="Clear search">
              ×
            </button>
          )}
        </label>
        {children && (
          <button
            type="button"
            className={`${styles.filterBtn} ${active.length > 0 ? styles.filterBtnActive : ''}`}
            onClick={() => setOpen(true)}
            aria-label={active.length > 0 ? `Filter, ${active.length} applied` : 'Filter'}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <line x1="4" y1="6" x2="20" y2="6" />
              <line x1="7" y1="12" x2="17" y2="12" />
              <line x1="10" y1="18" x2="14" y2="18" />
            </svg>
            {active.length > 0 && <span className={`num ${styles.count}`}>{active.length}</span>}
          </button>
        )}
      </div>

      {active.length > 0 && (
        <div className={styles.chips}>
          {active.map((f) => (
            <button key={f.key} type="button" className={styles.chip} onClick={f.onRemove} aria-label={`Remove filter ${f.label}`}>
              {f.label}
              <span aria-hidden="true" className={styles.chipX}>×</span>
            </button>
          ))}
          {active.length > 1 && onClearAll && (
            <button type="button" className={styles.clearAll} onClick={onClearAll}>
              Clear all
            </button>
          )}
        </div>
      )}

      {children && (
        <Modal isOpen={open} onClose={() => setOpen(false)} title={sheetTitle}>
          <div className={styles.sheet}>
            {children}
            <div className={styles.sheetActions}>
              {onClearAll && (
                <Button variant="ghost" onClick={onClearAll} disabled={active.length === 0}>
                  Clear all
                </Button>
              )}
              <Button onClick={() => setOpen(false)}>Done</Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
