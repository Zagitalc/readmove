# Architecture

## Module boundaries

| Location                             | Responsibility                                                                      |
| ------------------------------------ | ----------------------------------------------------------------------------------- |
| `shared/config.ts`                   | Region name, bounds, origin and initial camera                                      |
| `shared/types.ts`                    | Data contracts and runtime validation                                               |
| `shared/geo.ts`                      | Bounds, geographic distances and polygon matching with holes                        |
| `shared/integrations.ts`             | Future identifier contracts                                                         |
| `shared/flood.ts`                    | Flood-zone asset contract and point/footprint zone lookup                           |
| `shared/inspections.ts`              | Ofsted inspection asset contract, labels                                            |
| `shared/schools.ts`, `shared/bng.ts` | School asset contract; British National Grid → WGS84 conversion                     |
| `src/map`                            | MapLibre style, camera, hit testing, layer visibility, local labels                 |
| `src/scene`                          | Independent procedural geometry, Three.js shared-context rendering, selection       |
| `src/property`                       | Property/transaction validation, local identity lookup, sample comparable selection |
| `src/neighbourhood`                  | Lazy official LSOA asset loading, density classes and area lookup                   |
| `src/flood`                          | Lazy Environment Agency flood-zone asset loading and map features                   |
| `src/schools`                        | Lazy DfE school asset loading, filtering and straight-line nearest-school search    |
| `src/ui`                             | Shell, escaped source rendering, detail/comparison panels and keyboard search       |
| `scripts/geography`                  | Pinned ODbL subset import and provenance hashes                                     |

No server or database is necessary for this milestone. Vite serves locally; Workers Static Assets serves the production build. No third-party data requests occur during ordinary exploration. The lockfile pins dependencies.

## Rendering

Self-hosted zoom-10–15 vector tiles drive MapLibre land, water, road, railway, footprint and fallback-extrusion layers. Local OSM rings are projected into east/north metres relative to the configured origin. Three.js renders merged wall, roof and window geometry using MapLibre's projection matrix and GL context. It repaints only when the map or state changes; there is no permanent animation loop. Geometry and materials are disposed on map removal.

Small, near-rectangular residential footprints can receive gables. A longest-edge reference orients the ridge. Roof triangles are split on the ridge so they form sloping planes instead of a jagged fan. Wall tops follow the same profile. Roofs remain within the supplied total building height. Flats, complex polygons, tall buildings, courtyards and unknown types use flat roofs. Window patterns are generic visual cues, not observations. Hipped roofs, chimneys, doors and boundaries are deferred.

Each resident chunk uses three merged geometry batches, plus a selected-building overlay. A per-triangle building reference supports actual mesh picking; MapLibre footprint picking provides the 2D fallback. The UI never treats an OSM building as a UPRN. An overhead camera remains selectable independently of whether the 3D layer is enabled.

The v2 manifest describes 97,355 building records in 1,237 chunks, 551 vector tiles and a small bootstrap of demonstration/landmark buildings. The source had 97,399 records; 44 whose footprint centres lie outside the configured bounds are excluded from the detail index. Search (49,490 named/addressed buildings) and the full ID lookup load only when needed. A six-chunk detail-record cache is independent of rendered geometry, and selected/saved records remain available after scene eviction.

At zoom 15+, two workers download/checksum-validate nearby chunks and generate transferable geometry buffers. Desktop limits are 32 chunks / 5,000 buildings / 96 MiB of accounted geometry and ID storage; mobile limits are 18 / 2,600 / 48 MiB. These are rendering budgets, not whole-browser memory claims. Chunk selection is nearest-first within the viewport. Moving out of coverage disposes geometry and aborts obsolete fetches; completed obsolete jobs are discarded. Failed jobs do not loop, and an explicit Retry control restarts them. Zooming out or disabling 3D evicts the detail working set.

