import type { MetricId, Observation, ObservationStore } from '@metrolens/core';
import { count, eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

import { observations } from './schema.js';

/** Postgres accepts at most 65,535 parameters in one statement, and a row uses 5. */
const ROWS_PER_INSERT = 10_000;

/** Keeps imported numbers in the `observations` table. */
export class PostgresObservationStore implements ObservationStore {
  constructor(private readonly db: NodePgDatabase) {}

  async countByPlace(metricId: MetricId): Promise<ReadonlyMap<string, number>> {
    const rows = await this.db
      .select({ place: observations.geographyCode, numbers: count() })
      .from(observations)
      .where(eq(observations.metricId, metricId))
      .groupBy(observations.geographyCode);
    return new Map(rows.map(({ place, numbers }) => [place, numbers]));
  }

  async replaceAll(
    metricId: MetricId,
    incoming: readonly Observation[],
    retrievedOn: string,
  ): Promise<void> {
    const rows = incoming.map((observation) => ({ ...observation, metricId, retrievedOn }));

    await this.db.transaction(async (transaction) => {
      await transaction.delete(observations).where(eq(observations.metricId, metricId));
      for (let start = 0; start < rows.length; start += ROWS_PER_INSERT) {
        await transaction.insert(observations).values(rows.slice(start, start + ROWS_PER_INSERT));
      }
    });
  }
}
