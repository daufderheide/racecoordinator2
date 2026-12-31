import { expect, Page, test } from "@playwright/test";
import { TestSetupHelper } from "@app/testing/test-setup_helper";

import {
  enterRaceEditorEditMode,
  settleRaceEditor,
  setupRaceEditorMocks,
} from "../testing/race-editor-visual.helper";

async function openPitOptionsSection(page: Page, lang = "en") {
  if (lang !== "en") {
    await TestSetupHelper.setupSettings(page, { language: lang });
  }
  await page.setViewportSize({ width: 1280, height: 1600 });
  await TestSetupHelper.waitForLocalization(
    page,
    lang,
    page.goto("/race-editor?id=r1&driverCount=4"),
  );
  await enterRaceEditorEditMode(page);

  const section = page.locator("#pit-options-section");
  await section.scrollIntoViewIfNeeded();
  const chevron = section.locator(".expander-icon, .card-chevron").first();
  if (
    await chevron.evaluate((node: HTMLElement) =>
      node.classList.contains("collapsed"),
    )
  ) {
    await section.locator(".section-header").first().click();
  }
  await section
    .locator('[data-testid="pit-scope-select"]')
    .waitFor({ state: "visible", timeout: 10000 });
  await section.scrollIntoViewIfNeeded();
  return section;
}

async function enablePitWindowsAndCps(section: ReturnType<Page["locator"]>) {
  await section.locator("#pit-window-enabled-input").click();
  await section
    .locator('[data-testid="pit-add-window-btn"]')
    .waitFor({ state: "visible", timeout: 5000 });
  await section.locator('[data-testid="pit-add-window-btn"]').click();
  await section
    .locator('[data-testid="pit-window-open-1"]')
    .waitFor({ state: "visible", timeout: 5000 });
  await section.locator("#pit-enforce-window-refuel-input").click();
  await section.locator("#pit-cps-enabled-input").click();
  await section
    .locator('[data-testid="pit-cps-required-stops-input"]')
    .waitFor({ state: "visible", timeout: 5000 });
}

test.describe("Race Editor Pit Options Visuals", () => {
  test.beforeEach(async ({ page }) => {
    await setupRaceEditorMocks(page);
  });

  test("should display pit options section with preview badge and default options", async ({
    page,
  }) => {
    const section = await openPitOptionsSection(page, "en");
    await settleRaceEditor(page);

    await expect(section).toHaveScreenshot("race-editor-pit-options-off.png", {
      animations: "disabled",
    });
  });

  test("should display pit windows, outside-window penalty, and CPS options when enabled", async ({
    page,
  }) => {
    const section = await openPitOptionsSection(page, "en");
    await enablePitWindowsAndCps(section);
    await section.locator(".section-header").first().scrollIntoViewIfNeeded();
    await settleRaceEditor(page);

    await expect(section).toHaveScreenshot(
      "race-editor-pit-options-enabled.png",
      {
        animations: "disabled",
      },
    );
  });

  test("should display pit options enabled in French stress locale", async ({
    page,
  }) => {
    const section = await openPitOptionsSection(page, "fr");
    await enablePitWindowsAndCps(section);
    await section.locator(".section-header").first().scrollIntoViewIfNeeded();
    await settleRaceEditor(page);

    await expect(section).toHaveScreenshot("race-editor-pit-options-fr.png", {
      animations: "disabled",
    });
  });
});
