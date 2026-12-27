import { describe, expect, it } from 'vitest';
import { pageShape } from './pageShape';

describe('pageShape', () => {
  it('gives Train lists tabs and a filter', () => {
    expect(pageShape('/exercises')).toEqual({ tabs: true, filter: true });
    expect(pageShape('/routines/')).toEqual({ tabs: true, filter: true });
  });

  it('gives top-level screens no back link', () => {
    expect(pageShape('/')).toEqual({});
    expect(pageShape('/running')).toEqual({});
    expect(pageShape('/analytics')).toEqual({ tabs: true });
  });

  it('treats nested and settings screens as detail screens', () => {
    expect(pageShape('/exercises/abc')).toEqual({ back: true });
    expect(pageShape('/history/abc/edit')).toEqual({ back: true });
    expect(pageShape('/settings')).toEqual({ back: true });
  });
});
