import type { Geography } from '@metrolens/core';
import { sql } from 'drizzle-orm';
import { type AnyPgColumn, boolean, check, pgTable, text, uniqueIndex } from 'drizzle-orm/pg-core';

/**
 * Every place a number can belong to: core's `Geography`, one row each. The three kinds share a
 * table so that an observation can point at any of them. The checks keep the kinds apart, because
 * a script that writes bad data does not go through core's types.
 */
export const geographies = pgTable(
  'geographies',
  {
    /** "US", or the 5-digit code of a metro or division. Text, because it is an id and not a quantity. */
    code: text().primaryKey(),
    kind: text().$type<Geography['kind']>().notNull(),
    name: text().notNull(),
    /** Postal codes. Empty for the country. */
    states: text().array().notNull(),
    /** The metro that a division is part of. Empty for the other kinds. */
    metroCode: text('metro_code').references((): AnyPgColumn => geographies.code),
    /** The division to show when a source has no figure for the whole metro. */
    isPrincipal: boolean('is_principal').notNull(),
  },
  (table) => [
    check('geographies_kind', sql`${table.kind} in ('nation', 'metro', 'division')`),
    check(
      'geographies_code',
      sql`case when ${table.kind} = 'nation' then ${table.code} = 'US' else ${table.code} ~ '^[0-9]{5}$' end`,
    ),
    check(
      'geographies_only_the_nation_has_no_states',
      sql`(${table.kind} = 'nation') = (cardinality(${table.states}) = 0)`,
    ),
    check(
      'geographies_only_divisions_have_a_metro',
      sql`(${table.kind} = 'division') = (${table.metroCode} is not null)`,
    ),
    check(
      'geographies_only_divisions_are_principal',
      sql`${table.kind} = 'division' or not ${table.isPrincipal}`,
    ),
    uniqueIndex('geographies_one_principal_per_metro')
      .on(table.metroCode)
      .where(sql`${table.isPrincipal}`),
  ],
);
