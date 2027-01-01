import { ChangeDetectorRef } from "@angular/core";
import { ActivatedRoute, ParamMap, Router } from "@angular/router";
import {
  UndoEventType,
  UndoManager,
} from "@app/components/shared/undo-redo-controls/undo-manager";
import { DataService } from "@app/data.service";
import {
  CustomRotationSet,
  toCustomRotationSetPayload,
} from "@app/models/custom-rotation-set";
import { ICustomRotation, ITrackModel } from "@app/proto/antigravity";
import { LoggerService } from "@app/services/logger.service";
import { deepCopy } from "@app/utils/clone.utils";
import { firstByName } from "@app/utils/editor-utils";

import {
  rotationCardId,
  RotationEditorCards,
} from "./custom-rotation-editor-cards.helper";
import {
  appendHeatToRotation,
  calculateMaxDriverAndStepUp,
  convertPreviewHeatsToCustomHeats,
  restoreRotationsWithExpandedState,
} from "./rotation-editor.utils";
import {
  areCustomRotationStatesEqual,
  assignCustomRotationStepNumbers,
  cloneCustomRotationState,
  CustomRotationState,
  findAppendedRotationDriverCount,
  LocalRotation,
} from "./rotation-export.utils";
import { RotationGridController } from "./rotation-grid.helper";
import { processImportFiles } from "./rotation-import.utils";

export interface CustomRotationPersistenceHost {
  readonly assetId: () => string | undefined;
  readonly assetName: () => string;
  readonly numLanes: () => number;
  readonly rotations: () => any[];
  internalAssetId?: string;
  internalAssetName: string;
  internalNumLanes: number;
  internalRotations: LocalRotation[];
  importSummary: any[] | null;
  allSets: CustomRotationSet[];
  tracks: ITrackModel[];
  selectedTrackId: string;
  selectedTrack?: ITrackModel;
  defaultRotationName: string;
  isNew: boolean;
  isEditMode: boolean;
  isLoading: boolean;
  isAutoSaving: boolean;
  savingCount: number;
  pendingSave: boolean;
  transitionToReadOnlyOnSave: boolean;
  isReverting: boolean;
  pendingSavedUrlId?: string;
  readonly isSaving: boolean;
  isNavigationApproved: boolean;
  lastSavedSet?: CustomRotationSet;
  numVirtualDrivers: number;
  numStepUpDrivers: number;
  isFillingRotation: boolean;
  cellPicker: any;
  readonly saved: { emit(value: CustomRotationSet): void };
  activeRotationIdx: number;
  cards: RotationEditorCards;
  grid: RotationGridController;
  undoManager: UndoManager<CustomRotationState>;
  dataService: DataService;
  cdr: ChangeDetectorRef;
  logger: LoggerService;
  router: Router;
  route: ActivatedRoute;
  generateUniqueName(baseName?: string, forceSuffix?: boolean): string;
  focusNameInput(): void;
  selectRotation(index: number): void;
  sortRotationsByDrivers(): void;
  syncNavCardStates(): void;
  initEditorState(): void;
  updateDropListConnections(): void;
  onNumLanesChange(): void;
  validateAllRotationsLaneEquality(): void;
  handlePendingActions(): void;
  captureState(): void;
  commitGridEdit(rotation: LocalRotation): void;
  updateVirtualDriversList(): void;
  updateStepUpDriversList(): void;
  updateScale(): void;
  getFillRotationType(rotIdx: number): string;
  isConfigValid(): boolean;
  isDirtyState(): boolean;
  hasChanges(): boolean;
  confirmDiscard(): Promise<boolean>;
  confirmDiscardForEditModeExit(): Promise<boolean>;
  syncRotationDriverCounts(): void;
}

