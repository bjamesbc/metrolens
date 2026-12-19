import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';

// The same local database as compose.yaml and .env.example, so development needs no setup.
const LOCAL_DATABASE = 'postgres://metrolens:metrolens@localhost:5432/metrolens';

/**
 * For commands run by hand: connects to the database in DATABASE_URL (by default the local one),
 * prints which one it is, and disconnects when the work is done or has failed.
 *
 * @throws Error if DATABASE_URL is not a valid URL.
 */
export async function withDatabase<T>(work: (db: NodePgDatabase) => Promise<T>): Promise<T> {
  const connectionString = process.env.DATABASE_URL ?? LOCAL_DATABASE;

  // The password must never end up in a log. Node's own error for a bad URL would print all of it.
  if (!URL.canParse(connectionString)) {
    throw new Error('DATABASE_URL is not a valid URL. Encode special characters in the password.');
  }
  const { host, pathname } = new URL(connectionString);
  console.log(`Database: ${host}${pathname}`);

  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    return await work(drizzle(client));
  } finally {
    await client.end();
  }
}
