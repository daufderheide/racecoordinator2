import { CdkDragDrop, CdkDragMove } from "@angular/cdk/drag-drop";
import { ActivatedRoute } from "@angular/router";
import { Subscription } from "rxjs";
import {
  UndoEventType,
  UndoManager,
} from "@app/components/shared/undo-redo-controls/undo-manager";
import { DataService } from "@app/data.service";
import { Driver } from "@app/models/driver";
import { Race } from "@app/models/race";
import { RaceParticipant } from "@app/models/race_participant";
import { Team } from "@app/models/team";
import { Track } from "@app/models/track";
import { RaceState } from "@app/proto/antigravity";
import { Heat } from "@app/race/heat";
import { LoggerService } from "@app/services/logger.service";
import { RaceService } from "@app/services/race.service";
import { RaceConnectionService } from "@app/services/race-connection.service";
import { TranslationService } from "@app/services/translation.service";

import {
  DropContext,
  DropResult,
  ModifyHeatsService,
} from "./modify-heats.service";
import {
  createLaneChoiceController,
  executeApplyLaneChoice,
  executeRegenerateForHost,
  handleHeatDropHelper,
  handleHeatMouseMove,
  handlePointMouseMove,
  initModifyHeatsLifecycle,
  ModifyHeatsPoolsResult,
  performAutoSave,
  refreshModifyHeatsPools,
  removeDriverFromHeatHelper,
  removeHeatHelper,
} from "./modify-heats-actions.helper";
import { ModifyHeatsLaneChoiceController } from "./modify-heats-lane-choice.controller";
import {
  getParticipantKey,
  HeatCardBounds,
  ModifyHeatsState,
  revertSaveFailure,
} from "./modify-heats-modal.utils";
import {
  addHeatToState,
  DriverHighlightManager,
  HeatDragDropController,
} from "./modify-heats-ui.helper";
import { RegenerateHeatConflictDetail } from "./modify-heats-validation.helper";

/**
 * Narrow host interface exposed by ModifyHeatsModalComponent so orchestration
 * helpers can operate on component state without inflating the component class.
 */
export interface ModifyHeatsComponentHost {
  getLocalHeats: () => Heat[];
  setLocalHeats: (heats: Heat[]) => void;
  getLocalParticipants: () => RaceParticipant[];
  setLocalParticipants: (participants: RaceParticipant[]) => void;
  getAllDrivers: () => Driver[];
  setAllDrivers: (drivers: Driver[]) => void;
  getAllTeams: () => Team[];
  setAllTeams: (teams: Team[]) => void;
  getRace: () => Race;
  getTrack: () => Track;
  getInitialHeats: () => Heat[];
  getInitialParticipants: () => RaceParticipant[];
  getCurrentHeatNumber: () => number;
  isHeatStarted: (heat: Heat) => boolean;
  isParticipantInStartedHeat: (p: RaceParticipant) => boolean;
  isStepUpEnabled: () => boolean;
  isSaving: () => boolean;
  isRecovering: () => boolean;
  setRecovering: (val: boolean) => void;
  hasUnsavedOrLocalHeats: () => boolean;
  setHasUnsavedChanges: (val: boolean) => void;
  getUndoManager: () => UndoManager<ModifyHeatsState>;
  getLaneChoice: () => ModifyHeatsLaneChoiceController;
  getHeatDragController: () => HeatDragDropController;
  getHighlightManager: () => DriverHighlightManager;
  getSelectedGroup: () => number | null;
  getSelectedStep: () => number | null;
  getDataService: () => DataService;
  modifyHeatsService: ModifyHeatsService;
  raceConnectionService: RaceConnectionService;
  raceService: RaceService;
  translationService: TranslationService;
  logger: LoggerService;
  route: ActivatedRoute;
  errorMessage: { set: (val: string | undefined) => void };
  regenerateConflicts: {
    set: (val: RegenerateHeatConflictDetail[] | null) => void;
  };
  bumpSaving: (delta: number) => void;
  showAckError: (title: string, message: string) => void;
  setPools: (pools: ModifyHeatsPoolsResult, updateDb: boolean) => void;
  refreshAllPools: (updateDb?: boolean) => void;
  onLaneCheck: (showModal?: boolean) => void;
  loadCars: () => void;
  initializeState: () => void;
  finishDataLoad: () => void;
  setRaceState: (state: RaceState) => void;
  setCurrentHeatNumber: (num: number | undefined) => void;
  detectChanges: () => void;
  markForCheck: () => void;
  getCustomGroupName: (grpIdx: number) => string;
  getValidationError: () => string | null;
  getHeatCardBounds: () => HeatCardBounds[];
  getLastStartedHeatIndex: () => number;
  autoSave: (triggeredBy?: UndoEventType, isGroupChange?: boolean) => void;
  updateSeeds: () => void;
  exitToReturnUrl: () => void;
}

