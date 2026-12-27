import { describe, expect, it } from 'vitest';
import { rollingSlotForDay } from './calendar';

describe('rollingSlotForDay', () => {
  it('puts the saved position on today when today is not dealt with yet', () => {
    expect(rollingSlotForDay(4, 2, 0, false)).toBe(2);
    expect(rollingSlotForDay(4, 2, 1, false)).toBe(3);
    expect(rollingSlotForDay(4, 2, 2, false)).toBe(0);
  });

  it('puts the saved position on tomorrow once today is dealt with', () => {
    expect(rollingSlotForDay(4, 2, 0, true)).toBeNull();
    expect(rollingSlotForDay(4, 2, 1, true)).toBe(2);
    expect(rollingSlotForDay(4, 2, 2, true)).toBe(3);
  });

  it('wraps around the schedule', () => {
    expect(rollingSlotForDay(3, 2, 30, false)).toBe((2 + 30) % 3);
    expect(rollingSlotForDay(3, 7, 0, false)).toBe(1);
  });

  it('gives nothing for past days or an empty schedule', () => {
    expect(rollingSlotForDay(4, 2, -1, false)).toBeNull();
    expect(rollingSlotForDay(0, 0, 3, false)).toBeNull();
  });
});
