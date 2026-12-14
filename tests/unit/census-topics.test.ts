import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { householdsSchema } from "../../src/neighbourhood/households";

const read = (file: string) =>
  JSON.parse(readFileSync("public/data/" + file + ".v1.json", "utf8"));
const published = read("households");
describe("Census household topics", () => {
  it("covers the same areas as the map and records all three source receipts", () => {
    const data = householdsSchema.parse(published);
    expect(Object.keys(data.areas).sort()).toEqual(
      read("neighbourhoods")
        .areas.map((a: { code: string }) => a.code)
        .sort(),
    );
    for (const table of ["TS017", "TS045", "TS054"]) {
      expect(published.sources[table].sha256).toMatch(/^[a-f0-9]{64}$/);
      expect(published.sources[table].url).toContain(table.toLowerCase());
    }
  });
  it("retains separate totals and grouped household sizes", () => {
    const area = householdsSchema.parse(published).areas.E01016433;
    expect(area.size).toEqual({
      total: 643,
      one: 204,
      two: 207,
      three: 109,
      fourPlus: 123,
    });
    expect(area.tenure.total).toBe(644);
    expect(area.vehicles.total).toBe(642);
  });
  it("rejects missing, negative or inconsistent counts", () => {
    for (const one of [undefined, -1, 999]) {
      const data = structuredClone(published);
      data.areas.E01016433.size.one = one;
      expect(householdsSchema.safeParse(data).success).toBe(false);
    }
  });
});
