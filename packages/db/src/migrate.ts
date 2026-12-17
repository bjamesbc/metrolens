import { resolve } from 'node:path';

import { GEOGRAPHIES, type Geography, type Metric, METRICS } from '@metrolens/core';
import { eq, getTableColumns, type SQL, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import type { PgTable } from 'drizzle-orm/pg-core';

import { geographies, metrics, observations } from './schema.js';

const MIGRATIONS = resolve(import.meta.dirname, '../migrations');

/**
 * The columns of a metric that say what its numbers mean and who published them. The name and the
 * link may change: a page can move.
 */
const MEANING = ['unit', 'frequency', 'coverage', 'seasonallyAdjusted', 'sourceName'] as const;

/**
 * Brings a database up to date: applies the migrations it does not have yet, then loads the places
 * and the metrics from core. They are part of the same step because every observation points at
 * both.
 *
 * Safe to run again. It never deletes a place or a metric, since stored numbers may belong to it.
 *
 * @throws Error if core changed what the stored numbers of a metric mean, such as their unit,
 * or who published them.
 */
export async function migrateDatabase(db: NodePgDatabase): Promise<void> {
  await migrate(db, { migrationsFolder: MIGRATIONS });
  await refuseNewMeaningForStoredNumbers(db);
  await db
    .insert(geographies)
    .values(GEOGRAPHIES.map(toGeographyRow))
    .onConflictDoUpdate({ target: geographies.code, set: incomingRow(geographies) });
  await db
    .insert(metrics)
    .values(METRICS.map(toMetricRow))
    .onConflictDoUpdate({ target: metrics.id, set: incomingRow(metrics) });
}

/**
 * The catalog replaces the stored metric, so a new unit or publisher there would silently relabel
 * the numbers that are already stored.
 */
async function refuseNewMeaningForStoredNumbers(db: NodePgDatabase): Promise<void> {
  const metricsWithNumbers = await db
    .selectDistinct(getTableColumns(metrics))
    .from(metrics)
    .innerJoin(observations, eq(observations.metricId, metrics.id));

  for (const stored of metricsWithNumbers) {
    const current = METRICS.find(({ id }) => id === stored.id);
    if (current === undefined) continue;
    const incoming = toMetricRow(current);
    const changed = MEANING.filter((column) => incoming[column] !== stored[column]);
    if (changed.length > 0) {
      throw new Error(
        `"${stored.id}" has stored numbers, so its ${changed.join(', ')} cannot change. Add a metric with a new id instead.`,
      );
    }
  }
}

/** Sets every column of an existing row to its new value, which Postgres calls "excluded". */
function incomingRow(table: PgTable): Record<string, SQL> {
  return Object.fromEntries(
    Object.entries(getTableColumns(table)).map(([key, column]) => [
      key,
      sql`excluded.${sql.identifier(column.name)}`,
    ]),
  );
}

function toGeographyRow(place: Geography): typeof geographies.$inferInsert {
  return {
    code: place.code,
    kind: place.kind,
    name: place.name,
    states: place.kind === 'nation' ? [] : [...place.states],
    metroCode: place.kind === 'division' ? place.metroCode : null,
  };
}

function toMetricRow({ source, ...metric }: Metric): typeof metrics.$inferInsert {
  return { ...metric, sourceName: source.name, sourceUrl: source.url };
}
