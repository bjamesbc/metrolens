import type { MetricId } from '../domain/metric.js';
import type { Observation } from '../domain/observation.js';

/** Port: where imported numbers are kept. `packages/db` implements it. */
export interface ObservationStore {
  /** How many numbers each place has for the metric, by its code. A place without any is absent. */
  countByPlace(metricId: MetricId): Promise<ReadonlyMap<string, number>>;
  /**
   * Replaces every number of the metric. Either all of it happens or none of it, so a failure
   * leaves the old numbers in place.
   */
  replaceAll(
    metricId: MetricId,
    observations: readonly Observation[],
    retrievedOn: string,
  ): Promise<void>;
}
