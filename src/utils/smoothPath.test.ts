import { describe, expect, it } from 'vitest';
import { mirrorOutline, smoothPath } from './smoothPath';

describe('smoothPath', () => {
  it('passes through every point and closes', () => {
    const d = smoothPath([[0, 0], [10, 0], [10, 10], [0, 10]]);
    expect(d.startsWith('M0 0C')).toBe(true);
    expect(d.endsWith('0 0Z')).toBe(true);
    expect(d.match(/C/g)).toHaveLength(4);
    for (const end of ['10 0C', '10 10C', '0 10C']) expect(d).toContain(end);
  });

  it('puts control points on a corner point', () => {
    const d = smoothPath([[0, 0, 1], [10, 0], [5, 10]]);
    expect(d.startsWith('M0 0C0 0 ')).toBe(true);
  });

  it('returns an empty path for no points', () => {
    expect(smoothPath([])).toBe('');
  });
});

describe('mirrorOutline', () => {
  it('adds the mirrored inner points in reverse order without corner flags', () => {
    expect(mirrorOutline([[100, 0, 1], [90, 10], [80, 20], [100, 30, 1]], 100)).toEqual([
      [100, 0], [90, 10], [80, 20], [100, 30], [120, 20], [110, 10],
    ]);
  });
});
