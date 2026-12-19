import type { Observation } from '@metrolens/core';
import { readSheet } from 'read-excel-file/node';

import type { MetricSource } from '../metric-source.js';

const FILES = 'https://www.fhfa.gov/hpi/download/quarterly_datasets';

/** Every metro that has no divisions, and every division of the metros that do. */
const METRO_FILE = `${FILES}/hpi_at_metro.csv`;

/** The whole-metro figures of the metros that have divisions, which the other file leaves out. */
const SPLIT_METRO_FILE = `${FILES}/hpi_at_multid_metro.xlsx`;

/** FHFA's all-transactions House Price Index, not seasonally adjusted. */
export const housePrices: MetricSource = {
  metricId: 'house_price_index',
  async read(download) {
    const [metroFile, splitMetroFile] = await Promise.all([
      download(METRO_FILE),
      download(SPLIT_METRO_FILE),
    ]);
    const observations = [
      ...readMetroFile(metroFile.toString('utf8')),
      ...readSplitMetroSheet(await readSheet(splitMetroFile)),
    ];
    checkBasePeriod(observations);
    return observations;
  },
};

/**
 * Name, code, year, quarter, index and standard error. Captures the four in the middle. The name is
 * in quotes, because it contains a comma.
 */
const METRO_LINE = /^"[^"]*",(.*),[^,]*$/;

/**
 * Reads the CSV. It has no header and states no unit.
 *
 * @throws Error if a line cannot be read.
 */
export function readMetroFile(csv: string): Observation[] {
  return csv
    .split(/\r?\n/)
    .filter((line) => line !== '')
    .flatMap((line) => readQuarter(METRO_LINE.exec(line)?.[1] ?? '', line));
}

const SHEET_UNIT = 'Not Seasonally Adjusted (NSA), 1995:Q1=100';
const SHEET_COLUMNS = 'cbsa_code,metro_name,yr,qtr,index_nsa';

/**
 * Reads the cells of the Excel sheet. The unit and the column names come before the numbers.
 *
 * @throws Error if the unit or the columns are not the expected ones, or a row cannot be read.
 */
export function readSplitMetroSheet(rows: readonly (readonly unknown[])[]): Observation[] {
  if (!rows.some(([firstCell]) => firstCell === SHEET_UNIT)) {
    throw new Error(`The split metro file does not state "${SHEET_UNIT}".`);
  }
  const header = rows.findIndex((row) => row.join(',') === SHEET_COLUMNS);
  if (header === -1) throw new Error(`The split metro file has no columns "${SHEET_COLUMNS}".`);

  return rows.slice(header + 1).flatMap((row) => {
    const [code, , year, quarter, index] = row;
    return readQuarter([code, year, quarter, index].join(','), row.join(','));
  });
}

const QUARTER = /^(?<code>\d{5}),(?<year>\d{4}),(?<quarter>[1-4]),(?<index>-|\d+(\.\d+)?)$/;

/**
 * Reads "code,year,quarter,index" into one number, or none when FHFA writes "-" because the area
 * had too few transactions. The row is what FHFA published, for the error.
 */
function readQuarter(text: string, row: string): Observation[] {
  const { code, year, quarter, index } = QUARTER.exec(text)?.groups ?? {};
  if (code === undefined || year === undefined) throw new Error(`Cannot read this row: ${row}`);
  if (index === '-') return [];

  const firstMonth = String(Number(quarter) * 3 - 2).padStart(2, '0');
  return [{ geographyCode: code, periodStart: `${year}-${firstMonth}-01`, value: Number(index) }];
}

/**
 * The unit check. The CSV does not state its unit, but an index where 1995 Q1 = 100 must have
 * exactly 100 there. Areas whose numbers start later are left out of the check.
 *
 * @throws Error if an area has another value for 1995 Q1, or no area has one.
 */
export function checkBasePeriod(observations: readonly Observation[]): void {
  const base = observations.filter(({ periodStart }) => periodStart === '1995-01-01');
  if (base.length === 0) throw new Error('No area has a value for 1995 Q1.');

  const wrong = base.find(({ value }) => value !== 100);
  if (wrong !== undefined) {
    throw new Error(
      `1995 Q1 is ${String(wrong.value)} and not 100 for ${wrong.geographyCode}. The base period may have changed.`,
    );
  }
}