export function createHostLaneChoiceController(
  host: ModifyHeatsComponentHost,
): ModifyHeatsLaneChoiceController {
  return createLaneChoiceController({
    getLocalHeats: host.getLocalHeats,
    getRace: host.getRace,
    getTrack: host.getTrack,
    getCurrentHeatNumber: host.getCurrentHeatNumber,
    isHeatStarted: host.isHeatStarted,
    getCustomGroupName: host.getCustomGroupName,
    translationService: host.translationService,
    raceService: host.raceService,
  });
}

export function initModifyHeatsHost(
  host: ModifyHeatsComponentHost,
): Subscription[] {
  return initModifyHeatsLifecycle({
    dataService: host.getDataService(),
    modifyHeatsService: host.modifyHeatsService,
    raceConnectionService: host.raceConnectionService,
    raceService: host.raceService,
    undoManager: host.getUndoManager(),
    laneChoiceUndoManager: host.getLaneChoice().undoManager,
    logger: host.logger,
    initialHeats: host.getInitialHeats(),
    initialParticipants: host.getInitialParticipants(),
    isStepUpEnabled: host.isStepUpEnabled,
    stepUp: host.getRace()?.step_up,
    setHeatsAndParticipants: (heats, participants) => {
      host.setLocalHeats(heats);
      host.setLocalParticipants(participants);
    },
    markDirtyFromSavedState: () => host.setHasUnsavedChanges(true),
    loadCars: host.loadCars,
    setAllDrivers: host.setAllDrivers,
    setAllTeams: host.setAllTeams,
    refreshAllPools: host.refreshAllPools,
    onLaneCheck: () => host.onLaneCheck(false),
    initializeState: host.initializeState,
    finishDataLoad: host.finishDataLoad,
    isRecovering: host.isRecovering,
    hasUnsavedOrLocalHeats: host.hasUnsavedOrLocalHeats,
    onRaceState: (state) => {
      host.setRaceState(state);
      host.getLaneChoice().enforceEligibility();
    },
    onCurrentHeat: (heat) => {
      host.setCurrentHeatNumber(heat?.heatNumber);
      host.getLaneChoice().enforceEligibility();
    },
    onUndoRedo: (type) => host.autoSave(type),
    onDetectChanges: host.detectChanges,
  });
}

export function refreshHostPools(
  host: ModifyHeatsComponentHost,
  updateDb = false,
): void {
  const pools = refreshModifyHeatsPools(
    host.getLocalHeats(),
    host.getLocalParticipants(),
    host.getAllDrivers(),
    host.getAllTeams(),
    host.getRace()?.step_up,
    host.getTrack()?.lanes?.length || 4,
    host.isStepUpEnabled(),
  );
  host.setPools(pools, updateDb);
}

function buildDropContext(host: ModifyHeatsComponentHost): DropContext {
  return {
    localHeats: host.getLocalHeats(),
    localParticipants: host.getLocalParticipants(),
    allDrivers: host.getAllDrivers(),
    allTeams: host.getAllTeams(),
    race: host.getRace(),
    isHeatStarted: host.isHeatStarted,
    isParticipantInStartedHeat: host.isParticipantInStartedHeat,
  };
}

export function syncAndAutoSaveHost(
  host: ModifyHeatsComponentHost,
  updateDb = false,
): void {
  host.refreshAllPools(updateDb);
  host.getUndoManager().captureState();
  host.autoSave();
}

export function applyHostMutationResult(
  host: ModifyHeatsComponentHost,
  result: DropResult,
  removedParticipant?: RaceParticipant,
): void {
  if (result.error) {
    host.showAckError(result.error.title, result.error.message);
  }
  if (result.actionTaken) {
    host.setLocalHeats(result.updatedHeats);
    host.setLocalParticipants(result.updatedParticipants);
    if (removedParticipant) {
      host
        .getHighlightManager()
        .removeDriver(getParticipantKey(removedParticipant));
    }
    host.updateSeeds();
    syncAndAutoSaveHost(host, true);
  }
}

export function handleHostDrop(
  host: ModifyHeatsComponentHost,
  event: CdkDragDrop<any>,
): void {
  applyHostMutationResult(
    host,
    host.modifyHeatsService.handleDrop(event, buildDropContext(host)),
  );
}

export function handleHostRemoveFromRacing(
  host: ModifyHeatsComponentHost,
  participant: RaceParticipant,
): void {
  if (host.isSaving()) return;
  applyHostMutationResult(
    host,
    host.modifyHeatsService.handleRemoveFromRacing(
      participant,
      buildDropContext(host),
    ),
    participant,
  );
}

export function handleHostAddFromAvailable(
  host: ModifyHeatsComponentHost,
  item: Driver | Team,
): void {
  if (host.isSaving()) return;
  applyHostMutationResult(
    host,
    host.modifyHeatsService.handleAddFromAvailable(
      item,
      buildDropContext(host),
    ),
  );
}

export function handleHostHeatHover(
  host: ModifyHeatsComponentHost,
  index: number,
): void {
  host
    .getHeatDragController()
    .onHover(
      index,
      host.getLocalHeats(),
      host.getLastStartedHeatIndex(),
      host.isHeatStarted,
    );
}

