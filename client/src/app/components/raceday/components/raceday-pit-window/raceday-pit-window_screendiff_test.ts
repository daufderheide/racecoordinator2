import { expect, Page, test } from "@playwright/test";
import { IRaceTime, PitWindowStatus, RaceState } from "@app/proto/antigravity";
import { TestSetupHelper } from "@app/testing/test-setup_helper";

async function openPitWindowWidget(
  page: Page,
  raceTime: IRaceTime,
  lang = "en",
  showCountdown = true,
) {
  await TestSetupHelper.setupSettings(page, {
    language: lang,
    racedayLayout: {
      baseWidth: 1600,
      baseHeight: 900,
      widgets: [
        {
          id: "w-pit-window",
          widgetType: "pit-window",
          x: 60,
          y: 60,
          width: 360,
          height: 64,
          zIndex: 1,
          scaleMode: "auto",
          customSettings: {
            showCountdown,
          },
        },
      ],
    },
  });

  await TestSetupHelper.waitForLocalization(
    page,
    lang,
    page.goto("/default-raceday"),
  );
  await page.locator(".dashboard-wrapper").waitFor({ state: "visible" });

  await TestSetupHelper.sendRaceState(page, RaceState.RACING);
  await TestSetupHelper.sendRaceTime(page, raceTime);

  const widget = page.locator('[data-testid="raceday-pit-window"]');
  await widget.waitFor({ state: "visible", timeout: 10000 });
  await TestSetupHelper.disableAnimations(page);
  await TestSetupHelper.blurActiveElement(page);
  await page.mouse.move(0, 0);
  return widget;
}

test.describe("Raceday Pit Window Widget Visuals", () => {
  test.beforeEach(async ({ page }) => {
    await TestSetupHelper.setupStandardMocks(page);
    await TestSetupHelper.setupRaceWebSocketMocks(page);
    await TestSetupHelper.setupAssetMocks(page);
    await TestSetupHelper.disableAnimations(page);
    await page.setViewportSize({ width: 1600, height: 900 });
  });

  test("should display pit window open state with multi-window index and countdown", async ({
    page,
  }) => {
    const widget = await openPitWindowWidget(page, {
      pitWindowStatus: PitWindowStatus.PIT_WINDOW_OPEN,
      pitWindowRemainingSeconds: 45,
      activePitWindowIndex: 1,
      totalPitWindows: 2,
      pitWindowNotificationRemainingSeconds: 0,
    });

    await expect(widget).toHaveScreenshot("raceday-pit-window-open.png", {
      animations: "disabled",
    });
  });

  test("should display pit window closing soon state with laps remaining", async ({
    page,
  }) => {
    const widget = await openPitWindowWidget(page, {
      pitWindowStatus: PitWindowStatus.PIT_WINDOW_CLOSING_SOON,
      pitWindowRemainingLaps: 2,
      activePitWindowIndex: 2,
      totalPitWindows: 2,
      pitWindowNotificationRemainingSeconds: 3,
    });

    await expect(widget).toHaveScreenshot(
      "raceday-pit-window-closing-soon.png",
      {
        animations: "disabled",
      },
    );
  });

  test("should display pit window pending state with minute countdown", async ({
    page,
  }) => {
    const widget = await openPitWindowWidget(page, {
      pitWindowStatus: PitWindowStatus.PIT_WINDOW_PENDING,
      pitWindowRemainingSeconds: 75,
      activePitWindowIndex: 1,
      totalPitWindows: 2,
      pitWindowNotificationRemainingSeconds: 0,
    });

    await expect(widget).toHaveScreenshot("raceday-pit-window-pending.png", {
      animations: "disabled",
    });
  });

  test("should display pit window closed state", async ({ page }) => {
    const widget = await openPitWindowWidget(page, {
      pitWindowStatus: PitWindowStatus.PIT_WINDOW_CLOSED,
      pitWindowRemainingSeconds: 0,
      activePitWindowIndex: 0,
      totalPitWindows: 2,
      pitWindowNotificationRemainingSeconds: 0,
    });

    await expect(widget).toHaveScreenshot("raceday-pit-window-closed.png", {
      animations: "disabled",
    });
  });

  test("should display pit window widget in French stress locale", async ({
    page,
  }) => {
    const widget = await openPitWindowWidget(
      page,
      {
        pitWindowStatus: PitWindowStatus.PIT_WINDOW_CLOSING_SOON,
        pitWindowRemainingSeconds: 45,
        activePitWindowIndex: 1,
        totalPitWindows: 2,
        pitWindowNotificationRemainingSeconds: 0,
      },
      "fr",
    );

    await expect(widget).toHaveScreenshot("raceday-pit-window-fr.png", {
      animations: "disabled",
    });
  });
});
