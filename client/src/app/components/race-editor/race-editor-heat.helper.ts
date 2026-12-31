import { ChangeDetectorRef } from "@angular/core";
import { Router } from "@angular/router";
import { Observable, Subscription } from "rxjs";
import { UndoManager } from "@app/components/shared/undo-redo-controls/undo-manager";
import { DataService } from "@app/data.service";
import { Track } from "@app/models/track";
import { LoggerService } from "@app/services/logger.service";
import { deepCopy } from "@app/utils/clone.utils";

export interface RaceHeatHost {
  editingRace: any;
  originalRace?: any;
  tracks: Track[];
  driverCount: number;
  generatedHeats: any[];
  customRotationAssets: any[];
  selectedCustomRotationAssetId: string;
  customSequenceText: string;
  isEditMode?: boolean;
  undoManager?: UndoManager<any>;
  dataService: DataService;
  logger: LoggerService;
  cdr: ChangeDetectorRef;
  onInputChange(): void;
  captureState(): void;
  saveDriverCount(): void;
  loadHeats(): void;
  filteredCustomRotationAssets: any[];
  syncSelectedCustomRotationAsset(): void;
  hasChanges?: () => boolean;
}

interface HeatPreviewState {
  timerId: ReturnType<typeof setTimeout> | null;
  subscription: Subscription | null;
}

export class RaceEditorHeatHelper {
  private static readonly DEBOUNCE_MS = 250;
  private static readonly hostStates = new WeakMap<
    RaceHeatHost,
    HeatPreviewState
  >();

  private static getState(host: RaceHeatHost): HeatPreviewState {
    let state = this.hostStates.get(host);
    if (!state) {
      state = { timerId: null, subscription: null };
      this.hostStates.set(host, state);
    }
    return state;
  }

  static scheduleLoadHeats(
    host: RaceHeatHost,
    delayMs: number = this.DEBOUNCE_MS,
  ): void {
    const state = this.getState(host);
    if (state.timerId !== null) {
      clearTimeout(state.timerId);
    }
    state.timerId = setTimeout(() => {
      state.timerId = null;
      host.loadHeats();
    }, delayMs);
  }

  static cleanup(host: RaceHeatHost): void {
    const state = this.hostStates.get(host);
    if (!state) {
      return;
    }
    if (state.timerId !== null) {
      clearTimeout(state.timerId);
      state.timerId = null;
    }
    if (state.subscription) {
      state.subscription.unsubscribe();
      state.subscription = null;
    }
  }

  static getCustomRotationSequenceString(editingRace: any): string {
    return (editingRace?.custom_rotation_sequence || []).join(", ");
  }

  static syncSequenceTextFromModel(host: RaceHeatHost): void {
    host.customSequenceText = this.getCustomRotationSequenceString(
      host.editingRace,
    );
    host.cdr.markForCheck();
    host.cdr.detectChanges();
  }

  static onCustomSequenceChange(host: RaceHeatHost): void {
    if (!host.editingRace) return;
    const value = host.customSequenceText;
    const parts = value.split(",").map((s) => s.trim());
    const sequence: number[] = [];

    for (const part of parts) {
      if (part === "") continue;
      if (!/^\d+$/.test(part)) {
        sequence.push(NaN);
      } else {
        sequence.push(parseInt(part, 10));
      }
    }

    host.editingRace.custom_rotation_sequence = sequence;
    host.editingRace.customRotationSequence = sequence;
    host.onInputChange();
    this.scheduleLoadHeats(host);
  }

  static getGroupIndices(editingRace: any): number[] {
    const max = Math.max(1, editingRace?.group_options?.max_groups || 1);
    return Array.from({ length: max }, (_, i) => i);
  }

  static getGroupNameInput(editingRace: any, index: number): string {
    return editingRace?.group_options?.names?.[index] || "";
  }

  static setGroupNameInput(
    editingRace: any,
    index: number,
    value: string,
    captureState: () => void,
  ): void {
    if (!editingRace?.group_options) {
      return;
    }
    if (!editingRace.group_options.names) {
      editingRace.group_options.names = [];
    }
    const nextNames = [...editingRace.group_options.names];
    nextNames[index] = value;
    editingRace.group_options.names = nextNames;
    captureState();
  }

