// `pnpm ingest <source>`: replaces the stored numbers of one metric with what its publisher has
// now. docs/ingestion.md describes the steps.
import { ImportObservations } from '@metrolens/core';
import { PostgresObservationStore, withDatabase } from '@metrolens/db';

import { unemploymentRate } from './bls/unemployment-rate.js';
import { download } from './download.js';
import { treasuryYield } from './federal-reserve/treasury-yield.js';
import { housePrices } from './fhfa/house-prices.js';
import type { MetricSource } from './metric-source.js';

const SOURCES = new Map<string, MetricSource>([
  ['house-prices', housePrices],
  ['treasury-yield', treasuryYield],
  ['unemployment-rate', unemploymentRate],
]);

const source = SOURCES.get(process.argv[2] ?? '');
if (source === undefined) {
  throw new Error(`Usage: pnpm ingest <source>, with one of: ${[...SOURCES.keys()].join(', ')}.`);
}
const { metricId } = source;

// Before connecting, so that a slow download does not keep a database connection open.
const observations = await source.read(download);
const retrievedOn = new Date().toISOString().slice(0, 10);

const { observationCount, placeCount, latestPeriodStart } = await withDatabase((db) =>
  new ImportObservations(new PostgresObservationStore(db)).execute({
    metricId,
    observations,
    retrievedOn,
  }),
);
console.log(
  `Stored ${String(observationCount)} numbers of ${metricId}. Places: ${String(placeCount)}. The latest period starts on ${latestPeriodStart}.`,
);
