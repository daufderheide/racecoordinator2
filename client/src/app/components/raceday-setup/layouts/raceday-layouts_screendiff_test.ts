import { expect, Page, test } from "@playwright/test";
import { TestSetupHelper } from "@app/testing/test-setup_helper";

/** Opens Race Day Setup (the Steps page), with Alice and Bob racing. */
async function openSteps(page: Page, viewport = { width: 1600, height: 900 }) {
  await page.setViewportSize(viewport);
  await TestSetupHelper.setupStandardMocks(page);
  await TestSetupHelper.setupEloRankingMocks(page);
  await TestSetupHelper.setupLocalStorage(page, {
    recentRaceIds: ["r1", "r2"],
    selectedDriverIds: ["d1", "d2"],
    racedaySetupWalkthroughSeen: true,
    language: "en",
  });
  await TestSetupHelper.waitForLocalization(page, "en", page.goto("/"));
  await page
    .locator("app-raceday-steps-layout")
    .waitFor({ state: "visible", timeout: 15000 });
  await expect(page.getByText("The Rocket").first()).toBeVisible();
  await expect(
    page.locator("#rdl-racing-list .rdl-first").first(),
  ).toBeVisible();
  await page.mouse.move(0, 0);
  await TestSetupHelper.disableAnimations(page);
}

test.describe("Race Day Setup page", () => {
  test.use({ locale: "en" });

  test("shows the Steps page", async ({ page }) => {
    await openSteps(page);
    await expect(page).toHaveScreenshot("raceday-layout-steps.png", {
      animations: "disabled",
    });
  });

  test("fits the Steps page on a small screen", async ({ page }) => {
    await openSteps(page, { width: 1366, height: 768 });
    await expect(page).toHaveScreenshot("raceday-layout-steps-small.png", {
      animations: "disabled",
    });
  });

  test("highlights an available driver tile and covers its avatar with the edit button on hover", async ({
    page,
  }) => {
    await openSteps(page);
    await page.locator("#rdl-driver-pool .rdl-drv").first().hover();
    await expect(page.locator("#rdl-driver-pool")).toHaveScreenshot(
      "available-driver-hover.png",
      {
        animations: "disabled",
      },
    );
  });

  test("highlights a racing lane on hover", async ({ page }) => {
    await openSteps(page);
    await page.locator("#rdl-racing-list .rdl-lane").first().hover();
    await expect(page.locator(".rdl-lanes-fit")).toHaveScreenshot(
      "racing-lane-hover.png",
      {
        animations: "disabled",
      },
    );
  });

  test("fits the keyboard focus highlight inside the racing list without clipping", async ({
    page,
  }) => {
    await openSteps(page);
    await page.locator("#rdl-step-drivers .rdl-tool").last().focus();
    await page.keyboard.press("Tab");
    await expect(page.locator('[data-rdl-lane="0"]')).toBeFocused();
    await expect(page.locator(".rdl-lanes-fit")).toHaveScreenshot(
      "racing-lane-keyboard-focus.png",
      {
        animations: "disabled",
      },
    );
  });
});