export function handleHostHeatMouseMove(
  host: ModifyHeatsComponentHost,
  index: number,
  event: MouseEvent,
): void {
  handleHeatMouseMove(
    index,
    event,
    host.getHeatDragController(),
    host.getLocalHeats(),
    host.getLastStartedHeatIndex(),
    host.isHeatStarted,
  );
}

export function handleHostGridMouseMove(
  host: ModifyHeatsComponentHost,
  event: MouseEvent,
): void {
  handlePointMouseMove(
    event.clientX,
    event.clientY,
    host.getHeatDragController(),
    host.getLocalHeats(),
    host.getLastStartedHeatIndex(),
    host.isHeatStarted,
  );
}

export function handleHostHeatDragMoved(
  host: ModifyHeatsComponentHost,
  event: CdkDragMove<Heat>,
): void {
  handlePointMouseMove(
    event.pointerPosition.x,
    event.pointerPosition.y,
    host.getHeatDragController(),
    host.getLocalHeats(),
    host.getLastStartedHeatIndex(),
    host.isHeatStarted,
  );
}

export function handleHostHeatDrop(
  host: ModifyHeatsComponentHost,
  event: CdkDragDrop<Heat[]>,
): void {
  const newHeats = handleHeatDropHelper(
    event,
    host.getHeatDragController(),
    host.getLocalHeats(),
    host.getLastStartedHeatIndex(),
    host.isHeatStarted,
    host.getHeatCardBounds,
    host.isStepUpEnabled(),
    host.getRace()?.step_up,
  );
  if (newHeats) {
    host.setLocalHeats(newHeats);
    syncAndAutoSaveHost(host);
  }
}

export function handleHostAddHeat(host: ModifyHeatsComponentHost): void {
  if (host.isSaving()) return;
  addHeatToState(
    host.getLocalHeats(),
    host.getSelectedGroup(),
    host.getSelectedStep(),
    host.getRace()?.step_up,
    host.isStepUpEnabled(),
  );
  syncAndAutoSaveHost(host);
}

export function handleHostRemoveHeat(
  host: ModifyHeatsComponentHost,
  index: number,
): void {
  if (
    !host.isSaving() &&
    removeHeatHelper(
      host.getLocalHeats(),
      index,
      host.isHeatStarted,
      host.getRace()?.step_up,
      host.isStepUpEnabled(),
    )
  ) {
    syncAndAutoSaveHost(host);
  }
}

export function handleHostRemoveFromHeat(
  host: ModifyHeatsComponentHost,
  heatIdx: number,
  laneIdx: number,
): void {
  if (
    !host.isSaving() &&
    removeDriverFromHeatHelper(
      host.getLocalHeats(),
      heatIdx,
      laneIdx,
      host.isHeatStarted,
    )
  ) {
    syncAndAutoSaveHost(host);
  }
}

export function handleHostRegenerate(host: ModifyHeatsComponentHost): void {
  executeRegenerateForHost({
    localParticipants: host.getLocalParticipants(),
    setLocalHeats: host.setLocalHeats,
    dataService: host.getDataService(),
    raceService: host.raceService,
    errorMessage: host.errorMessage,
    regenerateConflicts: host.regenerateConflicts,
    bumpSaving: host.bumpSaving,
    syncAndAutoSave: (updateDb) => syncAndAutoSaveHost(host, updateDb),
    showAckError: host.showAckError,
    markForCheck: host.markForCheck,
  });
}

export function handleHostApplyLaneChoice(
  host: ModifyHeatsComponentHost,
): void {
  executeApplyLaneChoice({
    laneChoice: host.getLaneChoice(),
    localHeats: host.getLocalHeats(),
    isStepUpEnabled: host.isStepUpEnabled(),
    stepUp: host.getRace()?.step_up,
    route: host.route,
    refreshPools: () => host.refreshAllPools(false),
    captureState: () => host.getUndoManager().captureState(),
    autoSave: () => host.autoSave("push"),
    exitToReturnUrl: host.exitToReturnUrl,
  });
}

export function performHostAutoSave(
  host: ModifyHeatsComponentHost,
  triggeredBy: UndoEventType = "push",
  isGroupChange = false,
): void {
  performAutoSave({
    validationError: host.getValidationError(),
    triggeredBy,
    isGroupChange,
    translationService: host.translationService,
    undoManager: host.getUndoManager(),
    setErrorMessage: (msg) => host.errorMessage.set(msg),
    setHasUnsavedChanges: host.setHasUnsavedChanges,
    onLaneCheck: () => host.onLaneCheck(false),
    onStartSaving: () => host.bumpSaving(1),
    onFailure: () => {
      host.setRecovering(true);
      try {
        revertSaveFailure(triggeredBy, host.getUndoManager());
      } finally {
        host.setRecovering(false);
      }
      host.setHasUnsavedChanges(false);
    },
    onComplete: () => host.bumpSaving(-1),
    localHeats: host.getLocalHeats(),
    localParticipants: host.getLocalParticipants(),
    track: host.getTrack(),
    isHeatStarted: host.isHeatStarted,
    dataService: host.getDataService(),
  });
}
