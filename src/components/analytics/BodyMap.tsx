import type { MuscleGroup } from '../../types/exercise';
import { formatMuscleGroup } from '../common/format';
import { BACK_SHAPES, FRONT_SHAPES, type BodyShape } from './bodyMapShapes';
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

/** Front or back of a body with every muscle group drawn as its own area on both sides */
export function BodyMap({ view, colorFor, selected, onSelect }: BodyMapProps) {
  const shapes = view === 'front' ? FRONT_SHAPES : BACK_SHAPES;

  const renderShape = (shape: BodyShape, key: string, transform?: string) => {
    const muscle = shape.muscle;
    if (!muscle) {
      return <path key={key} d={shape.d} transform={transform} className={styles.part} fill={MUSCLE_COLORS.part} />;
    }
    const isSelected = selected === muscle;
    return (
      <path
        key={key}
        d={shape.d}
        transform={transform}
        fill={colorFor(muscle) ?? MUSCLE_COLORS.body}
        className={`${styles.muscle} ${onSelect ? styles.tappable : ''} ${isSelected ? styles.selected : ''}`}
        onClick={onSelect ? () => onSelect(muscle) : undefined}
      >
        <title>{formatMuscleGroup(muscle)}</title>
      </path>
    );
  };

  return (
    <svg viewBox="40 4 120 372" className={styles.svg} role="img" aria-label={`Muscles, ${view}`}>
      {/* The same outlines underneath, slightly thicker, so the gaps read as one body */}
      <g className={styles.silhouette}>
        {shapes.map((s, i) => (
          <path key={`s${i}`} d={s.d} />
        ))}
        {shapes.filter((s) => !s.centred).map((s, i) => (
          <path key={`sm${i}`} d={s.d} transform={MIRROR} />
        ))}
      </g>
      {shapes.map((s, i) => renderShape(s, `l${i}`))}
      {shapes.filter((s) => !s.centred).map((s, i) => renderShape(s, `r${i}`, MIRROR))}
    </svg>
  );
}
