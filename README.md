# readmove

**Understand the home. Understand the place.**

A separate, map-first property and neighbourhood research prototype for Reading, Berkshire. It explores building mass and surrounding streets, railway lines, water and open space. It is not a listings portal, valuation service or digital survey.

## Run locally

Use **Node.js 24+** (see `.nvmrc`). No account, map token, database or API key is required.

```sh
npm ci
npm run dev
```

Vite serves port 5173. Geography is already bundled. For a production build, run `npm run build` then `npm run preview`. The application requires WebGL2; startup failures show a retry message rather than a silent blank map.

## Current milestone

- 97,355 real OpenStreetMap building records across greater Reading, with self-hosted roads, railways, water and land context.
- A new TypeScript/Vite application using MapLibre GL JS and a shared-context Three.js building layer. No React.
- Restrained light map styling, sparse local labels, keyboard search, clickable buildings and desktop/mobile detail panels.
- Source height precedence: tagged height → mapped storeys × 3 m → deterministic building-category estimate. Each selection identifies the basis. Small suitable residential footprints receive procedural pitched roofs and illustrative windows; complex footprints retain flat roofs and courtyards.
- Explicit separation of mapped building identity, property identity, UPRN joins and transactions.
- A streaming HM Land Registry CSV importer with corrections/deletions, file checksums, candidate-area filtering and documented coordinate joins. A reviewed 2025 residential subset is now bundled for address search, with a separate official transaction → UPRN → OS coordinate join. No automatic publication.
- Real nearby-sale filters for radius, type, category and date, plus an explicit fit action; the shared engine also supports price limits and excludes future transactions and fixture/real-data mixing.
- Streamed nearby 3D building chunks, worker-generated geometry, mobile/desktop memory budgets, cancellation and explicit retry. Self-hosted vector buildings remain visible while detailed roofs load.
- Wider-area search across 49,490 names/addresses; a whole-area overview and visible loading/coverage status.
- A clearly marked example home with **fictional** transaction history and nearby sample sales. The records are manually associated with real footprints for demonstration; they are not facts about those buildings.
- A session-only, three-building comparison workflow. No tracking or persistent user profile.
- Ofsted inspection information inside each school entry (schools panel and building context), by framework, with predecessor inspections flagged.
- A Flood mode/layer for Environment Agency Flood Zones 2 and 3 (rivers and sea, present day, ignoring defences) plus a per-building context section. Planning designation only; no property risk score.
- A Schools mode/layer with a searchable list, phase filter and, in each building panel, the five nearest open schools by straight-line distance, all loaded only on demand.
- An optional official population-density layer: 217 ONS December 2021 LSOAs with Census 2021 usual residents and published density, lazily loaded, plus the containing LSOA in each building panel. Area-level only.
- Local source/provenance panel, runtime building/transaction validation, unit tests and Playwright flows.

Coverage is `BOUNDS = [-1.08, 51.39, -0.84, 51.50]` in `shared/config.ts`, roughly 200 km². The configured zoom range is 11–19; the opening view is Reading station `[-0.9718, 51.4589]`, zoom 15.5, pitch 58°. Normal exploration constrains the camera to the coverage box; viewport size can limit the effective furthest zoom. Sale fitting temporarily relaxes camera limits to frame points around panels, restoring normal limits on exit; data coverage is unchanged.

Search the local names or a mapped address, try “Town Hall”, or choose **Explore an example**. Address coverage is incomplete. The `/` key focuses search; arrow keys and Enter select results. Escape closes contextual panels. Drag/scroll the map, use the zoom buttons, or switch between overhead and 3D perspective.

## What is real, and what is not?

**Real, mapped geography:** OSM-derived footprint and context data, source snapshot **4 September 2026**. OSM is incomplete and can be inaccurate. A tagged height is not independently verified by readmove.

**Illustrative:** inferred heights, roof geometry, windows and materials. There is no surveyed terrain or evidence for individual architectural details.

**Fictional development data:** all example sales and example property links. The UI labels these wherever shown. No official property price or valuation is claimed.

**Official observations:** 6,325 residential Land Registry transactions, 246 exact official UPRN joins and 177 transactions at OS coordinates inside the map. These are separate from fictional examples and have no verified building links.

