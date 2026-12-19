// `pnpm db:migrate`: brings the database in DATABASE_URL up to date.
import { GEOGRAPHIES, METRICS } from '@metrolens/core';

import { withDatabase } from './connection.js';
import { migrateDatabase } from './migrate.js';

await withDatabase(migrateDatabase);
console.log(
  `Up to date, with ${String(GEOGRAPHIES.length)} places and ${String(METRICS.length)} metrics.`,
);
