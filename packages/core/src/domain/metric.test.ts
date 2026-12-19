import { describe, expect, it } from 'vitest';

import { METRICS } from './metric.js';

describe('the metric catalog', () => {
  it('never uses an id twice', () => {
    expect(new Set(METRICS.map((metric) => metric.id)).size).toBe(METRICS.length);
  });

  it.each(METRICS)('says what $id is a percent of, or an index from', ({ unit }) => {
    expect(unit).toMatch(/^percent (of|per) .+|^index, .+ = 100$/);
  });
});
