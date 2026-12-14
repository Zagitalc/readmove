# Data sources and integration plan

## Implemented

| Dataset                                                                                 | Coverage / version                                                                 | Use and limits                                                                                                                                           |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OpenStreetMap via Geofabrik; redistributed ODbL subset from Mini Reading                | `[-1.08, 51.39, -0.84, 51.50]`; source 2026-09-04T20:21:21Z                        | 97,355 footprint records in 1,237 chunks, building types, some names/addresses, source height classification; roads, railway, water and land context     |
| HM Land Registry Price Paid                                                             | 2025 annual residential subset                                                     | 6,325 real transactions; postcode candidates, partial history                                                                                            |
| HMLR transaction-to-UPRN                                                                | July + August 2026                                                                 | 246 exact pairs / 245 UPRNs; per-match release evidence, no conflicts observed                                                                           |
| OS Open UPRN                                                                            | September 2026 release; 14 August snapshot                                         | Coordinates for 246 transactions; 177 in bounds, 69 outside; no building links                                                                           |
| ONS LSOA (December 2021) BGC V5 + Census 2021 (six tables)                               | 217 LSOAs, retrieved October–December 2026                           | Area-level population, density, age, housing tenure, household size and vehicle availability on 21 March 2021           |
| EA Flood Map for Planning – Flood Zones 2 & 3                                           | Revision 2026-05-20; retrieved 2026-10-18; 2,894 features in the map box           | Area-of-land planning designation (rivers and sea, present day, ignoring defences). Not a property risk; excludes surface water, groundwater, reservoirs |
| Ofsted state-funded schools management information, latest inspections as at 2026-09-30 | Published 2026-10-16; 21,931 schools; 131 of the 151 mapped schools matched by URN | Report-card, earlier graded and ungraded inspections kept separate as published; no ranking or composite score                                           |
| DfE Get Information about Schools (GIAS)                                                | Extract 2026-10-18; 151 open establishments in the map box                         | Official names, types, phases, statutory ages and locations. No inspection data; proximity is not eligibility                                            |
| readmove development fixtures                                                           | 2026-10-02; CC0                                                                    | Three fictional property links and four transactions. Clearly marked; not official observations                                                          |

The source contains 44 additional footprints whose centres lie outside the box; these have no selectable detail records in this release. Some boundary geometry in vector tiles can extend slightly across the edge.

The complete derived database is distributed as `public/data/geography.v2.json` and `public/data/v2/` under ODbL 1.0. `public/data/provenance.json` identifies every imported input and checksum, the exact redistribution revision and the upstream source timestamp. Building footprints retain published precision; context remains in 551 self-hosted vector tiles and retains their quantisation/clipping. Mapped addresses are incomplete. Raw OSM height tags and exact architectural roof observations are not retained in the upstream compact footprint data.

Height precedence in that source is tagged height, otherwise storeys × 3 metres, otherwise a building-type fallback (typically 7 m for other buildings, 13 m for apartments/commercial/retail/office, 9 m for industrial/warehouse). Tagged height and storeys are OSM observations, not readmove surveys. Inferred colours, roofs and windows carry no claim of architectural accuracy.

### Rebuild the pinned subset

```sh
npm run data:geography
npm test
npm run build
```

Requires Node 24 and `curl`. The importer downloads only from `raw.githubusercontent.com` at the pinned revision, caches inputs under ignored `raw/geography`, verifies them against bundled SHA-256 hashes, validates footprints and writes the compact database. It does not clone Mini Reading. Preserve TLS/checksum verification. To stage output instead of replacing the bundle:

```sh
GEOGRAPHY_OUTPUT=raw/staging npm run data:geography
```

Inspect changes before promoting staged files. The current pinned import is repeatable but is **not a freshness update**. A future direct Geofabrik PBF extraction should assemble polygons with holes, preserve raw source tags and timestamps, clip to configured coverage, reject invalid geometry, validate IDs/counts/bounds and publish a new versioned manifest. Do not query national geography APIs for every visitor.

## Historic sold prices (implemented)

`npm run data:sales` validates user-supplied HM Land Registry CSVs, applies A/C/D updates, retains unmatched candidates, and accepts explicit documented coordinate links. Nothing is downloaded, joined to OSM by proximity, or published automatically. See [sold-price ingestion](sold-prices.md). The Sold prices panel separately displays 6,325 reviewed residential transactions from the 2025 annual file; map examples remain fictional.

