import { expect, Page, test } from "@playwright/test";
import { ListAssetsResponse } from "@app/proto/antigravity";
import { TestSetupHelper } from "@app/testing/test-setup_helper";

import { AssetManagerHarnessE2e } from "./testing/asset-manager.harness.e2e";

async function mockFolderedAssets(page: Page): Promise<void> {
  await page.route("**/api/assets/list", async (route) => {
    const response = ListAssetsResponse.create({
      folders: [
        "Custom",
        "Defaults",
        "Defaults/Audio",
        "Defaults/Audio/Countdown",
        "Defaults/Images",
        "Defaults/Images/Flags",
        "Defaults/Images/Flags/Classic",
        "Defaults/Images/Helmets",
      ],
      assets: [
        {
          model: { entityId: "default_flag_green" },
          name: "Green Flag",
          type: "image",
          size: "28 KB",
          url: "/api/assets/download?filename=flag_green.png",
          folder: "Defaults/Images/Flags/Classic",
        },
        {
          model: { entityId: "default_flag_red" },
          name: "Red Flag",
          type: "image",
          size: "28 KB",
          url: "/api/assets/download?filename=flag_red.png",
          folder: "Defaults/Images/Flags/Classic",
        },
        {
          model: { entityId: "default_start_green" },
          name: "Start Lamp Green",
          type: "image",
          size: "28 KB",
          url: "assets/images/start_green.png",
          folder: "Defaults/Images/Helmets",
        },
        {
          model: { entityId: "snd_countdown_1" },
          name: "Countdown 1",
          type: "audio",
          size: "42 KB",
          url: "/api/assets/download?filename=snd1.mp3",
          folder: "Defaults/Audio/Countdown",
        },
        {
          model: { entityId: "custom_root" },
          name: "Root Track Logo",
          type: "image",
          size: "64 KB",
          url: "/api/assets/download?filename=flag_checkered.png",
          folder: "",
        },
      ],
    });
    const buffer = ListAssetsResponse.encode(response).finish();
    await route.fulfill({
      status: 200,
      contentType: "application/octet-stream",
      body: Buffer.from(buffer),
    });
  });
}

async function openAssetManager(
  page: Page,
  locale: "en" | "fr" = "en",
): Promise<AssetManagerHarnessE2e> {
  if (locale !== "en") {
    await TestSetupHelper.setupSettings(page, { language: locale });
  }
  await TestSetupHelper.waitForLocalization(
    page,
    locale,
    page.goto("/asset-manager"),
  );
  await page.locator(".active-db-name").waitFor({ state: "visible" });
  await page.locator(".asset-grid").waitFor({ state: "visible" });
  await page.locator(".loading-overlay").waitFor({ state: "hidden" });

  await page
    .locator(".asset-grid")
    .evaluate((el: any) => {
      el.scrollTop = 0;
      el.scrollLeft = 0;
    })
    .catch(() => null);
  await page
    .locator(".stats-content")
    .evaluate((el: any) => (el.scrollTop = 0))
    .catch(() => null);

  return new AssetManagerHarnessE2e(page.locator("app-asset-manager"));
}

