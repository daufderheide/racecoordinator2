import { expect, test } from "@playwright/test";
import { ListAssetsResponse } from "@app/proto/antigravity";
import { TestSetupHelper } from "@app/testing/test-setup_helper";

import { ItemSelectorHarnessE2e } from "./testing/item-selector.harness.e2e";

test.describe("Item Selector Visuals", () => {
  test.beforeEach(async ({ page }) => {
    // Setup standard mocks
    await TestSetupHelper.setupStandardMocks(page);
    await TestSetupHelper.setupRaceWebSocketMocks(page);
    await TestSetupHelper.setupAssetMocks(page);
  });

  async function enterEditMode(page: any) {
    await page.locator(".page-container").waitFor();
    await page.locator(".loader-overlay").waitFor({ state: "hidden" });
    await page.locator("#edit-track-btn").click();
    await expect(page.locator("#driver-name-input")).toBeEnabled();
    await TestSetupHelper.blurActiveElement(page);
    await TestSetupHelper.disableAnimations(page);
  }

  test("should display item selector", async ({ page }) => {
    // Navigate to Driver Editor with an ID to ensure it loads
    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/driver-editor?id=d1"),
    );
    await page.locator(".page-container").waitFor();

    await enterEditMode(page);

    // Wait for the avatar preview to be visible (clickable)
    const avatarPreview = page.locator("app-image-selector .image-preview");
    await expect(avatarPreview).toBeVisible();

    // Click to open selector
    await avatarPreview.click();

    // Wait for item selector to appear
    const selector = page.locator("app-item-selector");
    const harness = new ItemSelectorHarnessE2e(selector);
    await expect(async () => {
      expect(await harness.isVisible()).toBe(true);
    }).toPass({ timeout: 10000 });

    // Screenshot the selector
    // We target the internal modal to match original behavior, or we can just screenshot the host. The original took a screenshot of `.modal-content`
    await expect(selector.locator(".modal-content")).toHaveScreenshot(
      "item-selector.png",
    );
  });

  test("should display item selector in list layout", async ({ page }) => {
    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/driver-editor?id=d1"),
    );
    await page.locator(".page-container").waitFor();

    await enterEditMode(page);

    const avatarPreview = page.locator("app-image-selector .image-preview");
    await expect(avatarPreview).toBeVisible();
    await avatarPreview.click();

    const selector = page.locator("app-item-selector");
    const harness = new ItemSelectorHarnessE2e(selector);
    await expect(async () => {
      expect(await harness.isVisible()).toBe(true);
    }).toPass({ timeout: 10000 });

    await harness.setLayoutMode("list");
    await selector
      .locator(".item-grid.layout-list")
      .waitFor({ state: "visible" });

    await expect(selector.locator(".modal-content")).toHaveScreenshot(
      "item-selector-layout-list.png",
    );
  });

  test("should display item selector in small thumbnails layout", async ({
    page,
  }) => {
    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/driver-editor?id=d1"),
    );
    await page.locator(".page-container").waitFor();

    await enterEditMode(page);

    const avatarPreview = page.locator("app-image-selector .image-preview");
    await expect(avatarPreview).toBeVisible();
    await avatarPreview.click();

    const selector = page.locator("app-item-selector");
    const harness = new ItemSelectorHarnessE2e(selector);
    await expect(async () => {
      expect(await harness.isVisible()).toBe(true);
    }).toPass({ timeout: 10000 });

    await harness.setLayoutMode("small");
    await selector
      .locator(".item-grid.layout-small")
      .waitFor({ state: "visible" });

    await expect(selector.locator(".modal-content")).toHaveScreenshot(
      "item-selector-layout-small.png",
    );
  });

  test("should display item selector in large thumbnails layout", async ({
    page,
  }) => {
    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/driver-editor?id=d1"),
    );
    await page.locator(".page-container").waitFor();

    await enterEditMode(page);

    const avatarPreview = page.locator("app-image-selector .image-preview");
    await expect(avatarPreview).toBeVisible();
    await avatarPreview.click();

    const selector = page.locator("app-item-selector");
    const harness = new ItemSelectorHarnessE2e(selector);
    await expect(async () => {
      expect(await harness.isVisible()).toBe(true);
    }).toPass({ timeout: 10000 });

    await harness.setLayoutMode("large");
    await selector
      .locator(".item-grid.layout-large")
      .waitFor({ state: "visible" });

    await expect(selector.locator(".modal-content")).toHaveScreenshot(
      "item-selector-layout-large.png",
    );
  });

  test("should display item selector with folder filter", async ({ page }) => {
    await page.route("**/api/assets/list", async (route) => {
      const response = ListAssetsResponse.create({
        folders: [
          "Defaults",
          "Defaults/Images",
          "Defaults/Images/Flags",
          "Defaults/Images/Helmets",
        ],
        assets: [
          {
            model: { entityId: "default_flag_green" },
            name: "Green Flag",
            type: "image",
            size: "28 KB",
            url: "/api/assets/download?filename=flag_green.png",
            folder: "Defaults/Images/Flags",
          },
          {
            model: { entityId: "default_start_green" },
            name: "Start Lamp Green",
            type: "image",
            size: "28 KB",
            url: "assets/images/start_green.png",
            folder: "Defaults/Images/Helmets",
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

    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/driver-editor?id=d1"),
    );
    await page.locator(".page-container").waitFor();

    await enterEditMode(page);

    const avatarPreview = page.locator("app-image-selector .image-preview");
    await avatarPreview.waitFor({ state: "visible" });
    await avatarPreview.click();

    const selector = page.locator("app-item-selector");
    await selector
      .locator("#item-selector-folder-tree")
      .waitFor({ state: "visible" });
    await selector.locator(".folder-card", { hasText: "Defaults" }).click();
    await selector
      .locator("#item-selector-breadcrumbs")
      .waitFor({ state: "visible" });

    await expect(selector.locator(".modal-content")).toHaveScreenshot(
      "item-selector-folder-filter.png",
    );
  });
});