## Planned: legitimate public dataset connections

| Source                                                                                                                                                                                 | Intended integration                                                                               | Refresh / caution                                                                                                                                                                                                          |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Further years of HM Land Registry Price Paid Data](https://www.gov.uk/government/statistical-data-sets/price-paid-data-downloads)                                                     | Historic sale transactions, independent transaction IDs, published property-type and tenure fields | Monthly bounded extraction; preserve corrections/deletions and transaction categories. Not a complete inventory of homes or market valuations. Confirm current licence and required acknowledgement before redistribution. |
| [Further HM Land Registry UPRN lookup information](https://www.gov.uk/government/organisations/land-registry) + [OS Open UPRN](https://www.ordnancesurvey.co.uk/products/os-open-uprn) | Optional verified transaction → UPRN → coordinate joins, with matching provenance                  | Check product availability, coverage and terms. Older/unmatched transactions remain unmatched. OS Open UPRN is a coordinate identifier product, not a free full address directory or property boundary.                    |
| [EPC Open Data](https://epc.opendatacommunities.org/)                                                                                                                                  | Certificate rating, floor area, certificate date and usable identifier links                       | Access and licensing review required. Multiple certificates and measurement definitions need reconciliation. Never derive price/m² without a suitable area and transaction.                                                |
| [ONS Census](https://www.ons.gov.uk/census) / [ONS Open Geography](https://geoportal.statistics.gov.uk/)                                                                               | Future Census releases for the bundled areas           | Versioned census/statistical geography. Preserve denominators and boundary edition; population change needs comparable boundaries. All statistics are area-level, not resident or property characteristics.                |
| [DfE Get Information about Schools](https://get-information-schools.service.gov.uk/) (locations implemented; closures/mergers via periodic extracts)                                   | Establishments, URNs, status, phase, age range and locations                                       | Periodic source version; detect closed/merged schools. Straight-line distance is not a route or admission eligibility.                                                                                                     |
| [Ofsted](https://www.gov.uk/government/organisations/ofsted) (monthly management information implemented)                                                                              | Published inspection information and report links                                                  | Preserve inspection/publication dates and framework. Do not reduce different inspection frameworks to a fabricated comparable score.                                                                                       |
| [Environment Agency data](https://environment.data.gov.uk/)                                                                                                                            | River/sea flood areas; separately, surface-water datasets where licensed                           | Preserve official classification, source layer and edition. A mapped polygon intersection is not a survey, insurance quote or property-specific risk rating. Check each product's licence and permitted display.           |

Official transaction → UPRN → OS coordinate joins now supply 177 in-bounds transaction markers. No verified OSM building associations exist. Transactions, identifiers and coordinates remain separate. There is no hidden scraping pipeline. The fixture example illustrates the contracts only.

## Experimental / future

Procedural hipped roofs, explicit semi-detached/terrace component models and selective Blender GLBs need reliable building types and geometry. Do not infer a count of separate dwellings from a joined terrace footprint. Property boundaries/gardens require reliable source geometry and appropriate licensing. Catchments require authoritative boundaries and academic years. None is presented as implemented.

## Unavailable without an authorised provider

Current estate-agent listings, asking-price changes and listing photography need a licensed or otherwise authorised source. `ListingProvider` is an unimplemented interface, not a scraper. Rightmove and Zoopla are not queried. Address products beyond open UPRN coordinates may also need a licence; do not treat a future plan as permission to redistribute them.

## Privacy and interpretation

No personal occupant records, resident profiles, private household income estimates, crime maps or tracking. No formal valuations. Only aggregate neighbourhood statistics at their documented scale should be integrated. Each new dataset must expose its own provenance and date in the relevant panel, and unavailability must remain distinct from zero observations.

## Official PPD acquisition status (historical stage 4; subsequent joins below)

Implemented: `scripts/property/official.ts` downloads supported official HTTPS CSVs, retains a SHA-256 receipt and generates an import/coverage audit. Monthly changes require an earlier annual/complete baseline. The reviewed 2025 residential asset is incorporated separately from raw acquisition output.

Downloaded and audited on 3 October 2026: 974,087 national rows; 6,593 retained postcode candidates; 6,325 residential display records after excluding type Other. Source file Last-Modified: 28 September 2026. No coordinate matches. See [the source audit and reproduction guide](sold-prices.md). The regional asset and audit are bundled; original national data stays ignored. GOV.UK terms permit address display for residential property price information, subject to acknowledgement. The National Archives page itself still returned HTTP 403; publisher terms were successfully read.

## Transaction identifiers and coordinates (implemented)

July and August 2026 official monthly files provide 246 exact identifier joins (245 UPRNs) to the 6,325 residential sales; 6,079 remain unmatched. Zero conflicting joins were found. The September 2026 OS Open UPRN release (snapshot 14 August 2026) locates all matched transactions, with 177 inside the map and 69 outside. Both source releases, hashes and all per-pair evidence remain in the versioned asset. This is partial monthly lookup coverage, not a complete historical archive. See [uprn-matching.md](uprn-matching.md).

## ONS neighbourhood statistics (implemented)

`npm run data:neighbourhoods` (or `-- --offline` to reuse the cache) builds `public/data/neighbourhoods.v1.json`:

- **Boundaries:** ONS Lower layer Super Output Areas (December 2021) Boundaries EW BGC (V5), ArcGIS item `68515293204e43ca8ab56fa13ae8a547` (modified 11 August 2025). The query selects LSOAs whose boundary intersects `BOUNDS`; boundaries are not clipped. Generalised to 20 m; coordinates are rounded to 5 decimal places (~1 m).
- **Statistics:** Census 2021 TS001 (Nomis `NM_2021_1`, all usual residents) and TS006 (Nomis `NM_2026_1`, usual residents per km²), requested for exactly those LSOA codes. Density is the published value, not recomputed from generalised boundaries.
- **Checks:** every boundary needs both values with matching names and status `A`; blank values fail rather than becoming zero; extra codes, duplicates and truncated queries fail. The ignored `raw/neighbourhood/audit.json` compares density computed from generalised boundaries with the published value as a join check (current run: 0.98–1.05, no outliers).
- **Result:** 217 LSOAs (100 Reading, 86 Wokingham, 27 West Berkshire, 4 South Oxfordshire), 369,760 usual residents, 9,869 coordinates. Repeated offline builds are byte-identical (SHA-256 `21c4e168…0f40`).
- **Licence:** Source: Office for National Statistics licensed under the Open Government Licence v.3.0. Contains OS data © Crown copyright and database right 2025.

ArcGIS/Nomis responses are API outputs, not fixed files, so later downloads may differ. The importer warns when a source hash differs from the published asset; review the change before replacing it. All values describe 2021 areas on Census Day. They are not current, not a property attribute and not about any resident.

## Schools (implemented)

`npm run data:schools -- --date 20261018` (add `--offline` to reuse the cache) builds `public/data/schools.v1.json` from the GIAS "all establishment data" CSV, `https://ea-edubase-api-prod.azurewebsites.net/edubase/downloads/public/edubasealldata<date>.csv` (65 MB, Windows-1252; plain GET, redirects refused). The cache receipt records URL, SHA-256 and retrieval date.

- **Selection:** status Open or Open, but proposed to close, with a published easting/northing whose converted position is inside the map box. Of 52,594 rows: 151 kept, 105 closed establishments inside the box ignored, 1,918 rows without coordinates omitted (never placed by postcode or guesswork).
- **Coordinates:** published British National Grid values converted with the Ordnance Survey 7-parameter Helmert shift (verified against the OS worked example), about 5 m. This is adequate for markers, not for boundaries.
- **Fields:** URN, name, official type and phase labels (kept verbatim), statutory age range when published, local authority, postcode, an http(s)-only website and a link to the official GIAS record. Pupil numbers, head teachers and telephone numbers are deliberately not copied.
- **Not included:** Ofsted or other inspection information (a separate dated source), catchments, admission arrangements or any ranking. GIAS carries 2011 LSOA codes, so the field is not used; positions were cross-checked instead against the 2021 LSOA coverage (all inside) and well-known schools.
- **Result checksum:** repeated offline builds are byte-identical (SHA-256 `dca5ba8d…843c`).
- **Licence:** Contains public sector information from Get Information about Schools, Department for Education, licensed under the Open Government Licence v3.0.

The extract is a snapshot; closures, openings and mergers after 18 October 2026 are not reflected until a new dated extract is reviewed and published.

## Flood zones (implemented)

`npm run data:flood` (`-- --offline` to reuse the cache) builds `public/data/flood-zones.v1.json`.

- **Source:** Environment Agency _Flood Map for Planning – Flood Zones_, collection `Flood_Zones_2_3_Rivers_and_Sea`, via its OGC API Features endpoint (`https://environment.data.gov.uk/geoservices/datasets/04532375-a198-476e-985e-0579a0a11b47/ogc/features/v1/…`). The older `/arcgis/rest` and `/spatialdata/…/wfs` addresses now return HTML, so only the geoservices path is accepted; redirects and other hosts are refused. Dataset metadata revision 20 May 2026 (data.gov.uk catalogue); service timestamp 2026-10-18T15:21:49Z.
- **Query:** `bbox=-1.08,51.39,-0.84,51.5`, three pages of up to 1,000 features, 2,894 in total (2,027 Zone 2, 867 Zone 3). The import fails if the pages do not add up to `numberMatched` or any feature repeats. Page SHA-256 values are in the asset.
- **Processing:** polygons are clipped to the box plus a 0.005° margin, simplified with Douglas–Peucker so every removed vertex is within 4 m of the kept line, and rounded to 5 decimal places; features are grouped by zone, source and origin (1,012,740 → 149,539 vertices). Features with a blank source or origin are labelled "Not stated" rather than guessed. Repeated offline builds are byte-identical (SHA-256 `05c84a7b…c9eb`).
- **Meaning:** Zone 3 is 1% (1 in 100) or greater annual probability from rivers, or 0.5% from the sea; Zone 2 is 0.1%–1% (rivers), 0.1%–0.5% (sea) plus accepted recorded flood outlines. Present day, ignoring the benefits of defences. Zone 1 is every area not shown. The Environment Agency states the data is not suitable for showing whether an individual property is at risk. No surface-water, groundwater, reservoir or climate-change layers are included.
- **Licence:** © Environment Agency copyright and/or database right 2025. All rights reserved. Licensed under the Open Government Licence.

The extract is a snapshot of an updating dataset; later changes are not reflected until a new import is reviewed and published. 4 m simplification means a point very close to a zone edge may be classified differently from the official service.

## School inspections (implemented)

`npm run data:ofsted -- --url <csv> --as-at 2026-09-30 --published 2026-10-16` (add `--offline` to reuse the cache).

- **Source:** Ofsted, _State-funded school inspections and outcomes: management information_, the monthly "latest inspections" CSV (as at 30 September 2026, released 16 October 2026, 16.1 MB, Windows-1252) from the GOV.UK page for that series. The importer only accepts an `assets.publishing.service.gov.uk/media/…csv` link, refuses redirects and records the URL, SHA-256 and retrieval date.
- **Join:** exact URN to the 151 open schools in the DfE asset. 131 are in Ofsted's file (128 have at least one inspection recorded; three, such as new schools, have none yet). 20, mostly independent schools, are not in the state-funded file; they are reported as not in the file, which is not a judgement. A repeated URN or a missing column fails the build.
- **What is kept, verbatim and separate:**
  1. _Latest full (report card) inspection_: type, start and publication dates, safeguarding standards (Met / Not met), each published area (Inclusion, Curriculum and teaching, Achievement, Attendance and behaviour, Personal development and wellbeing, Early years, Post-16 provision, Leadership and governance), category of concern. Ofsted's report cards judge areas and give no single overall grade (22 of the mapped schools have one).
  2. _Latest earlier-framework graded inspection_: overall effectiveness 1 Outstanding, 2 Good, 3 Requires improvement, 4 Inadequate or Not judged, its areas, safeguarding and category of concern, with dates. These can be several years old and are not comparable with report cards.
  3. _Latest ungraded inspection_: date and Ofsted's outcome text.
- **Predecessors:** each inspection carries the source's own flag for whether it relates to the current URN. Where it does not (6 graded and 10 ungraded records among the mapped schools, typically after academy conversion) the UI says it relates to an earlier school record and names it.
- **Not done, deliberately:** no score, ranking, colour coding, trend or "good school" label; no pupil numbers, deprivation quintile or other columns from the file.
- **Links:** each school links to its Ofsted reports page, rewritten from the file's `ofsted.gov.uk` link to the HTTPS `reports.ofsted.gov.uk` path (other hosts or URN mismatches fail the build).
- **Licence:** Contains public sector information published by Ofsted, licensed under the Open Government Licence v3.0.
- **Currency:** management information covers inspections completed and published by the as-at date and is refreshed monthly; the school's published inspection report is the definitive record. Repeated offline builds are byte-identical (SHA-256 `3048d539…cda5`).

### Census household context (Stage 14)

The selected-place panel can show housing tenure (TS054), household size (TS017) and car or van availability (TS045) on 21 March 2021. These are ONS Census 2021
household tables distributed by [Nomis](https://www.nomisweb.co.uk/sources/census_2021_bulk).
The asset joins exact December 2021 LSOA codes to the same 217 areas as the
population and density layer. Percentages use the total in their own source
table. Nomis notes that disclosure control can cause small differences between
tables and between totals and their component counts.

To reproduce, place the official `census2021-ts017.zip`, `census2021-ts054.zip` and `census2021-ts045.zip`
downloads in ignored `raw/neighbourhood/` and run `npm run data:households`.
The importer verifies reviewed archive hashes and reads only the LSOA members.
The 14 December 2026 extract groups household size as one, two, three and four or more people.
The zero-person category was zero throughout the 217 areas. Vehicle availability groups
households into none, one and two or more cars or vans. Each table must reconcile
to its own total before publication. A mismatch stops the import for review.
The bundled `public/data/households.v1.json` contains the source receipts, counts
and dates. It loads only when the household section opens. The figures refer to
the entire LSOA, and Census 2021 provides a dated snapshot.

### Census age context (Stage 15)

The selected-place panel groups [Nomis TS007A](https://www.nomisweb.co.uk/datasets/c2021ts007a)
five-year Census bands into ages 0–14, 15–24, 25–44, 45–64 and 65 or over.
It uses the TS007A total of all usual residents in each December 2021 LSOA as
the denominator. TS001 population totals can differ because of Census
disclosure control. The reference date is 21 March 2021.

Place the official `census2021-ts007a.zip` download in ignored
`raw/neighbourhood/` and run `npm run data:age`. The importer verifies the
reviewed archive hash and exact 217-area coverage. The bundled
`public/data/age.v1.json` loads when someone opens **Age of residents**.

### Surface water planning extents (Stage 17)

The separate **Surface water** layer uses the Environment Agency's
[Flood Map for Planning present-day surface water extents](https://environment.data.gov.uk/dataset/c853dc8c-9371-4a8f-99ea-a1daa023945e).
The service styles are dated 10 November 2026, and the WMS image was retrieved
26 November 2026. It shows the three modelled annual exceedance scenarios
(3.3%, 1%, and 0.1%). These describe land extents. Use the official
[long-term flood risk check](https://check-long-term-flood-risk.service.gov.uk/)
for an address. This overlay does not score a selected point or building.

- **Service:** `https://environment.data.gov.uk/geoservices/datasets/c853dc8c-9371-4a8f-99ea-a1daa023945e/wms`.
- **WMS request:** 1.3.0 GetMap; CRS EPSG:3857; BBOX
  `-120225.050057,6690572.319792,-93508.372266,6710219.083221`; width 2048,
  height 1506; image/png, transparent; layers
  `Surface_Water_Spatial_Planning_1in100_1in1000,Surface_Water_Spatial_Planning_1in30`
  in that order, with respective style names ending in `_10_11_2026`.
- **Reviewed PNG SHA-256:** `658587ae099738f8ed6e3ef066ab425bb4df84cfa441ec498eef8dea22a9c157`.
  Keep the reviewed response at ignored `raw/surface-water/present-day.png`.
  With Python Pillow installed, `npm run data:surface-water` verifies the hash
  and converts to lossless WebP, checking that the decoded RGBA pixels match.
  The bundled WebP SHA-256 is `0a1443487dc5d32ce64a45a07004fc5faaa2c3579445b774c1241d7d1d98aa06`.
  The rendering is roughly 8 m per pixel locally, so the layer is an overview
  even at building zoom. The client requests only the local file, on demand.
- **Licence:** Open Government Licence. © Environment Agency copyright and/or
  database right 2025. All rights reserved.
