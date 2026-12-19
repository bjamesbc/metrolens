import { describe, expect, it } from 'vitest';

import { METRICS } from '../domain/metric.js';
import { inputJsonSchema } from './contract.js';
import { getMetricSeries } from './get-metric-series.js';

const schema = inputJsonSchema(getMetricSeries);

describe('get_metric_series', () => {
  it('asks only for a metric and a place', () => {
    expect(schema.required).toEqual(['metric', 'geography']);
  });

  it('describes every argument, because a model has no other context', () => {
    for (const property of Object.values(schema.properties ?? {})) {
      expect(property).toHaveProperty('description');
    }
  });

  it.each(METRICS)('tells the model how to read $id', ({ id, unit, frequency }) => {
    const entry = `"${id}": `;
    const description = getMetricSeries.input.shape.metric.description ?? '';
    const [, text = ''] = description.split(entry);
    expect(text).toContain(`(unit: ${unit}; ${frequency}; not seasonally adjusted;`);
  });

  it.each(['us', '3806', '380600'])('refuses "%s", which is not a CBSA code', (geography) => {
    const call = { metric: 'unemployment_rate', geography };
    expect(getMetricSeries.input.safeParse(call).success).toBe(false);
  });

  it.each(['from', 'to'])('refuses a date that does not exist in "%s"', (name) => {
    const call = { metric: 'unemployment_rate', geography: 'US', [name]: '2026-02-30' };
    expect(getMetricSeries.input.safeParse(call).success).toBe(false);
  });

  it('accepts a range of a single day', () => {
    const day = '2026-01-01';
    const call = { metric: 'unemployment_rate', geography: 'US', from: day, to: day };
    expect(getMetricSeries.input.safeParse(call).success).toBe(true);
  });
});
