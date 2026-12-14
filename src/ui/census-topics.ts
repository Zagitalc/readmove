import { topics } from "../../shared/census-topics";
import type { Lsoa } from "../../shared/neighbourhoods";

const number = new Intl.NumberFormat("en-GB");
const percent = new Intl.NumberFormat("en-GB", {
  style: "percent",
  maximumFractionDigits: 1,
});

export function renderCensusTopics(area: Lsoa): string {
  const { breakdowns } = area;
  if (!breakdowns) return "";
  const sections = topics.map(({ table, title, unit, groups }) => {
    const { total, counts } = breakdowns[table];
    const rows = groups.map(({ label }, index) => {
      const count = counts[index];
      const share = count / total;
      return `<div><dt>${label}</dt><dd>${number.format(count)} · <strong>${percent.format(share)}</strong></dd>
        <span aria-hidden="true" style="width:${share * 100}%"></span></div>`;
    });
    return `<details class="census-topic">
      <summary>${title}</summary>
      <p>${number.format(total)} ${unit} · Census 2021 ${table}</p>
      <dl class="facts">${rows.join("")}</dl>
    </details>`;
  });
  return `<p>Each percentage uses the total for its Census table. Totals can vary slightly between tables.</p>${sections.join("")}`;
}
