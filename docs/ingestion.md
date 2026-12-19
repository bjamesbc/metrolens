# Ingestion

How public data gets from a publisher into the `observations` table, what every import shares, and what is custom for each source.

An import is run by hand. The scheduled job comes later on the roadmap.

```sh
docker compose up -d --wait
pnpm db:migrate
pnpm ingest house-prices
pnpm ingest treasury-yield
pnpm ingest unemployment-rate   # needs BLS_API_KEY, see below
```

It writes to the database in `DATABASE_URL`, by default the local one, and prints which one that is.

## The pipeline

```mermaid
flowchart LR
  publisher["Publisher's files or API"] --> download
  subgraph custom["Custom for each source"]
    read["Read what it sent"] --> unit["Check the unit"]
  end
  download["Download"] --> read
  unit --> check["Check the numbers"]
  check --> save["Replace the stored numbers"]
  save --> pg[("observations")]
```

| Step | Shared or custom | Where |
|---|---|---|
| 1. Choose the source named in the command | Shared | `apps/ingestion/src/main.ts` |
| 2. Download the files, or ask the API, identified as MetroLens with a link to this repository | Shared. The addresses and the questions are custom | `apps/ingestion/src/download.ts` |
| 3. Read what the publisher sent into a place, a period and a value, and leave out what the publisher marks as missing | **Custom** | `apps/ingestion/src/<publisher>/` |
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
| Command | `pnpm ingest house-prices` | `pnpm ingest treasury-yield` | `pnpm ingest unemployment-rate` |
| Publisher | FHFA | Federal Reserve Board, H.15 | Bureau of Labor Statistics, LAUS |
| Files | A CSV (4 MB) and an Excel file (87 KB) | A zip (4 MB) with one XML file that we read (71 MB) | The answers of its API (JSON) |
| Places | Metros and divisions | The US | Metros and divisions |
| Period in the file | Year and quarter | The Friday that ends the week. Stored as that week's Monday | Year and month |
| Missing value | `-` | Status `ND`, `NA` or `NC`, with the value `-9999` | `-` |
| Unit check | 1995 Q1 is 100 for every area that has it, and the Excel file states `1995:Q1=100` | The series states `Percent:_Per_Year`, with a multiplier of 1 | BLS states for each series that it is the `unemployment rate`, `Not Seasonally Adjusted` |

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

### 10-year Treasury yield (Federal Reserve)

Code: `apps/ingestion/src/federal-reserve/treasury-yield.ts`

- **One series out of more than 250.** The file has the whole H.15 release. We read only `RIFLGFCY10_N.WF`: the 10-year Treasury constant maturity yield, weekly, ending on Friday. A similar name, `RIFLGFCY10_XII_N.WF`, is the yield adjusted for inflation.
- **What a value means:** the average of the daily yields of that week's business days. We compared every week with the daily series in the same file on 2026-12-17, and all of them matched.
- **The week** is stored as its Monday: the one that ends on 2026-12-11 is `2026-12-07`. A date that is not a Friday stops the import.
- **Missing weeks.** The series had none on 2026-12-17, but others in the file do. Their status is `ND` (no data), `NA` (not available) or `NC` (not calculable), and their value is `-9999`, which is never stored.
- **Memory.** The file is unzipped in memory, and only our series is turned into text. That took about 125 MB and less than a second, so it is not streamed.
- **Size:** on 2026-12-17 the file gave 3,389 weeks, from January 1962 to December 2026.

**Before this runs on a schedule:** the Federal Reserve is closing its Data Download Program by July 1, 2027. It says that [the XML files stay on the release pages](https://www.federalreserve.gov/releases/h15/) for people who download them manually. We use that file. Check first that automated downloads of it are still fine.

### Unemployment rate (BLS)

Code: `apps/ingestion/src/bls/unemployment-rate.ts`

- **The API, not the files.** BLS also publishes the data as files, but it refused our download, even with our name and a link to this repository. Its API is made for programs.
- **It needs a key.** [Register](https://data.bls.gov/registrationEngine/) with an email address, and put the key in `.env` as `BLS_API_KEY`. BLS asks users to renew it every year. Never commit it.
- **How we ask.** One request can have 50 series and 20 years, so an import takes 18 requests, and 27 from 2030. BLS allows 500 a day with a key. Without one it allows 25, which is not enough.
- **The id of a series** is built from the list of places: `LAUMT043806000000003` is `LAU`, a metro (`MT`, or `DV` for a division), the state (`04`), the CBSA code (`38060`), six zeros and `03`. A metro in several states has the code of the first one in its name, except Davenport (Illinois) and Weirton (Ohio). On 2026-12-17 BLS had a series for all 430 places. If one of them has no series any more, the import stops. It also stops if BLS adds a message that we do not know to an answer, because that may mean it sent less than we asked for.
- **Size:** on 2026-12-17 BLS had 189,460 numbers for 430 places, from January 1990 to October 2026.
- **Months that BLS does not have.** They are left out, like every missing month:
  - October 2025, for every place outside Puerto Rico. BLS says that this is due to the 2025 lapse in appropriations.
  - March and April 2020, for the six metros in Puerto Rico.
  - Ten months in 2005 and 2006, for New Orleans and Slidell, LA.
  - 1990 to 1993, for Seattle, WA, Cleveland, OH and the Chicago division `16984`.
- **The newest month is preliminary,** and BLS revises earlier ones. The next import replaces them. MetroLens does not store which numbers are preliminary.

## Adding a source

1. Check its terms, and add it to [data-sources.md](data-sources.md).
2. Add the metric to the catalog in `packages/core/src/domain/metric.ts`, and run `pnpm db:migrate`.
3. Write a `MetricSource` (`apps/ingestion/src/metric-source.ts`): steps 3 and 4 of the pipeline. Refuse what you cannot read; never guess or fill in a value.
4. Add it to `SOURCES` in `apps/ingestion/src/main.ts`.
5. Add its column and section here.
