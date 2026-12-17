/** One published number of a metric, for a place, in a period. */
export interface Observation {
  /** "US", or the CBSA code of a metro or division. */
  readonly geographyCode: string;
  /** First day of the period (YYYY-MM-DD). */
  readonly periodStart: string;
  /** In the metric's unit, as the source published it. */
  readonly value: number;
}