/** Handles route query parameter changes with dirty-state guard confirmation. */
export function handleRotationRouteChangeHelper(
  host: CustomRotationPersistenceHost,
  paramMap: ParamMap,
): void {
  if (host.isReverting) {
    host.isReverting = false;
    return;
  }
  const isEditorRoute =
    !host.router.url ||
    host.router.url === "/" ||
    host.router.url.startsWith("/custom-rotation-editor") ||
    host.router.url.includes("mock");
  if (!isEditorRoute) {
    return;
  }
  const nextId = paramMap.get("id");
  if (host.pendingSavedUrlId && nextId === host.pendingSavedUrlId) {
    host.pendingSavedUrlId = undefined;
    return;
  }
  host.pendingSavedUrlId = undefined;
  const currentId = host.internalAssetId;
  if (
    currentId &&
    nextId !== currentId &&
    host.hasChanges() &&
    !host.isNavigationApproved
  ) {
    host.confirmDiscard().then((confirmed) => {
      if (confirmed) {
        loadRotationSetsHelper(host);
      } else {
        host.isReverting = true;
        host.router.navigate([], {
          relativeTo: host.route,
          queryParams: {
            id: currentId,
            from: host.route.snapshot.queryParamMap.get("from"),
            returnUrl: host.route.snapshot.queryParamMap.get("returnUrl"),
          },
          queryParamsHandling: "merge",
        });
      }
    });
  } else {
    loadRotationSetsHelper(host);
  }
}

/** Loads all custom rotation sets from the server and initializes editor state for the queried set. */
export function loadRotationSetsHelper(
  host: CustomRotationPersistenceHost,
): void {
  host.isNavigationApproved = false;
  const paramMap = host.route.snapshot?.queryParamMap;
  const idParam = paramMap?.get("id");
  const isNewParam = paramMap?.get("isNew") === "true";
  const editParam = paramMap?.get("edit") === "true";

  host.isLoading = true;
  host.cdr.detectChanges();
  host.dataService.getCustomRotations().subscribe({
    next: (sets) => {
      host.allSets = sets || [];
      host.cards.setSets(host.allSets);

      const targetSet =
        idParam && idParam !== "new"
          ? host.allSets.find((s) => s.entity_id === idParam)
          : !isNewParam && idParam !== "new"
            ? firstByName(host.allSets)
            : undefined;

      if (targetSet) {
        applyRotationSetHelper(host, targetSet);
        host.isNew = false;
        host.isEditMode = editParam;
      } else if (isNewParam || idParam === "new") {
        startNewRotationSetHelper(host);
      } else {
        host.internalAssetId = undefined;
        host.internalAssetName = "";
        host.internalNumLanes = host.numLanes();
        host.internalRotations = [];
        host.isNew = false;
        host.isEditMode = false;
      }
      host.isLoading = false;
      host.initEditorState();
    },
    error: (err) => {
      host.logger.error("Failed to load custom rotation sets", err);
      fallbackRotationSetToInputsHelper(host);
      host.isLoading = false;
      host.initEditorState();
    },
  });
}

/** Initializes driver limits, step numbers, nav state, scale, and tracks after loading a set. */
export function initRotationEditorStateHelper(
  host: CustomRotationPersistenceHost,
): void {
  host.internalRotations.forEach((rot) => assignCustomRotationStepNumbers(rot));
  const limits = calculateMaxDriverAndStepUp(host.internalRotations);
  host.numVirtualDrivers = Math.max(10, limits.maxDriverId);
  host.updateVirtualDriversList();
  host.numStepUpDrivers = limits.maxStepUpId > 0 ? limits.maxStepUpId : 2;
  host.updateStepUpDriversList();

  host.selectRotation(0);
  host.syncNavCardStates();
  host.updateScale();
  loadTracksHelper(host);

  host.cdr.detectChanges();
}

/** Applies a loaded CustomRotationSet onto the editor host state. */
export function applyRotationSetHelper(
  host: CustomRotationPersistenceHost,
  set: CustomRotationSet,
): void {
  host.internalAssetId = set.entity_id || undefined;
  host.internalAssetName = set.name || "";
  host.internalNumLanes = set.num_lanes || 4;
  host.internalRotations = deepCopy(set.custom_rotations || []);
  host.sortRotationsByDrivers();
  host.internalRotations.forEach((r, idx) => {
    r.isExpanded = idx === 0;
  });
  host.syncNavCardStates();
}

