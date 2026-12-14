import { inspectionsSchema, type Inspections } from "../../shared/inspections";

export const INSPECTIONS_URL = "/data/school-inspections.v1.json";
let pending: Promise<Inspections> | undefined;
/** Lazy, once per page; a failed load can be retried by calling again. */
export function loadInspections(
  load: (url: string) => Promise<unknown> = async (url) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Inspection data ${response.status}`);
    return response.json();
  },
): Promise<Inspections> {
  pending ??= load(INSPECTIONS_URL)
    .then((raw) => inspectionsSchema.parse(raw))
    .catch((error) => {
      pending = undefined;
      throw error;
    });
  return pending;
}
