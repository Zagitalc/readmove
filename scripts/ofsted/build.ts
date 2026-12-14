import { parse } from "csv-parse/sync";
import {
  OFSTED_REPORT_PREFIX,
  schoolInspectionSchema,
  type SchoolInspection,
} from "../../shared/inspections";

/** Every column the build depends on; a publisher rename fails loudly. */
export const REQUIRED_COLUMNS = [
  "Web Link",
  "URN",
  "Inspection type",
  "Inspection start date",
  "Publication date",
  "Does the latest full inspection relate to the URN of the current school?",
  "URN at time of latest full inspection",
  "School name at time of latest full inspection",
  "Category of concern",
  "Safeguarding standards",
  "Inclusion",
  "Curriculum and teaching",
  "Achievement",
  "Attendance and behaviour",
  "Personal development and wellbeing",
  "Early years (where applicable)",
  "Post-16 provision (where applicable)",
  "Leadership and governance",
  "Inspection type of latest OEIF graded inspection",
  "Inspection start date of latest OEIF graded inspection",
  "Publication date of latest OEIF graded inspection",
  "Does the latest OEIF graded inspection relate to the URN of the current school?",
  "URN at time of latest OEIF graded inspection",
  "School name at time of latest OEIF graded inspection",
  "Latest OEIF category of concern",
  "Latest OEIF overall effectiveness",
  "Latest OEIF quality of education",
  "Latest OEIF behaviour and attitudes",
  "Latest OEIF personal development",
  "Latest OEIF effectiveness of leadership and management",
  "Latest OEIF  safeguarding is effective?",
  "Latest OEIF early years provision (where applicable)",
  "Latest OEIF sixth form provision (where applicable)",
  "Date of latest ungraded inspection",
  "Ungraded inspection publication date",
  "Does the ungraded inspection relate to the URN of the current school?",
  "URN at time of the ungraded inspection",
  "School name at time of the ungraded inspection",
  "Ungraded inspection overall outcome",
];
type Row = Record<string, string>;
/** The publisher writes the literal NULL for "no value" and an empty string for "none". */
const present = (value: string | undefined) =>
  value !== undefined && value !== "" && value !== "NULL" ? value : undefined;
export function isoDate(value: string | undefined): string | undefined {
  const v = present(value);
  if (!v) return undefined;
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v);
  if (!m) throw new Error(`Unexpected date: ${v}`);
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  // Date.parse rolls 31 February forward, so compare the parts instead.
  const check = new Date(
    Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1])),
  );
  if (check.toISOString().slice(0, 10) !== iso)
    throw new Error(`Invalid date: ${v}`);
  return iso;
}
const yes = (value: string | undefined) => present(value) === "Yes";
/** Report links are rewritten to the reports site's HTTPS path; any other host is dropped. */
export function reportsUrl(link: string, urn: string): string {
  const m =
    /^https?:\/\/(?:www|reports)\.ofsted\.gov\.uk\/inspection-reports\/find-inspection-report\/provider\/([A-Z]+)\/(\d+)$/.exec(
      link,
    );
  if (!m || m[2] !== urn)
    throw new Error(`Unexpected report link for ${urn}: ${link}`);
  return `${OFSTED_REPORT_PREFIX}${m[1]}/${m[2]}`;
}
function judgements(row: Row, columns: [string, string][]) {
  return columns.flatMap(([area, column]) => {
    const value = present(row[column]);
    return value ? [{ area, value }] : [];
  });
}
function relates(row: Row, flag: string, urn: string, name: string) {
  const same = yes(row[flag]);
  return same
    ? { relatesToCurrentUrn: true }
    : {
        relatesToCurrentUrn: false,
        urnAtInspection: present(row[urn]),
        nameAtInspection: present(row[name]),
      };
}
const concern = (value: string | undefined) => present(value);

