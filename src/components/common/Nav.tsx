import type { ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useActiveSession } from '../../hooks/useSessions';
import styles from './Nav.module.css';

export type IconName = 'home' | 'workout' | 'history' | 'analytics' | 'exercises' | 'running' | 'settings' | 'bell';

/** Simple 24px stroke icons (inline, no icon library) */
const ICON_PATHS: Record<IconName, ReactNode> = {
  home: (
    <>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9v10.5a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9" />
    </>
  ),
  workout: <path d="M7 4.5v15a.8.8 0 0 0 1.2.7l12-7.5a.8.8 0 0 0 0-1.4l-12-7.5A.8.8 0 0 0 7 4.5Z" />,
  history: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>
  ),
  analytics: (
    <>
      <path d="M4 20h16" />
      <rect x="5.5" y="11" width="3" height="6" rx="1" />
      <rect x="10.5" y="5" width="3" height="12" rx="1" />
      <rect x="15.5" y="8" width="3" height="9" rx="1" />
    </>
  ),
  exercises: (
    <>
      <path d="M6.5 6.5v11M17.5 6.5v11M6.5 12h11" />
      <path d="M3.5 9v6M20.5 9v6" />
    </>
  ),
  running: (
    <>
      <circle cx="14.5" cy="4.5" r="2" />
      <path d="m9 21 2.5-5.5 3 2.5V22" />
      <path d="M6 12.5 8.5 9l4-1 2.5 3.5 3 1" />
      <path d="m12.5 8-1 7.5" />
    </>
  ),
  bell: (
    <>
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
    </>
  ),
};

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {ICON_PATHS[name]}
    </svg>
  );
}

/** Each tab owns the paths that belong to it, so it stays lit on detail screens */
const tabs: { to: string; label: string; icon: IconName; paths: string[] }[] = [
  { to: '/routines', label: 'Train', icon: 'exercises', paths: ['/routines', '/templates', '/exercises', '/progressions'] },
  { to: '/running', label: 'Run', icon: 'running', paths: ['/running'] },
  { to: '/history', label: 'History', icon: 'history', paths: ['/history'] },
  { to: '/analytics', label: 'Stats', icon: 'analytics', paths: ['/analytics'] },
];

function ownsPath(paths: string[], pathname: string): boolean {
  return paths.some((p) => pathname === p || pathname.startsWith(p + '/'));
}

export function Nav() {
  const activeSession = useActiveSession();
  const { pathname } = useLocation();

  // First tab: the live workout while one is running, otherwise Today. Tapping it on the
  // workout screen itself goes to Today, where the workout can be resumed.
  const first: { to: string; label: string; icon: IconName } = activeSession
    ? { to: pathname === '/workout' ? '/' : '/workout', label: 'Workout', icon: 'workout' }
    : { to: '/', label: 'Today', icon: 'home' };
  const firstActive = pathname === '/' || pathname === '/workout' || ownsPath(['/settings'], pathname);

  return (
    <nav className={styles.mobileNav}>
      <NavLink
        to={first.to}
        className={`${styles.mobileTab} ${firstActive ? styles.mobileTabActive : ''} ${activeSession ? styles.mobileTabLive : ''}`}
      >
        <span className={styles.mobileTabIcon}>
          <Icon name={first.icon} />
          {activeSession && <span className={styles.liveBadge} aria-hidden="true" />}
        </span>
        <span className={styles.mobileTabLabel}>{first.label}</span>
      </NavLink>

      {tabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          className={`${styles.mobileTab} ${ownsPath(tab.paths, pathname) ? styles.mobileTabActive : ''}`}
        >
          <span className={styles.mobileTabIcon}><Icon name={tab.icon} /></span>
          <span className={styles.mobileTabLabel}>{tab.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
