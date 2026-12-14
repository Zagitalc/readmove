import { z } from "zod";

const hash = z.string().regex(/^[a-f0-9]{64}$/);
export const OFSTED_PAGE =
  "https://www.gov.uk/government/statistical-data-sets/monthly-management-information-ofsteds-school-inspections-outcomes";
export const OGL_URL =
  "https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/";
export const OFSTED_REPORT_PREFIX =
  "https://reports.ofsted.gov.uk/inspection-reports/find-inspection-report/provider/";

/** Area judgements exactly as Ofsted published them; never converted to a score. */
const judgementSchema = z.object({
  area: z.string().min(1),
  value: z.string().min(1),
});
/** Whether an inspection belongs to this URN or to a predecessor (e.g. before academy conversion). */
const relatesSchema = z.object({
  relatesToCurrentUrn: z.boolean(),
  urnAtInspection: z
    .string()
    .regex(/^\d{5,7}$/)
    .optional(),
  nameAtInspection: z.string().optional(),
});
const dateSchema = z.iso.date();

/** Report-card style inspection (Ofsted's current framework): areas, no overall grade. */
export const fullInspectionSchema = relatesSchema.extend({
  type: z.string().min(1),
  startDate: dateSchema,
  publishedDate: dateSchema,
  safeguarding: z.string().optional(),
  categoryOfConcern: z.string().optional(),
  judgements: z.array(judgementSchema),
});
/** Earlier graded inspection (Education Inspection Framework): overall 1–4 or Not judged. */
export const gradedInspectionSchema = relatesSchema.extend({
  type: z.string().optional(),
  startDate: dateSchema.optional(),
  publishedDate: dateSchema,
  overall: z.enum(["1", "2", "3", "4", "Not judged"]),
  safeguardingEffective: z.string().optional(),
  categoryOfConcern: z.string().optional(),
  judgements: z.array(judgementSchema),
});
export const ungradedInspectionSchema = relatesSchema.extend({
  date: dateSchema,
  publishedDate: dateSchema.optional(),
  outcome: z.string().min(1),
});
export const schoolInspectionSchema = z.object({
  urn: z.string().regex(/^[1-9]\d{5}$/),
  reportsUrl: z
    .url()
    .refine(
      (u) => u.startsWith(OFSTED_REPORT_PREFIX),
      "Unexpected report host",
    ),
  full: fullInspectionSchema.optional(),
  graded: gradedInspectionSchema.optional(),
  ungraded: ungradedInspectionSchema.optional(),
});
export type SchoolInspection = z.infer<typeof schoolInspectionSchema>;

export const inspectionsSchema = z
  .object({
    version: z.literal(1),
    source: z.object({
      name: z.literal(
        "Ofsted: State-funded school inspections and outcomes, management information (latest inspections)",
      ),
      url: z
        .url()
        .regex(
          /^https:\/\/assets\.publishing\.service\.gov\.uk\/media\/[0-9a-f]{24}\/[^/]+\.csv$/,
        ),
      page: z.literal(OFSTED_PAGE),
      asAt: dateSchema,
      publishedOn: dateSchema,
      retrievedOn: dateSchema,
      sha256: hash,
      bytes: z.number().int().positive(),
      licence: z.literal("Open Government Licence v3.0"),
      licenceUrl: z.literal(OGL_URL),
      attribution: z.string().min(1),
    }),
    scope: z.string().min(1),
    counts: z.object({
      sourceRows: z.number().int().positive(),
      schoolsInAsset: z.number().int().nonnegative(),
      inFile: z.number().int().nonnegative(),
      notInFile: z.number().int().nonnegative(),
      withAnyInspection: z.number().int().nonnegative(),
    }),
    /** School-location URNs absent from the state-funded file (e.g. independent schools). */
    unmatchedUrns: z.array(z.string()),
    inspections: z.array(schoolInspectionSchema),
  })
  .superRefine((data, ctx) => {
    const urns = new Set(data.inspections.map((i) => i.urn));
    if (urns.size !== data.inspections.length)
      ctx.addIssue({ code: "custom", message: "Duplicate URN" });
    if (
      data.counts.schoolsInAsset !==
        data.counts.inFile + data.counts.notInFile ||
      data.inspections.length !== data.counts.inFile
    )
      ctx.addIssue({ code: "custom", message: "Counts disagree" });
  });
export type Inspections = z.infer<typeof inspectionsSchema>;

export const OVERALL_LABEL: Record<string, string> = {
  "1": "Outstanding",
  "2": "Good",
  "3": "Requires improvement",
  "4": "Inadequate",
  "Not judged": "Not judged",
};
export const CONCERN_LABEL: Record<string, string> = {
  SM: "Special measures",
  SWK: "Serious weaknesses",
  RSI: "Requires significant improvement",
};
