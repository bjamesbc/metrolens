import type { Frequency } from './frequency.js';

/** Where a metric comes from, as an answer must cite it. */
export interface Source {
  readonly name: string;
  /** The page that describes the data, for a person who wants to check it. */
  readonly url: string;
}

/** A published statistic. Everything that its numbers need to be read correctly is here. */
export interface Metric {
  readonly id: string;
  readonly name: string;
  /**
   * What a value of 1 means, in full. "percent" alone is not a unit here: one metric is a percent
   * of the labor force and another a percent per year, and they must not be compared or averaged.
   */
  readonly unit: string;
  readonly frequency: Frequency;
  /** Where MetroLens has it: for metros and their divisions, or for the country only. */
  readonly coverage: 'metro' | 'nation';
  /**
   * Whether the source removed the pattern that repeats every year, such as summer home sales.
   * If not, compare a period with the same period a year earlier and not with the one before it.
   */
  readonly seasonallyAdjusted: boolean;
  readonly source: Source;
}

/**
 * The metric catalog. Each unit is the one that the source states, in its file or its
 * documentation, and values are stored as published, never converted.
 */
export const METRICS = [
  {
    id: 'house_price_index',
    name: 'House price index, all transactions',
    unit: 'index, 1995 Q1 = 100',
    frequency: 'quarterly',
    coverage: 'metro',
    seasonallyAdjusted: false,
    source: { name: 'FHFA House Price Index®', url: 'https://www.fhfa.gov/data/hpi' },
  },
  {
    id: 'unemployment_rate',
    name: 'Unemployment rate',
    unit: 'percent of the labor force',
    frequency: 'monthly',
    coverage: 'metro',
    seasonallyAdjusted: false,
    source: {
      name: 'US Bureau of Labor Statistics, Local Area Unemployment Statistics',
      url: 'https://www.bls.gov/lau/',
    },
  },
  {
    id: 'treasury_yield_10y',
    name: '10-year Treasury yield, constant maturity',
    unit: 'percent per year',
    frequency: 'weekly',
    coverage: 'nation',
    seasonallyAdjusted: false,
    source: {
      name: 'Board of Governors of the Federal Reserve System, H.15 Selected Interest Rates',
      url: 'https://www.federalreserve.gov/releases/h15/',
    },
  },
] as const satisfies readonly Metric[];

export type MetricId = (typeof METRICS)[number]['id'];
