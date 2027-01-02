import { expect, test } from "@playwright/test";
import { TestSetupHelper } from "@app/testing/test-setup_helper";

test.describe("Layout Editor Visuals", () => {
  test.use({ viewport: { width: 1600, height: 900 } });

  test.beforeEach(async ({ page }) => {
    await TestSetupHelper.setupStandardMocks(page);
    await TestSetupHelper.setupRaceWebSocketMocks(page);
    await TestSetupHelper.setupAssetMocks(page);
    await TestSetupHelper.setupThemeMocks(page);
    await TestSetupHelper.setupCustomUiMocks(page);

    await TestSetupHelper.setupSettings(page, {
      layoutEditorHelpShown: true,
      uiEditorHelpShown: true,
    });

    await page.addInitScript(() => {
      localStorage.removeItem("layout_editor_zoom");
    });

    await TestSetupHelper.setupFileSystemMock(page, {});
    await TestSetupHelper.disableAnimations(page);
  });

  test("should display default race layout in view mode", async ({ page }) => {
    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/layout-editor"),
    );
    const container = page.locator(".layout-editor-content");
    await container.waitFor({ state: "visible" });

    const preview = page.locator(".raceday-preview-container");
    await preview.waitFor({ state: "visible" });

    await TestSetupHelper.waitForImagesLoaded(container);
    await page.evaluate(() => (document.activeElement as HTMLElement)?.blur());
    await page.evaluate(() => new Promise(requestAnimationFrame));
    await page.mouse.move(0, 0);

    await expect(page).toHaveScreenshot("layout-editor-default-view.png", {
      animations: "disabled",
    });
  });

  test("should display layout editor in edit mode with toolbox", async ({
    page,
  }) => {
    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/layout-editor"),
    );
    const container = page.locator(".layout-editor-content");
    await container.waitFor({ state: "visible" });

    const editBtn = page.locator("#edit-track-btn");
    await editBtn.waitFor({ state: "visible" });
    await editBtn.click();

    const toolbox = page.locator(".layout-customizer-toolbox");
    await toolbox.waitFor({ state: "visible" });

    await TestSetupHelper.waitForImagesLoaded(container);
    await page.evaluate(() => (document.activeElement as HTMLElement)?.blur());
    await page.evaluate(() => new Promise(requestAnimationFrame));
    await page.mouse.move(0, 0);

    await expect(page).toHaveScreenshot("layout-editor-edit-mode.png", {
      animations: "disabled",
    });
  });

  test("should display layout editor in French stress locale", async ({
    page,
  }) => {
    await TestSetupHelper.setupSettings(page, {
      language: "fr",
      layoutEditorHelpShown: true,
      uiEditorHelpShown: true,
    });
    await TestSetupHelper.waitForLocalization(
      page,
      "fr",
      page.goto("/layout-editor"),
    );
    const container = page.locator(".layout-editor-content");
    await container.waitFor({ state: "visible" });

    const editBtn = page.locator("#edit-track-btn");
    await editBtn.waitFor({ state: "visible" });
    await editBtn.click();

    await page
      .locator(".layout-customizer-toolbox")
      .waitFor({ state: "visible" });
    await TestSetupHelper.waitForImagesLoaded(container);
    await TestSetupHelper.blurActiveElement(page);
    await page.evaluate(() => new Promise(requestAnimationFrame));
    await page.mouse.move(0, 0);

    await expect(page).toHaveScreenshot("layout-editor-fr.png", {
      animations: "disabled",
    });
  });

  test("should display practice layout in view mode", async ({ page }) => {
    await page.addInitScript(() => {
      const OrigDate = window.Date;
      const fixedMs = new OrigDate(2026, 11, 26, 14, 5, 9, 250).getTime();
      function FixedDate(this: Date, ...args: unknown[]) {
        if (!(this instanceof FixedDate)) {
          return new OrigDate(fixedMs).toString();
        }
        return args.length === 0
          ? new OrigDate(fixedMs)
          : Reflect.construct(OrigDate, args);
      }
      FixedDate.prototype = OrigDate.prototype;
      FixedDate.now = () => fixedMs;
      FixedDate.parse = OrigDate.parse;
      FixedDate.UTC = OrigDate.UTC;
      window.Date = FixedDate as unknown as DateConstructor;
    });

    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/layout-editor?id=practice_ui_layout_rc2"),
    );
    const container = page.locator(".layout-editor-content");
    await container.waitFor({ state: "visible" });

    const preview = page.locator(".raceday-preview-container");
    await preview.waitFor({ state: "visible" });

    await TestSetupHelper.waitForImagesLoaded(container);
    await page.evaluate(() => (document.activeElement as HTMLElement)?.blur());
    await page.evaluate(() => new Promise(requestAnimationFrame));
    await page.mouse.move(0, 0);

    await expect(container).toHaveScreenshot(
      "layout-editor-practice-layout.png",
      { animations: "disabled" },
    );
  });

  test("should display driver station layout in view mode", async ({
    page,
  }) => {
    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/layout-editor?id=driver_station_ui_layout_rc2"),
    );
    const container = page.locator(".layout-editor-content");
    await container.waitFor({ state: "visible" });

    const preview = page.locator(".raceday-preview-container");
    await preview.waitFor({ state: "visible" });

    await TestSetupHelper.waitForImagesLoaded(container);
    await page.evaluate(() => (document.activeElement as HTMLElement)?.blur());
    await page.evaluate(() => new Promise(requestAnimationFrame));
    await page.mouse.move(0, 0);

    await expect(container).toHaveScreenshot(
      "layout-editor-driver-station-layout.png",
      { animations: "disabled" },
    );
  });

  test("should display widget inspector when widget is selected in edit mode", async ({
    page,
  }) => {
    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/layout-editor"),
    );
    const container = page.locator(".layout-editor-content");
    await container.waitFor({ state: "visible" });

    const editBtn = page.locator("#edit-track-btn");
    await editBtn.waitFor({ state: "visible" });
    await editBtn.click();

    const widget = page
      .locator(".raceday-preview-container .widget-wrapper")
      .first();
    await widget.waitFor({ state: "visible" });
    await widget.dispatchEvent("pointerdown");

    const inspector = page.locator(".widget-inspector-panel");
    await inspector.waitFor({ state: "visible" });

    await TestSetupHelper.waitForImagesLoaded(container);
    await page.evaluate(() => document.fonts?.ready);
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const readSignature = () => {
            const preview = document.querySelector(
              ".raceday-preview-container",
            ) as HTMLElement | null;
            const scalable = document.querySelector(
              ".scalable-content",
            ) as HTMLElement | null;
            const panel = document.querySelector(
              ".widget-inspector-panel",
            ) as HTMLElement | null;
            const pRect = preview?.getBoundingClientRect();
            const iRect = panel?.getBoundingClientRect();
            return `${pRect?.width ?? 0}x${pRect?.height ?? 0}|${scalable?.style.transform || ""}|${iRect?.width ?? 0}x${iRect?.height ?? 0}`;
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

    await expect(container).toHaveScreenshot(
      "layout-editor-widget-inspector.png",
      { animations: "disabled" },
    );
  });

  test("should display Record options for a bound Label", async ({ page }) => {
    const layout = {
      entity_id: "record-label-layout",
      name: "Record Label Preview",
      is_default: false,
      layoutJson: JSON.stringify({
        baseWidth: 1600,
        baseHeight: 900,
        widgets: [
          {
            id: "record-value",
            widgetType: "label",
            x: 180,
            y: 180,
            width: 200,
            height: 60,
            customSettings: {
              recordField: "heatBestTime",
              recordDecimals: 2,
              emptyValueMode: "text",
              emptyValueText: "Awaiting lap",
            },
          },
        ],
      }),
    };
    await TestSetupHelper.setupCustomUiMocks(page, [layout]);
    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/layout-editor?id=record-label-layout"),
    );
    await page.locator("#edit-track-btn").click();
    await page
      .locator(".raceday-preview-container .widget-wrapper")
      .first()
      .dispatchEvent("pointerdown");
    const inspector = page.locator(
      ".widget-inspector-panel [data-folder='content']",
    );
    await inspector.locator("[data-field='emptyValueText'] input").waitFor();
    await TestSetupHelper.blurActiveElement(page);
    await page.mouse.move(0, 0);
    await expect(inspector).toHaveScreenshot(
      "layout-editor-record-label-inspector.png",
    );
  });

  test("should display widget library in dark mode", async ({ page }) => {
    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/layout-editor"),
    );
    const container = page.locator(".layout-editor-content");
    await container.waitFor({ state: "visible" });

    const editBtn = page.locator("#edit-track-btn");
    await editBtn.waitFor({ state: "visible" });
    await editBtn.click();

    const toolbox = page.locator(".layout-customizer-toolbox");
    await toolbox.waitFor({ state: "visible" });

    await toolbox.locator("#toolbox-theme-toggle").click();
    await toolbox.locator(".toolbox-subgroup-header").first().click();

    await TestSetupHelper.waitForImagesLoaded(container);
    await page.evaluate(() => (document.activeElement as HTMLElement)?.blur());
    await page.evaluate(() => new Promise(requestAnimationFrame));
    await page.mouse.move(0, 0);

    await expect(toolbox).toHaveScreenshot(
      "layout-editor-toolbox-dark-theme.png",
      {
        animations: "disabled",
      },
    );
  });

  test("should display widget library and widget configuration in dark mode", async ({
    page,
  }) => {
    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/layout-editor"),
    );
    const container = page.locator(".layout-editor-content");
    await container.waitFor({ state: "visible" });

    const editBtn = page.locator("#edit-track-btn");
    await editBtn.waitFor({ state: "visible" });
    await editBtn.click();

    const toolbox = page.locator(".layout-customizer-toolbox");
    await toolbox.waitFor({ state: "visible" });
    await toolbox.locator("#toolbox-theme-toggle").click();

    const widget = page
      .locator(".raceday-preview-container .widget-wrapper")
      .first();
    await widget.waitFor({ state: "visible" });
    await widget.dispatchEvent("pointerdown");

    const inspector = page.locator(".widget-inspector-panel");
    await inspector.waitFor({ state: "visible" });
    await inspector.locator("#kit-theme-toggle").click();

    await TestSetupHelper.waitForImagesLoaded(container);
    await page.evaluate(() => (document.activeElement as HTMLElement)?.blur());
    await page.evaluate(() => new Promise(requestAnimationFrame));
    await page.mouse.move(0, 0);

    await expect(container).toHaveScreenshot("layout-editor-dark-panels.png", {
      animations: "disabled",
    });
  });

  test("should display image selection modal above editor title and controls bar", async ({
    page,
  }) => {
    const layout = {
      entity_id: "image-modal-layout",
      name: "Image Modal Preview",
      is_default: false,
      layoutJson: JSON.stringify({
        baseWidth: 1600,
        baseHeight: 900,
        widgets: [
          {
            id: "w-image-modal",
            widgetType: "image",
            x: 160,
            y: 120,
            width: 320,
            height: 220,
            customSettings: {
              imageUrl: "",
            },
          },
        ],
      }),
    };
    await TestSetupHelper.setupCustomUiMocks(page, [layout]);
    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/layout-editor?id=image-modal-layout"),
    );
    await page.locator("#edit-track-btn").click();
    await page
      .locator(".raceday-preview-container .widget-wrapper")
      .first()
      .dispatchEvent("pointerdown");

    const imagePreview = page.locator(
      ".widget-inspector-panel app-image-selector .image-preview",
    );
    await imagePreview.waitFor({ state: "visible" });
    await imagePreview.click();

    const modalContent = page.locator("app-item-selector .modal-content");
    await modalContent.waitFor({ state: "visible" });
    await TestSetupHelper.waitForImagesLoaded(
      page.locator("app-item-selector"),
    );
    await TestSetupHelper.blurActiveElement(page);
    await page.evaluate(() => new Promise(requestAnimationFrame));
    await page.mouse.move(0, 0);

    const clip = await TestSetupHelper.getClipForLocators(page, [
      page.locator("app-editor-title"),
      page.locator(".layout-controls-bar"),
      modalContent,
    ]);

    await expect(page).toHaveScreenshot(
      "layout-editor-image-selector-modal.png",
      {
        clip,
        animations: "disabled",
      },
    );
  });
});
