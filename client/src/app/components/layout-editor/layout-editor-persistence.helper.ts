import { firstValueFrom } from "rxjs";
import {
  resetTargetDriverAudioOverrides,
  setAllTargetDriverAudioOverridesToNone,
  updateTargetDriverAudioOverride,
} from "@app/components/shared/driver-audio-config/driver-audio-overrides.helper";
import { AudioConfig } from "@app/models/driver";

import {
  areLayoutsEqual,
  cloneLayout,
  setLastEditedLayoutId,
} from "./layout-editor.helper";
import {
  parseLayoutConfig,
  syncPanelVisibilityToSettings,
} from "./layout-editor-actions.helper";

/**
 * Persists changes to the currently edited layout, updates cached settings/lists,
 * and transitions undo tracking and edit mode on manual saves.
 */
export async function handleSaveCurrentLayout(
  comp: any,
  isAutoSave = false,
): Promise<any> {
  if (!comp.editingLayout || comp.isSaving || comp.isAutoSaving) return;
  const sentLayout = cloneLayout(comp.editingLayout);
  const payload = cloneLayout(sentLayout);
  if (typeof payload.name === "string") {
    payload.name = payload.name.trim();
  }
  if (isAutoSave) {
    comp.isAutoSaving = true;
  } else {
    comp.isSaving = true;
  }
  try {
    if (comp.racedayComp) {
      comp.editingSettings.layoutEditorMinimized =
        comp.racedayComp.isLayoutEditorMinimized ?? false;
      comp.editingSettings.layoutEditorPositionX =
        comp.racedayComp.layoutEditorPosition?.x ?? 0;
      comp.editingSettings.layoutEditorPositionY =
        comp.racedayComp.layoutEditorPosition?.y ?? 0;
    }
    syncPanelVisibilityToSettings(comp, comp.editingSettings);
    const saved = await firstValueFrom(
      comp.dataService.updateCustomUI(payload.entity_id, payload),
    );
    if (saved) {
      if (payload.entity_id === "default_ui_layout_rc2") {
        comp.editingSettings.racedayLayout = parseLayoutConfig(payload);
      } else if (payload.entity_id === "practice_ui_layout_rc2") {
        comp.editingSettings.practiceRacedayLayout = parseLayoutConfig(payload);
      }
      comp.settingsService.saveSettings(comp.editingSettings);
      comp.customUiService?.initialize();
      const index = comp.allLayouts.findIndex(
        (u: any) => u.entity_id === payload.entity_id,
      );
      if (index >= 0) {
        comp.allLayouts[index] = cloneLayout(payload);
      }
      if (comp.editingLayout?.entity_id === payload.entity_id) {
        setLastEditedLayoutId(payload.entity_id, comp.navigationService);
        comp.originalLayout = cloneLayout(payload);
        if (areLayoutsEqual(comp.editingLayout, sentLayout)) {
          if (!isAutoSave && typeof comp.editingLayout.name === "string") {
            comp.editingLayout.name = payload.name;
          }
          const trackingState = isAutoSave ? sentLayout : payload;
          if (isAutoSave) {
            comp.undoManager.resetTracking(trackingState);
          } else {
            comp.undoManager.initialize(trackingState);
            comp.isEditMode = false;
          }
        }
      }
    }
    return saved;
  } catch (err) {
    comp.logger.error("Failed to save layout", err);
    if (!isAutoSave) {
      alert(comp.translationService.translate("UE_ERROR_SAVE_FAILED"));
    }
    throw err;
  } finally {
    if (isAutoSave) {
      comp.isAutoSaving = false;
    } else {
      comp.isSaving = false;
    }
    comp.cdr.markForCheck();
  }
}

/** Applies or removes a layout-level driver audio override and captures undo state. */
export function handleDriverAudioOverrideChange(
  comp: any,
  event: { key: string; config: AudioConfig | null },
): void {
  updateTargetDriverAudioOverride(comp, comp.editingLayout, event);
}

/** Clears all layout-level driver audio overrides and captures undo state. */
export function handleResetDriverAudioOverrides(comp: any): void {
  resetTargetDriverAudioOverrides(comp, comp.editingLayout);
}

/** Sets all layout-level driver audio overrides to "none" and captures undo state. */
export function handleSetAllDriverAudioOverridesToNone(
  comp: any,
  overrides: Record<string, AudioConfig>,
): void {
  setAllTargetDriverAudioOverridesToNone(comp, comp.editingLayout, overrides);
}
