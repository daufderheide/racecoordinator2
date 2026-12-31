import { expect, Page, test } from "@playwright/test";
import { InspectorKitHarnessE2e } from "@app/components/ui-editor/inspector-kit/testing/inspector-kit.harness.e2e";
import { TestSetupHelper } from "@app/testing/test-setup_helper";

async function settleWidget(page: Page) {
  await page.evaluate(() => document.fonts?.ready);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  await TestSetupHelper.blurActiveElement(page);
  await page.mouse.move(0, 0);
}

function buildDebugLayout(customSettings: Record<string, any> = {}) {
  return {
    baseWidth: 1600,
    baseHeight: 900,
    widgets: [
      {
        id: "w-debug",
        widgetType: "debug",
        x: 60,
        y: 60,
        width: 430,
        height: 240,
        zIndex: 100,
        scaleMode: "auto",
        fontSize: 13,
        customSettings: {
          showDriverNames: true,
          showDemoControls: true,
          hideInRealRaces: false,
          headerFontFamily: "",
          headerFontSize: 13,
          headerTextColor: "",
          fontFamily: "",
          fontSize: 13,
          textColor: "",
          backgroundColor: "",
          ...customSettings,
        },
      },
    ],
  };
}

async function openRacedayWithDebug(
  page: Page,
  options: {
    lang?: string;
    isDemoMode: boolean;
    mainPower: boolean;
    lanePower: boolean[];
    customSettings?: Record<string, any>;
    carData?: {
      lane: number;
      location: number;
      canRefuel: boolean;
      isRefueling: boolean;
    };
  },
) {
  const lang = options.lang ?? "en";
  await TestSetupHelper.setupSettings(page, {
    language: lang,
    racedayLayout: buildDebugLayout(options.customSettings),
  });

  await TestSetupHelper.waitForLocalization(
    page,
    lang,
    page.goto("/default-raceday"),
  );
  await page.locator(".dashboard-wrapper").waitFor({ state: "visible" });

  const widget = page.locator("app-raceday-debug");
  await widget
    .locator('[data-testid="debug-lane-row-0"]')
    .waitFor({ state: "visible" });

  await TestSetupHelper.mockRaceData(page, {
    systemState: {
      resourceLockState: "RACE_RUNNING",
      isDemoMode: options.isDemoMode,
    },
    race: {
      isDemoMode: options.isDemoMode,
      race: {
        model: { entityId: "r1" },
        name: "Mock GP",
        track: {
          model: { entityId: "t1" },
          name: "Test Track",
          lanes: [
            {
              objectId: "l1",
              length: 10,
              backgroundColor: "#550000",
              foregroundColor: "#ffffff",
            },
            {
              objectId: "l2",
              length: 10,
              backgroundColor: "#005500",
              foregroundColor: "#ffffff",
            },
          ],
        },
        fuelOptions: {
          enabled: true,
          capacity: 100,
          usageType: 0,
          usageRate: 1.0,
          startLevel: 100,
        },
      },
      currentHeat: {
        heatNumber: 1,
        standings: ["hd1", "hd2"],
        heatDrivers: [
          {
            objectId: "hd1",
            laneIndex: 0,
            driver: {
              objectId: "rp1",
              fuelLevel: 75.5,
              driver: {
                model: { entityId: "d1" },
                name: "Driver 1",
                avatarUrl: "/api/assets/download?filename=img1.png",
              },
            },
          },
          {
            objectId: "hd2",
            laneIndex: 1,
            driver: {
              objectId: "rp2",
              fuelLevel: 42.0,
              driver: {
                model: { entityId: "d2" },
                name: "Driver 2",
                avatarUrl: "/api/assets/download?filename=img1.png",
              },
            },
          },
        ],
      },
      heats: [{ heatNumber: 1 }, { heatNumber: 2 }],
    },
    powerState: {
      mainPower: options.mainPower,
      lanePower: options.lanePower,
    },
  });

  if (options.carData) {
    await TestSetupHelper.mockRaceData(page, {
      carData: options.carData,
    });
  }

  const modeClass = options.isDemoMode ? ".is-demo" : ".is-live";
  await widget
    .locator(`[data-testid="debug-mode-badge"]${modeClass}`)
    .waitFor({ state: "visible" });

  const powerClass = options.mainPower ? ".power-on" : ".power-off";
  await widget
    .locator(`[data-testid="debug-master-power"]${powerClass}`)
    .waitFor({ state: "visible" });

  if (options.carData?.isRefueling) {
    await widget
      .locator(
        `[data-testid="debug-refuel-begin-btn-${options.carData.lane}"].is-refueling`,
      )
      .waitFor({ state: "visible" });
  }

  await settleWidget(page);
  return widget;
}

