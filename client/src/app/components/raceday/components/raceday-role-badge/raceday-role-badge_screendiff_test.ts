import { expect, Page, test } from "@playwright/test";
import { InspectorKitHarnessE2e } from "@app/components/ui-editor/inspector-kit/testing/inspector-kit.harness.e2e";
import { TestSetupHelper } from "@app/testing/test-setup_helper";

async function mockAuthRole(page: Page, role: "VIEWER" | "DIRECTOR" | "ADMIN") {
  await page.route("**/api/auth/role", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ role }),
    });
  });
}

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

test.describe("Raceday Role Badge Widget Visuals", () => {
  test.beforeEach(async ({ page }) => {
    await TestSetupHelper.setupStandardMocks(page);
    await TestSetupHelper.setupRaceWebSocketMocks(page);
    await TestSetupHelper.setupAssetMocks(page);
    await TestSetupHelper.disableAnimations(page);
    await page.setViewportSize({ width: 1600, height: 900 });
  });

  test("should display Viewer login badge on raceday canvas for VIEWER", async ({
    page,
  }) => {
    await mockAuthRole(page, "VIEWER");
    await TestSetupHelper.setupSettings(page, {
      racedayLayout: {
        baseWidth: 1600,
        baseHeight: 900,
        widgets: [
          {
            id: "w-role-badge",
            widgetType: "role-badge",
            x: 60,
            y: 60,
            width: 240,
            height: 48,
            zIndex: 100,
            scaleMode: "auto",
            fontSize: 16,
            customSettings: {
              showForAdmin: false,
            },
          },
        ],
      },
    });

    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/default-raceday"),
    );
    await page.locator(".dashboard-wrapper").waitFor();

    const badge = page.locator("app-raceday-role-badge");
    await badge
      .locator('[data-testid="role-badge-login"]')
      .waitFor({ state: "visible" });
    await settleWidget(page);

    await expect(badge).toHaveScreenshot("raceday-role-badge-viewer.png", {
      animations: "disabled",
    });
  });

  test("should display Race Director logout badge on raceday canvas for DIRECTOR", async ({
    page,
  }) => {
    await mockAuthRole(page, "DIRECTOR");
    await TestSetupHelper.setupSettings(page, {
      racedayLayout: {
        baseWidth: 1600,
        baseHeight: 900,
        widgets: [
          {
            id: "w-role-badge",
            widgetType: "role-badge",
            x: 60,
            y: 60,
            width: 260,
            height: 48,
            zIndex: 100,
            scaleMode: "auto",
            fontSize: 16,
            customSettings: {
              showForAdmin: false,
            },
          },
        ],
      },
    });

    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/default-raceday"),
    );
    await page.locator(".dashboard-wrapper").waitFor();

    const badge = page.locator("app-raceday-role-badge");
    await badge
      .locator('[data-testid="role-badge-logout"]')
      .waitFor({ state: "visible" });
    await settleWidget(page);

    await expect(badge).toHaveScreenshot("raceday-role-badge-director.png", {
      animations: "disabled",
    });
  });

  test("should display Admin badge on raceday canvas when showForAdmin is true", async ({
    page,
  }) => {
    await mockAuthRole(page, "ADMIN");
    await TestSetupHelper.setupSettings(page, {
      racedayLayout: {
        baseWidth: 1600,
        baseHeight: 900,
        widgets: [
          {
            id: "w-role-badge",
            widgetType: "role-badge",
            x: 60,
            y: 60,
            width: 220,
            height: 48,
            zIndex: 100,
            scaleMode: "auto",
            fontSize: 16,
            customSettings: {
              showForAdmin: true,
            },
          },
        ],
      },
    });

    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/default-raceday"),
    );
    await page.locator(".dashboard-wrapper").waitFor();

    const badge = page.locator("app-raceday-role-badge");
    await badge
      .locator('[data-testid="role-badge-admin"]')
      .waitFor({ state: "visible" });
    await settleWidget(page);

    await expect(badge).toHaveScreenshot("raceday-role-badge-admin-shown.png", {
      animations: "disabled",
    });
  });

  test("should display Viewer preview on layout editor canvas when role is ADMIN", async ({
    page,
  }) => {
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
      racedayLayout: {
        baseWidth: 1600,
        baseHeight: 900,
        widgets: [
          {
            id: "w-role-badge",
            widgetType: "role-badge",
            x: 120,
            y: 120,
            width: 260,
            height: 90,
            zIndex: 100,
            scaleMode: "auto",
            fontSize: 16,
            customSettings: {
              showForAdmin: false,
            },
          },
        ],
      },
    });

    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/layout-editor?edit=true"),
    );
    await page.locator(".layout-editor-content").waitFor({ state: "visible" });

    const badge = page.locator("app-raceday-role-badge");
    await badge
      .locator('[data-testid="role-badge-login"]')
      .waitFor({ state: "visible" });
    await settleWidget(page);

    await expect(badge).toHaveScreenshot(
      "raceday-role-badge-editor-preview.png",
      {
        animations: "disabled",
      },
    );
  });

  test("should display role-badge inspector with showForAdmin switch", async ({
    page,
  }) => {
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
      racedayLayout: {
        baseWidth: 1600,
        baseHeight: 900,
        widgets: [
          {
            id: "w-role-badge",
            widgetType: "role-badge",
            x: 120,
            y: 120,
            width: 260,
            height: 90,
            zIndex: 100,
            scaleMode: "auto",
            fontSize: 16,
            customSettings: {
              showForAdmin: false,
            },
          },
        ],
      },
    });

    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/layout-editor?edit=true"),
    );
    await page.locator(".layout-editor-content").waitFor({ state: "visible" });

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
      "raceday-role-badge-inspector.png",
      {
        animations: "disabled",
      },
    );
  });
});
