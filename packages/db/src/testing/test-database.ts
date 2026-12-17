import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';

import { migrateDatabase } from '../migrate.js';

/** A migrated Postgres of its own for one test file. */
export interface TestDatabase {
  readonly db: NodePgDatabase;
  stop(): Promise<void>;
}

/** Starts an empty Postgres in Docker and migrates it. */
export async function startTestDatabase(): Promise<TestDatabase> {
  const container = await new PostgreSqlContainer(await composePostgresImage()).start();
  const client = new pg.Client({ connectionString: container.getConnectionUri() });
  await client.connect();
  const db = drizzle(client);
  await migrateDatabase(db);
  return {
    db,
    stop: async () => {
      await client.end();
      await container.stop();
    },
  };
}

/** The image that development uses, so that tests never run on another version of Postgres. */
async function composePostgresImage(): Promise<string> {
  const compose = await readFile(resolve(import.meta.dirname, '../../../../compose.yaml'), 'utf8');
  const image = /image: (pgvector\/\S+)/.exec(compose)?.[1];
  if (image === undefined) throw new Error('compose.yaml names no pgvector image.');
  return image;
}
