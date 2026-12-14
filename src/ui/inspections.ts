import {
  CONCERN_LABEL,
  OVERALL_LABEL,
  type Inspections,
  type SchoolInspection,
} from "../../shared/inspections";
import { escapeHtml as e } from "./shell";

/** `unavailable` means the asset failed to load; it is never presented as "no inspection". */
export type InspectionState =
  | { status: "ready"; data: Inspections }
  | { status: "unavailable" }
  | { status: "loading" };

const day = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(iso));
const rows = (items: { area: string; value: string }[]) =>
  items.length
    ? `<dl class="facts">${items.map((j) => `<div><dt>${e(j.area)}</dt><dd>${e(j.value)}</dd></div>`).join("")}</dl>`
    : "";
const concern = (value?: string) =>
  value
    ? `<p><strong>Category of concern:</strong> ${e(CONCERN_LABEL[value] ?? value)}</p>`
    : "";
/** An inspection of a predecessor (for example before academy conversion) must not read as this school's. */
const predecessor = (x: {
  relatesToCurrentUrn: boolean;
  urnAtInspection?: string;
  nameAtInspection?: string;
}) =>
  x.relatesToCurrentUrn
    ? ""
    : `<p class="fine-note">This inspection relates to an earlier school record${x.nameAtInspection ? ` (${e(x.nameAtInspection)}` : ""}${x.urnAtInspection ? `${x.nameAtInspection ? ", " : " ("}URN ${e(x.urnAtInspection)}` : ""}${x.nameAtInspection || x.urnAtInspection ? ")" : ""}, not necessarily the school as it is now.</p>`;

export function inspectionBlocks(record: SchoolInspection): string {
  const parts: string[] = [];
  const { full, graded, ungraded } = record;
  if (full)
    parts.push(`<h4>Latest report card inspection</h4>
      <p>Inspected ${day(full.startDate)} · published ${day(full.publishedDate)} · ${e(full.type)}</p>
      ${predecessor(full)}
      ${rows([...(full.safeguarding ? [{ area: "Safeguarding standards", value: full.safeguarding }] : []), ...full.judgements])}
      ${concern(full.categoryOfConcern)}
      <p class="fine-note">Report cards judge separate areas and give no single overall grade. They are not comparable with the earlier grades below.</p>`);
  if (graded)
    parts.push(`<h4>Earlier graded inspection (previous framework)</h4>
      <p>${graded.startDate ? `Inspected ${day(graded.startDate)} · ` : ""}published ${day(graded.publishedDate)}${graded.type ? ` · ${e(graded.type)}` : ""}</p>
      ${predecessor(graded)}
      ${rows([{ area: "Overall effectiveness", value: graded.overall === "Not judged" ? "Not judged" : `${OVERALL_LABEL[graded.overall]} (${graded.overall})` }, ...graded.judgements, ...(graded.safeguardingEffective ? [{ area: "Safeguarding effective", value: graded.safeguardingEffective }] : [])])}
      ${concern(graded.categoryOfConcern)}
      <p class="fine-note">Graded under Ofsted's earlier inspection framework (1 Outstanding to 4 Inadequate). These grades can be several years old.</p>`);
  if (ungraded)
    parts.push(`<h4>Latest ungraded (short) inspection</h4>
      <p>${day(ungraded.date)}${ungraded.publishedDate ? ` · published ${day(ungraded.publishedDate)}` : ""} · ${e(ungraded.outcome)}</p>
      ${predecessor(ungraded)}`);
  if (!parts.length)
    parts.push(
      "<p>Ofsted's file lists this school but records no inspection for it, which can happen with a new school.</p>",
    );
  return parts.join("");
}

/** Inspection information as published, never combined into a score or ranking. */
export function inspectionHtml(urn: string, state: InspectionState): string {
  const summary = "<summary>Inspection information (Ofsted)</summary>";
  if (state.status === "loading")
    return `<details class="inspection">${summary}<p>Loading inspection information…</p></details>`;
  if (state.status === "unavailable")
    return `<details class="inspection">${summary}<p>Inspection information could not load. It is unavailable, which is different from no inspection.</p></details>`;
  const { data } = state;
  const record = data.inspections.find((i) => i.urn === urn);
  const foot = `<p class="fine-note">${e(data.source.attribution)}. Management information as at ${day(data.source.asAt)} (published ${day(data.source.publishedOn)}); the school's published inspection report is the definitive record.${record ? ` <a href="${e(record.reportsUrl)}" target="_blank" rel="noopener">Ofsted reports ↗</a>` : ""}</p>`;
  const body = record
    ? inspectionBlocks(record)
    : "<p>This school is not in Ofsted's state-funded schools file (independent schools, for example, are inspected under separate arrangements), so no inspection information is shown. That is not a judgement about the school.</p>";
  return `<details class="inspection">${summary}${body}${foot}</details>`;
}
