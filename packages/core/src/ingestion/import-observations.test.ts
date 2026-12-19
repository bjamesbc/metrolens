import { beforeEach, describe, expect, it } from 'vitest';

import type { MetricId } from '../domain/metric.js';
import type { Observation } from '../domain/observation.js';
import { ImportObservations } from './import-observations.js';
import type { ObservationStore } from './observation-store.js';

class StoreInMemory implements ObservationStore {
  saved: readonly Observation[] = [];
  retrievedOn = '';

  countByPlace(): Promise<ReadonlyMap<string, number>> {
    const places = Map.groupBy(this.saved, ({ geographyCode }) => geographyCode);
    return Promise.resolve(new Map([...places].map(([code, numbers]) => [code, numbers.length])));
  }

  replaceAll(
    _metricId: MetricId,
    observations: readonly Observation[],
    retrievedOn: string,
  ): Promise<void> {
    this.saved = observations;
    this.retrievedOn = retrievedOn;
    return Promise.resolve();
  }
}

const phoenix = { geographyCode: '38060', periodStart: '2026-04-01', value: 400.5 };
const dallasDivision = { geographyCode: '19124', periodStart: '2026-07-01', value: 380.25 };

let store: StoreInMemory;
let importing: ImportObservations;

beforeEach(() => {
  store = new StoreInMemory();
  importing = new ImportObservations(store);
});

const importPrices = (...observations: Observation[]) =>
  importing.execute({
    metricId: 'house_price_index',
    observations,
    retrievedOn: '2026-12-17',
  });

describe('importing observations', () => {
  it('saves them with the day they were retrieved, and says what it saved', async () => {
    const summary = await importPrices(dallasDivision, phoenix);

    expect(store.saved).toEqual([dallasDivision, phoenix]);
    expect(store.retrievedOn).toBe('2026-12-17');
    expect(summary).toEqual({
      observationCount: 2,
      placeCount: 2,
      latestPeriodStart: '2026-07-01',
    });
  });

  it.each([
    ['an unknown place', { geographyCode: '99999' }, 'the place is not in the list'],
    ['the country, for a metro metric', { geographyCode: 'US' }, 'does not cover a nation'],
    ['a period that starts on a wrong day', { periodStart: '2026-05-01' }, 'not the first day'],
    ['no finite value', { value: NaN }, 'the value is not a number'],
  ])('saves nothing if one has %s', async (_case, change, message) => {
    await expect(importPrices(dallasDivision, { ...phoenix, ...change })).rejects.toThrow(message);
    expect(store.saved).toEqual([]);
  });

  it('refuses a metro for a national metric', async () => {
    const request = {
      metricId: 'treasury_yield_10y',
      observations: [{ geographyCode: '38060', periodStart: '2026-12-07', value: 4.95 }],
      retrievedOn: '2026-12-17',
    } as const;
    await expect(importing.execute(request)).rejects.toThrow('does not cover a metro');
  });

  it('refuses two numbers for the same place and period', async () => {
    await expect(importPrices(phoenix, { ...phoenix, value: 1 })).rejects.toThrow('Two numbers');
  });

  it('refuses an empty source', async () => {
    await expect(importPrices()).rejects.toThrow('no numbers');
  });

  it('keeps the stored numbers if a place disappeared, even when the total did not shrink', async () => {
    await importPrices(phoenix, dallasDivision);

    const nextQuarter = { ...dallasDivision, periodStart: '2026-10-01' };
    await expect(importPrices(dallasDivision, nextQuarter)).rejects.toThrow(
      'Place "38060" has 0 numbers at the source, fewer than the 1 that are stored.',
    );
    expect(store.saved).toEqual([phoenix, dallasDivision]);
  });
});
