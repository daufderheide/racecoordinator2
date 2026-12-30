import { expect, Locator, Page, test } from "@playwright/test";
import { TestSetupHelper } from "@app/testing/test-setup_helper";

async function openNewCustomRotationEditor(
  page: Page,
  locale: "en" | "fr" = "en",
): Promise<void> {
  if (locale !== "en") {
    await TestSetupHelper.setupSettings(page, { language: locale });
  }
  await page.route(
    (url) =>
      url.pathname.endsWith("/api/custom-rotations") ||
      url.pathname.includes("/api/custom-rotations"),
    async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([]),
      });
    },
  );
  await TestSetupHelper.waitForLocalization(
    page,
    locale,
    page.goto("/custom-rotation-editor?id=new&isNew=true"),
  );
  await page
    .locator("app-custom-rotation-editor .page-container")
    .waitFor({ state: "visible" });
  await TestSetupHelper.waitForLocalization(page, locale);
  await TestSetupHelper.disableAnimations(page);
}

async function openPopulatedCustomRotationEditor(
  page: Page,
  locale: "en" | "fr" = "en",
  edit = false,
): Promise<void> {
  if (locale !== "en") {
    await TestSetupHelper.setupSettings(page, { language: locale });
  }

  const populatedSet = {
    entity_id: "rotation_populated",
    name: "Speedway Custom Rotation",
    num_lanes: 4,
    custom_rotations: [
      {
        num_drivers: 5,
        heats: [
          { driver_indices: [1, 2, 3, 4] },
          { driver_indices: [5, 1, 2, 3] },
          { driver_indices: [4, 5, 1, 2] },
        ],
      },
      {
        num_drivers: 4,
        heats: [
          { driver_indices: [1, 2, 3, 4] },
          { driver_indices: [2, 3, 4, 1] },
        ],
      },
    ],
  };

  await page.route(
    (url) =>
      url.pathname.endsWith("/api/custom-rotations") ||
      url.pathname.includes("/api/custom-rotations"),
    async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([populatedSet]),
      });
    },
  );

  await TestSetupHelper.waitForLocalization(
    page,
    locale,
    page.goto(
      `/custom-rotation-editor?id=rotation_populated${edit ? "&edit=true" : ""}`,
    ),
  );
  await page
    .locator("app-custom-rotation-editor .page-container")
    .waitFor({ state: "visible" });
  await page
    .locator("app-custom-rotation-editor #rotation-grid")
    .first()
    .waitFor({ state: "visible" });
  await page
    .locator("#rot-0-heat-0-lane-0:not(.empty)")
    .waitFor({ state: "visible" });
  await TestSetupHelper.waitForLocalization(page, locale);
  await TestSetupHelper.disableAnimations(page);
}

async function addRotationWithSpeedway(
  page: Page,
  numDrivers: string,
  extraHeats = 1,
): Promise<void> {
  const trackSelect = page.locator(
    "app-custom-rotation-editor #custom-rotation-track-select",
  );
  await trackSelect.locator(".custom-select-trigger").click();
  await trackSelect
    .locator('.custom-select-option:has-text("Speedway")')
    .click();

  await page.locator("#add-rotation-footer-btn").click();
  await page
    .locator("app-custom-rotation-editor #rotation-grid")
    .first()
    .waitFor({ state: "visible" });

  const driversInput = page.locator("#rotation-drivers-input-0");
  await driversInput.fill(numDrivers);
  await driversInput.press("Tab");

  for (let i = 0; i < extraHeats; i++) {
    await page
      .locator("app-custom-rotation-editor .add-heat-card-btn")
      .first()
      .click();
  }
}

async function captureClippedEditorSection(
  page: Page,
  hideSelectors: string[],
  clipLocators: Locator[],
  snapshotName: string,
): Promise<void> {
  await TestSetupHelper.disableAnimations(page);
  await TestSetupHelper.blurActiveElement(page);
  await page.mouse.move(0, 0);
  await TestSetupHelper.hideElements(page, hideSelectors);
  const clip = await TestSetupHelper.getClipForLocators(page, clipLocators);
  await expect(page).toHaveScreenshot(snapshotName, {
    clip,
    animations: "disabled",
  });
}

