import { test, expect } from "@playwright/test";

test("search -> pdp -> add to bag -> submit request", async ({ page, request }) => {
  const res = await request.get("/api/products?limit=1");
  const json = await res.json();
  const product = json?.data?.products?.[0] ?? json?.products?.[0];
  if (!product) {
    test.skip(true, "No products available for purchase flow test.");
  }

  const query = String(product.titleEn ?? product.slug ?? "bag").split(" ")[0];

  await page.goto(`/search/results?q=${encodeURIComponent(query)}`);
  await page.getByRole("link", { name: String(product.titleEn) }).first().click();

  await page.getByRole("button", { name: /add to bag/i }).first().click();
  await page.goto("/bag");

  await page.getByPlaceholder("Email").fill("qa@example.com");
  await page.getByPlaceholder("Cardholder name").fill("QA Buyer");
  await page.getByPlaceholder("Billing country").fill("United States");

  await page.getByRole("button", { name: /submit request/i }).click();

  await expect(page.getByText(/Request received/i)).toBeVisible();
});
