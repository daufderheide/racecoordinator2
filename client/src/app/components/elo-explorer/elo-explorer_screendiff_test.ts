import { expect, Page, test } from "@playwright/test";
import { TestSetupHelper } from "@app/testing/test-setup_helper";

import { EloExplorerHelper } from "./testing/elo-explorer_helper";

async function waitForExplorerSettled(page: Page): Promise<void> {
  await page.locator(".explorer-table").waitFor({ state: "visible" });
  await page.locator("app-elo-history-graph svg").waitFor({ state: "visible" });
  await TestSetupHelper.waitForImagesLoaded(page.locator(".dashboard-wrapper"));
  await page.evaluate(() => document.fonts?.ready);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const readSignature = () => {
          const title = document.querySelector(
            ".title-main",
          ) as HTMLElement | null;
          const nav = document.querySelector(
            ".setup-menu-bar",
          ) as HTMLElement | null;
          const table = document.querySelector(
            ".explorer-table",
          ) as HTMLElement | null;
          return `${title?.style.fontSize || ""}|${nav?.classList.contains("compact") ? "1" : "0"}|${title?.getBoundingClientRect().width ?? 0}|${table?.getBoundingClientRect().height ?? 0}`;
        };
        let prev = readSignature();
        let stableFrames = 0;
        const step = () => {
          const cur = readSignature();
          if (cur === prev) {
            stableFrames++;
            if (stableFrames >= 2) {
              resolve();
              return;
            }
          } else {
            prev = cur;
            stableFrames = 0;
          }
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
  );
  await TestSetupHelper.disableAnimations(page);
  await TestSetupHelper.blurActiveElement(page);
  await page.mouse.move(0, 0);
}

async function captureExplorerContentSplit(
  page: Page,
  snapshotName: string,
): Promise<void> {
  await waitForExplorerSettled(page);
  await TestSetupHelper.hideElements(page, ["app-editor-title"]);
  const clip = await TestSetupHelper.getClipForLocators(page, [
    page.locator(".content-split"),
  ]);
  await expect(page).toHaveScreenshot(snapshotName, {
    clip,
    animations: "disabled",
  });
}

test.describe("ELO Explorer Visuals", () => {
  test.beforeEach(async ({ page }) => {
    await TestSetupHelper.setupStandardMocks(page);
    await EloExplorerHelper.setupExplorerMocks(page);
    await TestSetupHelper.disableAnimations(page);
    await page.setViewportSize({ width: 1600, height: 900 });
  });

  test("should render overall ELO explorer leaderboard and over-time graph", async ({
    page,
  }) => {
    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/elo-explorer"),
    );

    await waitForExplorerSettled(page);

    await expect(page).toHaveScreenshot("elo-explorer-overall.png", {
      animations: "disabled",
    });
  });

  test("should render overall ELO explorer in French stress locale", async ({
    page,
  }) => {
    await TestSetupHelper.setupSettings(page, { language: "fr" });
    await TestSetupHelper.waitForLocalization(
      page,
      "fr",
      page.goto("/elo-explorer"),
    );

    await waitForExplorerSettled(page);

    await expect(page).toHaveScreenshot("elo-explorer-overall-fr.png", {
      animations: "disabled",
    });
  });

  test("should clearly mark the demo ranking as demo data", async ({
    page,
  }) => {
    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/elo-explorer?demo=true"),
    );

    await page
      .locator("#elo-explorer-demo-banner")
      .waitFor({ state: "visible" });
    await page.locator(".explorer-table").waitFor({ state: "visible" });

    await captureExplorerContentSplit(page, "elo-explorer-demo-data.png");
  });

  test("should render season ELO explorer scope", async ({ page }) => {
    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/elo-explorer?scope=season&seasonId=s_winter"),
    );

    await page.locator("#explorer-season-select").waitFor({ state: "visible" });
    await page.locator(".explorer-table").waitFor({ state: "visible" });

    await captureExplorerContentSplit(page, "elo-explorer-season.png");
  });

  test("should render driver-by-driver breakdown tab", async ({ page }) => {
    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/elo-explorer?driverId=d1&tab=driver"),
    );

    await page
      .locator("#driver-breakdown-select")
      .waitFor({ state: "visible" });
    await TestSetupHelper.disableAnimations(page);
    await TestSetupHelper.blurActiveElement(page);
    await page.mouse.move(0, 0);

    await expect(page.locator(".preview-panel")).toHaveScreenshot(
      "elo-explorer-driver-breakdown.png",
    );
  });

  test("should render race-by-race ledger tab with expanded matchups", async ({
    page,
  }) => {
    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/elo-explorer?tab=race"),
    );

    await page.locator(".ledger-detail-pane .explorer-table").waitFor({
      state: "visible",
    });
    await page.locator(".expand-inline-btn").first().click();
    await page.locator(".matchup-grid").waitFor({ state: "visible" });
    await TestSetupHelper.disableAnimations(page);
    await TestSetupHelper.blurActiveElement(page);
    await page.mouse.move(0, 0);

    await expect(page.locator(".preview-panel")).toHaveScreenshot(
      "elo-explorer-race-ledger.png",
    );
  });

  test("should render what-if matchup simulator tab", async ({ page }) => {
    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/elo-explorer?tab=simulator"),
    );

    await page.locator(".sim-table").waitFor({ state: "visible" });
    await TestSetupHelper.disableAnimations(page);
    await TestSetupHelper.blurActiveElement(page);
    await page.mouse.move(0, 0);

    await expect(page.locator("#elo-simulator-card")).toHaveScreenshot(
      "elo-explorer-simulator.png",
    );
  });
});
