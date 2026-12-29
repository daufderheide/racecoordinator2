import { getInspectorSchema } from "./inspector-schemas/widget-schemas";
import { copyStyle, pasteStyle, styleEntries } from "./style-copy.utils";

const records = () => getInspectorSchema("records")!;
const timer = () => getInspectorSchema("timer")!;
const menu = () => getInspectorSchema("menu-bar")!;

describe("copy / paste style (phase 5a)", () => {
  it("counts text and frame keys as style, never content or layout", () => {
    const keys = styleEntries(records()).map((e) => e.key);
    expect(keys).toContain("headerFontFamily");
    expect(keys).toContain("valueTextColor");
    expect(keys).toContain("backgroundColor");
    expect(keys).toContain("borderRadius");
    expect(keys).toContain("shadow");
    expect(keys).not.toContain("locked");
    expect(keys).not.toContain("showHeatBest");
  });

  it("copies what the widget shows, defaults included", () => {
    const w = {
      widgetType: "records",
      customSettings: { headerFontFamily: "Orbitron", borderRadius: 12 },
    };
    const copy = copyStyle(records(), w)!;
    expect(copy.widgetType).toBe("records");
    expect(copy.values["headerFontFamily"]).toBe("Orbitron");
    expect(copy.values["borderRadius"]).toBe(12);
    // not stored: the default it shows
    expect("shadow" in copy.values).toBeTrue();
    expect(copy.values["shadow"]).toBe("none");
    expect(copy.main.font).toBe("Orbitron");
  });

  it("same type: an exact copy, which can also put a target back to defaults", () => {
    const src = {
      widgetType: "records",
      customSettings: { headerFontFamily: "Orbitron", headerFontSize: 30 },
    };
    const dst: any = {
      widgetType: "records",
      customSettings: {
        headerFontSize: 12,
        shadow: "raised",
        showHeatBest: false,
      },
    };
    const n = pasteStyle(copyStyle(records(), src), records(), dst);
    expect(n).toBeGreaterThan(5);
    expect(dst.customSettings.headerFontFamily).toBe("Orbitron");
    expect(dst.customSettings.headerFontSize).toBe(30);
    expect(dst.customSettings.shadow).toBe("none");
    // content is left alone
    expect(dst.customSettings.showHeatBest).toBeFalse();
  });

  it("another type: frame keys exactly, the main text style on every text part", () => {
    const src = {
      widgetType: "records",
      customSettings: {
        headerFontFamily: "Orbitron",
        headerFontSize: 18,
        headerTextColor: "#ff0000",
        borderRadius: 14,
      },
    };
    const dst: any = { widgetType: "timer", customSettings: {} };
    pasteStyle(copyStyle(records(), src), timer(), dst);
    expect(dst.customSettings.borderRadius).toBe(14);
    const parts = timer()
      .folders.find((f) => f.id === "text")!
      .groups.flatMap((g) => g.fields)
      .filter((f: any) => f.type === "textPart") as any[];
    expect(parts.length).toBeGreaterThan(0);
    for (const p of parts) {
      if (p.keys.font) expect(dst.customSettings[p.keys.font]).toBe("Orbitron");
      if (p.keys.size) expect(dst.customSettings[p.keys.size]).toBe(18);
      if (p.keys.color)
        expect(dst.customSettings[p.keys.color]).toBe("#ff0000");
    }
  });

  it("writes keys that live on the widget itself (menu bar font) there", () => {
    const src = {
      widgetType: "records",
      customSettings: { headerFontFamily: "Rajdhani", headerFontSize: 20 },
    };
    const bar: any = {
      widgetType: "menu-bar",
      fontSize: 24,
      customSettings: {},
    };
    pasteStyle(copyStyle(records(), src), menu(), bar);
    expect(bar.fontFamily).toBe("Rajdhani");
    expect(bar.fontSize).toBe(20);
    // and copies from there
    const back = copyStyle(menu(), bar)!;
    expect(back.main.font).toBe("Rajdhani");
    expect(back.main.size).toBe(20);
  });

  it("does nothing without a copy, a schema or a widget", () => {
    expect(copyStyle(null, {})).toBeNull();
    expect(pasteStyle(null, records(), {})).toBe(0);
  });

  it("copies and pastes standalone alignment, vertical alignment, and vertical offset fields", () => {
    const heatInfoSchema = getInspectorSchema("heat-info")!;
    const raceNameSchema = getInspectorSchema("race-name")!;
    const src = {
      widgetType: "heat-info",
      customSettings: {
        lineAlignment: "right",
        lineHorizontalOffset: -5,
        lineVerticalAlignment: "bottom",
        lineVerticalOffset: 8,
      },
    };
    const copied = copyStyle(heatInfoSchema, src)!;
    expect(copied.values["lineAlignment"]).toBe("right");
    expect(copied.values["lineHorizontalOffset"]).toBe(-5);
    expect(copied.values["lineVerticalAlignment"]).toBe("bottom");
    expect(copied.values["lineVerticalOffset"]).toBe(8);

    const target = { widgetType: "race-name", customSettings: {} as any };
    pasteStyle(copied, raceNameSchema, target);
    expect(target.customSettings.lineAlignment).toBe("right");
    expect(target.customSettings.lineHorizontalOffset).toBe(-5);
    expect(target.customSettings.lineVerticalAlignment).toBe("bottom");
    expect(target.customSettings.lineVerticalOffset).toBe(8);
  });

  it("never copies customLabel/showLabel or customTitle/showTitle as style", () => {
    const heatInfoKeys = styleEntries(getInspectorSchema("heat-info")!).map(
      (e) => e.key,
    );
    expect(heatInfoKeys).not.toContain("customLabel");
    expect(heatInfoKeys).not.toContain("showLabel");

    const nextHeatKeys = styleEntries(getInspectorSchema("next-heat")!).map(
      (e) => e.key,
    );
    expect(nextHeatKeys).not.toContain("customTitle");
    expect(nextHeatKeys).not.toContain("showTitle");
  });

  it("copies and pastes lane-column styles including Driver Station widgets", () => {
    const laneColSchema = getInspectorSchema("lane-column")!;
    const src = {
      widgetType: "lane-column",
      customSettings: {
        columnKey: "driver.nickname",
        useLaneColors: false,
        backgroundColor: "#12305e",
        textColor: "#38bdf8",
        valueTextColor: "#38bdf8",
        valueFontFamily: "Orbitron",
        minFontSize: 16,
        maxFontSize: 48,
        valueFontBold: false,
        valueFontItalic: true,
        valueAlignment: "start",
        headerFontFamily: "Rajdhani",
        headerFontSize: 18,
        headerTextColor: "#7dd3fc",
        borderRadius: 16,
        highlightLapStyle: "glow-border",
      },
    };
    const dst: any = {
      widgetType: "lane-column",
      customSettings: {
        columnKey: "lapCount",
        useLaneColors: true,
        backgroundColor: "#0d1a33",
        textColor: "#ffffff",
        valueTextColor: "#ffffff",
      },
    };
    const copy = copyStyle(laneColSchema, src)!;
    expect(copy).not.toBeNull();
    // primary part is value, not header
    expect(copy.main.font).toBe("Orbitron");
    expect(copy.main.maxSize).toBe(48);
    expect(copy.main.size).toBe(48);

    const written = pasteStyle(copy, laneColSchema, dst);
    expect(written).toBeGreaterThan(10);
    expect(dst.customSettings.useLaneColors).toBeFalse();
    expect(dst.customSettings.backgroundColor).toBe("#12305e");
    expect(dst.customSettings.textColor).toBe("#38bdf8");
    expect(dst.customSettings.valueTextColor).toBe("#38bdf8");
    expect(dst.customSettings.valueFontFamily).toBe("Orbitron");
    expect(dst.customSettings.minFontSize).toBe(16);
    expect(dst.customSettings.maxFontSize).toBe(48);
    expect(dst.customSettings.valueFontBold).toBeFalse();
    expect(dst.customSettings.valueFontItalic).toBeTrue();
    expect(dst.customSettings.valueAlignment).toBe("start");
    expect(dst.customSettings.headerFontFamily).toBe("Rajdhani");
    expect(dst.customSettings.headerFontSize).toBe(18);
    expect(dst.customSettings.headerTextColor).toBe("#7dd3fc");
    expect(dst.customSettings.borderRadius).toBe(16);
    expect(dst.customSettings.highlightLapStyle).toBe("glow-border");
    expect(dst.customSettings.highlightRowOnLap).toBeTrue();
  });

  it("cross-pastes label style onto lane-column value only and disables useLaneColors", () => {
    const labelSchema = getInspectorSchema("label")!;
    const laneColSchema = getInspectorSchema("lane-column")!;
    const src = {
      widgetType: "label",
      customSettings: {
        fontFamily: "Orbitron",
        fontSize: 32,
        textColor: "#f59e0b",
        backgroundColor: "#111827",
        fontBold: true,
        fontItalic: true,
        alignment: "left",
        borderRadius: 10,
      },
    };
    const dst: any = {
      widgetType: "lane-column",
      customSettings: {
        useLaneColors: true,
        minFontSize: 40,
        maxFontSize: 60,
        headerFontFamily: "Inter",
        headerFontSize: 14,
        headerTextColor: "#7dd3fc",
        insetFontFamily: "Roboto",
        insetFontSize: 12,
      },
    };

    pasteStyle(copyStyle(labelSchema, src), laneColSchema, dst);
    expect(dst.customSettings.useLaneColors).toBeFalse();
    expect(dst.customSettings.backgroundColor).toBe("#111827");
    expect(dst.customSettings.textColor).toBe("#f59e0b");
    expect(dst.customSettings.valueTextColor).toBe("#f59e0b");
    expect(dst.customSettings.valueFontFamily).toBe("Orbitron");
    expect(dst.customSettings.maxFontSize).toBe(32);
    expect(dst.customSettings.minFontSize).toBe(32);
    expect(dst.customSettings.valueFontBold).toBeTrue();
    expect(dst.customSettings.valueFontItalic).toBeTrue();
    expect(dst.customSettings.valueAlignment).toBe("start");
    expect(dst.customSettings.borderRadius).toBe(10);
    // header and inset are left untouched on cross-type paste
    expect(dst.customSettings.headerFontFamily).toBe("Inter");
    expect(dst.customSettings.headerFontSize).toBe(14);
    expect(dst.customSettings.headerTextColor).toBe("#7dd3fc");
    expect(dst.customSettings.insetFontFamily).toBe("Roboto");
    expect(dst.customSettings.insetFontSize).toBe(12);
  });

  it("cross-pastes lane-column value style onto label normalizing alignment and weight", () => {
    const laneColSchema = getInspectorSchema("lane-column")!;
    const labelSchema = getInspectorSchema("label")!;
    const src = {
      widgetType: "lane-column",
      customSettings: {
        valueFontFamily: "Rajdhani",
        maxFontSize: 44,
        textColor: "#22c55e",
        valueFontBold: true,
        valueFontItalic: false,
        valueAlignment: "end",
      },
    };
    const dst: any = { widgetType: "label", customSettings: {} };
    pasteStyle(copyStyle(laneColSchema, src), labelSchema, dst);
    expect(dst.customSettings.fontFamily).toBe("Rajdhani");
    expect(dst.customSettings.fontSize).toBe(44);
    expect(dst.customSettings.textColor).toBe("#22c55e");
    expect(dst.customSettings.fontBold).toBeTrue();
    expect(dst.customSettings.fontItalic).toBeFalse();
    expect(dst.customSettings.alignment).toBe("right");
  });
});
