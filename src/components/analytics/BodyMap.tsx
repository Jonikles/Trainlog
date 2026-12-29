import { useId } from 'react';
import type { MuscleGroup } from '../../types/exercise';
import { formatMuscleGroup } from '../common/format';
import { BACK_LINES, BACK_SHAPES, BODY_OUTLINE, FRONT_LINES, FRONT_SHAPES, type BodyShape } from './bodyMapShapes';
import { MUSCLE_COLORS } from './muscleMap';
import styles from './BodyMap.module.css';

interface BodyMapProps {
  view: 'front' | 'back';
  /** Colour for a muscle, or undefined to leave it in the base colour */
  colorFor: (muscle: MuscleGroup) => string | undefined;
  selected?: MuscleGroup | null;
  onSelect?: (muscle: MuscleGroup) => void;
}

const MIRROR = 'matrix(-1 0 0 1 200 0)';
const SIDES = [undefined, MIRROR];

/** Front or back of a body with every muscle group drawn as its own area on both sides */
export function BodyMap({ view, colorFor, selected, onSelect }: BodyMapProps) {
  // useId output has characters that break url(#…), so keep only safe ones
  const clipId = `body-clip-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  const shapes = view === 'front' ? FRONT_SHAPES : BACK_SHAPES;
  const lines = view === 'front' ? FRONT_LINES : BACK_LINES;
  const selectedShapes = selected ? shapes.filter((s) => s.muscle === selected) : [];

  const renderShape = (shape: BodyShape, i: number, transform?: string) => {
    const muscle = shape.muscle;
    const key = `${i}${transform ? 'r' : 'l'}`;
    if (!muscle) {
      return <path key={key} d={shape.d} transform={transform} className={styles.shape} fill={MUSCLE_COLORS.part} />;
    }
    return (
      <path
        key={key}
        d={shape.d}
        transform={transform}
        fill={colorFor(muscle) ?? MUSCLE_COLORS.body}
        className={`${styles.shape} ${onSelect ? styles.tappable : ''}`}
        onClick={onSelect ? () => onSelect(muscle) : undefined}
      >
        <title>{formatMuscleGroup(muscle)}</title>
      </path>
    );
  };

  return (
    <svg
      viewBox="4 4 192 390"
      className={styles.svg}
      role="img"
      aria-label={`Muscles, ${view}`}
      style={{ '--body-line': MUSCLE_COLORS.line } as React.CSSProperties}
    >
      <defs>
        <clipPath id={clipId}>
          <path d={BODY_OUTLINE} />
        </clipPath>
      </defs>
      <path d={BODY_OUTLINE} fill={MUSCLE_COLORS.part} />
      <g clipPath={`url(#${clipId})`}>
        {SIDES.map((t) => shapes.map((s, i) => renderShape(s, i, t)))}
        {SIDES.map((t) => lines.map((d, i) => <path key={`${i}${t ?? ''}`} d={d} transform={t} className={styles.line} />))}
        {/* Drawn last so the outline sits on top of the neighbouring muscles */}
        {SIDES.map((t) => selectedShapes.map((s, i) => (
          <path key={`sel${i}${t ?? ''}`} d={s.d} transform={t} className={styles.selected} />
        )))}
      </g>
      <path d={BODY_OUTLINE} className={styles.outline} />
    </svg>
  );
}
