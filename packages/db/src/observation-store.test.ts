// Runs against a real Postgres in Docker, because transactions and limits are Postgres's own.
import type { Observation } from '@metrolens/core';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { PostgresObservationStore } from './observation-store.js';
import { observations } from './schema.js';
import { startTestDatabase, type TestDatabase } from './testing/test-database.js';

// Undefined when the setup failed, for example because Docker is not running.
let testDatabase: TestDatabase | undefined;
let db: NodePgDatabase;
let store: PostgresObservationStore;

beforeAll(async () => {
  testDatabase = await startTestDatabase();
  db = testDatabase.db;
  store = new PostgresObservationStore(db);
});

afterAll(async () => {
  await testDatabase?.stop();
});

beforeEach(async () => {
  await db.delete(observations);
});

const stored = () => db.select().from(observations);

const phoenix = { geographyCode: '38060', periodStart: '2026-07-01', value: 400.57 };
const tampa = { geographyCode: '45300', periodStart: '2026-07-01', value: 380.1 };

describe('replacing the numbers of a metric', () => {
  it('stores exactly the new ones, with the day they were retrieved', async () => {
    await store.replaceAll('house_price_index', [phoenix, tampa], '2026-09-01');
    await store.replaceAll('house_price_index', [{ ...phoenix, value: 401 }], '2026-12-17');

    expect(await stored()).toEqual([
      { ...phoenix, value: 401, metricId: 'house_price_index', retrievedOn: '2026-12-17' },
    ]);
  });

  it('leaves the other metrics alone', async () => {
    await store.replaceAll('unemployment_rate', [phoenix], '2026-12-17');
    await store.replaceAll('house_price_index', [tampa], '2026-12-17');

    expect(await store.countByPlace('unemployment_rate')).toEqual(new Map([['38060', 1]]));
    expect(await store.countByPlace('house_price_index')).toEqual(new Map([['45300', 1]]));
  });

  it('keeps the old ones if a new one is refused', async () => {
    await store.replaceAll('house_price_index', [phoenix], '2026-09-01');
    const unknownPlace = { ...tampa, geographyCode: '99999' };

    await expect(
      store.replaceAll('house_price_index', [tampa, unknownPlace], '2026-12-17'),
    ).rejects.toThrow();

    expect(await stored()).toEqual([
      { ...phoenix, metricId: 'house_price_index', retrievedOn: '2026-09-01' },
    ]);
  });

  it('stores more rows than fit in one statement', async () => {
    const days: Observation[] = Array.from({ length: 20_001 }, (_, day) => ({
      geographyCode: 'US',
      periodStart: new Date(Date.UTC(1962, 0, day + 1)).toISOString().slice(0, 10),
      value: day,
    }));

    await store.replaceAll('treasury_yield_10y', days, '2026-12-17');

    expect(await store.countByPlace('treasury_yield_10y')).toEqual(new Map([['US', 20_001]]));
  });
});
