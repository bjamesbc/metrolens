// Runs against a real Postgres in Docker, because the rules under test live in the database.
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { GEOGRAPHIES } from '@metrolens/core';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { eq } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { migrateDatabase } from './migrate.js';
import { geographies } from './schema.js';

// Undefined when the setup failed, for example because Docker is not running.
let container: StartedPostgreSqlContainer | undefined;
let client: pg.Client | undefined;
let db: NodePgDatabase;

beforeAll(async () => {
  container = await new PostgreSqlContainer(await composePostgresImage()).start();
  client = new pg.Client({ connectionString: container.getConnectionUri() });
  await client.connect();
  db = drizzle(client);
  await migrateDatabase(db);
});

afterAll(async () => {
  await client?.end();
  await container?.stop();
});

/** The image that development uses, so that tests never run on another version of Postgres. */
async function composePostgresImage(): Promise<string> {
  const compose = await readFile(resolve(import.meta.dirname, '../../../compose.yaml'), 'utf8');
  const image = /image: (pgvector\/\S+)/.exec(compose)?.[1];
  if (image === undefined) throw new Error('compose.yaml names no pgvector image.');
  return image;
}

const byCode = (a: { code: string }, b: { code: string }) => (a.code < b.code ? -1 : 1);

const allPlaces = async () => (await db.select().from(geographies)).sort(byCode);

/** Core leaves out what does not apply to a kind of place. The table has a value for it. */
const expectedPlaces = GEOGRAPHIES.map((place) => ({
  states: [],
  metroCode: null,
  isPrincipal: false,
  ...place,
})).sort(byCode);

describe('migrating an empty database', () => {
  it('loads every place with everything core knows about it', async () => {
    expect(await allPlaces()).toEqual(expectedPlaces);
  });
});

describe('migrating again', () => {
  it('corrects a place that changed, without adding any', async () => {
    await db
      .update(geographies)
      .set({ kind: 'metro', name: 'Wrong', states: ['AK'], metroCode: null, isPrincipal: false })
      .where(eq(geographies.code, '19124'));

    await migrateDatabase(db);

    expect(await allPlaces()).toEqual(expectedPlaces);
  });
});

describe('the database refuses', () => {
  const metro = {
    code: '00001',
    kind: 'metro',
    name: 'Test, TX',
    states: ['TX'],
    metroCode: null,
    isPrincipal: false,
  } as const;
  const division = { ...metro, kind: 'division', metroCode: '19100' } as const;

  it.each([
    ['a kind it does not know', { ...metro, kind: 'county' as 'metro' }, 'geographies_kind'],
    ['a metro code that is not 5 digits', { ...metro, code: '3806' }, 'geographies_code'],
    [
      'a country other than the US',
      { ...metro, kind: 'nation', code: 'CA', states: [] } as const,
      'geographies_code',
    ],
    [
      'a metro without a state',
      { ...metro, states: [] },
      'geographies_only_the_nation_has_no_states',
    ],
    [
      'a metro inside another metro',
      { ...metro, metroCode: '19100' },
      'geographies_only_divisions_have_a_metro',
    ],
    [
      'a division without a metro',
      { ...division, metroCode: null },
      'geographies_only_divisions_have_a_metro',
    ],
    [
      'a division of a place that does not exist',
      { ...division, metroCode: '99999' },
      'geographies_metro_code_geographies_code_fk',
    ],
    [
      'a metro marked as principal',
      { ...metro, isPrincipal: true },
      'geographies_only_divisions_are_principal',
    ],
    [
      'a second principal division in one metro',
      { ...division, isPrincipal: true },
      'geographies_one_principal_per_metro',
    ],
  ])('%s', async (_case, row, constraint) => {
    await expect(
      db.insert(geographies).values({ ...row, states: [...row.states] }),
    ).rejects.toMatchObject({
      cause: { constraint },
    });
  });
});
