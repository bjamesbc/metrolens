import type { MetricId, Observation } from '@metrolens/core';

/** Gives the content of the file at a web address. */
export type Download = (url: string) => Promise<Buffer>;

/** The part of an import that is different for each publisher. `docs/ingestion.md` lists them. */
export interface MetricSource {
  readonly metricId: MetricId;
  /**
   * Reads everything the publisher has for the metric, and leaves out the periods
   * it marks as missing.
   *
   * @throws Error if a file cannot be read in full, or its unit is not the catalog's.
   */
  read(download: Download): Promise<Observation[]>;
}
