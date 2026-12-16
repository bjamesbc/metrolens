/** A named group of metros that people can pick instead of choosing metros one by one. */
export interface MetroSet {
  readonly id: string;
  readonly name: string;
  /**
   * CBSA codes: the 5-digit ids that the US government gives to metro areas. Each one must be a
   * metro in `GEOGRAPHIES`, which comes from the Census Bureau's list (see docs/data-sources.md).
   */
  readonly metroCodes: readonly string[];
}

/** Twelve fast-growing metros across the southern US. The dashboard shows this set by default. */
export const SUN_BELT_12: MetroSet = {
  id: 'sun-belt-12',
  name: 'Sun Belt 12',
  metroCodes: [
    '12060', // Atlanta
    '12420', // Austin
    '16740', // Charlotte
    '19100', // Dallas-Fort Worth
    '26420', // Houston
    '27260', // Jacksonville
    '34980', // Nashville
    '36740', // Orlando
    '38060', // Phoenix
    '39580', // Raleigh
    '41700', // San Antonio
    '45300', // Tampa
  ],
};