  static onRotationTypeChange(host: RaceHeatHost): void {
    host.logger.debug(
      "Rotation type changed to:",
      host.editingRace?.heat_rotation_type,
    );
    host.captureState();
    host.loadHeats();
  }

  static onLaneSelected(host: RaceHeatHost, laneIndex: number): void {
    if (host.editingRace && host.editingRace.solo_lane_index !== laneIndex) {
      host.editingRace.solo_lane_index = laneIndex;
      host.captureState();
      host.loadHeats();
    }
  }

  static onDriverCountChange(host: RaceHeatHost): void {
    host.logger.debug("Driver count changed to:", host.driverCount);
    host.saveDriverCount();
    this.scheduleLoadHeats(host);
  }

  static loadCustomRotationAssets(host: RaceHeatHost): void {
    const toLegacyCompatible = (item: any) => ({
      ...item,
      model: item?.model || {
        entityId: item?.entity_id || item?.entityId || "",
      },
      numLanes: item?.numLanes ?? item?.num_lanes ?? 4,
      customRotations: item?.customRotations ?? item?.custom_rotations ?? [],
    });
    const source$: Observable<any[]> =
      typeof host.dataService.getCustomRotations === "function"
        ? host.dataService.getCustomRotations()
        : host.dataService.listAssets();
    source$.subscribe({
      next: (items: any[]) => {
        host.customRotationAssets = (items || [])
          .filter(
            (a) =>
              !a?.type ||
              a.type === "custom_rotation" ||
              a.entity_id !== undefined,
          )
          .map(toLegacyCompatible);
        setTimeout(() => {
          const wasClean =
            !host.isEditMode &&
            Boolean(host.editingRace) &&
            (!host.hasChanges || !host.hasChanges());
          host.syncSelectedCustomRotationAsset();
          if (wasClean && host.editingRace) {
            host.originalRace = deepCopy(host.editingRace);
            host.undoManager?.initialize(host.editingRace);
          }
          host.cdr.detectChanges();
        }, 0);
      },
      error: (err: any) =>
        host.logger.error("Failed to load custom rotations", err),
    });
  }

  static getFilteredCustomRotationAssets(
    tracks: Track[],
    customRotationAssets: any[],
    editingRace: any,
  ): any[] {
    const track = tracks.find(
      (t) => t.entity_id === editingRace?.track_entity_id,
    );
    const numLanes = track?.lanes?.length || 0;
    return (customRotationAssets || []).filter((a) => a.numLanes === numLanes);
  }

  static syncSelectedCustomRotationAsset(host: RaceHeatHost): void {
    if (!host.editingRace || host.editingRace.heat_rotation_type !== "Custom") {
      host.selectedCustomRotationAssetId = "";
      return;
    }

    const filtered = host.filteredCustomRotationAssets;
    const targetRef =
      host.editingRace.custom_rotation_asset_id ||
      (host.editingRace as any).custom_rotation_asset_name ||
      (host.editingRace as any).customRotationAssetName;

    if (targetRef) {
      if (host.customRotationAssets.length === 0) {
        host.selectedCustomRotationAssetId = targetRef;
        return;
      }
      let match = filtered.find((a) => a.model?.entityId === targetRef);
      if (!match) {
        match = filtered.find(
          (a) =>
            a.name &&
            a.name.trim().toLowerCase() === targetRef.trim().toLowerCase(),
        );
      }
      if (match) {
        host.selectedCustomRotationAssetId = match.model?.entityId || "";
        host.editingRace.custom_rotation_asset_id = match.model?.entityId;
        (host.editingRace as any).custom_rotation_asset_name = match.name;
        return;
      }
    }

    const currentRotationsJson = JSON.stringify(
      host.editingRace.custom_rotations || [],
    );
    let match = host.customRotationAssets.find(
      (a) => JSON.stringify(a.customRotations || []) === currentRotationsJson,
    );

    if (
      !match ||
      !filtered.some((a) => a.model?.entityId === match.model?.entityId)
    ) {
      if (filtered.length > 0) {
        match = filtered[0];
        host.editingRace.custom_rotation_asset_id = match.model?.entityId;
        host.selectedCustomRotationAssetId = match.model?.entityId || "";
        (host.editingRace as any).custom_rotation_asset_name = match.name;
      } else {
        host.editingRace.custom_rotation_asset_id = undefined;
        host.selectedCustomRotationAssetId = "";
        delete (host.editingRace as any).custom_rotation_asset_name;
      }
    } else {
      host.selectedCustomRotationAssetId = match.model?.entityId || "";
      host.editingRace.custom_rotation_asset_id = match.model?.entityId;
      (host.editingRace as any).custom_rotation_asset_name = match.name;
    }
  }

