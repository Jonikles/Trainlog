import styles from './Skeleton.module.css';

interface SkeletonProps {
  width?: string;
  height?: string;
  borderRadius?: string;
  className?: string;
}

/** Shimmer loading placeholder */
function Skeleton({
  width = '100%',
  height = '1rem',
  borderRadius = 'var(--radius-md)',
  className = '',
}: SkeletonProps) {
  return (
    <div
      className={`${styles.skeleton} ${className}`}
      style={{ width, height, borderRadius }}
    />
  );
}

/** Pre-built skeleton for a card-like row */
function SkeletonCard({ lines = 2 }: { lines?: number }) {
  return (
    <div className={styles.card}>
      <Skeleton width="60%" height="1rem" />
      {Array.from({ length: lines - 1 }).map((_, i) => (
        <Skeleton key={i} width={i % 2 === 0 ? '80%' : '40%'} height="0.75rem" />
      ))}
    </div>
  );
}

/** Multiple skeleton cards for a list */
export function SkeletonList({ count = 4, lines = 2 }: { count?: number; lines?: number }) {
  return (
    <div className={styles.list}>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} lines={lines} />
      ))}
    </div>
  );
}

interface SkeletonPageProps {
  /** Detail screens: a back link above the title */
  back?: boolean;
  /** A segmented switcher under the title (Train tabs, History view, Stats period) */
  tabs?: boolean;
  /** A search field and filter button */
  filter?: boolean;
  count?: number;
  lines?: number;
}

/** Placeholder shaped like a PageHeader screen, shown while a page loads */
export function SkeletonPage({ back, tabs, filter, count = 4, lines = 2 }: SkeletonPageProps) {
  return (
    <div className={styles.page} aria-busy="true" aria-label="Loading">
      <div className={styles.header}>
        {back && <div className={styles.backRow}><Skeleton width="72px" height="1rem" /></div>}
        <div className={styles.titleRow}><Skeleton width="45%" height="1.75rem" /></div>
      </div>
      {tabs && <Skeleton height="42px" />}
      {filter && (
        <div className={styles.filterRow}>
          <Skeleton height="46px" />
          <Skeleton width="46px" height="46px" />
        </div>
      )}
      <SkeletonList count={count} lines={lines} />
    </div>
  );
}
