import { CustomUI } from "@app/models/custom-ui";
import {
  BuiltinWindowAction,
  DEFAULT_WINDOWS_MENU_ITEMS,
  WindowsMenuItemConfig,
} from "@app/models/settings";

export const BUILTIN_ACTION_TO_LAYOUT_ID: Record<BuiltinWindowAction, string> =
  {
    HEAT_RESULTS: "heat_results_ui_layout_rc2",
    RACE_RESULTS: "race_results_ui_layout_rc2",
    SEASON_RESULTS: "season_results_ui_layout_rc2",
    PREDICTION_RESULTS: "prediction_results_ui_layout_rc2",
    ELO_RANKINGS: "elo_rankings_ui_layout_rc2",
    DRIVERS_STATION: "driver_station_ui_layout_rc2",
    DRIVERS_VIEW: "driver_station_ui_layout_rc2",
  };

export function getBuiltinActionsForLayoutId(
  layoutId: string,
): BuiltinWindowAction[] {
  if (!layoutId) return [];
  return (
    Object.keys(BUILTIN_ACTION_TO_LAYOUT_ID) as BuiltinWindowAction[]
  ).filter((action) => BUILTIN_ACTION_TO_LAYOUT_ID[action] === layoutId);
}

export function normalizeWindowsMenuSeparators(
  items: WindowsMenuItemConfig[],
): WindowsMenuItemConfig[] {
  const result: WindowsMenuItemConfig[] = [];
  for (const item of items) {
    if (item.kind === "separator") {
      if (
        result.length === 0 ||
        result[result.length - 1].kind === "separator"
      ) {
        continue;
      }
    }
    result.push(item);
  }
  while (result.length > 0 && result[result.length - 1].kind === "separator") {
    result.pop();
  }
  return result;
}

export function getAvailableDefaultWindowsMenuItems(
  customUIs: CustomUI[] | null | undefined,
): { items: WindowsMenuItemConfig[]; hasMissingBuiltinLayout: boolean } {
  if (!customUIs || customUIs.length === 0) {
    return {
      items: DEFAULT_WINDOWS_MENU_ITEMS.map((item) => ({ ...item })),
      hasMissingBuiltinLayout: false,
    };
  }
  const existingIds = new Set(
    customUIs.map((ui) => ui.entity_id).filter(Boolean),
  );
  const filtered: WindowsMenuItemConfig[] = [];
  let hasMissingBuiltinLayout = false;

  for (const item of DEFAULT_WINDOWS_MENU_ITEMS) {
    if (item.kind === "builtin" && item.action) {
      const requiredLayoutId = BUILTIN_ACTION_TO_LAYOUT_ID[item.action];
      if (requiredLayoutId && !existingIds.has(requiredLayoutId)) {
        hasMissingBuiltinLayout = true;
        continue;
      }
    }
    filtered.push({ ...item });
  }

  return {
    items: hasMissingBuiltinLayout
      ? normalizeWindowsMenuSeparators(filtered)
      : filtered,
    hasMissingBuiltinLayout,
  };
}

export function removeDeletedLayoutFromCustomUIs(
  layouts: CustomUI[] | null | undefined,
  deletedLayoutId: string,
): void {
  if (!layouts || !deletedLayoutId) return;
  const actionsToRemove = new Set(
    getBuiltinActionsForLayoutId(deletedLayoutId),
  );

  for (const ui of layouts) {
    if (!ui || ui.entity_id === deletedLayoutId || !ui.layoutJson) continue;
    let parsed: any;
    try {
      parsed = JSON.parse(ui.layoutJson);
    } catch {
      continue;
    }
    if (!parsed || !Array.isArray(parsed.widgets)) continue;

    let modified = false;
    for (const widget of parsed.widgets) {
      if (!widget || widget.widgetType !== "menu-bar") continue;
      const items = widget.customSettings?.windowsMenuItems;
      if (Array.isArray(items)) {
        let removedAny = false;
        const kept = items.filter((item: WindowsMenuItemConfig) => {
          if (!item) return true;
          if (item.kind === "layout" && item.layoutId === deletedLayoutId) {
            removedAny = true;
            return false;
          }
          if (
            item.kind === "builtin" &&
            item.action &&
            actionsToRemove.has(item.action)
          ) {
            removedAny = true;
            return false;
          }
          return true;
        });
        if (removedAny) {
          widget.customSettings.windowsMenuItems =
            normalizeWindowsMenuSeparators(kept);
          modified = true;
        }
      } else if (actionsToRemove.size > 0) {
        const kept = DEFAULT_WINDOWS_MENU_ITEMS.filter(
          (item) =>
            !(
              item.kind === "builtin" &&
              item.action &&
              actionsToRemove.has(item.action)
            ),
        ).map((item) => ({ ...item }));
        if (!widget.customSettings) {
          widget.customSettings = {};
        }
        widget.customSettings.windowsMenuItems =
          normalizeWindowsMenuSeparators(kept);
        modified = true;
      }
    }

    if (modified) {
      ui.layoutJson = JSON.stringify(parsed);
    }
  }
}
