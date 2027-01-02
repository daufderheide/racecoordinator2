import { Role } from "@app/models/role";
import { AbsoluteWidgetNode } from "@app/models/settings";

import { RacedayWidgetVisibilityHelper } from "./raceday-widget-visibility.helper";

describe("RacedayWidgetVisibilityHelper", () => {
  const createWidget = (
    widgetType: string,
    customSettings: Record<string, any> = {},
  ): AbsoluteWidgetNode =>
    ({
      id: "w1",
      widgetType,
      x: 0,
      y: 0,
      width: 100,
      height: 50,
      customSettings,
    }) as AbsoluteWidgetNode;

  describe("isRoleBadgeHidden", () => {
    it("hides role-badge for ADMIN at runtime, shows for VIEWER/DIRECTOR and in editor mode", () => {
      const widget = createWidget("role-badge");
      expect(
        RacedayWidgetVisibilityHelper.isRoleBadgeHidden(
          false,
          widget,
          Role.ADMIN,
        ),
      ).toBeTrue();
      expect(
        RacedayWidgetVisibilityHelper.isRoleBadgeHidden(
          true,
          widget,
          Role.ADMIN,
        ),
      ).toBeFalse();
      expect(
        RacedayWidgetVisibilityHelper.isRoleBadgeHidden(
          false,
          widget,
          Role.VIEWER,
        ),
      ).toBeFalse();
      expect(
        RacedayWidgetVisibilityHelper.isRoleBadgeHidden(
          false,
          widget,
          Role.DIRECTOR,
        ),
      ).toBeFalse();

      const showForAdminWidget = createWidget("role-badge", {
        showForAdmin: true,
      });
      expect(
        RacedayWidgetVisibilityHelper.isRoleBadgeHidden(
          false,
          showForAdminWidget,
          Role.ADMIN,
        ),
      ).toBeFalse();
    });
  });

  describe("isDebugWidgetHidden", () => {
    it("defaults hideInRealRaces to visible and hides debug widget only in real races when enabled", () => {
      const defaultWidget = createWidget("debug");
      expect(
        RacedayWidgetVisibilityHelper.isDebugWidgetHidden(
          false,
          defaultWidget,
          false,
        ),
      ).toBeFalse();

      const hideWidget = createWidget("debug", { hideInRealRaces: true });
      expect(
        RacedayWidgetVisibilityHelper.isDebugWidgetHidden(
          false,
          hideWidget,
          false,
        ),
      ).toBeTrue();
      expect(
        RacedayWidgetVisibilityHelper.isDebugWidgetHidden(
          false,
          hideWidget,
          true,
        ),
      ).toBeFalse();
      expect(
        RacedayWidgetVisibilityHelper.isDebugWidgetHidden(
          true,
          hideWidget,
          false,
        ),
      ).toBeFalse();
      expect(
        RacedayWidgetVisibilityHelper.isDebugWidgetHidden(
          false,
          hideWidget,
          false,
          {
            race: { is_demo_mode: true },
          },
        ),
      ).toBeFalse();
    });
  });

  describe("isFuelWidgetHidden", () => {
    it("returns false when in editor mode", () => {
      const widget = createWidget("progress-gauge", { gaugeType: "fuel" });
      expect(
        RacedayWidgetVisibilityHelper.isFuelWidgetHidden(true, widget, {}),
      ).toBeFalse();
    });

    it("returns false for non-fuel widgets", () => {
      const widget = createWidget("label");
      expect(
        RacedayWidgetVisibilityHelper.isFuelWidgetHidden(false, widget, {}),
      ).toBeFalse();
    });

    it("evaluates parent.isFuelRace function", () => {
      const widget = createWidget("progress-gauge", { gaugeType: "fuel" });
      expect(
        RacedayWidgetVisibilityHelper.isFuelWidgetHidden(false, widget, {
          isFuelRace: () => true,
        }),
      ).toBeFalse();
      expect(
        RacedayWidgetVisibilityHelper.isFuelWidgetHidden(false, widget, {
          isFuelRace: () => false,
        }),
      ).toBeTrue();
    });

    it("evaluates parent.isFuelRace boolean", () => {
      const widget = createWidget("progress-gauge", { gaugeType: "fuel" });
      expect(
        RacedayWidgetVisibilityHelper.isFuelWidgetHidden(false, widget, {
          isFuelRace: true,
        }),
      ).toBeFalse();
      expect(
        RacedayWidgetVisibilityHelper.isFuelWidgetHidden(false, widget, {
          isFuelRace: false,
        }),
      ).toBeTrue();
    });

    it("evaluates race fuel_options when isFuelRace is missing", () => {
      const widget = createWidget("progress-gauge", { gaugeType: "fuel" });
      const parentWithFuel = {
        race: {
          fuel_options: { enabled: true },
        },
      };
      expect(
        RacedayWidgetVisibilityHelper.isFuelWidgetHidden(
          false,
          widget,
          parentWithFuel,
        ),
      ).toBeFalse();

      const parentWithoutFuel = {
        race: {
          fuel_options: { enabled: false },
        },
      };
      expect(
        RacedayWidgetVisibilityHelper.isFuelWidgetHidden(
          false,
          widget,
          parentWithoutFuel,
        ),
      ).toBeTrue();
    });
  });

  describe("isOverallNoDataRow", () => {
    it("returns false in editor mode or for header widgets", () => {
      const widget = createWidget("lane-column", { isHeaderWidget: true });
      expect(
        RacedayWidgetVisibilityHelper.isOverallNoDataRow(true, widget, {}),
      ).toBeFalse();
      expect(
        RacedayWidgetVisibilityHelper.isOverallNoDataRow(false, widget, {}),
      ).toBeFalse();
    });

    it("returns false when emptyRowsMode is not remove", () => {
      const widget = createWidget("lane-column", {
        emptyRowsMode: "empty",
        bindingMode: "overallPosition",
      });
      expect(
        RacedayWidgetVisibilityHelper.isOverallNoDataRow(false, widget, {}),
      ).toBeFalse();
    });

    it("checks row offset against data count when emptyRowsMode is remove", () => {
      const widget = createWidget("lane-column", {
        emptyRowsMode: "remove",
        bindingMode: "overallPosition",
        gridLane: 2,
        startRowOffset: 1,
      });
      const parent = {
        raceStandings: [{ id: "p1" }, { id: "p2" }],
      };
      // lane 2 + 0 = index 2 >= 2 dataCount -> true (hidden)
      expect(
        RacedayWidgetVisibilityHelper.isOverallNoDataRow(false, widget, parent),
      ).toBeTrue();

      const parentWithMore = {
        raceStandings: [{ id: "p1" }, { id: "p2" }, { id: "p3" }],
      };
      // index 2 < 3 -> false (not hidden)
      expect(
        RacedayWidgetVisibilityHelper.isOverallNoDataRow(
          false,
          widget,
          parentWithMore,
        ),
      ).toBeFalse();
    });
  });

  describe("isGridMirrored", () => {
    it("returns false when no session or header widget", () => {
      const widget = createWidget("lane-column", { isHeaderWidget: true });
      expect(
        RacedayWidgetVisibilityHelper.isGridMirrored(widget, null),
      ).toBeFalse();
    });

    it("returns true when mirrored row is not the source lane", () => {
      const widget = createWidget("lane-column", {
        gridId: "g1",
        gridLane: 1,
      });
      const parent = {
        gridSession: () => ({
          gridId: "g1",
          sourceLaneIndex: 0,
          direction: "vertical",
          mirrorRows: true,
        }),
      };
      expect(
        RacedayWidgetVisibilityHelper.isGridMirrored(widget, parent),
      ).toBeTrue();
    });

    it("returns false when lane is the source lane", () => {
      const widget = createWidget("lane-column", {
        gridId: "g1",
        gridLane: 0,
      });
      const parent = {
        gridSession: () => ({
          gridId: "g1",
          sourceLaneIndex: 0,
          direction: "vertical",
          mirrorRows: true,
        }),
      };
      expect(
        RacedayWidgetVisibilityHelper.isGridMirrored(widget, parent),
      ).toBeFalse();
    });
  });

  describe("gridDirection and auto calculations", () => {
    it("resolves gridDirection correctly", () => {
      const widget = createWidget("lane-column", {
        gridId: "g1",
        gridDirection: "horizontal",
      });
      expect(RacedayWidgetVisibilityHelper.gridDirection(widget, null)).toBe(
        "horizontal",
      );
    });

    it("calculates isHeightAutoCalculated and isWidthAutoCalculated", () => {
      const vWidget = createWidget("lane-column", {
        gridId: "g1",
        gridDirection: "vertical",
      });
      expect(
        RacedayWidgetVisibilityHelper.isHeightAutoCalculated(vWidget, null),
      ).toBeTrue();
      expect(
        RacedayWidgetVisibilityHelper.isWidthAutoCalculated(vWidget, null),
      ).toBeFalse();

      const hWidget = createWidget("lane-column", {
        gridId: "g1",
        gridDirection: "horizontal",
      });
      expect(
        RacedayWidgetVisibilityHelper.isHeightAutoCalculated(hWidget, null),
      ).toBeFalse();
      expect(
        RacedayWidgetVisibilityHelper.isWidthAutoCalculated(hWidget, null),
      ).toBeTrue();

      const templateVertWidget = createWidget("label", {
        gridId: "grid-heat-cards",
        gridDirection: "vertical",
        cellLayout: "template",
      });
      expect(
        RacedayWidgetVisibilityHelper.isHeightAutoCalculated(
          templateVertWidget,
          null,
        ),
      ).toBeFalse();
      expect(
        RacedayWidgetVisibilityHelper.isWidthAutoCalculated(
          templateVertWidget,
          null,
        ),
      ).toBeFalse();
    });
  });

  describe("isSameGridColumn and isSameGridRow", () => {
    it("identifies matching grid column", () => {
      const widget = createWidget("lane-column", {
        gridId: "g1",
        columnKey: "colA",
      });
      const parent = {
        isLayoutCustomizing: true,
        selectedWidget: createWidget("lane-column", {
          gridId: "g1",
          columnKey: "colA",
        }),
      };
      expect(
        RacedayWidgetVisibilityHelper.isSameGridColumn(widget, parent, false),
      ).toBeTrue();
      expect(
        RacedayWidgetVisibilityHelper.isSameGridColumn(widget, parent, true),
      ).toBeFalse();
    });

    it("identifies matching grid row", () => {
      const widget = createWidget("lane-column", {
        gridId: "g1",
        gridLane: 1,
      });
      const parent = {
        isLayoutCustomizing: true,
        selectedWidget: createWidget("lane-column", {
          gridId: "g1",
          gridLane: 1,
        }),
      };
      expect(
        RacedayWidgetVisibilityHelper.isSameGridRow(widget, parent, false),
      ).toBeTrue();
      expect(
        RacedayWidgetVisibilityHelper.isSameGridRow(widget, parent, true),
      ).toBeFalse();
    });
  });
});