/** Initializes editor state for creating a new custom rotation set. */
export function startNewRotationSetHelper(
  host: CustomRotationPersistenceHost,
): void {
  host.internalAssetId = undefined;
  host.internalAssetName = host.assetName() || host.generateUniqueName();
  host.defaultRotationName = host.internalAssetName;
  host.internalNumLanes = host.selectedTrack?.lanes?.length || host.numLanes();
  host.internalRotations = deepCopy(host.rotations()).map(
    (r: any, idx: number) => ({
      ...r,
      isExpanded: idx === 0,
    }),
  );
  host.isNew = true;
  host.isEditMode = true;
  host.focusNameInput();
}

/** Falls back to component input values when loading sets fails. */
export function fallbackRotationSetToInputsHelper(
  host: CustomRotationPersistenceHost,
): void {
  host.internalAssetId = host.assetId();
  host.internalAssetName = host.assetName();
  host.internalNumLanes = host.numLanes();
  host.internalRotations = deepCopy(host.rotations());
  host.sortRotationsByDrivers();
  host.internalRotations.forEach((r, idx) => {
    r.isExpanded = idx === 0;
  });
}

/** Navigates into creating a brand-new custom rotation set. */
export function navigateToNewRotationSetHelper(
  host: CustomRotationPersistenceHost,
): void {
  startNewRotationSetHelper(host);
  host.initEditorState();
  if (host.router.navigate) {
    const q = host.route.snapshot?.queryParamMap;
    host.isReverting = true;
    host.isNavigationApproved = true;
    Promise.resolve(
      host.router.navigate(["/custom-rotation-editor"], {
        queryParams: {
          id: "new",
          isNew: "true",
          from: q?.get("from"),
          returnUrl: q?.get("returnUrl"),
        },
      }),
    ).finally(() => {
      host.isNavigationApproved = false;
    });
  }
}

/** Toggles View/Edit mode, saving dirty changes, confirming invalid discards, or locking clean edits. */
export function toggleRotationEditModeHelper(
  host: CustomRotationPersistenceHost,
): void {
  if (!host.isEditMode) {
    host.isNavigationApproved = false;
    host.isEditMode = true;
    host.focusNameInput();
    host.cdr.detectChanges();
    return;
  }
  host.undoManager?.commitState?.();
  if (host.isSaving) {
    host.transitionToReadOnlyOnSave = true;
    return;
  }
  const hasUnsavedDraft = host.isNew && !host.internalAssetId;
  if (host.isDirtyState() || hasUnsavedDraft) {
    if (!host.isConfigValid()) {
      host.confirmDiscardForEditModeExit();
      return;
    }
    host.transitionToReadOnlyOnSave = true;
    saveRotationSetHelper(host);
  } else {
    host.isEditMode = false;
    host.cellPicker = null;
    host.grid.clear();
    host.cdr.detectChanges();
  }
}

/** Synchronizes local rotation state, matching track, and undo baseline without re-fetching tracks. */
function syncRotationLocalStateHelper(
  host: CustomRotationPersistenceHost,
): void {
  host.internalRotations.forEach((rot) => assignCustomRotationStepNumbers(rot));
  const limits = calculateMaxDriverAndStepUp(host.internalRotations);
  host.numVirtualDrivers = Math.max(10, limits.maxDriverId);
  host.updateVirtualDriversList();
  host.numStepUpDrivers = limits.maxStepUpId > 0 ? limits.maxStepUpId : 2;
  host.updateStepUpDriversList();

  if (host.tracks.length > 0) {
    const match = host.tracks.find(
      (t) => t.lanes?.length === host.internalNumLanes,
    );
    host.selectedTrack = match || host.tracks[0];
    host.selectedTrackId =
      (host.selectedTrack as any)?.entity_id ||
      host.selectedTrack?.model?.entityId ||
      "";
    const trackLanes = host.selectedTrack?.lanes?.length || 4;
    if (trackLanes !== host.internalNumLanes) {
      host.internalNumLanes = trackLanes;
      host.onNumLanesChange();
    }
  }

  host.selectRotation(0);
  host.syncNavCardStates();
  host.undoManager.initialize({
    assetName: host.internalAssetName,
    selectedTrackId: host.selectedTrackId,
    numLanes: host.internalNumLanes,
    rotations: host.internalRotations,
  });
  host.validateAllRotationsLaneEquality();
  host.updateDropListConnections();
  host.cdr.detectChanges();
}

