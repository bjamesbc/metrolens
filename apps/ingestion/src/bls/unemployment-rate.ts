import { GEOGRAPHIES, type Geography, type Observation } from '@metrolens/core';
import { z } from 'zod';

import type { Download, MetricSource } from '../metric-source.js';
import { STATE_FIPS } from './state-fips.js';

const API = 'https://api.bls.gov/publicAPI/v2/timeseries/data/';

// What BLS allows in one request with a registered key.
const SERIES_PER_REQUEST = 50;
const YEARS_PER_REQUEST = 20;

/** The first year of BLS's local unemployment series. */
const FIRST_YEAR = 1990;

/**
 * The unemployment rate of every metro and division, by month, not seasonally adjusted. It comes
 * from the API of the Bureau of Labor Statistics (BLS), because BLS refuses programs that download
 * its files. The API needs the free key in BLS_API_KEY.
 */
export const unemploymentRate: MetricSource = {
  metricId: 'unemployment_rate',
  async read(download) {
    const key = process.env.BLS_API_KEY;
    if (!key) throw new Error('BLS_API_KEY is not set. See docs/ingestion.md.');

    const places = GEOGRAPHIES.filter(({ kind }) => kind !== 'nation');
    const observations: Observation[] = [];
    for (const years of yearRanges(new Date().getUTCFullYear())) {
      for (let start = 0; start < places.length; start += SERIES_PER_REQUEST) {
        const group = places.slice(start, start + SERIES_PER_REQUEST);
        observations.push(...(await readGroup(download, key, group, years)));
      }
    }
    return observations;
  },
};

interface YearRange {
  readonly startyear: string;
  readonly endyear: string;
}

/** Splits the years since 1990 into ranges that fit one request, the latest first. */
export function yearRanges(thisYear: number): YearRange[] {
  const ranges: YearRange[] = [];
  for (let end = thisYear; end >= FIRST_YEAR; end -= YEARS_PER_REQUEST) {
    const start = Math.max(FIRST_YEAR, end - YEARS_PER_REQUEST + 1);
    ranges.push({ startyear: String(start), endyear: String(end) });
  }
  return ranges;
}

/** One request: the numbers of up to 50 places for up to 20 years. */
async function readGroup(
  download: Download,
  key: string,
  places: readonly Geography[],
  years: YearRange,
): Promise<Observation[]> {
  const ids = places.map(seriesId);
  const request = { registrationkey: key, seriesid: ids, ...years, catalog: true };
  const answer = (await download(API, request)).toString('utf8');
  // BLS repeats the key in some of its messages, and an error must not print it.
  const seriesById = readAnswer(answer.replaceAll(key, '(key)'));

  return places.flatMap((place) => {
    const id = seriesId(place);
    const series = seriesById.get(id);
    // A series that exists has a catalog entry, even if it has no numbers in these years.
    if (series?.catalog === undefined)
      throw new Error(`BLS has no series ${id} for ${place.name}.`);
    checkUnit(id, series.catalog);
    return series.data.flatMap((month) => readMonth(place.code, month));
  });
}

/** BLS uses the first state in a metro's name, except for these two, by CBSA code. */
const OTHER_STATE: Readonly<Record<string, string>> = {
  '19340': 'IL', // Davenport-Moline-Rock Island, IA-IL
  '48260': 'OH', // Weirton-Steubenville, WV-OH
};

/**
 * BLS's id for the unemployment rate of a place. "LAU" is a local series that is not seasonally
 * adjusted, "MT" a metro and "DV" a division, and "03" the unemployment rate.
 */
export function seriesId(place: Geography): string {
  if (place.kind === 'nation') throw new Error('BLS has no local series for the country.');
  const state = STATE_FIPS[OTHER_STATE[place.code] ?? place.states[0] ?? ''];
  if (state === undefined) throw new Error(`No state code for ${place.name}.`);
  return `LAU${place.kind === 'metro' ? 'MT' : 'DV'}${state}${place.code}00000003`;
}

const STATUS = z.object({ status: z.string(), message: z.array(z.string()) });

const MONTH = z.object({ year: z.string(), period: z.string(), value: z.string() });
type Month = z.output<typeof MONTH>;

/** What BLS says that a series is. */
const CATALOG = z.object({ seasonality: z.string(), measure_data_type: z.string() });

const SERIES = z.object({
  seriesID: z.string(),
  catalog: CATALOG.optional(),
  data: z.array(MONTH),
});
type Series = z.output<typeof SERIES>;

const RESULTS = z.object({ Results: z.object({ series: z.array(SERIES) }) });

/** The only message that an answer we can use may have: a series has no numbers in some year. */
const NO_DATA = 'No Data Available for Series';

/**
 * The series in an answer, by id. BLS reports a refused request in the answer itself, and can add
 * messages to one that succeeded. A message we do not know may mean that BLS sent less than we
 * asked for, so it stops the import.
 */
function readAnswer(text: string): ReadonlyMap<string, Series> {
  const answer: unknown = JSON.parse(text);
  const { status, message } = STATUS.parse(answer);
  if (status !== 'REQUEST_SUCCEEDED') throw new Error(`BLS: ${status}. ${message.join(' ')}`);
  const unexpected = message.filter((text) => !text.startsWith(NO_DATA));
  if (unexpected.length > 0) throw new Error(`BLS: ${unexpected.join(' ')}`);

  const { series } = RESULTS.parse(answer).Results;
  return new Map(series.map((entry) => [entry.seriesID, entry]));
}

const UNIT = 'unemployment rate, Not Seasonally Adjusted';

function checkUnit(id: string, catalog: z.output<typeof CATALOG>): void {
  const stated = `${catalog.measure_data_type}, ${catalog.seasonality}`;
  if (stated !== UNIT) throw new Error(`${id} is "${stated}" and not "${UNIT}".`);
}

const READABLE_MONTH = /^(\d{4}) M(0[1-9]|1[0-2]) (-|\d+(?:\.\d+)?)$/;

/** One number, or none when BLS writes "-" because it has no data for the month. */
function readMonth(geographyCode: string, { year, period, value }: Month): Observation[] {
  const text = `${year} ${period} ${value}`;
  const [, , month] = READABLE_MONTH.exec(text) ?? [];
  if (month === undefined) throw new Error(`Cannot read this month of ${geographyCode}: ${text}`);
  if (value === '-') return [];
  return [{ geographyCode, periodStart: `${year}-${month}-01`, value: Number(value) }];
}
