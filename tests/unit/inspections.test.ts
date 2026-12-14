import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { inspectionsSchema } from "../../shared/inspections";
import { schoolsSchema } from "../../shared/schools";
import {
  REQUIRED_COLUMNS,
  buildInspections,
  isoDate,
  reportsUrl,
} from "../../scripts/ofsted/build";
import { inspectionBlocks, inspectionHtml } from "../../src/ui/inspections";
import { loadInspections } from "../../src/schools/inspections";

const published = inspectionsSchema.parse(
  JSON.parse(readFileSync("public/data/school-inspections.v1.json", "utf8")),
);
const schools = schoolsSchema.parse(
  JSON.parse(readFileSync("public/data/schools.v1.json", "utf8")),
);
const csv = (rows: Record<string, string>[]) =>
  [
    REQUIRED_COLUMNS.join(","),
    ...rows.map((row) =>
      REQUIRED_COLUMNS.map((c) => JSON.stringify(row[c] ?? "NULL")).join(","),
    ),
  ].join("\n");
const base = (urn: string, over: Record<string, string> = {}) => ({
  "Web Link": `http://www.ofsted.gov.uk/inspection-reports/find-inspection-report/provider/ELS/${urn}`,
  URN: urn,
  ...over,
});

describe("Ofsted import", () => {
  it("parses dates and refuses unexpected formats and report links", () => {
    expect(isoDate("09/06/2026")).toBe("2026-06-09");
    expect(isoDate("NULL")).toBeUndefined();
    expect(isoDate(undefined)).toBeUndefined();
    expect(() => isoDate("2026-06-09")).toThrow();
    expect(() => isoDate("31/02/2026")).toThrow();
    expect(
      reportsUrl(
        "http://www.ofsted.gov.uk/inspection-reports/find-inspection-report/provider/ELS/109750",
        "109750",
      ),
    ).toBe(
      "https://reports.ofsted.gov.uk/inspection-reports/find-inspection-report/provider/ELS/109750",
    );
    expect(() =>
      reportsUrl("https://evil.example/provider/ELS/109750", "109750"),
    ).toThrow();
    expect(() =>
      reportsUrl(
        "https://reports.ofsted.gov.uk/inspection-reports/find-inspection-report/provider/ELS/999999",
        "109750",
      ),
    ).toThrow();
  });
  it("keeps each framework separate, flags predecessors and never invents a record", () => {
    const rows = [
      base("100001", {
        "Inspection type": "S5 Inspection",
        "Inspection start date": "09/06/2026",
        "Publication date": "08/09/2026",
        "Does the latest full inspection relate to the URN of the current school?":
          "Yes",
        "Safeguarding standards": "Met",
        Inclusion: "Strong standard",
        "Category of concern": "",
        "Latest OEIF overall effectiveness": "2",
        "Publication date of latest OEIF graded inspection": "10/03/2020",
        "Does the latest OEIF graded inspection relate to the URN of the current school?":
          "No",
        "URN at time of latest OEIF graded inspection": "100999",
        "School name at time of latest OEIF graded inspection":
          "Old Junior School",
        "Latest OEIF category of concern": "SWK",
      }),
      base("100002"),
    ];
    const { inspections, counts, unmatchedUrns } = buildInspections(csv(rows), [
      "100001",
      "100002",
      "100003",
    ]);
    expect(counts).toMatchObject({
      inFile: 2,
      notInFile: 1,
      withAnyInspection: 1,
    });
    expect(unmatchedUrns).toEqual(["100003"]);
    const [a, b] = inspections;
    expect(a.full).toMatchObject({
      safeguarding: "Met",
      startDate: "2026-06-09",
      relatesToCurrentUrn: true,
    });
    expect(a.full!.categoryOfConcern).toBeUndefined();
    expect(a.full!.judgements).toEqual([
      { area: "Inclusion", value: "Strong standard" },
    ]);
    expect(a.graded).toMatchObject({
      overall: "2",
      relatesToCurrentUrn: false,
      urnAtInspection: "100999",
      categoryOfConcern: "SWK",
    });
    expect(a.ungraded).toBeUndefined();
    expect(b.full).toBeUndefined();
    expect(b.graded).toBeUndefined();
  });
  it("fails on a renamed column or a repeated URN", () => {
    expect(() =>
      buildInspections(
        csv([base("100001")]).replace("Inclusion", "Inclusivity"),
        ["100001"],
      ),
    ).toThrow(/Missing columns/);
    expect(() =>
      buildInspections(csv([base("100001"), base("100001")]), ["100001"]),
    ).toThrow(/Duplicate URN/);
  });
});