**Official area statistics:** ONS 2021 LSOA boundaries (BGC V5, generalised) and Census 2021 population, density, age, tenure, household size and car or van availability for 21 March 2021. They describe whole areas, never a home or resident.

**Official schools:** 151 open DfE Get Information about Schools establishments in the map box (extract 18 October 2026), at their published locations. Distances are straight-line; there are no catchments, admission claims or inspection ratings.

**Official flood zones:** Environment Agency Flood Map for Planning Flood Zones 2 and 3 (revision 20 May 2026), clipped to the map and simplified to within 4 m. They describe areas of land, exclude surface water, groundwater and reservoirs, and are not a property flood risk.

**Official school inspections:** Ofsted management information as at 30 September 2026 (published 16 October 2026), joined by URN: report-card, earlier graded and ungraded inspections shown separately as published, never combined into a score. Independent schools are not in that file.

**Not integrated:** EPC/floor areas, further Census topics, surface-water and groundwater flood data and authorised current listings. Missing records are shown as unavailable. See [data sources](docs/data-sources.md).

## Verify

```sh
npm test
python3 -m unittest discover -s tests/unit -p 'test_*.py'
npm run build
npx playwright install chromium
npm run test:browser
npm run cf:check
```

On Linux CI, use `npx playwright install --with-deps chromium`. If Chromium is already installed, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to its executable path. Browser tests use software WebGL for repeatability, run desktop and mobile Chromium and keep traces on failure. They do not substitute for testing on physical phones.

## Cloudflare

`wrangler.jsonc` names the deployment **readmove** and uses Workers Static Assets. No D1 database or Worker API is needed yet. `npm run cf:check` performs a deployment dry run; it does not publish. To test locally, build first and run `npm run cf:dev`.

The GitHub workflow now includes Python ingestion tests and a Cloudflare dry run. After the one-time environment/secrets setup, successful pushes to `main` deploy the checked build; pull requests only run checks. See [Cloudflare delivery and activation](docs/cloudflare.md). The workflow must be committed and merged before this is active.

For a manual deployment: `npx wrangler login`, then `npm run cf:deploy`. Use a new readmove Worker; do not point this configuration at Mini Reading. No Cloudflare account identifiers or credentials are included.

## Local development handoff

See [local handoff](docs/local-handoff.md) for the verified starting Git state, current changes and checks. See [sold-price ingestion](docs/sold-prices.md) and [identifier/coordinate reproduction](docs/uprn-matching.md). Nothing is committed, pushed or deployed by this implementation.

## Architecture and roadmap

See [architecture](docs/architecture.md), [reference review](docs/reference-review.md), [data sources](docs/data-sources.md) and [verification](docs/verification.md).

Next milestones: reproducible monthly refreshes with coverage reports; richer comparable exploration and exact identity sources; official area statistics, schools and environment context; measured rendering and mobile improvements. See the ordered [roadmap](docs/next-stage.md). National coverage, portal scraping, personal resident data, crime maps and household income inference are outside this prototype.

Application code is MIT under [LICENSE](LICENSE). Geography is a separate ODbL database; see [third-party notices](THIRD_PARTY_NOTICES.md). Mini Reading was inspected as a read-only architectural reference, not cloned or modified.

## Official sold prices

Open **Sold prices** for 6,325 real residential transactions from HM Land Registry's 2025 annual file in selected Reading-area postcode districts. Search addresses/postcodes and filter type/category. This is partial history, with official OS map points for matched in-bounds sales, no verified building links and no valuation claims. The separate map demo remains fictional.

The official download succeeded on 3 October 2026. Source file updated 28 September 2026; 6,593 postcode candidates audited, 268 type Other excluded from the residential display. No paid data service, API key or live visitor API call is needed. [Reproduction, audit and licence details](docs/sold-prices.md).

## Official UPRN matching

July and August 2026 official monthly lookups provide **246 exact transaction-to-UPRN matches** (245 distinct UPRNs), up from 100 August identifiers in the local starting checkout. The September 2026 OS Open UPRN release supplies coordinates for all 246 transactions: **177 in bounds**, 69 outside. Its snapshot/extraction date is **14 August 2026**, distinct from the release month. The independently measured August-only in-bounds count is 65.

