import type { Observation } from '@metrolens/core';
import { unzipSync } from 'fflate';

import type { MetricSource } from '../metric-source.js';

/** Every series of the Federal Reserve's H.15 release, Selected Interest Rates. */
const RELEASE = 'https://www.federalreserve.gov/releases/h15/data/FRB_h15_xml.zip';
const DATA_FILE = 'H15_data.xml';

/**
 * The 10-year Treasury constant maturity yield, as the average of each week's business days. "WF"
 * is a week that ends on Friday. `RIFLGFCY10_XII_N.WF` is a different yield, adjusted for inflation.
 */
const SERIES = 'RIFLGFCY10_N.WF';

/** UNIT_MULT is the factor that the values must be multiplied by. */
const UNIT = 'UNIT="Percent:_Per_Year" UNIT_MULT="1"';

export const treasuryYield: MetricSource = {
  metricId: 'treasury_yield_10y',
  async read(download) {
    const series = findSeries(unzipDataFile(await download(RELEASE)));
    if (!series.includes(UNIT)) throw new Error(`${SERIES} does not state ${UNIT}.`);
    return [...series.matchAll(/<frb:Obs [^>]*>/g)].flatMap(([element]) => readWeek(element));
  },
};

function unzipDataFile(zip: Buffer): Buffer {
  const file = unzipSync(zip, { filter: ({ name }) => name === DATA_FILE })[DATA_FILE];
  if (file === undefined) throw new Error(`The H.15 download has no ${DATA_FILE}.`);
  return Buffer.from(file.buffer, file.byteOffset, file.byteLength);
}

/** Cuts out the one series we need, because the file is 71 MB and has more than 250 of them. */
function findSeries(xml: Buffer): string {
  const name = xml.indexOf(`SERIES_NAME="${SERIES}"`);
  if (name === -1) throw new Error(`${DATA_FILE} has no series ${SERIES}.`);
  return xml.toString(
    'utf8',
    xml.lastIndexOf('<kf:Series ', name),
    xml.indexOf('</kf:Series>', name),
  );
}

/** No data, not available or not calculable. The value is then -9999, which is not a yield. */
const MISSING_WEEK = /OBS_STATUS="(ND|NA|NC)" OBS_VALUE="-9999"/;

const WEEK = /OBS_STATUS="A" OBS_VALUE="(\d+(?:\.\d+)?)" TIME_PERIOD="([^"]+)"/;

/** One number, or none when the Federal Reserve marks the week as missing. */
function readWeek(element: string): Observation[] {
  if (MISSING_WEEK.test(element)) return [];

  const [, value, friday] = WEEK.exec(element) ?? [];
  if (value === undefined || friday === undefined) {
    throw new Error(`Cannot read this week: ${element}`);
  }
  return [{ geographyCode: 'US', periodStart: mondayBefore(friday), value: Number(value) }];
}

/** The file dates a week by the Friday that ends it. MetroLens stores the first day of a period. */
function mondayBefore(friday: string): string {
  const day = new Date(`${friday}T00:00:00Z`);
  if (day.getUTCDay() !== 5) throw new Error(`The week of ${friday} does not end on a Friday.`);
  day.setUTCDate(day.getUTCDate() - 4);
  return day.toISOString().slice(0, 10);
}
