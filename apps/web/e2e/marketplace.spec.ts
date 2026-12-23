import { expect, test } from "@playwright/test";

test("catalog excludes expired lots and supports Guest Demo login", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Traceable cuts, dairy/i })
  ).toBeVisible();

  // Seeded intentionally expired lot codes must never leak onto the storefront.
  await expect(page.getByText("JMD-MM-EXP")).toHaveCount(0);
  await expect(page.getByText("PCF-VF-EXP")).toHaveCount(0);

  // One-click Guest Demo login for ADMIN unlocks Dashboard nav.
  await page.getByRole("button", { name: "ADMIN", exact: true }).click();
  await expect(page.getByRole("link", { name: "Dashboard" })).toBeVisible();
});