Vector extrusions remain for buildings whose precise geometry is not resident. The filter excludes only successfully resident building IDs, so capped, loading and failed chunks retain simpler coverage. At zooms below 13 the map uses footprints. Ground elevation is flat. Physical device performance still needs measurement before enlarging coverage further. Rebuilds must publish a new versioned asset namespace when contents change; do not silently reuse immutable versions.

## Identity and provenance

`Building.id` identifies a mapped footprint. `PropertyLocation.id` identifies a property record and carries optional `uprn`, optional `buildingId`, a coordinate and an explicit match method. `Transaction.id` identifies a source transaction; `propertyRef` references the property record. Official transaction-to-UPRN joins and reviewed address-match candidates have separate contracts. Never silently resolve an unmatched historical address by choosing the nearest building.

Provenance includes source, source date, licence, optional URL and quality (`mapped`, `estimated`, `fixture`). Height provenance is additionally per building. UI-generated HTML escapes source strings; only HTTPS source links are rendered. Runtime validation rejects invalid coordinates, open rings, impossible heights, malformed dates, duplicate transaction IDs and nonpositive prices.

The current example explicitly uses `manual-fixture` locations, fictional transactions and no UPRN. Its nearby-sale demo uses straight-line distance and excludes the selected property. The shared comparable engine filters by straight-line radius, calendar-month age, type and optional price bounds, excludes the selected property and future-dated sales, and never mixes fixtures with non-fixtures. The UI exposes distance/type/age for the demo, with its fixed as-of date visible. No price adjustment or formal valuation is implied. Tenure, floor-area and reliable production matching remain future work. The PPD importer and explicit match contracts are described in `docs/sold-prices.md`.

## Area statistics

Point-in-polygon matching includes outer boundaries, excludes holes and returns an explicit missing result. Shared-boundary ties resolve to the first LSOA in code order. `shared/neighbourhoods.ts` validates the ONS asset: unique 2021 LSOA codes, closed rings, positive resident counts, both Census tables, the boundary edition/product, Census reference date, denominators, licence and per-source checksums. A building panel looks up the LSOA containing its footprint bounding-box centre; this is area context, not a property attribute. The asset (225 kB, ~50 kB gzipped) loads only when the density layer is enabled or the panel's Neighbourhood statistics section is opened. The layer uses fixed published-density classes so colours mean the same thing at every zoom.

## State and UX

Selection, map layers, the example workflow and up to three comparison IDs stay in memory. No cookies, analytics or storage are used. Search indexes only bundled names/addresses/IDs. Modes are layer presets; toggles override them. Neighbourhood mode shows official ONS data and Schools mode shows official DfE locations. Flood mode shows Environment Agency Flood Zones.

Mobile detail panels occupy at most 53% of the viewport and scroll internally; close controls restore the map. Search supports arrow keys, Enter and Escape. A native dialog handles source notes and focus containment. A read-only test hook exists only in Vite development builds. Browser tests exercise real map rendering and selection, not a replacement mock map.

## Future Blender / glTF pipeline

Blender is **not** an MVP dependency. Future selective assets should follow:

1. Author in metres with a documented origin, orientation and ground reference.
2. Record asset licence, model quality, source geometry and explicit replacement OSM IDs.
3. Optimise topology/material count and export glTF/GLB.
4. Validate dimensions and coordinates; add meshopt/Draco and KTX2 only where measured savings justify their runtime cost.
5. Load near the camera with per-asset byte/triangle budgets and distance-based LOD; keep footprint/low-detail fallback while loading.
6. Dispose distant assets, cancel obsolete downloads and test phone memory/thermal behaviour.

Do not replace arbitrary nearby buildings with a landmark model. The objective is believable spatial context, not house-by-house photorealism.

## Official residential sale display

