import { NavLink } from 'react-router-dom';
import styles from '../common/Segmented.module.css';

const SECTIONS = [
  { to: '/routines', label: 'Routines' },
  { to: '/templates', label: 'Templates' },
  { to: '/exercises', label: 'Exercises' },
  { to: '/progressions', label: 'Progressions' },
];

/** Switches between the four lists under the Train tab */
export function TrainTabs() {
  return (
    <nav className={`${styles.group} ${styles.spaced} ${styles.compact}`} aria-label="Train sections">
      {SECTIONS.map((s) => (
        <NavLink
          key={s.to}
          to={s.to}
          replace
          className={({ isActive }) => `${styles.option} ${styles.link} ${isActive ? styles.active : ''}`}
        >
          {s.label}
        </NavLink>
      ))}
    </nav>
  );
}
