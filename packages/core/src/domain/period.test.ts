import { describe, expect, it } from 'vitest';

import { isPeriodStart } from './period.js';

describe('isPeriodStart', () => {
  it.each([
    ['weekly', '2026-12-07'],
    ['monthly', '2026-11-01'],
    ['quarterly', '2026-10-01'],
    ['annual', '2026-01-01'],
  ] as const)('accepts the first day of a %s period', (frequency, date) => {
    expect(isPeriodStart(frequency, date)).toBe(true);
  });

  it.each([
    ['weekly', '2026-12-11'],
    ['monthly', '2026-11-30'],
    ['quarterly', '2026-11-01'],
    ['quarterly', '2026-10-02'],
    ['annual', '2026-04-01'],
    ['monthly', '2026-13-01'],
    ['monthly', '2026-04-31'],
    ['monthly', '2026-04'],
  ] as const)('refuses another day for a %s period: %s', (frequency, date) => {
    expect(isPeriodStart(frequency, date)).toBe(false);
  });
});
