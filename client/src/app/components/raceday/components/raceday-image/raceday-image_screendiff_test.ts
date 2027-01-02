import { expect, test } from "@playwright/test";
import { TestSetupHelper } from "@app/testing/test-setup_helper";

import { RacedayImageHarnessE2e } from "./testing/raceday-image.harness.e2e";

test.describe("Raceday Image Widget Visuals", () => {
  test.beforeEach(async ({ page }) => {
    await TestSetupHelper.setupStandardMocks(page);
    await TestSetupHelper.setupRaceWebSocketMocks(page);
    await TestSetupHelper.setupAssetMocks(page);
    await TestSetupHelper.setupThemeMocks(page);
    await TestSetupHelper.setupCustomUiMocks(page);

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
        widgets: [
          {
            id: "widget-image",
            widgetType: "image",
            x: 100,
            y: 100,
            width: 384,
            height: 239,
            zIndex: 100,
            customSettings: {
              imageUrl: "/api/assets/download?filename=img1.png",
            },
          },
        ],
      },
    });

    await TestSetupHelper.setupFileSystemMock(page, {});
    await TestSetupHelper.disableAnimations(page);
    await page.setViewportSize({ width: 1600, height: 900 });
  });

  test("should display image widget with loaded image in layout", async ({
    page,
  }) => {
    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/layout-editor?edit=true"),
    );
    await page.locator(".layout-editor-content").waitFor({ state: "visible" });

    // Verify widget is visible
    const widget = page.locator("app-raceday-image");
    await widget.waitFor({ state: "visible" });

    const _harness = new RacedayImageHarnessE2e(widget);

    const widgetWrapper = page
      .locator(".widget-wrapper")
      .filter({ hasText: "image" })
      .first();
    await TestSetupHelper.waitForImagesLoaded(widgetWrapper);

    // Take screenshot of the widget wrapper
    await expect(widgetWrapper).toHaveScreenshot("raceday-image-widget.png", {
      animations: "disabled",
    });
  });

  test("should display image scaling modes and horizontal/vertical alignments", async ({
    page,
  }) => {
    const createWideBannerPngDataUrl = (): string => {
      const zlib = require("zlib");
      const width = 400;
      const height = 120;
      const raw = Buffer.alloc(height * (1 + width * 4));
      for (let y = 0; y < height; y++) {
        const rowStart = y * (1 + width * 4);
        raw[rowStart] = 0; // filter type None
        for (let x = 0; x < width; x++) {
          let r = 34;
          let g = 197;
          let b = 94;
          if (x < 133) {
            r = 239;
            g = 68;
            b = 68;
          } else if (x >= 267) {
            r = 59;
            g = 130;
            b = 246;
          }
          if (y < 14) {
            r = 250;
            g = 204;
            b = 21;
          } else if (y >= 106) {
            r = 168;
            g = 85;
            b = 247;
          }
          const dx = x - 200;
          const dy = y - 60;
          const isCenterCircle = dx * dx + dy * dy <= 28 * 28;
          const isLeftBar = x >= 24 && x < 42 && y >= 34 && y < 86;
          const isRightBar = x >= 358 && x < 376 && y >= 34 && y < 86;
          if (isCenterCircle || isLeftBar || isRightBar) {
            r = 255;
            g = 255;
            b = 255;
          }
          const px = rowStart + 1 + x * 4;
          raw[px] = r;
          raw[px + 1] = g;
          raw[px + 2] = b;
          raw[px + 3] = 255;
        }
      }

      const crcTable = new Uint32Array(256);
      for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) {
          c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        }
        crcTable[n] = c >>> 0;
      }
      const crc32 = (buf: Buffer): number => {
        let c = 0xffffffff;
        for (let i = 0; i < buf.length; i++) {
          c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
        }
        return (c ^ 0xffffffff) >>> 0;
      };
      const chunk = (type: string, data: Buffer): Buffer => {
        const len = Buffer.alloc(4);
        len.writeUInt32BE(data.length, 0);
        const typeBuf = Buffer.from(type, "ascii");
        const crc = Buffer.alloc(4);
        crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
        return Buffer.concat([len, typeBuf, data, crc]);
      };

      const ihdr = Buffer.alloc(13);
      ihdr.writeUInt32BE(width, 0);
      ihdr.writeUInt32BE(height, 4);
      ihdr[8] = 8; // bit depth
      ihdr[9] = 6; // RGBA
      const png = Buffer.concat([
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        chunk("IHDR", ihdr),
        chunk("IDAT", zlib.deflateSync(raw)),
        chunk("IEND", Buffer.alloc(0)),
      ]);
      return `data:image/png;base64,${png.toString("base64")}`;
    };

    const imageUrl = createWideBannerPngDataUrl();

    const scalingLayout = {
      entity_id: "image-scaling-layout",
      name: "Image Scaling Modes",
      is_default: false,
      layoutJson: JSON.stringify({
        baseWidth: 1600,
        baseHeight: 900,
        widgets: [
          {
            id: "w-cover",
            widgetType: "image",
            x: 100,
            y: 100,
            width: 240,
            height: 240,
            zIndex: 100,
            customSettings: {
              imageUrl,
              imageFit: "cover",
              imageHorizontalAlign: "center",
              imageVerticalAlign: "center",
              backgroundColor: "#0f172a",
            },
          },
          {
            id: "w-contain",
            widgetType: "image",
            x: 380,
            y: 100,
            width: 240,
            height: 240,
            zIndex: 100,
            customSettings: {
              imageUrl,
              imageFit: "contain",
              imageHorizontalAlign: "left",
              imageVerticalAlign: "bottom",
              backgroundColor: "#0f172a",
            },
          },
          {
            id: "w-stretch",
            widgetType: "image",
            x: 100,
            y: 380,
            width: 240,
            height: 240,
            zIndex: 100,
            customSettings: {
              imageUrl,
              imageFit: "stretch",
              backgroundColor: "#0f172a",
            },
          },
          {
            id: "w-original",
            widgetType: "image",
            x: 380,
            y: 380,
            width: 240,
            height: 240,
            zIndex: 100,
            customSettings: {
              imageUrl,
              imageFit: "none",
              imageHorizontalAlign: "right",
              imageVerticalAlign: "top",
              backgroundColor: "#0f172a",
            },
          },
        ],
      }),
    };

    await TestSetupHelper.setupCustomUiMocks(page, [scalingLayout]);
    await TestSetupHelper.waitForLocalization(
      page,
      "en",
      page.goto("/layout-editor?id=image-scaling-layout"),
    );
    await page.locator(".layout-editor-content").waitFor({ state: "visible" });

    const wrappers = page.locator(".raceday-preview-container .widget-wrapper");
    await wrappers.nth(3).waitFor({ state: "visible" });
    await TestSetupHelper.waitForImagesLoaded(
      page.locator(".raceday-preview-container"),
    );
    await page.evaluate(() => document.fonts?.ready);
    await page.evaluate(() => new Promise(requestAnimationFrame));
    await page.mouse.move(0, 0);

    const clip = await TestSetupHelper.getClipForLocators(page, [
      wrappers.nth(0),
      wrappers.nth(1),
      wrappers.nth(2),
      wrappers.nth(3),
    ]);

    await expect(page).toHaveScreenshot("raceday-image-scaling-modes.png", {
      clip,
      animations: "disabled",
    });
  });
});