/** Reverts unsaved edits or discards an unsaved new custom rotation set, returning to View mode. */
export function discardRotationChangesHelper(
  host: CustomRotationPersistenceHost,
  syncUrl: boolean = true,
): void {
  host.isEditMode = false;
  host.cellPicker = null;
  host.grid.clear();

  if (host.internalAssetId) {
    const savedSet = host.allSets.find(
      (s) => s.entity_id === host.internalAssetId,
    );
    if (savedSet) {
      applyRotationSetHelper(host, savedSet);
      syncRotationLocalStateHelper(host);
      return;
    }
    const initialState = host.undoManager?.getInitialState?.();
    if (initialState) {
      host.internalAssetName = initialState.assetName;
      host.selectedTrackId = initialState.selectedTrackId;
      host.internalNumLanes = initialState.numLanes;
      host.internalRotations = deepCopy(initialState.rotations || []);
      host.selectedTrack = host.tracks.find(
        (t: any) => (t.entity_id || t.model?.entityId) === host.selectedTrackId,
      );
      host.undoManager.initialize({
        assetName: host.internalAssetName,
        selectedTrackId: host.selectedTrackId,
        numLanes: host.internalNumLanes,
        rotations: host.internalRotations,
      });
      host.syncNavCardStates();
      host.validateAllRotationsLaneEquality();
      host.updateDropListConnections();
    }
    host.cdr.detectChanges();
    return;
  }

  host.isNew = false;
  const nextSet = firstByName(host.allSets);
  if (nextSet?.entity_id) {
    applyRotationSetHelper(host, nextSet);
    syncRotationLocalStateHelper(host);
    if (syncUrl && host.router?.navigate) {
      const q = host.route?.snapshot?.queryParamMap;
      host.isReverting = true;
      host.router.navigate(["/custom-rotation-editor"], {
        queryParams: {
          id: nextSet.entity_id,
          from: q?.get("from"),
          returnUrl: q?.get("returnUrl"),
        },
        replaceUrl: true,
      });
    }
  } else {
    host.internalAssetId = undefined;
    host.internalAssetName = "";
    host.internalNumLanes = host.numLanes();
    host.internalRotations = [];
    host.undoManager.initialize({
      assetName: "",
      selectedTrackId: host.selectedTrackId,
      numLanes: host.internalNumLanes,
      rotations: [],
    });
    host.syncNavCardStates();
    host.cdr.detectChanges();
  }
}

/** Loads available tracks, selects the matching or requested track, and resets undo tracking. */
export function loadTracksHelper(host: CustomRotationPersistenceHost): void {
  host.dataService.getTracks().subscribe({
    next: (tracks) => {
      host.tracks = tracks;
      if (host.tracks.length > 0) {
        if (!host.internalAssetId) {
          const trackIdParam =
            host.route.snapshot?.queryParamMap?.get("trackId");
          const requestedTrack = trackIdParam
            ? host.tracks.find(
                (t: any) => (t.entity_id || t.model?.entityId) === trackIdParam,
              )
            : undefined;
          host.selectedTrack = requestedTrack || host.tracks[0];
        } else {
          const match = host.tracks.find(
            (t) => t.lanes?.length === host.internalNumLanes,
          );
          host.selectedTrack = match || host.tracks[0];
        }

        host.selectedTrackId =
          (host.selectedTrack as any)?.entity_id ||
          host.selectedTrack?.model?.entityId ||
          "";
        const trackLanes = host.selectedTrack?.lanes?.length || 4;

        if (trackLanes !== host.internalNumLanes) {
          host.internalNumLanes = trackLanes;
          host.onNumLanesChange();
        }
      }

      host.undoManager.initialize({
        assetName: host.internalAssetName,
        selectedTrackId: host.selectedTrackId,
        numLanes: host.internalNumLanes,
        rotations: host.internalRotations,
      });

      host.validateAllRotationsLaneEquality();
      host.updateDropListConnections();
      host.cdr.detectChanges();
    },
    error: (err) => {
      host.logger.error("Failed to load tracks", err);
    },
  });
}

