import { TestbedHarnessEnvironment } from "@angular/cdk/testing/testbed";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { DataService } from "@app/data.service";

import { RacedayImageComponent } from "./raceday-image.component";
import { RacedayImageHarness } from "./testing/raceday-image.harness";

describe("RacedayImageComponent", () => {
  let component: RacedayImageComponent;
  let fixture: ComponentFixture<RacedayImageComponent>;
  let harness: RacedayImageHarness;
  let dataServiceMock: any;

  beforeEach(async () => {
    dataServiceMock = {
      serverUrl: "http://localhost:7070",
    };

    await TestBed.configureTestingModule({
      imports: [RacedayImageComponent],
      providers: [{ provide: DataService, useValue: dataServiceMock }],
    }).compileComponents();

    fixture = TestBed.createComponent(RacedayImageComponent);
    component = fixture.componentInstance;
    harness = await TestbedHarnessEnvironment.harnessForFixture(
      fixture,
      RacedayImageHarness,
    );
    fixture.detectChanges();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("should display fallback premium placeholder SVG if no imageUrl is configured", async () => {
    const url = await harness.getImageUrl();
    expect(url).toContain("data:image/svg+xml;utf8");
    expect(url).toContain("No Image Selected");
  });

  it("should resolve relative image URLs to backend absolute URLs", async () => {
    fixture.componentRef.setInput("widget", {
      id: "widget-image",
      widgetType: "image",
      x: 0,
      y: 0,
      width: 384,
      height: 239,
      zIndex: 100,
      customSettings: {
        imageUrl: "/api/assets/download?filename=myimage.png",
      },
    });
    fixture.detectChanges();

    const url = await harness.getImageUrl();
    expect(url).toBe(
      "http://localhost:7070/api/assets/download?filename=myimage.png",
    );
  });

  it("should preserve absolute image URLs or data URIs", async () => {
    fixture.componentRef.setInput("widget", {
      id: "widget-image",
      widgetType: "image",
      x: 0,
      y: 0,
      width: 384,
      height: 239,
      zIndex: 100,
      customSettings: {
        imageUrl: "data:image/png;base64,iVBORw0KGgoAAA==",
      },
    });
    fixture.detectChanges();

    const url = await harness.getImageUrl();
    expect(url).toBe("data:image/png;base64,iVBORw0KGgoAAA==");
  });

  it("should default object-fit to cover and object-position to center", async () => {
    fixture.componentRef.setInput("widget", {
      id: "widget-image",
      widgetType: "image",
      x: 0,
      y: 0,
      width: 384,
      height: 239,
      zIndex: 100,
      customSettings: {
        imageUrl: "data:image/png;base64,iVBORw0KGgoAAA==",
      },
    });
    fixture.detectChanges();

    expect(component.objectFit).toBe("cover");
    expect(component.objectPosition).toBe("center center");
    expect(await harness.getObjectFit()).toBe("cover");
    expect(await harness.getObjectPosition()).toBe("50% 50%");
  });

  it("should map imageFit options to CSS object-fit values", async () => {
    const cases: Array<[string, string]> = [
      ["cover", "cover"],
      ["contain", "contain"],
      ["stretch", "fill"],
      ["fill", "fill"],
      ["none", "none"],
      ["scale-down", "scale-down"],
      ["unknown-mode", "cover"],
    ];

    for (const [setting, expectedCss] of cases) {
      fixture.componentRef.setInput("widget", {
        id: "widget-image",
        widgetType: "image",
        x: 0,
        y: 0,
        width: 384,
        height: 239,
        zIndex: 100,
        customSettings: {
          imageUrl: "data:image/png;base64,iVBORw0KGgoAAA==",
          imageFit: setting,
        },
      });
      fixture.detectChanges();

      expect(component.objectFit)
        .withContext(`imageFit=${setting}`)
        .toBe(expectedCss);
      expect(await harness.getObjectFit())
        .withContext(`computed object-fit for ${setting}`)
        .toBe(expectedCss);
    }
  });

  it("should map independent horizontal and vertical alignment options with fallbacks", async () => {
    const cases: Array<
      [string | undefined, string | undefined, string, string]
    > = [
      ["center", "center", "center center", "50% 50%"],
      ["left", "top", "left top", "0% 0%"],
      ["right", "bottom", "right bottom", "100% 100%"],
      ["left", "center", "left center", "0% 50%"],
      ["center", "bottom", "center bottom", "50% 100%"],
      ["invalid-h", "invalid-v", "center center", "50% 50%"],
    ];

    for (const [h, v, expectedGetter, expectedComputed] of cases) {
      fixture.componentRef.setInput("widget", {
        id: "widget-image",
        widgetType: "image",
        x: 0,
        y: 0,
        width: 384,
        height: 239,
        zIndex: 100,
        customSettings: {
          imageUrl: "data:image/png;base64,iVBORw0KGgoAAA==",
          imageFit: "contain",
          imageHorizontalAlign: h,
          imageVerticalAlign: v,
        },
      });
      fixture.detectChanges();

      expect(component.objectPosition)
        .withContext(`align=${h}/${v}`)
        .toBe(expectedGetter);
      expect(await harness.getObjectPosition())
        .withContext(`computed object-position for ${h}/${v}`)
        .toBe(expectedComputed);
    }

    // Legacy single-axis imagePosition fallback
    fixture.componentRef.setInput("widget", {
      id: "widget-image",
      widgetType: "image",
      x: 0,
      y: 0,
      width: 384,
      height: 239,
      zIndex: 100,
      customSettings: {
        imageUrl: "data:image/png;base64,iVBORw0KGgoAAA==",
        imageFit: "contain",
        imagePosition: "top",
      },
    });
    fixture.detectChanges();
    expect(component.objectPosition).toBe("center top");
    expect(await harness.getObjectPosition()).toBe("50% 0%");

    fixture.componentRef.setInput("widget", {
      id: "widget-image",
      widgetType: "image",
      x: 0,
      y: 0,
      width: 384,
      height: 239,
      zIndex: 100,
      customSettings: {
        imageUrl: "data:image/png;base64,iVBORw0KGgoAAA==",
        imageFit: "contain",
        imagePosition: "right",
      },
    });
    fixture.detectChanges();
    expect(component.objectPosition).toBe("right center");
    expect(await harness.getObjectPosition()).toBe("100% 50%");
  });
});
