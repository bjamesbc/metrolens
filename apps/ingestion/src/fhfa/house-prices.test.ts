import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  checkBasePeriod,
  housePrices,
  readMetroFile,
  readSplitMetroSheet,
} from './house-prices.js';

describe('reading the house prices', () => {
  /** FHFA's own Excel file, cut down to two quarters of Dallas-Fort Worth. */
  const splitMetroFile = resolve(import.meta.dirname, 'fixtures/hpi_at_multid_metro.xlsx');

  const downloadWith = (metroFile: string) => (url: string) =>
    url.endsWith('.xlsx') ? readFile(splitMetroFile) : Promise.resolve(Buffer.from(metroFile));

  it('gives the numbers of both files', async () => {
    const download = downloadWith('"Dallas-Plano-Irving, TX (MSAD)",19124,1995,1,100.00,( 0.00)');

    expect(await housePrices.read(download)).toEqual([
      { geographyCode: '19124', periodStart: '1995-01-01', value: 100 },
      { geographyCode: '19100', periodStart: '1995-01-01', value: 100 },
      { geographyCode: '19100', periodStart: '2026-07-01', value: 417.54 },
    ]);
  });

  it('checks the base period', async () => {
    const download = downloadWith('"Dallas-Plano-Irving, TX (MSAD)",19124,1995,1,41.20,( 0.00)');

    await expect(housePrices.read(download)).rejects.toThrow('1995 Q1 is 41.2 and not 100');
  });
});

describe('the metro file', () => {
  it('gives one number for each quarter that has one', () => {
    const csv = [
      '"Abilene, TX",10180,1975,1,-,-',
      '"Abilene, TX",10180,1995,1,100.00,( 0.00)',
      '"Dallas-Plano-Irving, TX  (MSAD)",19124,2026,3,380.12,( 1.53)',
      '',
    ].join('\r\n');

    expect(readMetroFile(csv)).toEqual([
      { geographyCode: '10180', periodStart: '1995-01-01', value: 100 },
      { geographyCode: '19124', periodStart: '2026-07-01', value: 380.12 },
    ]);
  });

  it.each([
    ['a missing column', '"Abilene, TX",10180,1995,1,100.00'],
    ['a fifth quarter', '"Abilene, TX",10180,1995,5,100.00,-'],
    ['an index that is not a number', '"Abilene, TX",10180,1995,1,n/a,-'],
    ['an empty index', '"Abilene, TX",10180,1995,1,,-'],
  ])('is refused if a line has %s', (_case, line) => {
    expect(() => readMetroFile(line)).toThrow(`Cannot read this row: ${line}`);
  });
});

describe('the split metro file', () => {
  const unit = ['Not Seasonally Adjusted (NSA), 1995:Q1=100', null, null, null, null];
  const columns = ['cbsa_code', 'metro_name', 'yr', 'qtr', 'index_nsa'];
  const atlanta = [12060, 'Atlanta-Sandy Springs-Roswell, GA', 1975, 1, 40.41];

  it('gives the numbers below the column names', () => {
    expect(readSplitMetroSheet([['A title'], unit, columns, atlanta])).toEqual([
      { geographyCode: '12060', periodStart: '1975-01-01', value: 40.41 },
    ]);
  });

  it('is refused if it states another unit', () => {
    const rebased = ['Not Seasonally Adjusted (NSA), 2020:Q1=100'];
    expect(() => readSplitMetroSheet([rebased, columns, atlanta])).toThrow('does not state');
  });

  it('is refused if the columns changed', () => {
    const adjusted = ['cbsa_code', 'metro_name', 'yr', 'qtr', 'index_sa'];
    expect(() => readSplitMetroSheet([unit, adjusted, atlanta])).toThrow('has no columns');
  });

  it('is refused if a row has no index', () => {
    const row = [12060, 'Atlanta-Sandy Springs-Roswell, GA', 1975, 1, null];
    expect(() => readSplitMetroSheet([unit, columns, row])).toThrow('Cannot read');
  });
});

describe('the base period check', () => {
  const base = { geographyCode: '10180', periodStart: '1995-01-01', value: 100 };
  const later = { geographyCode: '13220', periodStart: '1997-01-01', value: 114.73 };

  it('accepts 100 for 1995 Q1, and an area that starts later', () => {
    expect(() => {
      checkBasePeriod([base, later]);
    }).not.toThrow();
  });

  it('refuses another value for 1995 Q1', () => {
    expect(() => {
      checkBasePeriod([base, { ...base, geographyCode: '38060', value: 41.2 }]);
    }).toThrow('1995 Q1 is 41.2 and not 100 for 38060');
  });

  it('refuses numbers that it cannot check', () => {
    expect(() => {
      checkBasePeriod([later]);
    }).toThrow('No area has a value');
  });
});
