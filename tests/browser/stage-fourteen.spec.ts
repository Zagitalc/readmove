import { test, expect } from "@playwright/test";

test("Census topics follow the selected footprint and retain table totals", async ({
  page,
}, info) => {
  await page.goto("/");
  await expect(page.locator("#map")).toHaveAttribute("data-ready", "true");
  for (const [library, code, total, none] of [
    ["Woodley Library", "E01016616", "672", "129 · 19.2%"],
    ["Tilehurst Library", "E01016433", "642", "169 · 26.3%"],
  ]) {
    await page.locator("#search").fill(library);
    await page.getByRole("option").filter({ hasText: "OSM" }).first().click();
    await expect(page.locator("#property-heading")).toHaveText(library);
    await page.locator("#area-context > summary").click();
    const body = page.locator("#area-context-body");
    await expect(body).toContainText(code);
    const sections = body.locator(".census-topic");
    await expect(sections).toHaveCount(4);
    for (const section of await sections.all()) {
      const summary = section.locator("summary");
      await summary.focus();
      await summary.press("Enter");
      await expect(section.locator("dl")).toBeVisible();
      expect(
        await section.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      ).toBe(true);
    }
    const vehicles = sections.last();
    await expect(vehicles).toContainText(total + " households");
    await expect(vehicles.locator("dd").first()).toHaveText(none);
    if (code === "E01016433") {
      await expect(sections.first()).toContainText("1,479 usual residents");
      await expect(sections.nth(1)).toContainText("644 households");
      await expect(sections.nth(2)).toContainText("643 households");
      await vehicles.scrollIntoViewIfNeeded();
      await page.screenshot({ path: info.outputPath("stage-14.png") });
    }
  }
});
