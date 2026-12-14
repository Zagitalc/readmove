import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { topics } from "../../shared/census-topics";
import { neighbourhoodsSchema } from "../../shared/neighbourhoods";
import { parseTopic } from "../../scripts/neighbourhood/topics";

const cars = topics[3];
const areas = [{ code: "E01016433", name: "Reading 009B" }];
const header =
  "DATE,GEOGRAPHY_CODE,GEOGRAPHY_NAME,C2021_CARS_5,OBS_VALUE,OBS_STATUS";
const rows = [642, 169, 260, 171, 42].map(
  (value, key) => `2021,E01016433,Reading 009B,${key},${value},A`,
);
const parse = (cells: string[]) =>
  parseTopic([header, ...cells].join("\n"), cars, areas);

describe("Census topic import", () => {
  it("groups by category and uses each table's own total", () => {
    expect(parse([...rows].reverse()).get("E01016433")).toEqual({
      total: 642,
      counts: [169, 260, 213],
    });
  });
  it("rejects missing, duplicated, unexpected, mismatched and invalid cells", () => {
    for (const cells of [
      rows.slice(1),
      [...rows, rows[0]],
      ...[
        ["2021", "2011"],
        ["E01016433", "E01016432"],
        ["Reading 009B", "Wrong"],
        [",0,", ",9,"],
        [",642,", ",,"],
        [",A", ",Q"],
        ["642", "643"],
      ].map(([original, replacement]) => [
        rows[0].replace(original, replacement),
        ...rows.slice(1),
      ]),
    ])
      expect(() => parse(cells)).toThrow();
  });
  it("requires all four distributions and their provenance throughout the expanded asset", () => {
    const raw = JSON.parse(
      readFileSync("public/data/neighbourhoods.v1.json", "utf8"),
    );
    const data = neighbourhoodsSchema.parse(raw);
    expect(data.statistics).toHaveLength(6);
    expect(
      data.areas.find((a) => a.code === "E01016433")?.breakdowns?.TS054,
    ).toEqual({ total: 644, counts: [440, 2, 73, 127, 2] });
    delete raw.areas[0].breakdowns.TS017;
    expect(() => neighbourhoodsSchema.parse(raw)).toThrow();
  });
});
