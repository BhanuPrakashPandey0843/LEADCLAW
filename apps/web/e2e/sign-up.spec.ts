import { expect, test } from "@playwright/test";

/**
 * Signed-out behaviour only. No account is needed: the proxy redirects before any data is read,
 * and the sign-up form is checked in the browser before it contacts the auth service.
 */

test("the sign-up page asks only for an email and links back to sign-in", async ({ page }) => {
  await page.goto("/sign-up");
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  await expect(page.getByLabel("Email")).toBeVisible();

  await page.getByRole("link", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("the sign-up email field flags an address that is not an email", async ({ page }) => {
  await page.goto("/sign-up");
  const email = page.getByLabel("Email");
  await email.fill("not-an-email");
  const flagged = await email.evaluate((element) => (element as HTMLInputElement).validity.typeMismatch);
  expect(flagged).toBe(true);
});

test("signed-out visitors to the new pages are sent to sign-in", async ({ page }) => {
  for (const path of ["/dashboard/discover", "/dashboard/leads"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/sign-in$/);
  }
});
