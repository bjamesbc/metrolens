import { z } from 'zod';

import { FREQUENCIES } from '../domain/frequency.js';
import { type Metric, METRICS } from '../domain/metric.js';
import type { ToolContract } from './contract.js';

const metric = z
  .enum(METRICS.map((entry) => entry.id))
  .describe(`The metric. ${METRICS.map(describeMetric).join(' ')}`);

const geography = z
  .string()
  .regex(/^(US|\d{5})$/, 'Use a 5-digit CBSA code, or "US" for a national series.')
  .describe(
    'The place: a metro\'s 5-digit CBSA code, such as "38060" for Phoenix, or "US" for a national series.',
  );

const transform = z.enum(['level', 'yoy_percent', 'indexed']);

const input = z
  .strictObject({
    metric,
    geography,
    from: z.iso
      .date()
      .optional()
      .describe(
        'First day of the range (YYYY-MM-DD). Every period that overlaps the range is returned, so the same date in "from" and "to" returns the period that contains it. Leave it out to start at the first period available. Must not be later than "to".',
      ),
    to: z.iso
      .date()
      .optional()
      .describe(
        'Last day of the range (YYYY-MM-DD). Leave it out to end at the latest period available.',
      ),
    transform: transform
      .default('level')
      .describe(
        '"level": the values as published. "yoy_percent": percent change from the same period a year earlier, which may be before "from". For a rate this is not a difference in percentage points: 4.0 to 4.4 percent gives 10. "indexed": rescaled so that the first returned period is 100, to compare growth.',
      ),
  })
  // Dates in this format sort correctly as text.
  .refine(({ from, to }) => from === undefined || to === undefined || from <= to, {
    path: ['from'],
    error: '"from" must not be later than "to".',
  });

const output = z.strictObject({
  metric,
  geography,
  transform: transform.describe('The transform applied to the values.'),
  unit: z.string().describe('Unit of the values after the transform, such as "percent per year".'),
  frequency: z.enum(FREQUENCIES).describe('How often the source publishes this metric.'),
  source: z.strictObject({
    name: z.string().describe('The publisher to cite.'),
    retrievedOn: z.iso.date().describe('When MetroLens last retrieved this series.'),
  }),
  observations: z
    .array(
      z.strictObject({
        periodStart: z.iso.date().describe('First day of the period.'),
        periodLabel: z
          .string()
          .describe('The period as people write it, such as "2026 Q2" or "March 2026".'),
        value: z.number().describe('The value for the period, in "unit".'),
      }),
    )
    .describe('Oldest first. A period that the source did not publish is left out, never filled.'),
});

function describeMetric(entry: Metric): string {
  const { id, name, unit, frequency, coverage, seasonallyAdjusted } = entry;
  const places = coverage === 'nation' ? 'only for "US"' : 'for metros, not for "US"';
  const adjustment = seasonallyAdjusted ? 'seasonally adjusted' : 'not seasonally adjusted';
  return `"${id}": ${name} (unit: ${unit}; ${frequency}; ${adjustment}; ${places}).`;
}

/**
 * One metric for one place over time: the basis of every chart and trend question.
 *
 * Claude never receives the output schema, so what a model needs to read a result correctly is in
 * the description.
 */
export const getMetricSeries = {
  name: 'get_metric_series',
  title: 'Get a metric over time',
  description:
    'Returns one housing or economic metric for one US metro area, or for the whole country, over time. Every value has its period, and the result names the source to cite. Use it for trends, for the latest value, and for the value at a past date. For the latest value, set "from" about two years back and read the last observation. Use the transform for growth rates; do not calculate them yourself. If a metro metric is not seasonally adjusted, compare a period with the same period a year earlier: a change from the period just before it may only be the season. A period without a value, or without the year-earlier value that "yoy_percent" needs, is left out. An empty list means there is no data for the range, not a value of zero.',
  input,
  output,
} satisfies ToolContract<z.output<typeof input>, z.output<typeof output>>;