async function openDebugInLayoutEditor(page: Page) {
  await TestSetupHelper.setupThemeMocks(page);
  await TestSetupHelper.setupCustomUiMocks(page);
  await TestSetupHelper.setupFileSystemMock(page, {});
  await TestSetupHelper.setupSettings(page, {
    columnEditorMinimized: true,
    columnEditorPositionX: 9999,
    columnEditorPositionY: 9999,
    layoutEditorMinimized: true,
    layoutEditorPositionX: 9999,
    layoutEditorPositionY: 9999,
    layoutEditorHelpShown: true,
    uiEditorHelpShown: true,
    racedayLayout: buildDebugLayout(),
  });

  await TestSetupHelper.waitForLocalization(
    page,
    "en",
    page.goto("/layout-editor?edit=true"),
  );
  await page.locator(".layout-editor-content").waitFor({ state: "visible" });
}

test.describe("Raceday Debug Widget Visuals", () => {
  test.beforeEach(async ({ page }) => {
    await TestSetupHelper.setupStandardMocks(page);
    await TestSetupHelper.setupRaceWebSocketMocks(page);
    await TestSetupHelper.setupAssetMocks(page);
    await TestSetupHelper.disableAnimations(page);
    await page.route("**/api/races/demo/manual-mode*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "text/plain",
        body: "OK",
      });
    });
    await page.setViewportSize({ width: 1600, height: 900 });
  });

  test("should display debug widget in demo mode with power states and active refueling", async ({
    page,
  }) => {
    const widget = await openRacedayWithDebug(page, {
      lang: "en",
      isDemoMode: true,
      mainPower: true,
      lanePower: [true, false],
      carData: {
        lane: 1,
        location: 1,
        canRefuel: true,
        isRefueling: true,
      },
    });

    await expect(widget).toHaveScreenshot("raceday-debug-demo-en.png", {
      animations: "disabled",
    });
  });

  test("should display Auto Demo toggle active with lap and refuel buttons enabled", async ({
    page,
  }) => {
    const widget = await openRacedayWithDebug(page, {
      lang: "en",
      isDemoMode: true,
      mainPower: true,
      lanePower: [true, true],
    });

    const autoDemoBtn = widget.locator(
      '[data-testid="debug-auto-demo-toggle"]',
    );
    await autoDemoBtn.click();
    await widget
      .locator('[data-testid="debug-auto-demo-toggle"].is-active')
      .waitFor({ state: "visible" });
    await settleWidget(page);

    await expect(widget).toHaveScreenshot("raceday-debug-auto-demo.png", {
      animations: "disabled",
    });
  });

  test("should display live race mode with master power off and disabled demo controls", async ({
    page,
  }) => {
    const widget = await openRacedayWithDebug(page, {
      lang: "en",
      isDemoMode: false,
      mainPower: false,
      lanePower: [false, false],
    });

    await expect(widget).toHaveScreenshot("raceday-debug-live-mode.png", {
      animations: "disabled",
    });
  });

  test("should display debug widget in French stress locale", async ({
    page,
  }) => {
    const widget = await openRacedayWithDebug(page, {
      lang: "fr",
      isDemoMode: true,
      mainPower: true,
      lanePower: [true, false],
      carData: {
        lane: 1,
        location: 1,
        canRefuel: true,
        isRefueling: true,
      },
    });

    await expect(widget).toHaveScreenshot("raceday-debug-demo-fr.png", {
      animations: "disabled",
    });
  });

  test("should display debug widget preview on layout editor canvas", async ({
    page,
  }) => {
    await openDebugInLayoutEditor(page);

    const widget = page.locator("app-raceday-debug");
    await widget
      .locator('[data-testid="debug-lane-row-3"]')
      .waitFor({ state: "visible" });
    await settleWidget(page);

    await expect(widget).toHaveScreenshot("raceday-debug-editor-preview.png", {
      animations: "disabled",
    });
  });

  test("should display debug widget inspector options", async ({ page }) => {
    await openDebugInLayoutEditor(page);

    await page
      .locator(".raceday-preview-container .widget-wrapper")
      .first()
      .dispatchEvent("pointerdown");

    const inspectorPanel = page.locator(".widget-inspector-panel");
    await inspectorPanel.waitFor({ state: "visible" });

    const kit = new InspectorKitHarnessE2e(page);
    await kit.waitForForm();
    await kit.settle('[data-folder="content"]');
    await settleWidget(page);

    await expect(inspectorPanel).toHaveScreenshot(
      "raceday-debug-inspector.png",
      {
        animations: "disabled",
      },
    );
  });
});
