# ADR-006: Store every number in one observations table, for places from one pinned list

- Status: Accepted
- Date: 2026-12-16

## Context

MetroLens combines statistics that differ in almost every way: weekly, monthly or quarterly; for metros or for the country; an index, a percent of the labor force or a percent per year. Sources also revise old numbers, and describe metros by codes that change when the government redraws them.

An answer is only useful if it says what the number measures, for which place and period, and who published it. The model does not know that, so the data has to carry it.

## Decision

**One list of places.** Metros follow the July 2023 delineation of the Office of Management and Budget, by CBSA code. Divisions of the largest metros point at their metro. National series belong to a place with the code `US`, so every number has a place.

**A catalog of metrics.** Each metric states its unit in full, its frequency, whether it is seasonally adjusted, and its source. It is written in `packages/core` and copied to the database by `pnpm db:migrate`.

**One `observations` table**, with one row for each metric, place and period: the first day of the period, the value and the day it was downloaded. A week starts on its Monday, and a month, quarter or year on the 1st. A source that labels a week by its last day, as the Federal Reserve does with Friday, is converted by its importer.

- *One table per metric* lost: every new metric would need a migration and its own queries, and the columns would be the same.
- *One row per place and period, with a column per metric* lost: a weekly and a quarterly metric do not share periods, so most cells would be empty.
- *Keeping every version of a revised number* lost: no planned question needs an old version, and it would complicate every query.

**Values are stored as published.** They are never converted, resampled, filled in or calculated. A missing period has no row.

## Consequences

- Easier: a new metric needs a catalog entry and an importer, and no new table. One query handler serves every metric.
- Easier: Postgres refuses a number for an unknown metric or place, and a second number for the same period.
- Harder: the table cannot tell whether a value fits its unit. Each importer must check it with what its source offers, and refuse the file if the check fails:
  - Federal Reserve: the unit stated in the file, `Percent:_Per_Year`.
  - FHFA: the metro file states no unit, so every area with a value for 1995 Q1 must have 100 there.
  - BLS: the series id, which must start with `LAU` (not seasonally adjusted) and end with the measure code `03` (unemployment rate).
- Harder: a comparison across metrics has to respect different frequencies and units. Query handlers do that, and label every period.
- Harder: a metric that has numbers cannot get another unit, frequency, coverage, seasonal adjustment or publisher. `pnpm db:migrate` refuses it, because the stored numbers would be relabelled. Such a change is a new metric.
- Given up: we cannot show what a number was before a revision.
- Look again if a question needs earlier versions of a number, or when the 2023 delineation is replaced.

The list of places and its source are in [data-sources.md](../data-sources.md).
