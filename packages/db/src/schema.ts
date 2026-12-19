import type { Geography, Metric } from '@metrolens/core';
import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  numeric,
  pgTable,
  primaryKey,
  text,
} from 'drizzle-orm/pg-core';

/**
 * Every place a number can belong to: core's `Geography`, one row each. The three kinds share a
 * table so that an observation can point at any of them. The checks refuse a row that does not fit
 * its kind, because a script does not go through core's types. They cannot tell that the parent
 * of a division is a metro. Core's tests cover that for the only list that is loaded.
 */
export const geographies = pgTable(
  'geographies',
  {
    /** "US", or the 5-digit code of a metro or division. Text, because it is an id and not a quantity. */
    code: text().primaryKey(),
    kind: text().$type<Geography['kind']>().notNull(),
    name: text().notNull(),
    /** Postal codes. Empty for the country. */
    states: text().array().notNull(),
    /** The metro that a division is part of. Empty for the other kinds. */
    metroCode: text('metro_code').references((): AnyPgColumn => geographies.code),
  },
  (table) => [
    check('geographies_kind', sql`${table.kind} in ('nation', 'metro', 'division')`),
    check(
      'geographies_code',
      sql`case when ${table.kind} = 'nation' then ${table.code} = 'US' else ${table.code} ~ '^[0-9]{5}$' end`,
    ),
    check(
      'geographies_only_the_nation_has_no_states',
      sql`(${table.kind} = 'nation') = (cardinality(${table.states}) = 0)`,
    ),
    check(
      'geographies_only_divisions_have_a_metro',
      sql`(${table.kind} = 'division') = (${table.metroCode} is not null)`,
    ),
  ],
);

/**
 * Core's metric catalog, one row each. It is in the database so that an observation cannot belong
 * to an unknown metric, and so that a query can show the unit next to the number.
 */
export const metrics = pgTable(
  'metrics',
  {
    id: text().primaryKey(),
    name: text().notNull(),
    /** In full, such as "percent of the labor force". */
    unit: text().notNull(),
    frequency: text().$type<Metric['frequency']>().notNull(),
    coverage: text().$type<Metric['coverage']>().notNull(),
    seasonallyAdjusted: boolean('seasonally_adjusted').notNull(),
    sourceName: text('source_name').notNull(),
    sourceUrl: text('source_url').notNull(),
  },
  (table) => [
    check(
      'metrics_frequency',
      sql`${table.frequency} in ('weekly', 'monthly', 'quarterly', 'annual')`,
    ),
    check('metrics_coverage', sql`${table.coverage} in ('metro', 'nation')`),
  ],
);

/**
 * One published number: a metric, for a place, in a period. A period without a number has no row.
 * When a source revises a number, the new one replaces it.
 */
export const observations = pgTable(
  'observations',
  {
    metricId: text('metric_id')
      .notNull()
      .references(() => metrics.id),
    geographyCode: text('geography_code')
      .notNull()
      .references(() => geographies.code),
    /**
     * First day of the period: a Monday for a week, the 1st for a month, a quarter or a year. The
     * metric's frequency says how long the period is.
     */
    periodStart: date('period_start').notNull(),
    /** The published value, in the metric's unit. Trailing zeros are not kept: 3.60 is read as 3.6. */
    value: numeric({ mode: 'number' }).notNull(),
    /** The day MetroLens downloaded this number from the source, in UTC. */
    retrievedOn: date('retrieved_on').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.metricId, table.geographyCode, table.periodStart] }),
    // Postgres accepts "NaN" and "Infinity" as numbers. Neither is a published value.
    check(
      'observations_value_is_a_number',
      sql`${table.value} not in ('NaN', 'Infinity', '-Infinity')`,
    ),
  ],
);