test.describe("Asset Manager Visuals", () => {
  test.beforeEach(async ({ page }) => {
    await TestSetupHelper.setupStandardMocks(page);
    await TestSetupHelper.setupAssetMocks(page);
    await TestSetupHelper.disableAnimations(page);

    // Hide connection overlay to prevent test flakiness
    await page.addStyleTag({
      content: ".connection-lost-overlay { display: none !important; }",
    });
  });

  test("should display asset manager with mocked assets", async ({ page }) => {
    await openAssetManager(page, "en");
    await TestSetupHelper.disableAnimations(page);
    await TestSetupHelper.blurActiveElement(page);

    await expect(page).toHaveScreenshot("asset-manager-list.png");
  });

  test("should display asset manager in French stress locale", async ({
    page,
  }) => {
    await openAssetManager(page, "fr");
    await TestSetupHelper.disableAnimations(page);
    await TestSetupHelper.blurActiveElement(page);

    await expect(page).toHaveScreenshot("asset-manager-fr.png");
  });

  test("should display asset manager in list layout", async ({ page }) => {
    const harness = await openAssetManager(page);
    await harness.setLayoutMode("list");
    await page.locator(".asset-grid.layout-list").waitFor({ state: "visible" });
    await page
      .locator(".asset-grid")
      .evaluate((el: any) => {
        el.scrollTop = 0;
        el.scrollLeft = 0;
      })
      .catch(() => null);

    await TestSetupHelper.blurActiveElement(page);
    await expect(page.locator("#asset-library-panel")).toHaveScreenshot(
      "asset-manager-layout-list.png",
    );
  });

  test("should display asset manager in small thumbnails layout", async ({
    page,
  }) => {
    const harness = await openAssetManager(page);
    await harness.setLayoutMode("small");
    await page
      .locator(".asset-grid.layout-small")
      .waitFor({ state: "visible" });
    await page
      .locator(".asset-grid")
      .evaluate((el: any) => (el.scrollTop = 0))
      .catch(() => null);

    await TestSetupHelper.blurActiveElement(page);
    await expect(page.locator("#asset-library-panel")).toHaveScreenshot(
      "asset-manager-layout-small.png",
    );
  });

  test("should display asset manager in large thumbnails layout", async ({
    page,
  }) => {
    const harness = await openAssetManager(page);
    await harness.setLayoutMode("large");
    await page
      .locator(".asset-grid.layout-large")
      .waitFor({ state: "visible" });
    await page
      .locator(".asset-grid")
      .evaluate((el: any) => (el.scrollTop = 0))
      .catch(() => null);

    await TestSetupHelper.blurActiveElement(page);
    await expect(page.locator("#asset-library-panel")).toHaveScreenshot(
      "asset-manager-layout-large.png",
    );
  });

  test("should filter assets visuals", async ({ page }) => {
    const harness = await openAssetManager(page);
    await harness.setFilterType("image");

    await TestSetupHelper.blurActiveElement(page);
    await expect(page.locator("#asset-library-panel")).toHaveScreenshot(
      "asset-manager-filtered-images.png",
    );
  });

  test("should filter assets by name", async ({ page }) => {
    const harness = await openAssetManager(page);
    await harness.setSearchText("Fuel");

    await TestSetupHelper.blurActiveElement(page);
    await expect(page.locator("#asset-library-panel")).toHaveScreenshot(
      "asset-manager-filtered-name.png",
    );
  });

  test("should show audio set assets visuals", async ({ page }) => {
    const harness = await openAssetManager(page);
    await harness.setFilterType("audio_set");

    await TestSetupHelper.blurActiveElement(page);
    await expect(page.locator("#asset-library-panel")).toHaveScreenshot(
      "asset-manager-filtered-audio-sets.png",
    );
  });

  test("should display folder tree expanded in sidebar", async ({ page }) => {
    await mockFolderedAssets(page);
    await openAssetManager(page);
    await page.locator(".folder-card", { hasText: "Defaults" }).click();
    await page
      .locator(".folder-tree-row", { hasText: "Images" })
      .locator(".tree-chevron-btn")
      .click();
    await page
      .locator(".folder-tree-row", { hasText: "Helmets" })
      .waitFor({ state: "visible" });

    await TestSetupHelper.blurActiveElement(page);
    await expect(page.locator("#asset-folder-tree")).toHaveScreenshot(
      "asset-manager-folder-tree.png",
    );
  });

  test("should display folder cards and breadcrumbs in explorer mode", async ({
    page,
  }) => {
    await mockFolderedAssets(page);
    await openAssetManager(page);
    await page.locator(".folder-card", { hasText: "Defaults" }).click();
    await page.locator("#asset-breadcrumbs").waitFor({ state: "visible" });

    await TestSetupHelper.blurActiveElement(page);
    await expect(page.locator("#asset-library-panel")).toHaveScreenshot(
      "asset-manager-folder-explorer.png",
    );
  });

  test("should display flattened subfolder assets when flatten toggle is active", async ({
    page,
  }) => {
    await mockFolderedAssets(page);
    await openAssetManager(page);
    await page.locator(".folder-card", { hasText: "Defaults" }).click();
    await page.locator("#asset-flatten-toggle").click();
    await page
      .locator(".asset-folder-subtitle")
      .first()
      .waitFor({ state: "visible" });

    await TestSetupHelper.blurActiveElement(page);
    await expect(page.locator("#asset-library-panel")).toHaveScreenshot(
      "asset-manager-folder-flattened.png",
    );
  });

  test("should display create folder modal", async ({ page }) => {
    await mockFolderedAssets(page);
    await openAssetManager(page);
    await page.locator(".folder-card", { hasText: "Defaults" }).click();
    await page.locator("#btn-new-folder").click();
    await page.locator(".folder-modal-card").waitFor({ state: "visible" });

    await TestSetupHelper.blurActiveElement(page);
    await expect(page.locator(".folder-modal-card")).toHaveScreenshot(
      "asset-manager-create-folder-modal.png",
    );
  });

  test("should display move assets modal", async ({ page }) => {
    await mockFolderedAssets(page);
    await openAssetManager(page);
    await page
      .locator(".asset-card:not(.folder-card)", { hasText: "Root Track Logo" })
      .click();
    await page.locator("#btn-move-selected").click();
    await page.locator(".folder-modal-card").waitFor({ state: "visible" });

    await TestSetupHelper.blurActiveElement(page);
    await expect(page.locator(".folder-modal-card")).toHaveScreenshot(
      "asset-manager-move-assets-modal.png",
    );
  });

  test("should collapse database info panel to give folder tree more room", async ({
    page,
  }) => {
    await mockFolderedAssets(page);
    await openAssetManager(page);
    await page
      .locator(".folder-tree-row", { hasText: "Defaults" })
      .locator(".tree-chevron-btn")
      .click();
    await page
      .locator(".folder-tree-row", { hasText: "Images" })
      .locator(".tree-chevron-btn")
      .click();
    await page.locator("#btn-toggle-stats").click();
    await page
      .locator("#asset-stats-panel .stats-content")
      .waitFor({ state: "hidden" });

    await TestSetupHelper.blurActiveElement(page);
    await expect(page.locator("#asset-side-panel")).toHaveScreenshot(
      "asset-manager-stats-collapsed.png",
    );
  });
});
