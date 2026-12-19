import { GEOGRAPHIES, type Geography } from '@metrolens/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { seriesId, unemploymentRate, yearRanges } from './unemployment-rate.js';

const KEY = 'secret-key';

beforeEach(() => {
  vi.stubEnv('BLS_API_KEY', KEY);
  vi.useFakeTimers({ now: new Date('2026-12-17') });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

interface Request {
  registrationkey: string;
  seriesid: string[];
  startyear: string;
  endyear: string;
}

const month = (year: string, period: string, value: string) => ({ year, period, value });

const RATE = { seasonality: 'Not Seasonally Adjusted', measure_data_type: 'unemployment rate' };

const succeeded = (series: object[], message: string[] = []) => ({
  status: 'REQUEST_SUCCEEDED',
  message,
  Results: { series },
});

interface Bls {
  /** What BLS says each series is. Null for a BLS that does not know the series. */
  catalog?: object | null;
  /** Filled with the requests that BLS received. */
  requests?: object[];
}

/** Reads from a BLS that gives every series the same months in the latest years, and 5.0 before. */
async function readFrom(months: object[], { catalog = RATE, requests = [] }: Bls = {}) {
  return unemploymentRate.read((_url, body) => {
    const request = body as Request;
    requests.push(request);
    const data = request.endyear === '2026' ? months : [month('1990', 'M01', '5.0')];
    const answer = succeeded(
      request.seriesid.map((seriesID) => ({ seriesID, ...(catalog && { catalog }), data })),
    );
    return Promise.resolve(Buffer.from(JSON.stringify(answer)));
  });
}

const readAnswer = (answer: object) =>
  unemploymentRate.read(() => Promise.resolve(Buffer.from(JSON.stringify(answer))));

const placeByCode = (code: string): Geography => {
  const place = GEOGRAPHIES.find((candidate) => candidate.code === code);
  if (place === undefined) throw new Error(`No place ${code}.`);
  return place;
};

describe('reading the unemployment rate', () => {
  it('gives each month of every metro and division', async () => {
    const observations = await readFrom([month('2026', 'M10', '4.6'), month('2026', 'M09', '4.2')]);

    expect(observations.filter(({ geographyCode }) => geographyCode === '38060')).toEqual([
      { geographyCode: '38060', periodStart: '2026-10-01', value: 4.6 },
      { geographyCode: '38060', periodStart: '2026-09-01', value: 4.2 },
      { geographyCode: '38060', periodStart: '1990-01-01', value: 5 },
    ]);
    const places = new Set(observations.map(({ geographyCode }) => geographyCode));
    expect(places.size).toBe(GEOGRAPHIES.length - 1);
    expect(places).not.toContain('US');
  });

  it('asks for no more than 50 series and 20 years at a time', async () => {
    const requests: Request[] = [];
    await readFrom([month('2026', 'M10', '4.6')], { requests });

    expect(requests).toHaveLength(18);
    expect(Math.max(...requests.map(({ seriesid }) => seriesid.length))).toBe(50);
    expect(requests[0]).toMatchObject({
      registrationkey: KEY,
      startyear: '2007',
      endyear: '2026',
      catalog: true,
    });
    expect(requests.at(-1)).toMatchObject({ startyear: '1990', endyear: '2006' });
  });

  it('leaves out a month without data', async () => {
    const observations = await readFrom([month('2025', 'M11', '4.4'), month('2025', 'M10', '-')]);
    const periods = new Set(observations.map(({ periodStart }) => periodStart));
    expect(periods).toEqual(new Set(['2025-11-01', '1990-01-01']));
  });

  it.each([
    ['the average of a year', month('2025', 'M13', '4.4')],
    ['a value that is not a number', month('2025', 'M10', 'n/a')],
    ['an empty value', month('2025', 'M10', '')],
  ])('refuses %s', async (_case, unreadable) => {
    await expect(readFrom([unreadable])).rejects.toThrow('Cannot read this month');
  });

  it('refuses an answer without one of the places', async () => {
    await expect(readAnswer(succeeded([]))).rejects.toThrow('BLS has no series');
  });

  it('refuses a series that does not exist, which BLS sends without a catalog entry', async () => {
    await expect(readFrom([], { catalog: null })).rejects.toThrow('BLS has no series');
  });

  it('refuses an answer with a message that it does not know', async () => {
    const shortened = succeeded([], ['The year range was reduced to the system limit.']);
    await expect(readAnswer(shortened)).rejects.toThrow('BLS: The year range was reduced');
  });

  it('refuses an answer that is not JSON, without showing the key', async () => {
    const page = Buffer.from(`<html>Error for ${KEY}</html>`);
    const error: unknown = await unemploymentRate
      .read(() => Promise.resolve(page))
      .catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(SyntaxError);
    expect(String(error)).not.toContain(KEY);
  });

  it('accepts a series without numbers in some of the years', async () => {
    const observations = await readFrom([]);
    expect(observations).toHaveLength(GEOGRAPHIES.length - 1);
  });

  it.each([
    ['seasonally adjusted', { ...RATE, seasonality: 'Seasonally Adjusted' }],
    ['a number of people', { ...RATE, measure_data_type: 'unemployment' }],
  ])('refuses a series that is %s', async (_case, catalog) => {
    await expect(readFrom([month('2026', 'M10', '4.6')], { catalog })).rejects.toThrow('and not');
  });

  it('says why BLS refused a request, without showing the key', async () => {
    const refusal = {
      status: 'REQUEST_NOT_PROCESSED',
      message: [`The key:${KEY} provided by the User is invalid.`],
      Results: {},
    };
    await expect(readAnswer(refusal)).rejects.toThrow(
      'BLS: REQUEST_NOT_PROCESSED. The key:(key) provided by the User is invalid.',
    );
  });

  it('asks for a key when there is none', async () => {
    vi.stubEnv('BLS_API_KEY', '');
    await expect(readFrom([])).rejects.toThrow('BLS_API_KEY is not set');
  });
});

describe('the id of a series', () => {
  // Ids that BLS answered on 2026-12-17.
  it.each([
    ['38060', 'a metro in one state', 'LAUMT043806000000003'],
    ['47900', 'a metro in several states', 'LAUMT114790000000003'],
    ['19124', 'a division', 'LAUDV481912400000003'],
    ['41980', 'a metro in Puerto Rico', 'LAUMT724198000000003'],
    ['19340', 'a metro under its second state', 'LAUMT171934000000003'],
    ['48260', 'the other metro under its second state', 'LAUMT394826000000003'],
  ])('for %s, %s, is BLS’s own', (code, _case, id) => {
    expect(seriesId(placeByCode(code))).toBe(id);
  });

  it('exists for every place except the country', () => {
    const ids = GEOGRAPHIES.filter(({ kind }) => kind !== 'nation').map(seriesId);
    expect(new Set(ids).size).toBe(GEOGRAPHIES.length - 1);
    expect(() => seriesId(placeByCode('US'))).toThrow('no local series');
  });
});

describe('the ranges of years', () => {
  it('cover every year since 1990, with at most 20 in each', () => {
    expect(yearRanges(2030)).toEqual([
      { startyear: '2011', endyear: '2030' },
      { startyear: '1991', endyear: '2010' },
      { startyear: '1990', endyear: '1990' },
    ]);
  });
});
