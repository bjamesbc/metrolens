# Data sources

Where each piece of MetroLens data comes from, and the terms it is used under. The publishers' policies come first. The details of each file are added in the pull request that first uses it.

## Publishers' policies

What each publisher allows, with the page that says so. Read on 2026-12-16. This is our reading, not legal advice: open the page again before adding a source or using one in a new way.

### Sources we use or plan to use

| Publisher | What the policy says | What MetroLens must do | Policy |
|---|---|---|---|
| Federal Housing Finance Agency (FHFA) | Its materials are in the public domain and may be copied and distributed. Some content on its site belongs to others. | Show this notice prominently in every service that uses the data (web app, API and MCP server): "This product uses FHFA data but is neither endorsed nor certified by FHFA." Cite "Source: FHFA HPI®". Do not use its seal. | [Website policy, sections 10 and 11](https://www.fhfa.gov/about/fhfa-policies/website-privacy-policy), [index FAQ](https://www.fhfa.gov/faqs/hpi) |
| Bureau of Labor Statistics (BLS) | Its material is in the public domain and free to use, except for copyrighted photographs and illustrations. | Cite the Bureau of Labor Statistics. Do not use its emblem. | [Linking and copyright](https://www.bls.gov/bls/linksite.htm) |
| BLS, automated downloads | It may block a program that does not say how to contact its owner, or that downloads too much. It refused our download of its files. | Use the API and not the files. Identify the program as MetroLens, with a link to this repository. | [Privacy and security](https://www.bls.gov/bls/pss.htm) |
| BLS, public API, which we use | Access can be limited or blocked. | Also show the access date and: "BLS.gov cannot vouch for the data or analyses derived from these data after the data have been retrieved from BLS.gov." | [API terms](https://www.bls.gov/developers/termsOfService.htm) |
| Federal Reserve Board | Information on its website is in the public domain, unless marked otherwise. | Cite the Board. Do not use its seal. | [Disclaimer](https://www.federalreserve.gov/disclaimer.htm) |
| Census Bureau, data API (after launch) | Access can be limited or blocked. Changed content may not be presented as the Bureau's. | Show: "This product uses the Census Bureau Data API but is not endorsed or certified by the Census Bureau." | [API terms](https://www.census.gov/data/developers/about/terms-of-service.html) |

### Sources we do not use

| Publisher | Why not | Policy |
|---|---|---|
| FRED (Federal Reserve Bank of St. Louis) | Its terms forbid storing its content or putting it in a database. MetroLens downloads each series from its original publisher instead. | [Legal notices](https://fred.stlouisfed.org/legal/) |
| Freddie Mac mortgage rates | Its general terms forbid automated downloads and redistributing data without written permission. The rates page itself allows use with attribution, so it is unclear which applies. We wait for written permission. | [Terms](https://www.freddiemac.com/terms), [rates page](https://www.freddiemac.com/pmms), [permission form](https://www.freddiemac.com/terms/content-use) |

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
- **Added by MetroLens:** the `US` entry for national series.

The file was converted once, because the delineation is pinned.

## House prices

| | |
|---|---|
| Publisher | Federal Housing Finance Agency (FHFA) |
| Data | House Price Index, all-transactions, not seasonally adjusted, quarterly. Index, 1995 Q1 = 100 |
| Files | [hpi_at_metro.csv](https://www.fhfa.gov/hpi/download/quarterly_datasets/hpi_at_metro.csv) and [hpi_at_multid_metro.xlsx](https://www.fhfa.gov/hpi/download/quarterly_datasets/hpi_at_multid_metro.xlsx), listed on the [index page](https://www.fhfa.gov/data/hpi) |
| Retrieved | At each import. Every stored number has the date |
| Licence | Public domain. See [FHFA's policy](#sources-we-use-or-plan-to-use), which also requires a notice |
| Attribution | "Source: FHFA HPI®" |
| Stored in | The `observations` table, as `house_price_index` |

[ingestion.md](ingestion.md#house-prices-fhfa) describes what we read from each file and what we leave out.

## 10-year Treasury yield

| | |
|---|---|
| Publisher | Board of Governors of the Federal Reserve System |
| Data | H.15 Selected Interest Rates, series `RIFLGFCY10_N.WF`: 10-year Treasury constant maturity yield, weekly average of business days. Percent per year |
| File | [FRB_h15_xml.zip](https://www.federalreserve.gov/releases/h15/data/FRB_h15_xml.zip), linked from the [H.15 page](https://www.federalreserve.gov/releases/h15/) |
| Retrieved | At each import. Every stored number has the date |
| Licence | Public domain. See [the Board's policy](#sources-we-use-or-plan-to-use) |
| Attribution | "Source: Board of Governors of the Federal Reserve System, H.15 Selected Interest Rates" |
| Stored in | The `observations` table, as `treasury_yield_10y` |

[ingestion.md](ingestion.md#10-year-treasury-yield-federal-reserve) describes how we read the file.

## Unemployment rate

| | |
|---|---|
| Publisher | US Bureau of Labor Statistics (BLS) |
| Data | Local Area Unemployment Statistics: the unemployment rate of metros and divisions, monthly, not seasonally adjusted. Percent of the labor force |
| Source | [Public Data API, version 2](https://www.bls.gov/developers/), series `LAU…03` |
| Retrieved | At each import. Every stored number has the date |
| Licence | Public domain. See [BLS's policies](#sources-we-use-or-plan-to-use). The API terms also require a notice and the access date |
| Attribution | "Source: US Bureau of Labor Statistics, Local Area Unemployment Statistics" |
| Stored in | The `observations` table, as `unemployment_rate` |

[ingestion.md](ingestion.md#unemployment-rate-bls) describes how we use the API.