/** Deletes the active custom rotation set from the server and selects the next set if available. */
export function confirmDeleteRotationSetHelper(
  host: CustomRotationPersistenceHost,
): void {
  const id = host.internalAssetId;
  if (!id) return;
  host.savingCount++;
  host.cdr.detectChanges();
  host.dataService.deleteCustomRotation(id).subscribe({
    next: () => {
      host.savingCount--;
      host.allSets = host.allSets.filter((s) => s.entity_id !== id);
      host.cards.setSets(host.allSets);
      host.isEditMode = false;
      host.isNew = false;
      const nextSet = firstByName(host.allSets);
      if (nextSet?.entity_id) {
        applyRotationSetHelper(host, nextSet);
        host.undoManager.initialize({
          assetName: host.internalAssetName,
          selectedTrackId: host.selectedTrackId,
          numLanes: host.internalNumLanes,
          rotations: host.internalRotations,
        });
        host.initEditorState();
        const q = host.route?.snapshot?.queryParamMap;
        host.router.navigate(["/custom-rotation-editor"], {
          queryParams: {
            id: nextSet.entity_id,
            from: q?.get("from"),
            returnUrl: q?.get("returnUrl"),
          },
        });
      } else {
        host.internalAssetId = undefined;
        host.internalAssetName = "";
        host.internalRotations = [];
        host.undoManager.initialize({
          assetName: "",
          selectedTrackId: host.selectedTrackId,
          numLanes: host.internalNumLanes,
          rotations: [],
        });
        host.cdr.detectChanges();
      }
    },
    error: (err) => {
      host.logger.error("Failed to delete custom rotation set", err);
      host.savingCount--;
      host.cdr.detectChanges();
    },
  });
}

/** Handles queued save or deferred read-only transition after an in-flight save completes. */
export function handlePendingSaveActionsHelper(
  host: CustomRotationPersistenceHost,
): void {
  if (host.pendingSave) {
    host.pendingSave = false;
    autoSaveRotationSetHelper(host);
  } else if (host.transitionToReadOnlyOnSave) {
    host.transitionToReadOnlyOnSave = false;
    host.isEditMode = false;
    host.grid.clear();
    host.cdr.detectChanges();
  }
}

/** Performs manual save with sorting, validation, queued-save coalescing, and saved emission. */
export function saveRotationSetHelper(
  host: CustomRotationPersistenceHost,
): void {
  host.syncRotationDriverCounts();
  host.sortRotationsByDrivers();
  host.validateAllRotationsLaneEquality();
  if (!host.isConfigValid()) {
    return;
  }

  if (host.isSaving) {
    host.pendingSave = true;
    return;
  }

  performSaveRotationSetHelper(host, false, (savedSet) => {
    host.saved.emit(savedSet);
    if (host.transitionToReadOnlyOnSave) {
      host.transitionToReadOnlyOnSave = false;
      host.isEditMode = false;
      host.grid.clear();
      host.cdr.detectChanges();
    }
    if (host.pendingSave) {
      host.handlePendingActions();
    }
  });
}

/** Performs auto-save after undo/redo/push edits, reverting undo stack on push failures. */
export function autoSaveRotationSetHelper(
  host: CustomRotationPersistenceHost,
  triggeredBy: UndoEventType = "push",
): void {
  host.syncRotationDriverCounts();
  host.validateAllRotationsLaneEquality();
  if (!host.isConfigValid()) {
    return;
  }

  if (host.isSaving) {
    host.pendingSave = true;
    return;
  }

  performSaveRotationSetHelper(host, true, undefined, () => {
    if (triggeredBy === "push") {
      host.undoManager.undo();
      host.undoManager.clearRedo();
    }
  });
}

