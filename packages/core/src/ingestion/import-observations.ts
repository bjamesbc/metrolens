import { GEOGRAPHIES } from '../domain/geographies-2023.js';
import { type Metric, type MetricId, METRICS } from '../domain/metric.js';
import type { Observation } from '../domain/observation.js';
import { isPeriodStart } from '../domain/period.js';
import type { ObservationStore } from './observation-store.js';

/** Everything that a source has published for one metric. */
export interface ImportRequest {
  readonly metricId: MetricId;
  readonly observations: readonly Observation[];
  /** The day the files were downloaded (YYYY-MM-DD), in UTC. */
  readonly retrievedOn: string;
}

/** What an import saved, for the person who ran it. */
export interface ImportSummary {
  readonly observationCount: number;
  readonly placeCount: number;
  /** First day of the newest period that any place has. */
  readonly latestPeriodStart: string;
}

const KIND_OF_PLACE = new Map(GEOGRAPHIES.map(({ code, kind }) => [code, kind]));

/**
 * The last step of every import, whatever the source: checks the numbers and replaces the stored
 * ones. It replaces all of them, because sources revise old periods. Adding only the new period
 * would mix two versions of a series.
 *
 * What only one source needs, such as reading its files and checking its unit, is in
 * `apps/ingestion`.
 */
export class ImportObservations {
  constructor(private readonly store: ObservationStore) {}

  /**
   * @throws Error if a number has an unknown place, a wrong period or no finite value, if a place
   * has two numbers for one period, if a place has fewer numbers than are stored, or if there are
   * no numbers at all. Nothing is saved then.
   */
  async execute({ metricId, observations, retrievedOn }: ImportRequest): Promise<ImportSummary> {
    const metric = METRICS.find(({ id }) => id === metricId);
    if (metric === undefined) throw new Error(`Unknown metric "${metricId}".`);

    if (observations.length === 0) throw new Error('The source has no numbers.');
    for (const observation of observations) checkObservation(metric, observation);
    checkNoDuplicates(observations);
    const incoming = countByPlace(observations);
    checkNothingIsLost(await this.store.countByPlace(metricId), incoming);

    await this.store.replaceAll(metricId, observations, retrievedOn);
    return {
      observationCount: observations.length,
      placeCount: incoming.size,
      latestPeriodStart: latestPeriodStart(observations),
    };
  }
}

function checkObservation(metric: Metric, observation: Observation): void {
  const { geographyCode, periodStart, value } = observation;
  const problem = (reason: string) =>
    new Error(`${metric.id}, place "${geographyCode}", period ${periodStart}: ${reason}`);

  const kind = KIND_OF_PLACE.get(geographyCode);
  if (kind === undefined) throw problem('the place is not in the list.');
  if ((kind === 'nation') !== (metric.coverage === 'nation')) {
    throw problem(`the metric does not cover a ${kind}.`);
  }
  if (!isPeriodStart(metric.frequency, periodStart)) {
    throw problem(`not the first day of a ${metric.frequency} period.`);
  }
  if (!Number.isFinite(value)) throw problem('the value is not a number.');
}

function checkNoDuplicates(observations: readonly Observation[]): void {
  const seen = new Set<string>();
  for (const { geographyCode, periodStart } of observations) {
    const key = `${geographyCode} ${periodStart}`;
    if (seen.has(key)) throw new Error(`Two numbers for the same place and period: ${key}.`);
    seen.add(key);
  }
}

function countByPlace(observations: readonly Observation[]): ReadonlyMap<string, number> {
  const counts = new Map<string, number>();
  for (const { geographyCode } of observations) {
    counts.set(geographyCode, (counts.get(geographyCode) ?? 0) + 1);
  }
  return counts;
}

/**
 * A source adds periods and almost never withdraws one, so fewer numbers suggest an incomplete
 * file. Each place is compared, because in the total a new period for every other place would
 * hide the loss of a whole metro.
 */
function checkNothingIsLost(
  stored: ReadonlyMap<string, number>,
  incoming: ReadonlyMap<string, number>,
): void {
  for (const [place, storedCount] of stored) {
    const incomingCount = incoming.get(place) ?? 0;
    if (incomingCount < storedCount) {
      throw new Error(
        `Place "${place}" has ${String(incomingCount)} numbers at the source, fewer than the ${String(storedCount)} that are stored.`,
      );
    }
  }
}

function latestPeriodStart(observations: readonly Observation[]): string {
  return observations.reduce(
    // Dates in this format sort correctly as text.
    (latest, { periodStart }) => (periodStart > latest ? periodStart : latest),
    '',
  );
}
