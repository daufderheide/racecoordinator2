import { expect, test } from "@playwright/test";
import { ListAssetsResponse } from "@app/proto/antigravity";
import { TestSetupHelper } from "@app/testing/test-setup_helper";

import { AudioSelectorHarnessE2e } from "./testing/audio-selector.harness.e2e";

test.describe("Audio Selector Visuals", () => {
  test.beforeEach(async ({ page }) => {
    // Setup standard mocks
    await TestSetupHelper.setupStandardMocks(page);
    await TestSetupHelper.setupRaceWebSocketMocks(page);
    await TestSetupHelper.disableAnimations(page);
  });

  async function enterEditMode(page: any) {
    await page.locator(".page-container").waitFor();
    await page.locator(".loader-overlay").waitFor({ state: "hidden" });
    await page.locator("#edit-track-btn").click();
    await expect(page.locator("#driver-name-input")).toBeEnabled();
    await page.waitForFunction(() => {
      const input = document.getElementById(
        "driver-name-input",
      ) as HTMLInputElement;
      return (
        input &&
        document.activeElement === input &&
        input.selectionStart === 0 &&
        input.selectionEnd === input.value.length
      );
    });
    await TestSetupHelper.blurActiveElement(page);
    await page.mouse.move(0, 0);
    await TestSetupHelper.disableAnimations(page);
  }

  async function waitForStableRender(page: any, selectorRoot?: string) {
    await page.evaluate(async (rootSelector: string | undefined) => {
      await document.fonts?.ready;
      const scope = rootSelector
        ? document.querySelector(rootSelector)
        : document;
      if (scope) {
        const imgs = Array.from(
          scope.querySelectorAll("img"),
        ) as HTMLImageElement[];
        await Promise.all(
          imgs.map(async (img) => {
            if (!img.complete) {
              await new Promise<void>((resolve) => {
                img.addEventListener("load", () => resolve(), { once: true });
                img.addEventListener("error", () => resolve(), { once: true });
              });
            }
            if (typeof img.decode === "function") {
              await img.decode().catch(() => {});
            }
          }),
        );
      }
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
    }, selectorRoot);
  }

  test("should display audio selector", async ({ page }) => {
    // Navigate to Driver Editor which uses Audio Selector
    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/driver-editor?id=d1"),
    );
    await page.locator(".page-container").waitFor();

    await enterEditMode(page);

    // Locate an audio selector (e.g. Lap Sound)
    // We might need to target a specific one if there are multiple, or just taking the first one
    const audioSelector = page.locator("app-audio-selector").first();
    await audioSelector.waitFor({ state: "visible" });
    await waitForStableRender(page, "app-audio-selector");

    // Screenshot just the audio selector component
    await expect(audioSelector).toHaveScreenshot("audio-selector.png", {
      animations: "disabled",
    });
  });

  test("should display item selector with play icons", async ({ page }) => {
    // Override asset mocks to provide many sounds to test grid layout
    await page.route("**/api/assets/list", async (route) => {
      const assets = Array.from({ length: 12 }).map((_, i) => ({
        model: { entityId: `snd-${i}` },
        name: `Test Sound ${i + 1}`,
        type: "sound",
        size: "50 KB",
        url: `/api/assets/download?filename=snd${i}.mp3`,
        filename: `snd${i}.mp3`,
      }));

      const response = ListAssetsResponse.create({ assets });
      const buffer = ListAssetsResponse.encode(response).finish();

      await route.fulfill({
        status: 200,
        contentType: "application/octet-stream",
        body: Buffer.from(buffer),
      });
    });

    // Navigate to Driver Editor which uses Audio Selector
    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/driver-editor?id=d1"),
    );
    await page.locator(".page-container").waitFor();

    await enterEditMode(page);

    // Open the audio selector for one of the sounds
    // Driver Editor has multiple audio selectors, use .first() to target one specifically
    const audioSelector = page.locator("app-audio-selector").first();
    const harness = new AudioSelectorHarnessE2e(audioSelector);
    await harness.clickSelectSound();
    // Move pointer away from the modal area so opening it under the cursor does not trigger card/play hover styles.
    await page.mouse.move(0, 0);

    // Wait for item selector modal and all 12 sound cards + icons to render
    const itemSelector = audioSelector.locator("app-item-selector");
    await itemSelector.locator(".modal-content").waitFor({ state: "visible" });
    await itemSelector
      .locator(".item-card")
      .nth(11)
      .waitFor({ state: "visible" });
    await waitForStableRender(page, "app-item-selector");

    // Take a screenshot of the entire modal to verify layout and play icon
    await expect(itemSelector.locator(".modal-content")).toHaveScreenshot(
      "item-selector-with-play.png",
      { animations: "disabled" },
    );
  });

  test("should display TTS mode with help trigger", async ({ page }) => {
    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/driver-editor?id=d1"),
    );
    await page.locator(".page-container").waitFor();

    await enterEditMode(page);

    const audioSelector = page.locator("app-audio-selector").first();
    await audioSelector.waitFor({ state: "visible" });

    // Toggle to TTS (middle option in single-mode toggle group; label is localized in French)
    await audioSelector.locator(".toggle-group span").nth(1).click();
    await audioSelector
      .locator(".tts-vars-trigger-btn")
      .waitFor({ state: "visible" });

    await TestSetupHelper.blurActiveElement(page);
    await page.mouse.move(0, 0);
    await waitForStableRender(page, "app-audio-selector");

    await expect(audioSelector).toHaveScreenshot("audio-selector-tts.png", {
      animations: "disabled",
    });
  });

  test("should display TTS help and variables popover", async ({ page }) => {
    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/driver-editor?id=d1"),
    );
    await page.locator(".page-container").waitFor();

    await enterEditMode(page);

    const audioSelector = page.locator("app-audio-selector").first();
    await audioSelector.waitFor({ state: "visible" });

    // Toggle to TTS (middle option in single-mode toggle group; label is localized in French)
    await audioSelector.locator(".toggle-group span").nth(1).click();

    const triggerBtn = audioSelector.locator(".tts-vars-trigger-btn");
    await triggerBtn.waitFor({ state: "visible" });
    await triggerBtn.click();

    const popover = audioSelector.locator(".tts-variables-popover");
    await popover.waitFor({ state: "visible" });

    await TestSetupHelper.blurActiveElement(page);
    await page.mouse.move(0, 0);
    await waitForStableRender(page, ".tts-variables-popover");

    await expect(popover).toHaveScreenshot("audio-selector-tts-popover.png", {
      animations: "disabled",
    });
  });

  test("should display TTS help and variables popover in French stress locale", async ({
    page,
  }) => {
    await TestSetupHelper.setupSettings(page, { language: "fr" });
    await TestSetupHelper.waitForLocalization(
      page,
      "fr",
      page.goto("/driver-editor?id=d1"),
    );
    await page.locator(".page-container").waitFor();

    await enterEditMode(page);

    const audioSelector = page.locator("app-audio-selector").first();
    await audioSelector.waitFor({ state: "visible" });

    // Toggle to TTS (middle option in single-mode toggle group; label is localized in French)
    await audioSelector.locator(".toggle-group span").nth(1).click();

    const triggerBtn = audioSelector.locator(".tts-vars-trigger-btn");
    await triggerBtn.waitFor({ state: "visible" });
    await triggerBtn.click();

    const popover = audioSelector.locator(".tts-variables-popover");
    await popover.waitFor({ state: "visible" });

    await TestSetupHelper.blurActiveElement(page);
    await page.mouse.move(0, 0);
    await waitForStableRender(page, ".tts-variables-popover");

    await expect(popover).toHaveScreenshot(
      "audio-selector-tts-popover-fr.png",
      {
        animations: "disabled",
      },
    );
  });
});
