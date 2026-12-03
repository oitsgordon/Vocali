import { expect, test, type Page } from "@playwright/test";

async function as(page: Page, persona: "pro" | "guest" | "signed-out" | "lapsed", path: string) {
  const join = path.includes("?") ? "&" : "?";
  await page.goto(`${path}${join}as=${persona}`);
}

test.describe("welcome and access", () => {
  test("welcome screen shows the mascot and test badge", async ({ page }) => {
    await as(page, "signed-out", "/");
    await expect(page.getByRole("button", { name: "Get started" })).toBeVisible();
    await expect(page.locator(".vocali-mascot").first()).toBeVisible();
    await expect(page.getByTestId("test-mode-badge")).toContainText("signed-out");
  });

  test("signed-out users are sent to sign up", async ({ page }) => {
    await as(page, "signed-out", "/home");
    await expect(page).toHaveURL(/\/login\?mode=signup/);
  });

  test("users without a subscription are sent to the paywall", async ({ page }) => {
    await as(page, "lapsed", "/home");
    await expect(page).toHaveURL(/\/paywall/);
  });

  test("subscribers land on home", async ({ page }) => {
    await as(page, "pro", "/home");
    await expect(page.getByText("Today's Challenge")).toBeVisible();
  });
});

test.describe("practice loop", () => {
  test("subscriber completes a full rep with the soft timer", async ({ page }) => {
    await as(page, "pro", "/practice");
    await page.getByRole("button", { name: /Talk About Yourself/ }).click();
    await page.getByRole("button", { name: /Start practice/ }).click();

    // Planning: soft ring shows the mascot, not digits
    await expect(page.getByRole("button", { name: /Start speaking/ })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("No rush, think it through")).toBeVisible();
    await page.getByRole("button", { name: /Start speaking/ }).click();

    // Countdown, then recording
    await expect(page.getByRole("button", { name: "Stop recording answer" })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("Take your time")).toBeVisible();
    await page.waitForTimeout(2_500);
    await page.getByRole("button", { name: "Stop recording answer" }).click();

    // Review and submit
    await page.getByRole("button", { name: /Submit|Get feedback/ }).click();
    await expect(page.getByRole("heading", { name: "Nice rep!" })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/dumplings/)).toBeVisible();
  });

  test("challenge mode brings back countdown numbers", async ({ page }) => {
    await as(page, "pro", "/practice");
    await page.getByRole("switch", { name: /Challenge mode/ }).click();
    await expect(page.getByRole("switch", { name: /Challenge mode/ })).toHaveAttribute("aria-checked", "true");
    await page.getByRole("button", { name: /Think On The Spot/ }).click();
    await page.getByRole("button", { name: /Start practice/ }).click();
    await expect(page.getByText("seconds", { exact: true })).toBeVisible({ timeout: 15_000 });
  });
});

test.describe("guest first rep", () => {
  test("new user goes from welcome to their first prompt", async ({ page }) => {
    await as(page, "signed-out", "/");
    await page.getByRole("button", { name: "Get started" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: /Try quick rep/ }).click();
    await expect(page).toHaveURL(/\/practice\/session/, { timeout: 15_000 });
    await expect(page.getByRole("button", { name: /Start speaking/ })).toBeVisible({ timeout: 15_000 });
  });
});