/** Saves or updates the active custom rotation set and reconciles undo tracking and pending actions. */
export function performSaveRotationSetHelper(
  host: CustomRotationPersistenceHost,
  isAuto: boolean,
  onSuccess?: (set: CustomRotationSet) => void,
  onError?: () => void,
): void {
  host.isAutoSaving = isAuto;
  host.savingCount++;
  host.cdr.detectChanges();

  const wasNew = !host.internalAssetId;
  const payload = toCustomRotationSetPayload(
    host.internalAssetName,
    host.internalNumLanes,
    host.internalRotations,
    host.internalAssetId,
  );
  const request$ = host.internalAssetId
    ? host.dataService.updateCustomRotation(host.internalAssetId, payload)
    : host.dataService.createCustomRotation(payload);

  request$.subscribe({
    next: (savedSet) => {
      host.savingCount--;
      host.lastSavedSet = savedSet;
      host.allSets = host.cards.upsertSet(host.allSets, savedSet);
      if (savedSet?.entity_id) {
        host.internalAssetId = savedSet.entity_id;
        host.isNew = false;
      }
      host.undoManager.resetTracking({
        assetName: host.internalAssetName,
        selectedTrackId: host.selectedTrackId,
        numLanes: host.internalNumLanes,
        rotations: host.internalRotations,
      });
      if (wasNew && savedSet?.entity_id && host.router?.navigate) {
        const q = host.route?.snapshot?.queryParamMap;
        host.pendingSavedUrlId = savedSet.entity_id;
        Promise.resolve(
          host.router.navigate(["/custom-rotation-editor"], {
            queryParams: {
              id: savedSet.entity_id,
              from: q?.get("from"),
              returnUrl: q?.get("returnUrl"),
            },
            replaceUrl: true,
          }),
        ).finally(() => {
          if (host.pendingSavedUrlId === savedSet.entity_id) {
            host.pendingSavedUrlId = undefined;
          }
        });
      }
      host.cdr.detectChanges();
      if (onSuccess) {
        onSuccess(savedSet);
      } else {
        host.handlePendingActions();
      }
    },
    error: (err) => {
      host.logger.error(
        `Failed to ${isAuto ? "auto-save" : "save"} custom rotation set`,
        err,
      );
      host.savingCount--;
      host.cdr.detectChanges();
      onError?.();
      host.handlePendingActions();
    },
  });
}

/** Populates a rotation's heats from the server preview endpoint using the chosen built-in rotation scheme. */
export function fillRotationFromServerHelper(
  host: CustomRotationPersistenceHost,
  rotation: LocalRotation,
  rotIdx: number,
): void {
  if (!host.isEditMode || host.isFillingRotation) return;
  const numDrivers = rotation.numDrivers || 0;
  if (numDrivers <= 0 || host.internalNumLanes <= 0) return;

  const rotationType = host.getFillRotationType(rotIdx);
  host.isFillingRotation = true;
  host.dataService
    .previewHeats(
      host.selectedTrackId || "",
      rotationType,
      numDrivers,
      0,
      [],
      "",
      [],
      1,
      false,
      null,
      0,
      false,
      false,
      false,
      host.internalNumLanes,
    )
    .subscribe({
      next: (res) => {
        host.isFillingRotation = false;
        rotation.heats = convertPreviewHeatsToCustomHeats(
          res?.heats,
          host.internalNumLanes,
        );
        host.grid.clear();
        host.updateDropListConnections();
        host.commitGridEdit(rotation);
        host.cdr.detectChanges();
      },
      error: (err) => {
        host.isFillingRotation = false;
        host.logger.error("Failed to fill rotation from server", err);
        host.cdr.detectChanges();
      },
    });
}

