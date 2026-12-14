import { test, expect } from "@playwright/test";

test("Ofsted inspection information is shown per school, by framework, and survives filtering", async ({
  page,
}, info) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.goto("/");
  await expect(page.locator("#map")).toHaveAttribute("data-ready", "true");
  expect(requests.some((url) => url.includes("school-inspections"))).toBe(
    false,
  );

  await page.getByRole("button", { name: "Schools", exact: true }).click();
  await expect(page.locator("#schools-heading")).toBeVisible();
  expect(requests.some((url) => url.includes("school-inspections"))).toBe(true);

  // A school with a 2026 report card.
  await page.locator("#schools-query").fill("rg4 5na");
  await expect(page.locator(".school-record")).toHaveCount(1);
  const record = page.locator(".school-record");
  await record.locator("summary").click();
  await expect(record.locator("details.inspection")).toHaveJSProperty(
    "open",
    true,
  );
  await page.waitForTimeout(200); // let the toggle event record the open state
  await expect(record).toContainText("Latest report card inspection");
  await expect(record).toContainText("Safeguarding standards");
  await expect(record).toContainText("Met");
  await expect(record).toContainText("not comparable");
  await expect(
    record.locator("a[href^='https://reports.ofsted.gov.uk/']"),
  ).toBeVisible();
  // Re-rendering for a filter change must not collapse a section someone opened.
  await page.locator("#schools-query").fill("rg4 5na ");
  await expect(
    page.locator(".school-record details.inspection"),
  ).toHaveJSProperty("open", true);
  await page.screenshot({ path: info.outputPath("stage-thirteen-panel.png") });

  // An independent school is not in Ofsted's state-funded file: say so, not "no inspection".
  await page.locator("#schools-query").fill("rg4 6dx");
  const independent = page.locator(".school-record");
  await independent.locator("summary").click();
  await expect(independent).toContainText(
    "not in Ofsted's state-funded schools file",
  );
  await expect(independent).toContainText("not a judgement");

  // A school whose graded inspection belongs to a predecessor.
  await page.locator("#schools-query").fill("emmbrook junior");
  const predecessor = page.locator(".school-record");
  await predecessor.locator("summary").click();
  await expect(predecessor).toContainText(
    "Earlier graded inspection (previous framework)",
  );
  await expect(predecessor).toContainText(
    "relates to an earlier school record",
  );
});

test("an inspection download failure leaves schools usable and says unavailable", async ({
  page,
}) => {
  await page.route("**/school-inspections.v1.json", (route) => route.abort());
  await page.goto("/");
  await expect(page.locator("#map")).toHaveAttribute("data-ready", "true");
  await page.getByRole("button", { name: "Schools", exact: true }).click();
  await expect(page.locator("#schools-count")).toContainText("of 151 schools");
  await page.locator("#schools-query").fill("rg4 5na");
  await page.locator(".school-record summary").click();
  await expect(page.locator(".school-record")).toContainText(
    "different from no inspection",
  );
});

test("building context lists inspection information for nearby schools", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("#map")).toHaveAttribute("data-ready", "true");
  await page.getByRole("combobox").fill("Town Hall");
  await expect(page.getByRole("option").first()).toBeVisible();
  await page.getByRole("combobox").press("ArrowDown");
  await page.getByRole("combobox").press("Enter");
  await expect(page.locator("#property-heading")).toHaveText(
    "Reading Town Hall",
  );
  const summary = page.locator("#schools-context > summary");
  await summary.scrollIntoViewIfNeeded();
  await summary.click();
  const first = page.locator("#schools-context-body .school-record").first();
  await expect(first).toBeVisible();
  await first.locator("summary").click();
  await expect(first.locator("details.inspection")).toContainText(
    /Ofsted|state-funded schools file/,
  );
});