describe("published inspections asset", () => {
  it("records the release, checksum, licence and counts", () => {
    expect(published.source.asAt).toBe("2026-09-30");
    expect(published.source.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(published.counts.schoolsInAsset).toBe(schools.schools.length);
    expect(published.counts.inFile + published.counts.notInFile).toBe(
      schools.schools.length,
    );
    const urns = new Set(schools.schools.map((s) => s.urn));
    expect(published.inspections.every((i) => urns.has(i.urn))).toBe(true);
    expect(published.unmatchedUrns.every((u) => urns.has(u))).toBe(true);
  });
  it("matches known schools: independents are absent, a 2026 report card is present", () => {
    const byName = (name: string) =>
      schools.schools.find((s) => s.name === name)!;
    expect(published.unmatchedUrns).toContain(
      byName("Queen Anne's School").urn,
    );
    const nursery = published.inspections.find(
      (i) => i.urn === byName("Caversham Nursery School").urn,
    )!;
    expect(nursery.full).toMatchObject({
      safeguarding: "Met",
      startDate: "2026-06-09",
      publishedDate: "2026-09-08",
    });
    // Graded and report-card judgements stay in separate fields; there is no combined field.
    expect(Object.keys(nursery)).not.toContain("score");
    const emmbrook = published.inspections.find(
      (i) => i.urn === byName("Emmbrook Junior School").urn,
    )!;
    expect(emmbrook.graded?.relatesToCurrentUrn).toBe(false);
  });
});

describe("inspection rendering", () => {
  const ready = { status: "ready", data: published } as const;
  const find = (name: string) =>
    schools.schools.find((s) => s.name === name)!.urn;
  it("labels frameworks and warns that report cards and grades are not comparable", () => {
    const html = inspectionHtml(find("Caversham Nursery School"), ready);
    expect(html).toContain("Latest report card inspection");
    expect(html).toContain("not comparable");
    expect(html).toContain("Safeguarding standards");
    expect(html).toContain("https://reports.ofsted.gov.uk/");
  });
  it("shows graded values with their labels and flags predecessor inspections", () => {
    const html = inspectionHtml(find("Emmbrook Junior School"), ready);
    expect(html).toContain("Earlier graded inspection (previous framework)");
    expect(html).toMatch(/relates to an earlier school record/);
    const record = published.inspections.find(
      (i) => i.graded?.overall === "2",
    )!;
    expect(inspectionBlocks(record)).toContain("Good (2)");
  });
  it("distinguishes not-in-file, unavailable and loading from 'no inspection'", () => {
    expect(inspectionHtml(find("Queen Anne's School"), ready)).toContain(
      "not in Ofsted's state-funded schools file",
    );
    expect(inspectionHtml(find("Queen Anne's School"), ready)).toContain(
      "not a judgement",
    );
    expect(inspectionHtml("109750", { status: "unavailable" })).toContain(
      "different from no inspection",
    );
    expect(inspectionHtml("109750", { status: "loading" })).toContain(
      "Loading",
    );
  });
  it("escapes source text", () => {
    const record = structuredClone(
      published.inspections.find((i) => i.ungraded)!,
    );
    record.ungraded!.outcome = '<img src=x onerror="alert(1)">';
    expect(inspectionBlocks(record)).not.toContain("<img");
  });
  it("retries a failed load", async () => {
    let calls = 0;
    await expect(
      loadInspections(async () => {
        calls++;
        throw new Error("x");
      }),
    ).rejects.toThrow();
    await expect(
      loadInspections(async () => {
        calls++;
        return published;
      }),
    ).resolves.toBeDefined();
    expect(calls).toBe(2);
  });
});
