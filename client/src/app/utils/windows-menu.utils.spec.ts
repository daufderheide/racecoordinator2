import { CustomUI } from "@app/models/custom-ui";
import { DEFAULT_WINDOWS_MENU_ITEMS } from "@app/models/settings";
import {
  getAvailableDefaultWindowsMenuItems,
  getBuiltinActionsForLayoutId,
  normalizeWindowsMenuSeparators,
  removeDeletedLayoutFromCustomUIs,
} from "@app/utils/windows-menu.utils";

describe("windows-menu.utils", () => {
  it("normalizes leading, consecutive, and trailing separators", () => {
    const normalized = normalizeWindowsMenuSeparators([
      { id: "s1", kind: "separator", visible: true },
      { id: "b1", kind: "builtin", action: "HEAT_RESULTS", visible: true },
      { id: "s2", kind: "separator", visible: true },
      { id: "s3", kind: "separator", visible: true },
      { id: "b2", kind: "builtin", action: "RACE_RESULTS", visible: true },
      { id: "s4", kind: "separator", visible: true },
    ]);
    expect(normalized.map((i) => i.id)).toEqual(["b1", "s2", "b2"]);
  });

  it("maps factory layout IDs to their built-in actions", () => {
    expect(getBuiltinActionsForLayoutId("heat_results_ui_layout_rc2")).toEqual([
      "HEAT_RESULTS",
    ]);
    expect(
      getBuiltinActionsForLayoutId("driver_station_ui_layout_rc2"),
    ).toEqual(["DRIVERS_STATION", "DRIVERS_VIEW"]);
    expect(getBuiltinActionsForLayoutId("custom_layout_1")).toEqual([]);
  });

  it("removes deleted layout from explicit windowsMenuItems by ID only (preserving same-name layouts)", () => {
    const layouts: CustomUI[] = [
      {
        entity_id: "host_1",
        name: "Race Day",
        is_default: false,
        layoutJson: JSON.stringify({
          widgets: [
            {
              id: "menu",
              widgetType: "menu-bar",
              customSettings: {
                windowsMenuItems: [
                  {
                    id: "old_pit",
                    kind: "layout",
                    layoutId: "pit_old",
                    label: "Pit Wall",
                    visible: true,
                  },
                  { id: "sep1", kind: "separator", visible: true },
                  {
                    id: "new_pit",
                    kind: "layout",
                    layoutId: "pit_new",
                    label: "Pit Wall",
                    visible: true,
                  },
                ],
              },
            },
          ],
        }),
      } as CustomUI,
    ];

    removeDeletedLayoutFromCustomUIs(layouts, "pit_old");
    const parsed = JSON.parse(layouts[0].layoutJson!);
    const items = parsed.widgets[0].customSettings.windowsMenuItems;
    expect(items.length).toBe(1);
    expect(items[0].layoutId).toBe("pit_new");
  });

  it("materializes defaults without deleted builtin actions when windowsMenuItems is unset", () => {
    const layouts: CustomUI[] = [
      {
        entity_id: "host_1",
        name: "Race Day",
        is_default: true,
        layoutJson: JSON.stringify({
          widgets: [
            {
              id: "menu",
              widgetType: "menu-bar",
            },
          ],
        }),
      } as CustomUI,
    ];

    removeDeletedLayoutFromCustomUIs(layouts, "heat_results_ui_layout_rc2");
    const parsed = JSON.parse(layouts[0].layoutJson!);
    const items = parsed.widgets[0].customSettings.windowsMenuItems;
    expect(items.length).toBe(DEFAULT_WINDOWS_MENU_ITEMS.length - 1);
    expect(items.some((i: any) => i.action === "HEAT_RESULTS")).toBeFalse();
    expect(items.some((i: any) => i.action === "RACE_RESULTS")).toBeTrue();
  });

  it("filters missing builtin layouts from available defaults by entity_id only", () => {
    const customUIs: CustomUI[] = [
      {
        entity_id: "default_ui_layout_rc2",
        name: "Race Day (RC2)",
      } as CustomUI,
      {
        entity_id: "custom_heat_uuid",
        name: "Heat Results (RC2)",
      } as CustomUI,
      {
        entity_id: "race_results_ui_layout_rc2",
        name: "Race Results (RC2)",
      } as CustomUI,
      {
        entity_id: "season_results_ui_layout_rc2",
        name: "Season Results (RC2)",
      } as CustomUI,
      {
        entity_id: "prediction_results_ui_layout_rc2",
        name: "Prediction Results (RC2)",
      } as CustomUI,
      {
        entity_id: "elo_rankings_ui_layout_rc2",
        name: "ELO Rankings (RC2)",
      } as CustomUI,
      {
        entity_id: "driver_station_ui_layout_rc2",
        name: "Driver Station (RC2)",
      } as CustomUI,
    ];

    const res = getAvailableDefaultWindowsMenuItems(customUIs);
    expect(res.hasMissingBuiltinLayout).toBeTrue();
    expect(res.items.some((i) => i.action === "HEAT_RESULTS")).toBeFalse();
    expect(res.items.some((i) => i.action === "RACE_RESULTS")).toBeTrue();
  });
});