Try **Sold prices → RG1 4PF → Show mapped sale**. Selection clears address search before calculating comparisons and preserves type/category/radius/date filters. **Fit nearby sales** frames the selected point and all filtered comparisons within the unobscured map; no matches still fits the selection. The mobile close control stays fixed while panel content scrolls. Back returns to address search.

The 6,079 unmatched transactions remain searchable. Monthly lookups are not a complete historical archive. Identical pairs deduplicate; conflicts retain evidence and are excluded as ambiguous. No sale uses a postcode centroid or arbitrary building. [Counts, source checksums, dates and reproduction](docs/uprn-matching.md).

## Integration with stage-6

Reconciled the existing stage-6 coordinate implementation with the expanded lookup and browser-flow work. The original 100-coordinate audit and extractor, coordinate validation and map attribution are retained. The app uses one current renderer/schema path, with optional map points (off by default), an in-map-only filter, grouped co-located sales, exact date filtering, query clearing and explicit fit. The original relative transaction-age selector is superseded by the explicit “Sold on or after” date filter. Earlier verification above describes the pre-merge work; merge-specific checks are recorded in the handoff.

## Reviewed location refresh

`npm run data:refresh -- --manifest config/property-refresh.json --run UNIQUE_NAME` downloads/reuses selected official releases, validates them and writes candidate assets plus a coverage report under ignored `raw/refresh/`. It preserves the published data. See [refresh instructions](docs/data-refresh.md) for offline reuse, release review and PR publication.

## Comparable-sale exploration

Sold prices supports date/price sorting; selecting a mapped sale adds nearest-first
sorting, an active-filter summary, Reset filters and expandable same-UPRN history.
History covers only verified matches in the current snapshot. Sorting/reset do
not move the map; use Fit nearby sales explicitly. See [sold-price behaviour](docs/sold-prices.md).

## Official neighbourhood statistics

Search for Tilehurst Library, select the mapped footprint and open **Neighbourhood statistics**. Expand a topic to see counts and percentages for the containing Census area. Each topic uses its own published total.

`npm run data:neighbourhoods` fetches the 2021 LSOAs intersecting the map box from
the ONS Open Geography service and Census 2021 population and density from Nomis for
those exact codes, caches responses with SHA-256 receipts under ignored
`raw/neighbourhood/`, and writes `public/data/neighbourhoods.v1.json`. Add
`--offline` to rebuild from the cache. Run `npm run data:households` and
`npm run data:age` with the reviewed Nomis archives to rebuild the two on-demand
breakdowns. See [data sources](docs/data-sources.md#ons-neighbourhood-statistics-implemented).

## Official schools

`npm run data:schools -- --date YYYYMMDD` downloads (or reuses) the DfE GIAS all-establishment CSV for that extract date, caches it with a SHA-256 receipt under ignored `raw/schools/`, and writes `public/data/schools.v1.json`. `--offline` rebuilds from the cache. See [data sources](docs/data-sources.md#schools-implemented).

## Official flood zones

`npm run data:flood` pages through the Environment Agency OGC API for the map box, caches the raw pages and a checksum manifest under ignored `raw/flood/`, and writes `public/data/flood-zones.v1.json` (3 MB, ~0.6 MB gzipped). `--offline` rebuilds identically from the cache. See [data sources](docs/data-sources.md#flood-zones-implemented).

## Performance and accessibility

`npm run measure` records load timings against a deployed site under throttled phone profiles; `tests/browser/a11y.spec.ts` gates WCAG A/AA axe rules; `PW_WEBKIT=1 npx playwright test --project=webkit-desktop --project=webkit-iphone` runs the suite in WebKit. Results and limits are in [docs/performance.md](docs/performance.md).

## School inspections

`npm run data:ofsted -- --url <CSV link from the Ofsted management information page> --as-at 2026-09-30 --published 2026-10-16` downloads (or reuses) the monthly latest-inspections CSV, caches it with a SHA-256 receipt under ignored `raw/ofsted/`, and writes `public/data/school-inspections.v1.json`, keyed by URN to the schools asset. `--offline` rebuilds from the cache. See [data sources](docs/data-sources.md#school-inspections-implemented).
