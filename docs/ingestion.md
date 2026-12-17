# Ingestion

How public data gets from a publisher into the `observations` table, what every import shares, and what is custom for each source.

An import is run by hand. The scheduled job comes later on the roadmap.

```sh
docker compose up -d --wait
pnpm db:migrate
pnpm ingest house-prices
```

It writes to the database in `DATABASE_URL`, by default the local one, and prints which one that is.

## The pipeline

```mermaid
flowchart LR
  publisher["Publisher's files"] --> download
  subgraph custom["Custom for each source"]
    read["Read the files"] --> unit["Check the unit"]
  end
  download["Download"] --> read
  unit --> check["Check the numbers"]
  check --> save["Replace the stored numbers"]
  save --> pg[("observations")]
```

| Step | Shared or custom | Where |
|---|---|---|
| 1. Choose the source named in the command | Shared | `apps/ingestion/src/main.ts` |
| 2. Download the files into memory, identified as MetroLens with a link to this repository | Shared. The addresses are custom | `apps/ingestion/src/download.ts` |
| 3. Read the files into a place, a period and a value, and leave out what the publisher marks as missing | **Custom** | `apps/ingestion/src/<publisher>/` |
| 4. Check that the unit is the one in the metric catalog | **Custom** | `apps/ingestion/src/<publisher>/` |
| 5. Check the numbers | Shared | `ImportObservations` in `packages/core` |
| 6. Replace the stored numbers of the metric, in one transaction | Shared | `PostgresObservationStore` in `packages/db` |

Steps 2 to 4 finish before the import connects to the database. The day it stores as the retrieval date is the day in UTC.

If any step fails, the import stops and the stored numbers stay as they were.

### What step 5 checks

- The place is in our list, and is of a kind that the metric covers.
- The period starts on the right day for the metric's frequency: a Monday for a week, or the 1st of the month, quarter or year.
- The value is a finite number.
- No place has two numbers for the same period.
- No place has fewer numbers than are stored for it.

### Why an import replaces everything

Publishers revise old periods. FHFA, for example, recalculates its index back to 1975 in each release. Adding only the new period would mix two versions of a series.

So an incomplete file could delete good numbers, and the last check in step 5 prevents that. It compares each place, because in the total a new quarter everywhere else would hide the loss of a whole metro. If a publisher really did withdraw numbers, confirm it at the source, delete that place's rows of the metric by hand and import again. There is no option to skip the check.

## What is custom for each source

| | House prices | 10-year Treasury yield | Unemployment rate |
|---|---|---|---|
| Status | **Built** | Planned | Planned |
| Command | `pnpm ingest house-prices` | not decided | not decided |
| Publisher | FHFA | Federal Reserve Board, H.15 | Bureau of Labor Statistics, LAUS |
| Files | A CSV (4 MB) and an Excel file (87 KB) | Zipped XML (71 MB unzipped) | Text files |
| Places | Metros and divisions | The US | Metros |
| Period in the file | Year and quarter | The Friday that ends the week. Stored as that week's Monday | Year and month |
| Missing value | `-` | `-9999`, with status `ND` | Not confirmed yet |
| Unit check | 1995 Q1 is 100 for every area that has it, and the Excel file states `1995:Q1=100` | The file states `Percent:_Per_Year` | The series id starts with `LAU` (not seasonally adjusted) and ends with `03` (unemployment rate) |

The planned columns are what we know from looking at the sources. The pull request that builds each import confirms or corrects its column, and adds a section below.

### House prices (FHFA)

Code: `apps/ingestion/src/fhfa/house-prices.ts`

| | Metro file | Split metro file |
|---|---|---|
| File | `hpi_at_metro.csv` | `hpi_at_multid_metro.xlsx` |
| Areas | 373 metros without divisions, and 37 divisions | The 13 metros that have divisions |
| Columns we use | Code, year, quarter, index | Code, year, quarter, index |
| Columns we ignore | Name (our list has it), standard error (no planned question needs it) | Name |

- **Two files**, because the metro file has only the divisions of a split metro. The other one has FHFA's own figure for the whole metro. No place is in both.
- **No header in the CSV.** Every line must have the expected form, or the import stops. A new column would stop it too.
- **The quarter** is stored as its first day: 2026 Q3 is `2026-07-01`.
- **Seven metros have no house prices,** because FHFA does not list them: Eagle Pass, TX and six in Puerto Rico.
- **Size:** on 2026-12-17 the files gave 74,177 numbers for 423 places, from 1975 Q1 to 2026 Q3.

## Adding a source

1. Check its terms, and add it to [data-sources.md](data-sources.md).
2. Add the metric to the catalog in `packages/core/src/domain/metric.ts`, and run `pnpm db:migrate`.
3. Write a `MetricSource` (`apps/ingestion/src/metric-source.ts`): steps 3 and 4 of the pipeline. Refuse what you cannot read; never guess or fill in a value.
4. Add it to `SOURCES` in `apps/ingestion/src/main.ts`.
5. Add its column and section here.
