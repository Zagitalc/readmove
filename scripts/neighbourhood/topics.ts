import { parse } from "csv-parse/sync";
import {
  distributionSchema,
  type Topic,
  type Distribution,
} from "../../shared/census-topics";
import { rowSchema } from "./build";

export function parseTopic(
  csv: string,
  topic: Topic,
  areas: { code: string; name: string }[],
) {
  const names = new Map(areas.map((area) => [area.code, area.name]));
  const cells = new Map<string, Map<number, number>>();
  const expected = new Set<number>([
    0,
    ...topic.groups.flatMap((group) => [...group.codes]),
  ]);
  for (const raw of parse<Record<string, string>>(csv, {
    columns: true,
    skip_empty_lines: true,
  })) {
    const {
      GEOGRAPHY_CODE: code,
      GEOGRAPHY_NAME: name,
      OBS_VALUE: value,
    } = rowSchema.parse(raw);
    const category = raw[topic.dimension];
    const key = Number(category);
    if (
      names.get(code) !== name ||
      !expected.has(key) ||
      String(key) !== category ||
      !Number.isSafeInteger(value)
    )
      throw new Error(
        `Unexpected ${topic.table} observation for ${code} category ${category}`,
      );
    const values = cells.get(code) ?? new Map<number, number>();
    if (values.has(key))
      throw new Error(`Duplicate ${topic.table} cell for ${code}`);
    values.set(key, value);
    cells.set(code, values);
  }
  const result = new Map<string, Distribution>();
  for (const { code } of areas) {
    const values = cells.get(code);
    if (values?.size !== expected.size)
      throw new Error(`Missing ${topic.table} cells for ${code}`);
    const counts = topic.groups.map((group) =>
      group.codes.reduce<number>((sum, key) => sum + values.get(key)!, 0),
    );
    result.set(
      code,
      distributionSchema.parse({ total: values.get(0), counts }),
    );
  }
  return result;
}