export function buildInspections(csv: string, schoolUrns: string[]) {
  const rows = parse(csv, {
    columns: true,
    skip_empty_lines: true,
    relax_quotes: true,
  }) as Row[];
  const header = Object.keys(rows[0] ?? {});
  const missing = REQUIRED_COLUMNS.filter((c) => !header.includes(c));
  if (missing.length) throw new Error(`Missing columns: ${missing.join(", ")}`);
  const wanted = new Set(schoolUrns);
  const byUrn = new Map<string, Row>();
  for (const row of rows) {
    if (!wanted.has(row.URN)) continue;
    if (byUrn.has(row.URN))
      throw new Error(`Duplicate URN in source: ${row.URN}`);
    byUrn.set(row.URN, row);
  }
  const inspections: SchoolInspection[] = [];
  for (const urn of [...byUrn.keys()].sort()) {
    const row = byUrn.get(urn)!;
    const startFull = isoDate(row["Inspection start date"]);
    const pubFull = isoDate(row["Publication date"]);
    const full =
      present(row["Inspection type"]) && startFull && pubFull
        ? {
            type: row["Inspection type"],
            startDate: startFull,
            publishedDate: pubFull,
            ...relates(
              row,
              "Does the latest full inspection relate to the URN of the current school?",
              "URN at time of latest full inspection",
              "School name at time of latest full inspection",
            ),
            safeguarding: present(row["Safeguarding standards"]),
            categoryOfConcern: concern(row["Category of concern"]),
            judgements: judgements(row, [
              ["Inclusion", "Inclusion"],
              ["Curriculum and teaching", "Curriculum and teaching"],
              ["Achievement", "Achievement"],
              ["Attendance and behaviour", "Attendance and behaviour"],
              [
                "Personal development and wellbeing",
                "Personal development and wellbeing",
              ],
              ["Early years", "Early years (where applicable)"],
              ["Post-16 provision", "Post-16 provision (where applicable)"],
              ["Leadership and governance", "Leadership and governance"],
            ]),
          }
        : undefined;
    const pubGraded = isoDate(
      row["Publication date of latest OEIF graded inspection"],
    );
    const overall = present(row["Latest OEIF overall effectiveness"]);
    const graded =
      pubGraded && overall
        ? {
            type: present(
              row["Inspection type of latest OEIF graded inspection"],
            ),
            startDate: isoDate(
              row["Inspection start date of latest OEIF graded inspection"],
            ),
            publishedDate: pubGraded,
            overall,
            ...relates(
              row,
              "Does the latest OEIF graded inspection relate to the URN of the current school?",
              "URN at time of latest OEIF graded inspection",
              "School name at time of latest OEIF graded inspection",
            ),
            safeguardingEffective: present(
              row["Latest OEIF  safeguarding is effective?"],
            ),
            categoryOfConcern: concern(row["Latest OEIF category of concern"]),
            judgements: judgements(row, [
              ["Quality of education", "Latest OEIF quality of education"],
              [
                "Behaviour and attitudes",
                "Latest OEIF behaviour and attitudes",
              ],
              ["Personal development", "Latest OEIF personal development"],
              [
                "Leadership and management",
                "Latest OEIF effectiveness of leadership and management",
              ],
              [
                "Early years provision",
                "Latest OEIF early years provision (where applicable)",
              ],
              [
                "Sixth form provision",
                "Latest OEIF sixth form provision (where applicable)",
              ],
            ]),
          }
        : undefined;
    const ungradedDate = isoDate(row["Date of latest ungraded inspection"]);
    const outcome = present(row["Ungraded inspection overall outcome"]);
    const ungraded =
      ungradedDate && outcome
        ? {
            date: ungradedDate,
            publishedDate: isoDate(row["Ungraded inspection publication date"]),
            outcome,
            ...relates(
              row,
              "Does the ungraded inspection relate to the URN of the current school?",
              "URN at time of the ungraded inspection",
              "School name at time of the ungraded inspection",
            ),
          }
        : undefined;
    inspections.push(
      schoolInspectionSchema.parse({
        urn,
        reportsUrl: reportsUrl(row["Web Link"], urn),
        full,
        graded,
        ungraded,
      }),
    );
  }
  return {
    inspections,
    unmatchedUrns: schoolUrns.filter((u) => !byUrn.has(u)).sort(),
    counts: {
      sourceRows: rows.length,
      schoolsInAsset: schoolUrns.length,
      inFile: inspections.length,
      notInFile: schoolUrns.length - inspections.length,
      withAnyInspection: inspections.filter(
        (i) => i.full || i.graded || i.ungraded,
      ).length,
    },
  };
}
