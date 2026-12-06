import { expect, test } from "@playwright/test";

test("design system renders", async ({ page }) => {
  await page.goto("/dev/design-system");
  await expect(page.getByRole("heading", { name: "Design System" })).toBeVisible();
  await expect(page.getByText("DEMO – ไม่มีการเก็บเงินจริง").first()).toBeVisible();
});
