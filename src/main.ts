import "./style.css";
import { centre, inBounds } from "../shared/geo";
import type { Building, Position } from "../shared/types";
import { REGION } from "../shared/config";
import type { ComparableFilters } from "./property/comparables";
import {
  SURFACE_WATER_DATASET,
  SURFACE_WATER_REVISION,
} from "./map/surface-water";
import { MapController, type Layers } from "./map/controller";
import {
  buildingTitle,
  createDemo,
  comparableSales,
  findBuilding,
  parseGeography,
} from "./property/data";
import {
  renderAgeContext,
  renderAreaContext,
  renderHouseholdContext,
  renderFloodContext,
  renderSchoolsContext,
  renderComparison,
  renderDetails,
  renderMapPlace,
  provenanceHtml,
} from "./ui/details";
import { loadNeighbourhoods, neighbourhoodAt } from "./neighbourhood/areas";
import { loadAge } from "./neighbourhood/age";
import { loadHouseholds } from "./neighbourhood/households";
import type { Neighbourhoods } from "../shared/neighbourhoods";
import { connectSearch } from "./ui/search";
import { escapeHtml, icon, notice, shell } from "./ui/shell";

import { SalePoints } from "./map/sale-points";
import { connectSoldPrices, type ResearchPlace } from "./ui/sold-prices";
import { connectSchools } from "./ui/schools";
import { loadSchools, nearbySchools } from "./schools/schools";
import { loadInspections } from "./schools/inspections";
import type { InspectionState } from "./ui/inspections";
import { loadFlood } from "./flood/flood";
import { floodZoneAt, footprintFlood, type Flood } from "../shared/flood";
import type { Schools } from "../shared/schools";

shell();
const element = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
async function json(url: string): Promise<unknown> {
  const response = await fetch(url);
  if (!response.ok)
    throw new Error(
      `Local dataset could not load (${response.status}). Run npm ci and restart the server.`,
    );
  return response.json();
}

