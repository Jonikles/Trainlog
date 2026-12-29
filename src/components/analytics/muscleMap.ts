import type { MuscleGroup } from '../../types/exercise';

/** Body map colours (dark UI only): untrained muscle, highlighted muscle, body and non-muscle parts, lines */
export const MUSCLE_COLORS = {
  body: '#2a333d',
  highlight: '#ef4444',
  part: '#1e252d',
  line: '#4a5664',
} as const;

/** Heatmap tier colors, index 0 = tier 1 (minimal) … index 4 = tier 5 (highest) */
export const TIER_COLORS = [
  '#4a6670', // tier 1: dim blue-gray
  '#22c55e', // tier 2: green
  '#eab308', // tier 3: yellow
  '#f97316', // tier 4: orange
  '#ef4444', // tier 5: red
];

export const TIER_LABELS = [
  { color: TIER_COLORS[4], label: 'Most' },
  { color: TIER_COLORS[3], label: 'High' },
  { color: TIER_COLORS[2], label: 'Moderate' },
  { color: TIER_COLORS[1], label: 'Low' },
  { color: TIER_COLORS[0], label: 'Minimal' },
];

/** Tier 1-5 for a share of the most-trained muscle (value / max) */
export function tierFor(ratio: number): number {
  if (ratio > 0.85) return 5;
  if (ratio > 0.65) return 4;
  if (ratio > 0.40) return 3;
  if (ratio > 0.20) return 2;
  return 1;
}

/**
 * Tier per trained muscle, from sets. Sets rather than volume so bodyweight and
 * timed work (holds, which have no volume) count the same as loaded work.
 */
export function muscleTiers(
  distribution: ReadonlyArray<{ muscleGroup: string; sets: number }>
): Map<MuscleGroup, number> {
  const max = Math.max(...distribution.map((d) => d.sets), 1);
  const tiers = new Map<MuscleGroup, number>();
  for (const d of distribution) {
    if (d.sets > 0) tiers.set(d.muscleGroup as MuscleGroup, tierFor(d.sets / max));
  }
  return tiers;
}

/** Every muscle group, by body region, for the full list under the map */
export const MUSCLE_REGIONS: { label: string; muscles: MuscleGroup[] }[] = [
  { label: 'Chest', muscles: ['upper-chest', 'mid-chest', 'lower-chest'] },
  { label: 'Shoulders', muscles: ['front-delts', 'side-delts', 'rear-delts'] },
  { label: 'Back', muscles: ['traps', 'rhomboids', 'lats-upper', 'lats-lower', 'erector-spinae'] },
  { label: 'Arms', muscles: ['biceps', 'triceps', 'forearms', 'brachioradialis'] },
  { label: 'Core', muscles: ['upper-abs', 'lower-abs', 'obliques'] },
  { label: 'Legs', muscles: ['quads', 'hamstrings', 'glutes', 'adductors', 'abductors', 'calves'] },
  { label: 'Neck', muscles: ['neck'] },
];
