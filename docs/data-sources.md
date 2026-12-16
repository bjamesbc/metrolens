# Data sources

Where each piece of MetroLens data comes from, and the terms it is used under. A source is added here in the pull request that first uses it.

## Metro areas and divisions

| | |
|---|---|
| Publisher | US Census Bureau, from the Office of Management and Budget's Bulletin 23-01 |
| Data | List 1: Core Based Statistical Areas, Metropolitan Divisions and Combined Statistical Areas, July 2023 |
| File | [list1_2023.xlsx](https://www2.census.gov/programs-surveys/metro-micro/geographies/reference-files/2023/delineation-files/list1_2023.xlsx), linked from the [delineation files page](https://www.census.gov/geographies/reference-files/time-series/demo/metro-micro/delineation-files.html) |
| Retrieved | 2026-12-16, SHA-256 `952c4b1e78acbb54e6ec9412434b7602fedacbf021736351a63c181bdb753629` |
| Licence | Work of the US government, not subject to copyright in the United States (17 U.S.C. § 105) |
| Attribution | "Source: US Census Bureau, based on OMB delineations, July 2023" |
| Stored in | `packages/core/src/domain/geographies-2023.ts` |

- **Kept:** the code, name and states of the 393 metropolitan areas and 37 metropolitan divisions.
- **Left out:** micropolitan areas, combined statistical areas and counties.
- **Added by MetroLens:** the `US` entry for national series, and the principal division of each split metro, which is the one named after the metro's first city.

The file was converted once, because the delineation is pinned.