test.describe("Custom Rotation Editor Visuals", () => {
  test.beforeEach(async ({ page }) => {
    await TestSetupHelper.setupStandardMocks(page);
    await TestSetupHelper.setupAssetMocks(page);
    await TestSetupHelper.disableAnimations(page);
    await page.addStyleTag({
      content: ".connection-lost-overlay { display: none !important; }",
    });
  });

  test("should display populated custom rotation editor", async ({ page }) => {
    await openPopulatedCustomRotationEditor(page, "en");
    await TestSetupHelper.blurActiveElement(page);
    await expect(page).toHaveScreenshot("custom-rotation-editor-initial.png");
  });

  test("should display populated custom rotation editor in French stress locale", async ({
    page,
  }) => {
    await openPopulatedCustomRotationEditor(page, "fr");
    await TestSetupHelper.blurActiveElement(page);
    await expect(page).toHaveScreenshot("custom-rotation-editor-fr.png");
  });

  test("should display empty state when creating a new custom rotation set", async ({
    page,
  }) => {
    await openNewCustomRotationEditor(page, "en");
    await TestSetupHelper.blurActiveElement(page);
    await expect(page.locator(".rotation-sections-wrapper")).toHaveScreenshot(
      "custom-rotation-editor-new.png",
    );
  });

  test("should display open track pulldown on top of outline nav", async ({
    page,
  }) => {
    await openPopulatedCustomRotationEditor(page, "en", true);
    await page.locator("#rotation-grid").waitFor({ state: "visible" });

    const trackSelect = page.locator(
      "app-custom-rotation-editor #custom-rotation-track-select",
    );
    await trackSelect.locator(".custom-select-trigger").click();
    const dropdown = trackSelect.locator(".custom-select-dropdown");
    await dropdown.waitFor({ state: "visible" });

    await captureClippedEditorSection(
      page,
      ["app-editor-title"],
      [page.locator("#rotation-setup-section"), dropdown],
      "custom-rotation-track-dropdown-open.png",
    );
  });

  test("should add rotation and heats with groups", async ({ page }) => {
    await openNewCustomRotationEditor(page);
    await addRotationWithSpeedway(page, "4", 1);

    const firstGroupSelect = page
      .locator("app-custom-rotation-editor .heat-card")
      .first()
      .locator(".heat-group-input");
    await firstGroupSelect.fill("2");
    await firstGroupSelect.press("Tab");

    const lastGroupSelect = page
      .locator("app-custom-rotation-editor .heat-card")
      .last()
      .locator(".heat-group-input");
    await lastGroupSelect.fill("3");
    await lastGroupSelect.press("Tab");

    for (let i = 0; i < 4; i++) {
      await page.locator(`#rot-0-heat-0-lane-${i}`).click();
      await page.locator(`[data-testid='picker-driver-${i + 1}']`).click();
      await page.locator(`#rot-0-heat-1-lane-${i}`).click();
      await page.locator(`[data-testid='picker-driver-${4 - i}']`).click();
    }

    await TestSetupHelper.blurActiveElement(page);
    await expect(page.locator("#rotation-card-0")).toHaveScreenshot(
      "custom-rotation-heats-groups.png",
    );
  });

  test("should display step up pool, steps, and boundaries", async ({
    page,
  }) => {
    await openNewCustomRotationEditor(page);
    await addRotationWithSpeedway(page, "6", 1);

    await page
      .locator("app-custom-rotation-editor .boundary-badge")
      .first()
      .click();

    for (let i = 0; i < 4; i++) {
      await page.locator(`#rot-0-heat-0-lane-${i}`).click();
      await page.locator(`[data-testid='picker-driver-${i + 1}']`).click();
    }

    await page.locator("#rot-0-heat-1-lane-0").click();
    await page.locator("[data-testid='picker-driver-5']").click();
    await page.locator("#rot-0-heat-1-lane-1").click();
    await page.locator("[data-testid='picker-driver-6']").click();
    await page.locator("#rot-0-heat-1-lane-2").click();
    await page.locator("[data-testid='picker-step-up-1']").click();
    await page.locator("#rot-0-heat-1-lane-3").click();
    await page.locator("[data-testid='picker-step-up-2']").click();

    await TestSetupHelper.blurActiveElement(page);
    await expect(page.locator("#rotation-card-0")).toHaveScreenshot(
      "custom-rotation-step-up.png",
    );
  });

  test("should display groups, step up pool, and step boundaries", async ({
    page,
  }) => {
    await openNewCustomRotationEditor(page);
    await addRotationWithSpeedway(page, "4", 2);

    const boundaryBtns = page.locator(
      "app-custom-rotation-editor .boundary-badge",
    );
    await boundaryBtns.nth(0).click();

    const secondGroupSelect = page
      .locator("app-custom-rotation-editor .heat-card")
      .nth(1)
      .locator(".heat-group-input");
    await secondGroupSelect.fill("2");
    await secondGroupSelect.press("Tab");
    await boundaryBtns.nth(0).click();

    await page.locator("#rot-0-heat-2-lane-0").click();
    await page.locator("[data-testid='picker-driver-1']").click();
    await page.locator("#rot-0-heat-2-lane-1").click();
    await page.locator("[data-testid='picker-driver-2']").click();
    await page.locator("#rot-0-heat-2-lane-2").click();
    await page.locator("[data-testid='picker-step-up-1']").click();
    await page.locator("#rot-0-heat-2-lane-3").click();
    await page.locator("[data-testid='picker-step-up-2']").click();

    await TestSetupHelper.blurActiveElement(page);
    await expect(page.locator("#rotation-card-0")).toHaveScreenshot(
      "custom-rotation-group-step-up.png",
    );
  });

  test("should zoom heats list when zoomed in", async ({ page }) => {
    await openNewCustomRotationEditor(page);
    await addRotationWithSpeedway(page, "4", 1);

    const zoomIn = page.locator(
      "app-custom-rotation-editor .zoom-icon:has-text('zoom_in')",
    );
    await zoomIn.click();
    await zoomIn.click();

    await TestSetupHelper.blurActiveElement(page);
    await expect(page.locator("#rotation-card-0")).toHaveScreenshot(
      "custom-rotation-zoomed-in.png",
    );
  });

  test("should show highlighted drivers across heats and driver pools", async ({
    page,
  }) => {
    const populatedSet = {
      entity_id: "rotation_highlighted",
      name: "Speedway Custom Rotation",
      num_lanes: 4,
      custom_rotations: [
        {
          num_drivers: 6,
          heats: [
            { driver_indices: [1, 2, 3, 4] },
            { driver_indices: [3, 1, 4, 2] },
            { driver_indices: [3, 4, 5, 6] },
          ],
        },
      ],
    };

    await page.route(
      (url) =>
        url.pathname.endsWith("/api/custom-rotations") ||
        url.pathname.includes("/api/custom-rotations"),
      async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify([populatedSet]),
        });
      },
    );

    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/custom-rotation-editor?id=rotation_highlighted"),
    );

    await page
      .locator("app-custom-rotation-editor .page-container")
      .waitFor({ state: "visible" });
    await page
      .locator("app-custom-rotation-editor #rotation-grid")
      .first()
      .waitFor({ state: "visible" });
    await page
      .locator("app-custom-rotation-editor .heat-card")
      .nth(2)
      .waitFor({ state: "visible" });
    await page
      .locator("#rot-0-heat-0-lane-0:not(.empty)")
      .waitFor({ state: "visible" });

    await page.locator("[data-testid='cell-driver-0-0']").click();
    await page.locator("[data-testid='cell-driver-0-1']").click();

    await page
      .locator("#rot-0-heat-0-lane-0.hl")
      .waitFor({ state: "visible", timeout: 5000 });
    await page
      .locator("#rot-0-heat-0-lane-1.hl")
      .waitFor({ state: "visible", timeout: 5000 });

    await captureClippedEditorSection(
      page,
      ["app-editor-title"],
      [page.locator(".content-split")],
      "custom-rotation-highlighted-drivers.png",
    );
  });

  test("should display anchored lane driver picker popover without swap in heat", async ({
    page,
  }) => {
    await openPopulatedCustomRotationEditor(page, "en", true);

    await page.locator("[data-testid='cell-picker-btn-0-0']").click();
    const popover = page.locator("[data-testid='cell-picker-popover']");
    await popover.waitFor({ state: "visible" });

    await captureClippedEditorSection(
      page,
      ["app-editor-title", "#custom-rotation-config-panel"],
      [page.locator("[data-testid='heat-row-0']"), popover],
      "custom-rotation-cell-picker.png",
    );
  });

  test("should display duplicate driver count error badge and alert", async ({
    page,
  }) => {
    await openPopulatedCustomRotationEditor(page, "en", true);

    const driversInput = page.locator("#rotation-drivers-input-0");
    await driversInput.fill("5");
    await driversInput.press("Tab");

    await page
      .locator("[data-testid='rotation-error-badge']")
      .first()
      .waitFor({ state: "visible" });
    const duplicateError = page.locator(
      "[data-testid='duplicate-drivers-error-0']",
    );
    await duplicateError.waitFor({ state: "visible" });
    await duplicateError.scrollIntoViewIfNeeded();

    await captureClippedEditorSection(
      page,
      [
        "app-editor-title",
        "#custom-rotation-config-panel",
        "#rotation-setup-section",
      ],
      [
        page.locator("#rotation-card-0-header"),
        page.locator("#rotation-general-0"),
        duplicateError,
      ],
      "custom-rotation-duplicate-drivers-error.png",
    );
  });

  test("should display built-in fill rotation selector dropdown open in General", async ({
    page,
  }) => {
    await openPopulatedCustomRotationEditor(page, "en", true);

    const fillSelect = page.locator(
      "app-custom-rotation-editor #fill-rotation-select",
    );
    await fillSelect.scrollIntoViewIfNeeded();
    await fillSelect.locator(".custom-select-trigger").click();
    const dropdown = fillSelect.locator(".custom-select-dropdown");
    await dropdown.waitFor({ state: "visible" });

    await captureClippedEditorSection(
      page,
      [
        "app-editor-title",
        "#custom-rotation-config-panel",
        "#rotation-setup-section",
      ],
      [page.locator("#rotation-general-0"), dropdown],
      "custom-rotation-fill-dropdown-open.png",
    );
  });
});
