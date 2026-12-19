import type { MetricId, Observation } from '@metrolens/core';

/** Gives what a web address answers: a file, or the answer of an API to the question in `body`. */
export type Download = (url: string, body?: object) => Promise<Buffer>;

/** The part of an import that is different for each publisher. `docs/ingestion.md` lists them. */
export interface MetricSource {
  readonly metricId: MetricId;
  /**
   * Reads everything the publisher has for the metric, and leaves out the periods
   * it marks as missing.
   *
   * @throws Error if the publisher refuses a request, if something it sent cannot be read in full,
   * if its unit is not the catalog's, or if a setting that the source needs is missing.
   */
  read(download: Download): Promise<Observation[]>;
}
