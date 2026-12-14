import { z } from "zod";

const count = z.number().int().nonnegative();
const tenure = z.object({
  total: count.positive(),
  owned: count,
  sharedOwnership: count,
  socialRent: count,
  privateRent: count,
  rentFree: count,
});
const vehicles = z.object({
  total: count.positive(),
  noCarOrVan: count,
  one: count,
  two: count,
  threePlus: count,
});
const size = z.object({
  total: count.positive(),
  one: count,
  two: count,
  three: count,
  fourPlus: count,
});
const matchesTotal = ({
  total,
  ...counts
}: { total: number } & Record<string, number>) =>
  Object.values(counts).reduce((sum, value) => sum + value, 0) === total;

export const householdsSchema = z.object({
  version: z.literal(1),
  geography: z.literal("December 2021 LSOA"),
  referenceDate: z.literal("2021-03-21"),
  areas: z.record(
    z.string().regex(/^[EW]01\d{6}$/),
    z.object({
      tenure: tenure.refine(matchesTotal),
      vehicles: vehicles.refine(matchesTotal),
      size: size.refine(matchesTotal),
    }),
  ),
});
export type HouseholdArea = z.infer<typeof householdsSchema>["areas"][string];

let pending: Promise<z.infer<typeof householdsSchema>> | undefined;
export function loadHouseholds() {
  pending ??= fetch("/data/households.v1.json")
    .then((response) => {
      if (!response.ok) throw new Error(`Household data ${response.status}`);
      return response.json();
    })
    .then((raw) => householdsSchema.parse(raw))
    .catch((error) => {
      pending = undefined;
      throw error;
    });
  return pending;
}
