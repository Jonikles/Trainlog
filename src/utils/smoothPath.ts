/** A point [x, y], or [x, y, 1] for a sharp corner instead of a smooth curve */
export type PathPoint = readonly [number, number] | readonly [number, number, 1];

const round = (v: number) => Math.round(v * 10) / 10;

/**
 * Closed SVG path through the points, smoothed with a Catmull-Rom spline.
 * Lets a drawing be written as a short list of points instead of hand-tuned Bézier handles.
 */
export function smoothPath(points: readonly PathPoint[]): string {
  const n = points.length;
  if (n === 0) return '';
  const k = 1 / 6;
  let d = `M${round(points[0][0])} ${round(points[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    // A corner keeps its control point on itself, so the curve leaves it at an angle
    const c1 = p1[2] ? p1 : [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k];
    const c2 = p2[2] ? p2 : [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k];
    d += `C${round(c1[0])} ${round(c1[1])} ${round(c2[0])} ${round(c2[1])} ${round(p2[0])} ${round(p2[1])}`;
  }
  return `${d}Z`;
}

/** A left-half outline (top and bottom points on x = mirrorX) joined with its mirror image */
export function mirrorOutline(half: readonly PathPoint[], mirrorX: number): PathPoint[] {
  const left = half.map(([x, y]) => [x, y] as const);
  const right = left.slice(1, -1).reverse().map(([x, y]) => [2 * mirrorX - x, y] as const);
  return [...left, ...right];
}
