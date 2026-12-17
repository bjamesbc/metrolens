// Runs against a real Postgres in Docker, because the rules under test live in the database.
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { GEOGRAPHIES, METRICS } from '@metrolens/core';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { eq } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { migrateDatabase } from './migrate.js';
import { geographies, metrics, observations } from './schema.js';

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
  ...place,
})).sort(byCode);

const expectedMetrics = METRICS.map(({ source, ...metric }) => ({
  ...metric,
  sourceName: source.name,
  sourceUrl: source.url,
})).sort((a, b) => (a.id < b.id ? -1 : 1));

const observation = {
  metricId: 'unemployment_rate',
  geographyCode: '38060',
  periodStart: '2026-10-01',
  value: 3.6,
  retrievedOn: '2026-12-16',
};

describe('migrating an empty database', () => {
  it('loads every place with everything core knows about it', async () => {
    expect(await allPlaces()).toEqual(expectedPlaces);
  });

  it('loads every metric with its unit and source', async () => {
    expect(await db.select().from(metrics).orderBy(metrics.id)).toEqual(expectedMetrics);
  });
});

describe('migrating again', () => {
  afterEach(async () => {
    await db.delete(observations);
    await db.delete(metrics);
    await migrateDatabase(db);
  });

  it('corrects a metric that changed', async () => {
    await db.update(metrics).set({ unit: 'dollars' }).where(eq(metrics.id, 'house_price_index'));

    await migrateDatabase(db);

    expect(await db.select().from(metrics).orderBy(metrics.id)).toEqual(expectedMetrics);
  });

  it.each([
    ['unit', { unit: 'percent of the population' }],
    ['frequency', { frequency: 'annual' }],
    ['coverage', { coverage: 'nation' }],
    ['seasonallyAdjusted', { seasonallyAdjusted: true }],
    ['sourceName', { sourceName: 'Another publisher' }],
  ] as const)('refuses to change the %s of stored numbers', async (column, change) => {
    await db.update(metrics).set(change).where(eq(metrics.id, observation.metricId));
    await db.insert(observations).values(observation);

    await expect(migrateDatabase(db)).rejects.toThrow(
      `"unemployment_rate" has stored numbers, so its ${column} cannot change.`,
    );
  });

  it('corrects the name and the link of a metric that has stored numbers', async () => {
    await db
      .update(metrics)
      .set({ name: 'Wrong', sourceUrl: 'https://example.com' })
      .where(eq(metrics.id, observation.metricId));
    await db.insert(observations).values(observation);

    await migrateDatabase(db);

    expect(await db.select().from(metrics).orderBy(metrics.id)).toEqual(expectedMetrics);
    expect(await db.select().from(observations)).toEqual([observation]);
  });

  it('keeps a metric that core no longer has, with its numbers', async () => {
    const retired = { ...observation, metricId: 'retired' };
    await db.insert(metrics).values({
      id: 'retired',
      name: 'Retired',
      unit: 'percent of homes',
      frequency: 'monthly',
      coverage: 'metro',
      seasonallyAdjusted: false,
      sourceName: 'Test',
      sourceUrl: 'https://example.com',
    });
    await db.insert(observations).values(retired);

    await migrateDatabase(db);

    expect(await db.select().from(observations)).toEqual([retired]);
  });

  it('corrects a place that changed, without adding any', async () => {
    await db
      .update(geographies)
      .set({ kind: 'metro', name: 'Wrong', states: ['AK'], metroCode: null })
      .where(eq(geographies.code, '19124'));

    await migrateDatabase(db);

    expect(await allPlaces()).toEqual(expectedPlaces);
  });
});

describe('the database refuses a place that is', () => {
  const metro = {
    code: '00001',
    kind: 'metro',
    name: 'Test, TX',
    states: ['TX'],
    metroCode: null,
  } as const;
  const division = { ...metro, kind: 'division', metroCode: '19100' } as const;

  it.each([
    ['of a kind it does not know', { ...metro, kind: 'county' as 'metro' }, 'geographies_kind'],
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
      'a division of a metro that does not exist',
      { ...division, metroCode: '99999' },
      'geographies_metro_code_geographies_code_fk',
    ],
  ])('%s', async (_case, row, constraint) => {
    await expect(
      db.insert(geographies).values({ ...row, states: [...row.states] }),
    ).rejects.toMatchObject({
      cause: { constraint },
    });
  });
});

describe('an observation', () => {
  afterEach(async () => {
    await db.delete(observations);
  });

  it('comes back exactly as it was stored', async () => {
    await db.insert(observations).values(observation);
    expect(await db.select().from(observations)).toEqual([observation]);
  });

  it.each([
    ['for an unknown metric', { metricId: 'rent' }, 'observations_metric_id_metrics_id_fk'],
    [
      'for an unknown place',
      { geographyCode: '99999' },
      'observations_geography_code_geographies_code_fk',
    ],
    ['without a number', { value: NaN }, 'observations_value_is_a_number'],
    ['with an infinite number', { value: Infinity }, 'observations_value_is_a_number'],
  ])('is refused %s', async (_case, change, constraint) => {
    await expect(
      db.insert(observations).values({ ...observation, ...change }),
    ).rejects.toMatchObject({ cause: { constraint } });
  });

  it('is refused when the period already has a number', async () => {
    await db.insert(observations).values(observation);

    await expect(
      db.insert(observations).values({ ...observation, value: 3.7 }),
    ).rejects.toMatchObject({
      cause: { constraint: 'observations_metric_id_geography_code_period_start_pk' },
    });
  });
});
