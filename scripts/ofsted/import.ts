/**
 * Builds public/data/school-inspections.v1.json from Ofsted's monthly
 * "State-funded school inspections and outcomes: management information"
 * latest-inspections CSV, joined to schools.v1.json by URN. Node 24.
 *   npm run data:ofsted -- --url <assets.publishing.service.gov.uk CSV> --as-at 2026-09-30 --published 2026-10-16
 *   npm run data:ofsted -- ... --offline
 * The CSV (cp1252, ~16 MB) is cached with a SHA-256 receipt under ignored raw/ofsted/.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { schoolsSchema } from "../../shared/schools";
import {
  OFSTED_PAGE,
  OGL_URL,
  inspectionsSchema,
} from "../../shared/inspections";
import { buildInspections } from "./build";

const args = process.argv.slice(2);
const arg = (name: string) => args[args.indexOf(name) + 1];
const offline = args.includes("--offline");
const url = arg("--url"),
  asAt = arg("--as-at"),
  publishedOn = arg("--published");
if (
  !url ||
  !/^\d{4}-\d{2}-\d{2}$/.test(asAt ?? "") ||
  !/^\d{4}-\d{2}-\d{2}$/.test(publishedOn ?? "")
)
  throw new Error("Pass --url, --as-at YYYY-MM-DD and --published YYYY-MM-DD");
const parsed = new URL(url);
if (
  parsed.protocol !== "https:" ||
  parsed.hostname !== "assets.publishing.service.gov.uk" ||
  !/^\/media\/[0-9a-f]{24}\/[^/]+\.csv$/.test(parsed.pathname) ||
  parsed.search
)
  throw new Error(
    "Use the CSV link from the Ofsted management information page on GOV.UK",
  );
const output =
  process.env.INSPECTIONS_OUTPUT ?? "public/data/school-inspections.v1.json";
const sha = (data: Buffer | string) =>
  createHash("sha256").update(data).digest("hex");
const file = `raw/ofsted/latest-${asAt}.csv`;
await mkdir("raw/ofsted", { recursive: true });
let bytes: Buffer, retrievedOn: string;
try {
  const receipt = JSON.parse(await readFile(file + ".json", "utf8"));
  bytes = await readFile(file);
  if (receipt.url !== url || receipt.sha256 !== sha(bytes))
    throw new Error("Cached Ofsted file disagrees with its receipt");
  retrievedOn = receipt.retrievedOn;
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  if (offline) throw new Error(`Offline source missing: ${file}`);
  const response = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(10 * 60 * 1000),
  });
  if (!response.ok) throw new Error(`Ofsted HTTP ${response.status}`);
  bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length < 5_000_000)
    throw new Error("Ofsted file is implausibly small");
  retrievedOn = new Date().toISOString().slice(0, 10);
  await writeFile(file, bytes);
  await writeFile(
    file + ".json",
    JSON.stringify({ url, sha256: sha(bytes), retrievedOn }, null, 2) + "\n",
  );
}
const schools = schoolsSchema.parse(
  JSON.parse(await readFile("public/data/schools.v1.json", "utf8")),
);
// The publisher writes Windows-1252.
const built = buildInspections(
  new TextDecoder("windows-1252").decode(bytes),
  schools.schools.map((s) => s.urn),
);
const asset = inspectionsSchema.parse({
  version: 1,
  source: {
    name: "Ofsted: State-funded school inspections and outcomes, management information (latest inspections)",
    url,
    page: OFSTED_PAGE,
    asAt,
    publishedOn,
    retrievedOn,
    sha256: sha(bytes),
    bytes: bytes.length,
    licence: "Open Government Licence v3.0",
    licenceUrl: OGL_URL,
    attribution:
      "Contains public sector information published by Ofsted, licensed under the Open Government Licence v3.0",
  },
  scope: `Joined by URN to the ${schools.schools.length} open schools in schools.v1.json (DfE extract ${schools.source.extractDate}). Management information covers inspections completed and published by ${asAt}; the school's published inspection report is the definitive record.`,
  counts: built.counts,
  unmatchedUrns: built.unmatchedUrns,
  inspections: built.inspections,
});
await writeFile(output, JSON.stringify(asset) + "\n");
console.log(
  `${built.counts.sourceRows} rows; ${built.counts.inFile}/${built.counts.schoolsInAsset} schools matched (${built.counts.withAnyInspection} with an inspection, ${built.counts.notInFile} not in the state-funded file) → ${output}`,
);