  static onCustomRotationAssetChange(host: RaceHeatHost): void {
    if (host.editingRace) {
      host.editingRace.custom_rotation_asset_id =
        host.selectedCustomRotationAssetId || undefined;
      const match = host.filteredCustomRotationAssets?.find(
        (a) => a.model?.entityId === host.selectedCustomRotationAssetId,
      );
      if (match) {
        (host.editingRace as any).custom_rotation_asset_name = match.name;
      } else {
        delete (host.editingRace as any).custom_rotation_asset_name;
      }
      delete host.editingRace.custom_rotations;
      host.captureState();
    }
  }

  static loadHeats(host: RaceHeatHost): void {
    const state = this.getState(host);
    if (state.timerId !== null) {
      clearTimeout(state.timerId);
      state.timerId = null;
    }
    if (state.subscription) {
      state.subscription.unsubscribe();
      state.subscription = null;
    }

    host.logger.debug(
      "loadHeats called - entity_id:",
      host.editingRace?.entity_id,
      "driverCount:",
      host.driverCount,
      "trackId:",
      host.editingRace?.track_entity_id,
      "rotationType:",
      host.editingRace?.heat_rotation_type,
    );

    if (
      !host.editingRace ||
      host.driverCount <= 0 ||
      !host.editingRace.track_entity_id ||
      !host.editingRace.heat_rotation_type
    ) {
      host.logger.debug("Clearing heats - missing required data");
      host.generatedHeats = [];
      return;
    }

    host.logger.debug("Calling previewHeats with:", {
      trackId: host.editingRace.track_entity_id,
      rotationType: host.editingRace.heat_rotation_type,
      driverCount: host.driverCount,
      soloLaneIndex: host.editingRace.solo_lane_index,
      customSequence: host.editingRace.custom_rotation_sequence,
      heatTimesThrough: host.editingRace.heat_times_through,
      reverseHeats: host.editingRace.reverse_heats,
      groupOptions: host.editingRace.group_options,
    });

    const isOpenPractice =
      !!host.editingRace.practice &&
      host.editingRace.heat_scoring?.finish_method === "Timed" &&
      Number(host.editingRace.heat_scoring?.finish_value) <= 0;
    state.subscription = host.dataService
      .previewHeats(
        host.editingRace.track_entity_id,
        host.editingRace.heat_rotation_type,
        host.driverCount,
        host.editingRace.solo_lane_index,
        host.editingRace.custom_rotation_sequence,
        host.editingRace.custom_rotation_asset_id,
        host.editingRace.custom_rotations,
        host.editingRace.heat_times_through,
        host.editingRace.reverse_heats,
        host.editingRace.group_options,
        host.editingRace.step_up || 0,
        !!host.editingRace.practice,
        isOpenPractice,
        !!host.editingRace.infinite_times_through,
      )
      .subscribe({
        next: (response) => {
          state.subscription = null;
          host.logger.debug("Preview heats response:", response);
          host.generatedHeats = [...(response.heats || [])];
          host.cdr.markForCheck();
          host.cdr.detectChanges();
        },
        error: (error: any) => {
          state.subscription = null;
          host.logger.error("Failed to preview heats", error);
          host.generatedHeats = [];
          host.cdr.detectChanges();
        },
      });
  }

  /** Navigates from Race Editor to the Custom Rotation Editor to edit or create a set. */
  static openCustomRotationEditor(
    router: Router,
    selectedAssetId: string,
    trackEntityId?: string,
  ): void {
    const returnUrl = router.url || "/race-editor";
    if (selectedAssetId) {
      router.navigate(["/custom-rotation-editor"], {
        queryParams: {
          id: selectedAssetId,
          edit: "true",
          from: "race-editor",
          returnUrl,
        },
      });
      return;
    }

    router.navigate(["/custom-rotation-editor"], {
      queryParams: {
        id: "new",
        isNew: "true",
        edit: "true",
        ...(trackEntityId ? { trackId: trackEntityId } : {}),
        from: "race-editor",
        returnUrl,
      },
    });
  }
}
