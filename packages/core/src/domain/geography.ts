/** The whole country. National series, such as Treasury yields, are stored once under this place. */
export interface Nation {
  readonly kind: 'nation';
  readonly code: 'US';
  readonly name: string;
}

/**
 * A metropolitan statistical area, as the Office of Management and Budget (OMB) defines it: the
 * counties around an urban area of at least 50,000 people, with the neighbouring counties that
 * are closely tied to it by commuting.
 */
export interface Metro {
  readonly kind: 'metro';
  /** The 5-digit CBSA code, which federal sources use to identify the metro. */
  readonly code: string;
  readonly name: string;
  /** Postal codes of every state the metro reaches into. A metro can cross state lines. */
  readonly states: readonly string[];
}

/**
 * A part of one of the largest metros. Some sources, such as FHFA house prices, publish figures
 * for the divisions and not for the metro as a whole.
 */
export interface MetroDivision {
  readonly kind: 'division';
  /** 5 digits like a metro's code, but never equal to one. */
  readonly code: string;
  readonly name: string;
  readonly states: readonly string[];
  /** The code of the metro this division is part of. */
  readonly metroCode: string;
  /**
   * Whether this is the division to show when a source has no figure for the metro as a whole.
   * OMB names no main division. MetroLens picks the one named after the metro's first city.
   */
  readonly isPrincipal: boolean;
}

/** A place that a metric can have values for. */
export type Geography = Nation | Metro | MetroDivision;
