import { z } from "zod";

export const topics = [
  {
    table: "TS007A",
    dataset: "NM_2020_1",
    dimension: "C2021_AGE_19",
    title: "Age",
    unit: "usual residents",
    groups: [
      { label: "Under 15", codes: [1, 2, 3] },
      { label: "15–34", codes: [4, 5, 6, 7] },
      { label: "35–64", codes: [8, 9, 10, 11, 12, 13] },
      { label: "65 and over", codes: [14, 15, 16, 17, 18] },
    ],
  },
  {
    table: "TS054",
    dataset: "NM_2072_1",
    dimension: "C2021_TENURE_9",
    title: "Housing tenure",
    unit: "households",
    groups: [
      { label: "Owned", codes: [1001] },
      { label: "Shared ownership", codes: [1002] },
      { label: "Social rent", codes: [1003] },
      { label: "Private rent", codes: [1004] },
      { label: "Rent free", codes: [8] },
    ],
  },
  {
    table: "TS017",
    dataset: "NM_2037_1",
    dimension: "C2021_HHSIZE_10",
    title: "Household size",
    unit: "households",
    groups: [
      { label: "1 person", codes: [2] },
      { label: "2 people", codes: [3] },
      { label: "3 people", codes: [4] },
      { label: "4 or more", codes: [5, 6, 7, 8, 9] },
    ],
  },
  {
    table: "TS045",
    dataset: "NM_2063_1",
    dimension: "C2021_CARS_5",
    title: "Car or van availability",
    unit: "households",
    groups: [
      { label: "None", codes: [1] },
      { label: "1 vehicle", codes: [2] },
      { label: "2 or more", codes: [3, 4] },
    ],
  },
] as const;
export type Topic = (typeof topics)[number];

export const distributionSchema = z
  .object({
    total: z.number().int().positive(),
    counts: z.array(z.number().int().nonnegative()),
  })
  .refine(
    ({ total, counts }) =>
      counts.reduce((sum, value) => sum + value, 0) === total,
    "Categories must sum to their own published total",
  );
export type Distribution = z.infer<typeof distributionSchema>;