The separately lazy-loaded `sales-2025.v1.json` contains 6,325 real residential transaction records with shared source metadata. `shared/published-sales.ts` validates count, ID and postcode consistency. `src/property/sold-prices.ts` filters address/type/category; `src/ui/sold-prices.ts` renders a responsive side panel/bottom sheet in batches of 20. Text is escaped, source URLs are constrained by schema, and a failed load can be retried on reopening. Coordinates remain outside the transaction contract. A separately validated `sale-locations.v2.json` binds to the exact sale-file SHA-256, retaining lookup evidence per transaction and separate OS coordinate evidence. `located-sales.ts` joins only verified in-bounds points for distance comparisons; `sale-points.ts` owns sale markers and measured explicit fit. OSM building selection and fictional samples remain separate. The official source is kept separate from fictional comparable examples.

`scripts/property/prepare.ts` checks the reviewed source checksum and re-parses the original CSV to verify the candidate snapshot before preparing a residential asset. Each refresh needs explicit scope, source-date evidence and a versioned file. National CSVs are not sent to visitors.

The sold-price panel has a fixed toolbar and an independently scrolling body. Selection clears discovery query state/input before comparisons, retaining intentional filters. Filter changes update markers without moving the camera. Explicit fit measures occlusions and uses overhead framing; it temporarily relaxes camera max bounds/minimum zoom to accommodate the mobile free area, restoring them on panel exit. This does not change data coverage. Loading completion cannot add markers to a closed panel.

## Integration with stage-6

Reconciled the existing stage-6 coordinate implementation with the expanded lookup and browser-flow work. The original 100-coordinate audit and extractor, coordinate validation and map attribution are retained. The app uses one current renderer/schema path, with optional map points (off by default), an in-map-only filter, grouped co-located sales, exact date filtering, query clearing and explicit fit. The original relative transaction-age selector is superseded by the explicit “Sold on or after” date filter. Earlier verification above describes the pre-merge work; merge-specific checks are recorded in the handoff.

## Schools

`schools.v1.json` (40 kB) is fetched once, only when the Schools mode/layer is used or a building panel's Nearby schools section is opened; a failed load is retried on the next request. A MapLibre circle layer draws the points and the side panel provides the keyboard- and screen-reader-accessible list (name/postcode/URN search, phase filter, explicit Show on map). Filtering never moves the camera. The building panel lists the five nearest schools within 1.5 km from the footprint centre by great-circle distance. The UI repeats that distance is not a route, catchment or admission eligibility and shows no inspection rating.

## Flood zones

`flood-zones.v1.json` (3 MB, ~0.6 MB gzipped) is fetched once, only when the Flood mode/layer is used or a building panel's Flood zone context is opened. Two MapLibre fill layers draw Zone 2 beneath Zone 3. A building lookup reports separately whether the footprint centre and whether any vertex of its outline fall inside a published zone, so an edge touch is neither hidden nor overstated, and a miss is phrased as "not within the mapped zones", never as safe. The panel repeats that Flood Zones are an area-of-land planning designation (present day, ignoring defences, rivers and sea only), links to the GOV.UK long-term flood risk service for address-level checks, and carries the Environment Agency attribution. Only one mode is active at a time; layer toggles can combine layers, and legends stack.

The nav highlight is derived from what is open: Sold prices or Schools while their panels are open, otherwise the last chosen map mode.

## School inspections

`school-inspections.v1.json` (72 kB) is a separate asset from `schools.v1.json`, joined at runtime by URN, so a failed inspection download leaves the schools usable and the inspection sections say "unavailable" (never "no inspection"). It loads with the schools asset, only when the Schools panel or a building's Nearby schools section is used. Each school can carry up to three records, kept apart because the frameworks are not comparable: the latest report-card inspection (areas and safeguarding standards, no overall grade), the latest earlier-framework graded inspection (overall 1–4 or Not judged, with its areas) and the latest ungraded inspection. Values are published text, escaped on render, and never combined, ordered or coloured by quality. Inspections whose source row says they relate to a different URN (a predecessor before academy conversion, for example) are labelled as relating to an earlier school record. Schools missing from Ofsted's state-funded file (independent schools, for example) say so and are explicitly "not a judgement". Open inspection sections stay open when the schools list re-renders.