/** Creates the UndoManager bound to the Custom Rotation Editor host state. */
export function createRotationUndoManagerHelper(
  host: CustomRotationPersistenceHost,
): UndoManager<CustomRotationState> {
  return new UndoManager<CustomRotationState>(
    {
      clonner: cloneCustomRotationState,
      equalizer: areCustomRotationStatesEqual,
      applier: (state) => {
        host.internalAssetName = state.assetName;
        host.selectedTrackId = state.selectedTrackId;
        host.internalNumLanes = state.numLanes;
        host.internalRotations = restoreRotationsWithExpandedState(
          state.rotations,
          host.internalRotations,
        );
        host.selectedTrack = host.tracks.find(
          (t: any) =>
            (t.entity_id || t.model?.entityId) === host.selectedTrackId,
        );
        host.cellPicker = null;
        host.validateAllRotationsLaneEquality();
        host.selectRotation(host.activeRotationIdx);
      },
    },
    () => ({
      assetName: host.internalAssetName,
      selectedTrackId: host.selectedTrackId,
      numLanes: host.internalNumLanes,
      rotations: host.internalRotations,
    }),
  );
}

/** Appends a new rotation card with the next available driver count and one empty heat. */
export function addRotationHelper(host: CustomRotationPersistenceHost): void {
  if (!host.isEditMode) return;
  const candidate = findAppendedRotationDriverCount(
    host.internalRotations,
    host.internalNumLanes,
  );

  if (candidate > host.numVirtualDrivers) {
    host.numVirtualDrivers = candidate;
    host.updateVirtualDriversList();
  }

  const newRot: LocalRotation = {
    numDrivers: candidate,
    description: "",
    heats: [],
    isExpanded: true,
  };
  host.internalRotations.push(newRot);
  const newIdx = host.internalRotations.length - 1;
  host.selectRotation(newIdx);
  host.cards.groups(host.internalRotations);
  host.cards.nav.setOpen(rotationCardId(newIdx), true);
  addHeatToRotationHelper(host, newRot, false);
  host.updateDropListConnections();
  host.captureState();
}

/** Removes a rotation card by index and updates active selection and nav cards. */
export function removeRotationHelper(
  host: CustomRotationPersistenceHost,
  index: number,
): void {
  if (!host.isEditMode) return;
  host.internalRotations.splice(index, 1);
  host.selectRotation(host.activeRotationIdx);
  host.syncNavCardStates();
  host.updateDropListConnections();
  host.captureState();
}

/** Appends an empty heat row to a rotation and updates drop-list/undo state. */
export function addHeatToRotationHelper(
  host: CustomRotationPersistenceHost,
  rotation: ICustomRotation,
  triggerAutoSave = true,
): void {
  if (!host.isEditMode) return;
  appendHeatToRotation(rotation, host.internalNumLanes);
  host.updateDropListConnections();
  if (triggerAutoSave) {
    host.captureState();
  } else {
    host.undoManager.captureState();
  }
}

/** Removes a heat row from a rotation, recalculates step numbers, and captures undo state. */
export function removeHeatFromRotationHelper(
  host: CustomRotationPersistenceHost,
  rotation: ICustomRotation,
  index: number,
): void {
  if (!host.isEditMode) return;
  if (rotation.heats) {
    rotation.heats.splice(index, 1);
    assignCustomRotationStepNumbers(rotation);
    host.updateDropListConnections();
    host.captureState();
  }
}

/** Processes imported JSON/RC1 rotation files into the editor state and captures undo state. */
export async function importRotationFilesHelper(
  host: CustomRotationPersistenceHost,
  event: Event,
): Promise<void> {
  if (!host.isEditMode) return;
  const input = event.target as HTMLInputElement;
  if (!input.files || input.files.length === 0) return;

  const { results, maxDriverId, maxStepUpId } = await processImportFiles(
    Array.from(input.files),
    host.internalRotations,
    host.internalNumLanes,
  );

  host.sortRotationsByDrivers();
  host.syncNavCardStates();
  if (maxDriverId > host.numVirtualDrivers) {
    host.numVirtualDrivers = maxDriverId;
    host.updateVirtualDriversList();
  }
  if (maxStepUpId > host.numStepUpDrivers) {
    host.numStepUpDrivers = maxStepUpId;
    host.updateStepUpDriversList();
  }
  host.importSummary = results;
  input.value = "";
  host.updateDropListConnections();
  host.captureState();
}