async function start(): Promise<void> {
  const raw = await json("/data/geography.v2.json");
  const geography = parseGeography(raw);
  const demo = createDemo(geography.buildings);
  const details = element("#details"),
    intro = element("#intro"),
    comparison = element("#comparison");
  let selected: Building | undefined,
    tab: "building" | "sales" = "building",
    sampleEnabled = false;
  let place: ResearchPlace | undefined;
  let returnCamera:
    | { center: Position; zoom: number; pitch: number; bearing: number }
    | undefined;
  const salesFilters: ComparableFilters = {
    radiusMetres: 500,
    maxAgeMonths: 60,
    asOf: "2026-10-02",
  };
  const saved = new Set<string>();
  const savedRecords = new Map<string, Building>();
  let selectionRequest = 0;
  const known = (id: string) =>
    selected?.id === id
      ? selected
      : (savedRecords.get(id) ?? findBuilding(geography.buildings, id));
  const layers: Layers = {
    buildings: true,
    neighbourhood: false,
    schools: false,
    flood: false,
    "surface-water": false,
    labels: true,
  };
  const controller = new MapController(geography, (id) => select(id, false));
  controller.scene.onStatus = (status) => {
    const text = !status.enabled
      ? "Building footprints"
      : status.overview
        ? "Area overview · zoom in for roof detail"
        : status.failed
          ? "Some building detail unavailable"
          : status.loading
            ? "Loading nearby building detail…"
            : status.limited
              ? "Detailed buildings nearby · simpler distant buildings"
              : "Nearby building detail ready";
    element("#detail-status").textContent = text;
    element("#retry-detail").hidden = !status.failed;
  };
  element("#retry-detail").onclick = () => controller.scene.retry();
  element("#overview").onclick = () => {
    closePanels();
    controller.overview();
  };
  await controller.ready();
  element("#loading").hidden = true;
  element("#geography-status").textContent =
    `${geography.buildingCount.toLocaleString("en-GB")} real footprints · Greater Reading`;
  element("#map").dataset.ready = "true";
  controller.map.on("error", () =>
    notice("A local map asset failed to load. Reload to try again."),
  );

  const salePoints = new SalePoints(controller.map);
  const soldPrices = connectSoldPrices(
    () => openTool("sales"),
    salePoints,
    restorePlace,
  );
  const schoolsPanel = connectSchools(() => openTool("schools"), {
    onSelect: (school) => controller.highlightSchool(school, !!school),
    onData: (data) => {
      schools = data;
      controller.showSchools(data);
    },
    returnToPlace: restorePlace,
  });
  controller.onSchool = (urn) => void schoolsPanel.select(urn, place);
  controller.onPlace = (position) => {
    if (inBounds(position, REGION.bounds))
      selectPlace("Selected location", position);
  };

  function openTool(tool: "sales" | "schools" | "comparison"): void {
    if (place && !returnCamera) {
      const map = controller.map;
      returnCamera = {
        center: map.getCenter().toArray(),
        zoom: map.getZoom(),
        pitch: map.getPitch(),
        bearing: map.getBearing(),
      };
    }
    if (tool !== "schools") schoolsPanel.close();
    if (tool !== "sales") soldPrices.close();
    selectionRequest++;
    details.removeAttribute("aria-busy");
    details.hidden = true;
    comparison.hidden = true;
    intro.hidden = true;
    controller.showComparables([], select);
  }
  function closePanels(): void {
    openTool("comparison");
    intro.hidden = false;
    selected = undefined;
    place = undefined;
    returnCamera = undefined;
    controller.select(undefined);
    controller.markPlace();
  }
  function restorePlace(): boolean {
    if (!place) {
      intro.hidden = true;
      return false;
    }
    const opened = [
      ...details.querySelectorAll<HTMLDetailsElement>("details[open]"),
    ]
      .map((section) => section.id)
      .filter(Boolean);
    const scroll = details.querySelector("#place-body")?.scrollTop ?? 0;
    const camera = returnCamera;
    returnCamera = undefined;
    showDetail();
    for (const id of opened) {
      const section = document.getElementById(id);
      if (section instanceof HTMLDetailsElement) section.open = true;
    }
    element("#place-body").scrollTop = scroll;
    if (camera) controller.map.jumpTo(camera);
    element("#property-heading").focus({ preventScroll: true });
    return true;
  }
  function selectPlace(name: string, position: Position, fly = false): void {
    closePanels();
    place = { name, position };
    controller.markPlace(position);
    if (fly) controller.focus(position);
    showDetail();
    element("#property-heading").focus({ preventScroll: true });
  }
  function showDetail(): void {
    if (!place) return;
    schoolsPanel.close();
    soldPrices.close();
    if (!selected) {
      const [lon, lat] = place.position;
      framePlace(
        renderMapPlace(place.name, `${lat.toFixed(5)}°, ${lon.toFixed(5)}°`),
      );
      showPlaceContext();
      return;
    }
    framePlace(
      renderDetails(
        selected,
        geography,
        demo,
        sampleEnabled,
        tab,
        saved.has(selected.id),
        salesFilters,
      ),
      "Close building details",
    );
    showPlaceContext();
    details
      .querySelectorAll<HTMLButtonElement>("[data-tab]")
      .forEach((button) => {
        button.onclick = () => {
          tab = button.dataset.tab as typeof tab;
          showDetail();
          element<HTMLButtonElement>(`[data-tab="${tab}"]`).focus();
        };
      });
    details
      .querySelector<HTMLButtonElement>("#open-demo-sales")
      ?.addEventListener("click", () => openExample("sales"));
    details
      .querySelectorAll<HTMLButtonElement>("[data-comparable]")
      .forEach((button) => {
        button.onclick = () => select(button.dataset.comparable!);
      });
    for (const id of ["sales-radius", "sales-age", "sales-type"])
      details
        .querySelector<HTMLSelectElement>(`#${id}`)
        ?.addEventListener("change", (event) => {
          const value = (event.target as HTMLSelectElement).value;
          if (id === "sales-radius") salesFilters.radiusMetres = Number(value);
          if (id === "sales-age") salesFilters.maxAgeMonths = Number(value);
          if (id === "sales-type")
            salesFilters.type = (value ||
              undefined) as ComparableFilters["type"];
          showDetail();
          element(`#${id}`).focus({ preventScroll: true });
        });
    element("#save-building").onclick = () => {
      if (saved.has(selected!.id)) {
        saved.delete(selected!.id);
        savedRecords.delete(selected!.id);
      } else if (saved.size === 3) {
        notice(
          "Your comparison holds up to three buildings. Remove one to add another.",
        );
        return;
      } else {
        saved.add(selected!.id);
        savedRecords.set(selected!.id, selected!);
      }
      element("#compare-count").textContent = String(saved.size);
      showDetail();
      element("#save-building").focus();
    };
    const showSamples =
      sampleEnabled &&
      tab === "sales" &&
      demo.locations.some((p) => p.buildingId === selected!.id);
    controller.showComparables(
      showSamples
        ? comparableSales(
            demo.locations.find((p) => p.buildingId === selected!.id)!,
            demo.locations,
            demo.transactions,
            salesFilters.radiusMetres,
            salesFilters,
          ).map((t) =>
            findBuilding(
              geography.buildings,
              demo.locations.find((p) => p.id === t.propertyRef)!.buildingId!,
            )!,
          )
        : [],
      select,
    );
  }
  function framePlace(
    content: string,
    closeLabel = "Close place details",
  ): void {
    details.innerHTML = `<div class="sold-toolbar"><span>Selected place</span><button id="details-close" aria-label="${closeLabel}">${icon("close")}</button></div><div class="sold-body" id="place-body">${content}</div>`;
  }

  function showPlaceContext(): void {
    details.hidden = false;
    comparison.hidden = true;
    intro.hidden = true;
    element("#details-close").onclick = () => {
      closePanels();
      element("#search").focus();
    };
    element("#place-sales").onclick = () => void soldPrices.open(place);
    element("#place-schools").onclick = () => {
      layers.schools = true;
      applyLayers();
      void schoolsPanel.open(place);
    };
    const surfaceWater = details.querySelector<HTMLButtonElement>(
      "#place-surface-water",
    );
    if (surfaceWater) {
      surfaceWater.setAttribute(
        "aria-pressed",
        String(layers["surface-water"]),
      );
      surfaceWater.onclick = () => {
        setOverlay("surface-water", !layers["surface-water"]);
        applyLayers();
      };
    }
    fillPlaceContext(place!.position, selected);
  }

  let neighbourhoods: Neighbourhoods | undefined;
  let schools: Schools | undefined;
  let flood: Flood | undefined;
  function fillPlaceContext(position: Position, building?: Building): void {
    connectContext("area", renderAreaContext, async () => {
      const data = (neighbourhoods ??= await loadNeighbourhoods());
      return {
        status: "ready" as const,
        data,
        area: neighbourhoodAt(position, data),
      };
    });
    connectContext("households", renderHouseholdContext, async () => {
      const data = (neighbourhoods ??= await loadNeighbourhoods());
      const area = neighbourhoodAt(position, data);
      const counts = area
        ? (await loadHouseholds()).areas[area.code]
        : undefined;
      return { status: "ready" as const, counts };
    });
    connectContext("age", renderAgeContext, async () => {
      const data = (neighbourhoods ??= await loadNeighbourhoods());
      const area = neighbourhoodAt(position, data);
      const counts = area ? (await loadAge()).areas[area.code] : undefined;
      return { status: "ready" as const, counts };
    });
    connectContext("schools", renderSchoolsContext, async () => {
      const [data, inspections] = await Promise.all([
        schools ?? loadSchools(),
        loadInspections().then(
          (data): InspectionState => ({ status: "ready", data }),
          (): InspectionState => ({ status: "unavailable" }),
        ),
      ]);
      schools = data;
      return {
        status: "ready" as const,
        data,
        inspections,
        nearby: nearbySchools(position, data.schools, 1500, 5),
        radius: 1500,
      };
    });
    connectContext("flood", renderFloodContext, async () => {
      const data = (flood ??= await loadFlood());
      const result = building
        ? footprintFlood(position, building.rings[0], data.areas)
        : { centre: floodZoneAt(position, data.areas) };
      return { status: "ready" as const, data, result, pointOnly: !building };
    });
  }

  function connectContext<T>(
    key: string,
    render: (state: T | { status: "loading" | "error" }) => string,
    load: () => Promise<T>,
  ): void {
    const section = details.querySelector<HTMLDetailsElement>(
      `#${key}-context`,
    );
    const body = details.querySelector<HTMLElement>(`#${key}-context-body`);
    if (!section || !body) return;
    let state: "idle" | "loading" | "ready" = "idle";
    section.addEventListener("toggle", async () => {
      if (!section.open || state !== "idle") return;
      state = "loading";
      body.innerHTML = render({ status: "loading" });
      try {
        const result = await load();
        state = "ready";
        if (body.isConnected) body.innerHTML = render(result);
      } catch {
        state = "idle";
        if (body.isConnected) body.innerHTML = render({ status: "error" });
      }
    });
  }
  async function showAreaLayer(): Promise<void> {
    try {
      neighbourhoods ??= await loadNeighbourhoods();
      controller.showAreas(neighbourhoods);
    } catch {
      notice(
        "Official area statistics could not load. Toggle the layer to retry.",
      );
    }
  }
  async function select(id: string, fly = true): Promise<void> {
    const request = ++selectionRequest;
    details.setAttribute("aria-busy", "true");
    try {
      const building = known(id) ?? (await controller.repository.get(id));
      if (request !== selectionRequest) return;
      if (!building) {
        notice(
          "That footprint has no detail record inside this snapshot’s boundary.",
        );
        return;
      }
      selected = building;
      place = {
        name: buildingTitle(building),
        position: centre(building.rings),
      };
      returnCamera = undefined;
      controller.markPlace();
      controller.select(building, fly);
      showDetail();
      element("#property-heading").focus({ preventScroll: true });
    } catch {
      if (request === selectionRequest)
        notice(
          "Building details could not load. Select the building again to retry.",
        );
    } finally {
      if (request === selectionRequest) details.removeAttribute("aria-busy");
    }
  }
  function openExample(view: "building" | "sales" = "building"): void {
    sampleEnabled = true;
    tab = view;
    select(demo.buildingId);
  }
  function showComparison(): void {
    openTool("comparison");
    comparison.innerHTML = renderComparison(
      [...saved].map((id) => savedRecords.get(id)!),
    );
    comparison.hidden = false;
    details.hidden = true;
    intro.hidden = true;
    controller.showComparables([], select);
    element("#comparison-close").onclick = () => {
      if (place) restorePlace();
      else closePanels();
      element("#compare-open").focus();
    };
    comparison
      .querySelectorAll<HTMLButtonElement>("[data-open-building]")
      .forEach((button) => {
        button.onclick = () => {
          tab = "building";
          select(button.dataset.openBuilding!);
        };
      });
    comparison
      .querySelectorAll<HTMLButtonElement>("[data-remove-building]")
      .forEach((button) => {
        button.onclick = () => {
          saved.delete(button.dataset.removeBuilding!);
          savedRecords.delete(button.dataset.removeBuilding!);
          element("#compare-count").textContent = String(saved.size);
          showComparison();
        };
      });
    element("#comparison-heading").focus({ preventScroll: true });
  }
  element("#compare-open").onclick = showComparison;
  element("#example").onclick = () => openExample();
  connectSearch(
    () => controller.repository.getSearch(),
    geography.places,
    (id) => {
      tab = "building";
      select(id);
    },
    (place) => selectPlace(place.name, place.position, true),
    () => openExample(),
  );

  const overlays = ["neighbourhood", "flood", "surface-water"] as const;
  type Overlay = (typeof overlays)[number];
  function setOverlay(key: Overlay, visible: boolean): void {
    if (visible) for (const other of overlays) layers[other] = other === key;
    else layers[key] = false;
  }

  function applyLayers(): void {
    controller.layers(layers);
    for (const [key, value] of Object.entries(layers))
      element<HTMLInputElement>(`#layer-${key}`).checked = value;
    element("#area-legend").hidden = !layers.neighbourhood;
    if (layers.neighbourhood) void showAreaLayer();
    if (layers.schools) void showSchoolLayer();
    element("#flood-legend").hidden = !layers.flood;
    if (layers.flood) void showFloodLayer();
    element("#surface-water-legend").hidden = !layers["surface-water"];
    details
      .querySelector("#place-surface-water")
      ?.setAttribute("aria-pressed", String(layers["surface-water"]));
    syncNav();
  }
  async function showFloodLayer(): Promise<void> {
    try {
      flood ??= await loadFlood();
      controller.showFlood(flood);
    } catch {
      notice("Flood zones could not load. Toggle the layer to retry.");
    }
  }
  async function showSchoolLayer(): Promise<void> {
    try {
      schools ??= await loadSchools();
      controller.showSchools(schools);
    } catch {
      notice("School locations could not load. Toggle the layer to retry.");
    }
  }
  element("#layers-button").onclick = () => {
    const panel = element("#layers-panel");
    panel.hidden = !panel.hidden;
    element("#layers-button").setAttribute(
      "aria-expanded",
      String(!panel.hidden),
    );
  };
  for (const key of Object.keys(layers) as (keyof Layers)[])
    element<HTMLInputElement>(`#layer-${key}`).onchange = (event) => {
      const checked = (event.target as HTMLInputElement).checked;
      if (key === "neighbourhood" || key === "flood" || key === "surface-water")
        setOverlay(key, checked);
      else layers[key] = checked;
      applyLayers();
    };
  const modeButtons =
    document.querySelectorAll<HTMLButtonElement>("[data-mode]");
  const soldButton = element<HTMLButtonElement>("#sold-open");
  const schoolsButton = element<HTMLButtonElement>("#schools-open");
  soldButton.onclick = () => {
    if (soldPrices.isOpen()) {
      soldPrices.close();
      restorePlace();
    } else void soldPrices.open(place);
  };
  function syncNav(): void {
    element('[data-mode="explore"]').setAttribute(
      "aria-pressed",
      String(
        !soldPrices.isOpen() &&
          !schoolsPanel.isOpen() &&
          !layers.neighbourhood &&
          !layers.flood &&
          !layers["surface-water"],
      ),
    );
    element('[data-mode="neighbourhood"]').setAttribute(
      "aria-pressed",
      String(layers.neighbourhood),
    );
    element('[data-mode="flood"]').setAttribute(
      "aria-pressed",
      String(layers.flood),
    );
    schoolsButton.setAttribute("aria-pressed", String(schoolsPanel.isOpen()));
    soldButton.setAttribute("aria-pressed", String(soldPrices.isOpen()));
  }
  const observer = new MutationObserver(syncNav);
  for (const button of [soldButton, schoolsButton])
    observer.observe(button, {
      attributes: true,
      attributeFilter: ["aria-expanded"],
    });
  modeButtons.forEach((button) => {
    button.onclick = () => {
      const mode = button.dataset.mode;
      if (mode === "explore") {
        for (const overlay of overlays) layers[overlay] = false;
        layers.schools = false;
        if (place) restorePlace();
        else closePanels();
      } else if (mode === "schools") {
        if (schoolsPanel.isOpen()) {
          schoolsPanel.close();
          restorePlace();
        } else {
          layers.schools = true;
          void schoolsPanel.open(place);
        }
      } else if (mode === "flood") {
        setOverlay("flood", !layers.flood);
      } else if (mode === "neighbourhood") {
        setOverlay("neighbourhood", !layers.neighbourhood);
      }
      applyLayers();
    };
  });
  syncNav();
  element("#zoom-in").onclick = () => controller.map.zoomIn();
  element("#zoom-out").onclick = () => controller.map.zoomOut();
  const duration = () =>
    matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 500;
  element("#north").onclick = () =>
    controller.map.easeTo({ bearing: 0, duration: duration() });
  element("#home-view").onclick = () => {
    closePanels();
    controller.home();
  };
  element("#tilt").onclick = () =>
    controller.map.easeTo({
      pitch: controller.map.getPitch() > 10 ? 0 : 52,
      duration: duration(),
    });
  controller.map.on("pitchend", () =>
    element("#tilt").setAttribute(
      "aria-pressed",
      String(controller.map.getPitch() > 10),
    ),
  );

  for (const name of ["Reading Town Hall", "Reading Abbey", "The Hexagon"]) {
    const building = geography.buildings.find((b) => b.name === name);
    if (!building) continue;
    const button = document.createElement("button");
    button.textContent = name.replace("Reading ", "");
    button.onclick = () => {
      tab = "building";
      select(building.id);
    };
    element("#place-buttons").append(button);
  }
  const dialog = element<HTMLDialogElement>("#sources-dialog");
  element("#sources-content").innerHTML =
    `<div class="eyebrow">THE SMALL PRINT, IN PLAIN SIGHT</div><h2>Know what you’re looking at.</h2><p>readmove is an independent property and neighbourhood research prototype. There are no live listings. The Sold prices panel contains real HM Land Registry transactions from the 2025 annual file, separately from the fictional map examples.</p>
    <h3>Real geography</h3><p>${geography.buildingCount.toLocaleString("en-GB")} OpenStreetMap building footprints, roads, water and railways in a bounded greater Reading snapshot. Redistributed from Mini Reading’s ODbL dataset; this is a separate application.</p>${provenanceHtml(geography.provenance)}
    <h3>Illustrative architecture</h3><p>Height uses mapped measurements, mapped storeys, or a deterministic estimate. The panel tells you which. Residential roofs, windows and materials are procedural, not a reconstruction. Flat ground; no surveyed terrain or property boundaries.</p>
    <h3>Clearly marked fixtures</h3><p>Example sale prices, transaction dates and property links are fictional. No fixture is a statement about a real resident or property.</p>
    <h3>Neighbourhood statistics</h3><p>217 official December 2021 Lower layer Super Output Areas (ONS BGC V5, generalised to 20 m) that intersect the map, with Census 2021 usual residents (TS001) and published population density (TS006) for 21 March 2021. The Household context section adds household size (TS017), tenure (TS054) and car or van availability (TS045) for those same areas. <a href="/data/households.v1.json">Household table sources and checksums ↗</a>. Age bands group published TS007A counts for the same LSOAs. <a href="/data/age.v1.json">Age table source and checksum ↗</a>. Figures describe whole areas, never an individual home or resident. Boundaries are generalised, so edges are approximate. Source: Office for National Statistics licensed under the Open Government Licence v.3.0. Contains OS data © Crown copyright and database right 2025. <a href="/data/neighbourhoods.v1.json">Sources, editions and checksums ↗</a></p>
    <h3>Official sold prices</h3><p>6,325 residential transactions in selected Reading-area postcode districts. Partial history; postcode coverage is not exact map coverage. No sale is yet linked to a map building. Source file updated 28 September 2026. Contains HM Land Registry data © Crown copyright and database right 2026. This data is licensed under the Open Government Licence v3.0. <a href="https://www.gov.uk/government/statistical-data-sets/price-paid-data-downloads#using-or-publishing-our-price-paid-data" target="_blank" rel="noopener">Source and address-data terms ↗</a></p>
    <h3>Verified sale points</h3><p>July and August 2026 official HMLR lookups match 246 transactions. OS Open UPRN September 2026 (extracted 14 August 2026) locates all 246; 177 are inside the map bounds. Points do not establish OSM building identity or property boundaries. UPRNs contain OS data © Crown copyright and database rights 2026. Contains Ordnance Survey data © Crown copyright and database right 2026. Licensed under OGL v3.0. <a href="/data/sale-locations.v2.json">Sources, match evidence and checksums ↗</a></p>
    <h3>Schools</h3><p>Open establishments in the map area from the Department for Education’s Get Information about Schools register (extract 18 October 2026), shown at their published locations converted to latitude/longitude (about 5 m). Distances are straight-line, not routes, catchments or admission eligibility. Contains public sector information licensed under the Open Government Licence v3.0. <a href="/data/schools.v1.json">Sources and checksum ↗</a></p>
    <h3>School inspections</h3><p>Ofsted’s state-funded schools management information (latest inspections as at 30 September 2026, published 16 October 2026), joined to schools by URN. Report-card inspections, earlier graded inspections and ungraded inspections are shown separately as published, never combined into a score or ranking, and are not comparable with one another. Inspections of a predecessor school are labelled. Independent schools are not in this file. The school’s published report is the definitive record. Contains public sector information published by Ofsted, licensed under the Open Government Licence v3.0. <a href="/data/school-inspections.v1.json">Sources and checksum ↗</a></p>
    <h3>Flood zones</h3><p>Environment Agency Flood Map for Planning, Flood Zones 2 and 3 for rivers and the sea (dataset revision 20 May 2026, retrieved 18 October 2026): present-day extents that ignore flood defences. They are a planning designation for areas of land, not a flood risk rating for any property, and they exclude surface water, groundwater and reservoirs. Polygons are clipped to the map and simplified to within 4 m, so edges are approximate. © Environment Agency copyright and/or database right 2025. All rights reserved. Licensed under the Open Government Licence. <a href="/data/flood-zones.v1.json">Sources, processing and checksums ↗</a> · <a href="https://check-long-term-flood-risk.service.gov.uk/" target="_blank" rel="noopener">Check a property’s long-term flood risk ↗</a></p>
    <h3>Surface water</h3><p>Environment Agency present-day planning extents (revision ${SURFACE_WATER_REVISION}), shown as a fixed-resolution map snapshot. The annual chances describe modelled extents for areas of land. For an address, use the official long-term flood risk service. <a href="${SURFACE_WATER_DATASET}" target="_blank" rel="noopener">Surface water source ↗</a></p>
    <h3>Not connected yet</h3><p>Verified building associations, EPCs and further Census topics.</p>
    <p class="fine-note">No tracking, resident profiles, portal scraping or external map requests. Geography: ODbL 1.0. App: MIT. <a href="/data/provenance.json" target="_blank" rel="noopener">Dataset manifest ↗</a></p>`;
  element("#about").onclick = () => dialog.showModal();
  element("#sources-close").onclick = () => dialog.close();
  document.addEventListener("keydown", (event) => {
    if (
      event.key !== "Escape" ||
      dialog.open ||
      !element("#search-results").hidden
    )
      return;
    element("#layers-panel").hidden = true;
    element("#layers-button").setAttribute("aria-expanded", "false");
    const wasSoldOpen = soldPrices.isOpen();
    const wasSchoolsOpen = schoolsPanel.isOpen();
    if (wasSoldOpen || wasSchoolsOpen || !comparison.hidden) {
      const opener = wasSoldOpen
        ? "#sold-open"
        : wasSchoolsOpen
          ? "#schools-open"
          : "#compare-open";
      if (!restorePlace()) {
        closePanels();
        element(opener).focus();
      }
    } else if (!details.hidden) {
      closePanels();
      element("#search").focus();
    }
  });
  window.addEventListener(
    "pagehide",
    () => {
      salePoints.clear();
      controller.destroy();
    },
    {
      once: true,
    },
  );
  // A narrow read-only development hook lets browser tests validate map state and actual picking.
  if (import.meta.env.DEV)
    Object.assign(window, {
      __readmove: {
        projectRoof: (id: string) => {
          const b = known(id);
          return b ? controller.scene.projectRoof(b) : undefined;
        },
        project: (id: string) => {
          const b = known(id);
          return b ? controller.map.project(centre(b.rings)) : null;
        },
        snapshot: () => ({
          moving: controller.map.isMoving(),
          selected: selected?.id,
          example: demo.buildingId,
          layers: { ...layers },
          neighbourhoodVisible: controller.map.getLayoutProperty(
            "neighbourhood-fill",
            "visibility",
          ),
          surfaceWaterVisible: controller.map.getLayer("surface-water")
            ? (controller.map.getLayoutProperty(
                "surface-water",
                "visibility",
              ) ?? "visible")
            : "none",
          surfaceWaterLoaded: controller.map.getSource("surface-water")
            ? controller.map.isSourceLoaded("surface-water")
            : false,
          floodLoaded: flood?.areas.length ?? 0,
          floodVisible: controller.map.getLayoutProperty(
            "flood-fz3",
            "visibility",
          ),
          floodRendered: controller.map.queryRenderedFeatures({
            layers: ["flood-fz2", "flood-fz3"],
          }).length,
          schoolsLoaded: schools?.schools.length ?? 0,
          schoolsVisible: controller.map.getLayoutProperty(
            "schools-circle",
            "visibility",
          ),
          schoolsRendered: controller.map.queryRenderedFeatures({
            layers: ["schools-circle"],
          }).length,
          neighbourhoodAreas: neighbourhoods?.areas.length ?? 0,
          neighbourhoodRendered: controller.map.queryRenderedFeatures({
            layers: ["neighbourhood-fill"],
          }).length,
          footprints: geography.buildingCount,
          tilesLoaded: controller.map.areTilesLoaded(),
          visibleRoadFeatures: controller.map.queryRenderedFeatures({
            layers: ["roads"],
          }).length,
          scene: controller.scene.status(),
          camera: {
            centre: controller.map.getCenter().toArray(),
            zoom: controller.map.getZoom(),
            pitch: controller.map.getPitch(),
            minZoom: controller.map.getMinZoom(),
            maxZoom: controller.map.getMaxZoom(),
            bounds: controller.map.getMaxBounds()?.toArray(),
          },
          sampleName: buildingTitle(
            findBuilding(geography.buildings, demo.buildingId)!,
          ),
        }),
      },
    });
}

start().catch((error) => {
  console.error(error);
  element("#loading").innerHTML =
    `<strong>The map couldn’t start</strong><span>${escapeHtml(error instanceof Error ? error.message : "Unknown startup error")}</span><button id="reload" class="primary">Try again ${icon("arrow")}</button><small>readmove needs a browser with WebGL2 enabled.</small>`;
  element("#reload").onclick = () => location.reload();
});
