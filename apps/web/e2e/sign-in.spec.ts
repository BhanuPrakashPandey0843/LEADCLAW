import { expect, test } from "@playwright/test";

/**
 * Signed-out behaviour only. These tests need no Supabase account: the proxy redirects
 * before any data is read, and the sign-in form validates locally before it contacts
 * the auth service.
 */

test("signed-out visitors are sent to the sign-in page", async ({ page }) => {
  await page.goto("/dashboard/profile");
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page.getByRole("heading", { name: "Sign in to LeadClaw" })).toBeVisible();
});

test("the sign-in email field flags an address that is not an email", async ({ page }) => {
  await page.goto("/sign-in");
  const email = page.getByLabel("Email");
  await email.fill("not-an-email");
  const flagged = await email.evaluate((element) => (element as HTMLInputElement).validity.typeMismatch);
  expect(flagged).toBe(true);
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("an error from the callback is explained in plain words", async ({ page }) => {
  await page.goto("/sign-in?error=link-expired");
  await expect(page.getByText("has expired or was already used")).toBeVisible();
});
