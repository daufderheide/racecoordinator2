import { expect, Page, test } from "@playwright/test";
import { TestSetupHelper } from "@app/testing/test-setup_helper";

import { ProgressModalHarnessE2e } from "./testing/progress-modal.harness.e2e";

test.describe("Progress Modal Visuals", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      delete (window as any).showSaveFilePicker;
    });
    await TestSetupHelper.setupStandardMocks(page);
    await TestSetupHelper.setupRaceWebSocketMocks(page);
    await TestSetupHelper.setupAssetMocks(page);
    await TestSetupHelper.disableAnimations(page);
    await page.setViewportSize({ width: 1600, height: 900 });
  });

  async function openExcelExportProgressModal(page: Page, lang = "en") {
    let releaseExport!: () => void;
    const exportGate = new Promise<void>((resolve) => {
      releaseExport = resolve;
    });

    await page.route("**/api/races/current/export-xls", async (route) => {
      await exportGate;
      await route.fulfill({
        status: 200,
        contentType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        body: Buffer.from("mock-xlsx"),
      });
    });

    if (lang !== "en") {
      await TestSetupHelper.setupSettings(page, { language: lang });
    }

    await TestSetupHelper.waitForLocalization(
      page,
      lang,
      page.goto("/raceday-setup"),
    );
    await page.evaluate(async () => {
      await (window as any).angularRouter.navigateByUrl("/default-raceday");
    });

    await page.locator(".dashboard-wrapper").waitFor({ state: "visible" });

    const fileMenuButton = page.locator("#file-menu-button");
    await fileMenuButton.waitFor({ state: "visible" });
    await fileMenuButton.click();

    const exportMenuItem = page.locator(".top-dropdown .menu-item.has-submenu");
    await exportMenuItem.waitFor({ state: "visible" });
    await exportMenuItem.click();

    const exportXlsItem = page.locator(".submenu .menu-item").nth(1);
    await exportXlsItem.waitFor({ state: "visible" });
    await exportXlsItem.click();

    const modalHost = page.locator("app-raceday-modals app-progress-modal");
    const harness = new ProgressModalHarnessE2e(modalHost);
    await harness.waitForVisible();

    const modalContent = modalHost.locator(".modal-content");
    return { modalContent, releaseExport };
  }

  test("should display Excel export progress modal when triggered", async ({
    page,
  }) => {
    const { modalContent, releaseExport } = await openExcelExportProgressModal(
      page,
      "en",
    );
    try {
      await expect(modalContent).toHaveScreenshot(
        "progress-modal-excel-export.png",
      );
    } finally {
      releaseExport();
    }
  });

  test("should display Excel export progress modal in French stress locale", async ({
    page,
  }) => {
    const { modalContent, releaseExport } = await openExcelExportProgressModal(
      page,
      "fr",
    );
    try {
      await expect(modalContent).toHaveScreenshot(
        "progress-modal-excel-export-fr.png",
      );
    } finally {
      releaseExport();
    }
  });
});
