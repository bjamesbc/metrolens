import { resolve } from 'node:path';

import { GEOGRAPHIES, type Geography } from '@metrolens/core';
import { getTableColumns, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';

import { geographies } from './schema.js';

const MIGRATIONS = resolve(import.meta.dirname, '../migrations');

/**
 * Brings a database up to date: applies the migrations it does not have yet, then loads the places
 * from core. The places are part of the same step because every other table will point at them.
 *
 * Safe to run again. It never deletes a place, since stored numbers may belong to it.
 */
export async function migrateDatabase(db: NodePgDatabase): Promise<void> {
  await migrate(db, { migrationsFolder: MIGRATIONS });
  await loadGeographies(db);
}

async function loadGeographies(db: NodePgDatabase): Promise<void> {
  const { kind, name, states, metroCode, isPrincipal } = getTableColumns(geographies);
  // "excluded" is Postgres's name for the new version of a row that already exists.
  const incoming = (column: { name: string }) => sql.raw(`excluded.${column.name}`);

  await db
    .insert(geographies)
    .values(GEOGRAPHIES.map(toRow))
    .onConflictDoUpdate({
      target: geographies.code,
      set: {
        kind: incoming(kind),
        name: incoming(name),
        states: incoming(states),
        metroCode: incoming(metroCode),
        isPrincipal: incoming(isPrincipal),
      },
    });
}

function toRow(place: Geography): typeof geographies.$inferInsert {
  const isDivision = place.kind === 'division';
  return {
    code: place.code,
    kind: place.kind,
    name: place.name,
    states: place.kind === 'nation' ? [] : [...place.states],
    metroCode: isDivision ? place.metroCode : null,
    isPrincipal: isDivision && place.isPrincipal,
  };
}
