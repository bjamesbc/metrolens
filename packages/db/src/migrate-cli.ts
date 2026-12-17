// `pnpm db:migrate`: brings the database in DATABASE_URL up to date.
import { GEOGRAPHIES, METRICS } from '@metrolens/core';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';

import { migrateDatabase } from './migrate.js';

// The same local database as compose.yaml and .env.example, so development needs no setup.
const LOCAL_DATABASE = 'postgres://metrolens:metrolens@localhost:5432/metrolens';

const connectionString = process.env.DATABASE_URL ?? LOCAL_DATABASE;

// The password must never end up in a log. Node's own error for a bad URL would print all of it.
if (!URL.canParse(connectionString)) {
  throw new Error('DATABASE_URL is not a valid URL. Encode special characters in the password.');
}
const { host, pathname } = new URL(connectionString);
console.log(`Migrating ${host}${pathname}`);

const client = new pg.Client({ connectionString });
await client.connect();
try {
  await migrateDatabase(drizzle(client));
  console.log(
    `Up to date, with ${String(GEOGRAPHIES.length)} places and ${String(METRICS.length)} metrics.`,
  );
} finally {
  await client.end();
}
