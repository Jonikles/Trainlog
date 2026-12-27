import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { MoreMenu } from './MoreMenu';
import styles from './PageHeader.module.css';

interface PageHeaderProps {
  title: ReactNode;
  /** Small line above the title (date, category) */
  eyebrow?: ReactNode;
  /**
   * Shows a back button. Goes back in history when the user came from inside the
   * app, otherwise to this path (a page opened from a link or after a reload).
   */
  back?: string;
  /** Replaces the back behaviour (e.g. to warn about an unfinished draft) */
  onBack?: () => void;
  /** The page's one primary action, at the top right */
  action?: ReactNode;
  /** Everything else goes in the ⋯ menu; receives `close` */
  menu?: (close: () => void) => ReactNode;
  /** Content under the title (subtitle, chips) */
  children?: ReactNode;
}

/** React Router stores the position in its own history stack in history.state.idx */
function canGoBack(): boolean {
  const state = window.history.state as { idx?: number } | null;
  return (state?.idx ?? 0) > 0;
}

/** The one header every screen uses: back · title · primary action · ⋯ menu */
export function PageHeader({ title, eyebrow, back, onBack, action, menu, children }: PageHeaderProps) {
  const navigate = useNavigate();
  const hasTools = action !== undefined || menu !== undefined;

  const tools = hasTools && (
    <div className={styles.tools}>
      {action}
      {menu && <MoreMenu>{menu}</MoreMenu>}
    </div>
  );

  const goBack = () => {
    if (onBack) onBack();
    else if (canGoBack()) navigate(-1);
    else if (back) navigate(back, { replace: true });
  };

  return (
    <header className={styles.header}>
      {back !== undefined && (
        <div className={styles.topBar}>
          <button type="button" className={styles.back} onClick={goBack}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="15 18 9 12 15 6" />
            </svg>
            Back
          </button>
          {tools}
        </div>
      )}
      <div className={styles.titleRow}>
        <div className={styles.titleBlock}>
          {eyebrow && <span className={`eyebrow ${styles.eyebrow}`}>{eyebrow}</span>}
          <h1 className={`page-title ${styles.title}`}>{title}</h1>
        </div>
        {back === undefined && tools}
      </div>
      {children}
    </header>
  );
}
