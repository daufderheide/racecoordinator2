import { CdkDragDrop, CdkDragMove } from "@angular/cdk/drag-drop";
import { of, throwError } from "rxjs";
import { Driver } from "@app/models/driver";
import { Race } from "@app/models/race";
import { RaceParticipant } from "@app/models/race_participant";
import { Team } from "@app/models/team";
import { Track } from "@app/models/track";
import { RaceState } from "@app/proto/antigravity";
import { DriverHeatData } from "@app/race/driver_heat_data";
import { Heat } from "@app/race/heat";

import {
  applyHostMutationResult,
  createHostLaneChoiceController,
  handleHostAddFromAvailable,
  handleHostAddHeat,
  handleHostApplyLaneChoice,
  handleHostDrop,
  handleHostGridMouseMove,
  handleHostHeatDragMoved,
  handleHostHeatDrop,
  handleHostHeatHover,
  handleHostHeatMouseMove,
  handleHostRegenerate,
  handleHostRemoveFromHeat,
  handleHostRemoveFromRacing,
  handleHostRemoveHeat,
  initModifyHeatsHost,
  ModifyHeatsComponentHost,
  performHostAutoSave,
  refreshHostPools,
  syncAndAutoSaveHost,
} from "./modify-heats-host.helper";
import { HeatDragDropController } from "./modify-heats-ui.helper";

function createParticipant(
  id: string,
  name: string,
  seed = 1,
): RaceParticipant {
  const driver = new Driver(id, name, name);
  return new RaceParticipant(`p-${id}`, driver, 0, 0, 0, 0, 0, 0, 0, 0, seed);
}

describe("modify-heats-host.helper", () => {
  let localHeats: Heat[];
  let localParticipants: RaceParticipant[];
  let allDrivers: Driver[];
  let allTeams: Team[];
  let savingFlag: boolean;
  let recoveringFlag: boolean;
  let hasUnsavedChanges: boolean;
  let errorVal: string | undefined;
  let conflictsVal: any[] | null;
  let mockHost: ModifyHeatsComponentHost;
  let mockUndoManager: any;
  let mockLaneChoice: any;
  let heatDragController: HeatDragDropController;
  let mockHighlightManager: any;
  let mockDataService: any;
  let mockModifyHeatsService: any;
  let mockRaceService: any;
  let mockRaceConnectionService: any;
  let mockTranslationService: any;

  beforeEach(() => {
    const p1 = createParticipant("d1", "Alice", 1);
    const p2 = createParticipant("d2", "Bob", 2);
    allDrivers = [p1.driver!, p2.driver!];
    allTeams = [];
    localParticipants = [p1, p2];
    localHeats = [
      new Heat("h1", 1, [new DriverHeatData("dhd1", p1, 0)], [], false),
      new Heat("h2", 2, [new DriverHeatData("dhd2", p2, 0)], [], false),
    ];
    savingFlag = false;
    recoveringFlag = false;
    hasUnsavedChanges = false;
    errorVal = undefined;
    conflictsVal = null;

    mockUndoManager = {
      captureState: jasmine.createSpy("captureState"),
      undo: jasmine.createSpy("undo"),
      redo: jasmine.createSpy("redo"),
      clearRedo: jasmine.createSpy("clearRedo"),
      hasChanges: jasmine.createSpy("hasChanges").and.returnValue(false),
      resetTracking: jasmine.createSpy("resetTracking"),
      stateCommitted$: of(),
    };
    mockLaneChoice = {
      undoManager: { stateCommitted$: of() },
      enforceEligibility: jasmine.createSpy("enforceEligibility"),
      applyCompleteGroups: jasmine
        .createSpy("applyCompleteGroups")
        .and.returnValue(true),
      isMultiSetMode: jasmine
        .createSpy("isMultiSetMode")
        .and.returnValue(false),
      hasRemainingUnstartedGroups: jasmine
        .createSpy("hasRemainingUnstartedGroups")
        .and.returnValue(false),
      selectNextIncompleteGroup: jasmine.createSpy("selectNextIncompleteGroup"),
      setViewMode: jasmine.createSpy("setViewMode"),
    };
    heatDragController = new HeatDragDropController();
    mockHighlightManager = {
      removeDriver: jasmine.createSpy("removeDriver"),
    };
    mockDataService = {
      openModifyHeats: jasmine
        .createSpy("openModifyHeats")
        .and.returnValue(of({})),
      getDrivers: jasmine
        .createSpy("getDrivers")
        .and.returnValue(of(allDrivers)),
      getTeams: jasmine.createSpy("getTeams").and.returnValue(of([])),
      modifyHeats: jasmine
        .createSpy("modifyHeats")
        .and.returnValue(of({ success: true })),
      regenerateHeats: jasmine.createSpy("regenerateHeats").and.returnValue(
        of({
          success: true,
          heats: [
            { objectId: "h1", heatNumber: 1, standings: [], heatDrivers: [] },
          ],
        }),
      ),
    };
    mockModifyHeatsService = {
      restoreState: jasmine.createSpy("restoreState").and.returnValue(null),
      handleDrop: jasmine
        .createSpy("handleDrop")
        .and.returnValue({ actionTaken: false }),
      handleRemoveFromRacing: jasmine
        .createSpy("handleRemoveFromRacing")
        .and.returnValue({ actionTaken: false }),
      handleAddFromAvailable: jasmine
        .createSpy("handleAddFromAvailable")
        .and.returnValue({ actionTaken: false }),
    };
    mockRaceService = {
      heats$: of([]),
      currentHeat$: of(null),
      getRace: () =>
        ({
          entity_id: "r1",
          step_up: 0,
          group_options: { enabled: false },
        }) as unknown as Race,
      resetLaneChoiceCompletedGroups: jasmine.createSpy(
        "resetLaneChoiceCompletedGroups",
      ),
    };
    mockRaceConnectionService = {
      connect: jasmine.createSpy("connect"),
      raceState$: of(RaceState.NOT_STARTED),
    };
    mockTranslationService = {
      translate: jasmine.createSpy("translate").and.callFake((k: string) => k),
    };

    mockHost = {
      getLocalHeats: () => localHeats,
      setLocalHeats: (h) => (localHeats = h),
      getLocalParticipants: () => localParticipants,
      setLocalParticipants: (p) => (localParticipants = p),
      getAllDrivers: () => allDrivers,
      setAllDrivers: (d) => (allDrivers = d),
      getAllTeams: () => allTeams,
      setAllTeams: (t) => (allTeams = t),
      getRace: () => mockRaceService.getRace(),
      getTrack: () =>
        ({
          lanes: [{ entity_id: "l1" }, { entity_id: "l2" }],
        }) as unknown as Track,
      getInitialHeats: () => localHeats,
      getInitialParticipants: () => localParticipants,
      getCurrentHeatNumber: () => 1,
      isHeatStarted: (h) => !!h.started,
      isParticipantInStartedHeat: () => false,
      isStepUpEnabled: () => false,
      isSaving: () => savingFlag,
      isRecovering: () => recoveringFlag,
      setRecovering: (v) => (recoveringFlag = v),
      hasUnsavedOrLocalHeats: () => false,
      setHasUnsavedChanges: (v) => (hasUnsavedChanges = v),
      getUndoManager: () => mockUndoManager,
      getLaneChoice: () => mockLaneChoice,
      getHeatDragController: () => heatDragController,
      getHighlightManager: () => mockHighlightManager,
      getSelectedGroup: () => null,
      getSelectedStep: () => null,
      getDataService: () => mockDataService,
      modifyHeatsService: mockModifyHeatsService,
      raceConnectionService: mockRaceConnectionService,
      raceService: mockRaceService,
      translationService: mockTranslationService,
      logger: {
        debug: jasmine.createSpy("debug"),
        error: jasmine.createSpy("error"),
      } as any,
      route: { snapshot: { queryParamMap: { get: () => null } } } as any,
      errorMessage: { set: (v) => (errorVal = v) },
      regenerateConflicts: { set: (v) => (conflictsVal = v) },
      bumpSaving: jasmine.createSpy("bumpSaving"),
      showAckError: jasmine.createSpy("showAckError"),
      setPools: jasmine.createSpy("setPools"),
      refreshAllPools: jasmine.createSpy("refreshAllPools"),
      onLaneCheck: jasmine.createSpy("onLaneCheck"),
      loadCars: jasmine.createSpy("loadCars"),
      initializeState: jasmine.createSpy("initializeState"),
      finishDataLoad: jasmine.createSpy("finishDataLoad"),
      setRaceState: jasmine.createSpy("setRaceState"),
      setCurrentHeatNumber: jasmine.createSpy("setCurrentHeatNumber"),
      detectChanges: jasmine.createSpy("detectChanges"),
      markForCheck: jasmine.createSpy("markForCheck"),
      getCustomGroupName: (i) => `Group ${i + 1}`,
      getValidationError: () => null,
      getHeatCardBounds: () => [],
      getLastStartedHeatIndex: () => -1,
      autoSave: jasmine.createSpy("autoSave"),
      updateSeeds: jasmine.createSpy("updateSeeds"),
      exitToReturnUrl: jasmine.createSpy("exitToReturnUrl"),
    };
  });

  it("createHostLaneChoiceController should create a controller bound to host", () => {
    const controller = createHostLaneChoiceController(mockHost);
    expect(controller).toBeDefined();
    expect(controller.viewMode()).toBe("grid");
  });

  it("initModifyHeatsHost should initialize lifecycle and return subscriptions", () => {
    const subs = initModifyHeatsHost(mockHost);
    expect(subs.length).toBeGreaterThan(0);
    expect(mockDataService.openModifyHeats).toHaveBeenCalled();
    expect(mockHost.loadCars).toHaveBeenCalled();
    expect(mockHost.initializeState).toHaveBeenCalled();
    expect(mockHost.finishDataLoad).toHaveBeenCalled();
    subs.forEach((s) => s.unsubscribe());
  });

  it("refreshHostPools should compute pools and call setPools", () => {
    refreshHostPools(mockHost, true);
    expect(mockHost.setPools).toHaveBeenCalledWith(
      jasmine.objectContaining({
        driverPool: jasmine.any(Array),
        dropListIds: jasmine.any(Array),
      }),
      true,
    );
  });

  it("syncAndAutoSaveHost should refresh pools, capture undo state, and autoSave", () => {
    syncAndAutoSaveHost(mockHost, true);
    expect(mockHost.refreshAllPools).toHaveBeenCalledWith(true);
    expect(mockUndoManager.captureState).toHaveBeenCalled();
    expect(mockHost.autoSave).toHaveBeenCalled();
  });

  describe("applyHostMutationResult and mutation handlers", () => {
    it("should show ack error and update state when actionTaken is true", () => {
      const updatedHeats = [localHeats[0]];
      const updatedParticipants = [localParticipants[0]];
      const removed = localParticipants[1];

      applyHostMutationResult(
        mockHost,
        {
          actionTaken: true,
          updatedHeats,
          updatedParticipants,
          error: { title: "Warn", message: "Msg" },
        },
        removed,
      );

      expect(mockHost.showAckError).toHaveBeenCalledWith("Warn", "Msg");
      expect(localHeats).toEqual(updatedHeats);
      expect(localParticipants).toEqual(updatedParticipants);
      expect(mockHighlightManager.removeDriver).toHaveBeenCalled();
      expect(mockHost.updateSeeds).toHaveBeenCalled();
      expect(mockHost.autoSave).toHaveBeenCalled();
    });

    it("handleHostDrop should delegate to modifyHeatsService.handleDrop", () => {
      const dropEvent = {} as CdkDragDrop<any>;
      handleHostDrop(mockHost, dropEvent);
      expect(mockModifyHeatsService.handleDrop).toHaveBeenCalledWith(
        dropEvent,
        jasmine.objectContaining({ localHeats, localParticipants }),
      );
    });

    it("handleHostRemoveFromRacing should skip when saving and delegate otherwise", () => {
      savingFlag = true;
      handleHostRemoveFromRacing(mockHost, localParticipants[0]);
      expect(
        mockModifyHeatsService.handleRemoveFromRacing,
      ).not.toHaveBeenCalled();

      savingFlag = false;
      handleHostRemoveFromRacing(mockHost, localParticipants[0]);
      expect(mockModifyHeatsService.handleRemoveFromRacing).toHaveBeenCalled();
    });

    it("handleHostAddFromAvailable should skip when saving and delegate otherwise", () => {
      savingFlag = true;
      handleHostAddFromAvailable(mockHost, allDrivers[0]);
      expect(
        mockModifyHeatsService.handleAddFromAvailable,
      ).not.toHaveBeenCalled();

      savingFlag = false;
      handleHostAddFromAvailable(mockHost, allDrivers[0]);
      expect(mockModifyHeatsService.handleAddFromAvailable).toHaveBeenCalled();
    });
  });

  describe("heat drag and drop handlers", () => {
    it("should forward hover, mouse move, grid move, and drag move to HeatDragDropController", () => {
      spyOn(heatDragController, "onHover");
      spyOn(heatDragController, "updateCardHover");
      spyOn(heatDragController, "updatePointHover");
      heatDragController.isDraggingHeat = true;

      handleHostHeatHover(mockHost, 1);
      expect(heatDragController.onHover).toHaveBeenCalled();

      handleHostHeatMouseMove(mockHost, 0, new MouseEvent("mousemove"));
      expect(heatDragController.updateCardHover).toHaveBeenCalled();

      handleHostGridMouseMove(mockHost, new MouseEvent("mousemove"));
      expect(heatDragController.updatePointHover).toHaveBeenCalled();

      handleHostHeatDragMoved(mockHost, {
        pointerPosition: { x: 10, y: 20 },
      } as CdkDragMove<Heat>);
      expect(heatDragController.updatePointHover).toHaveBeenCalledTimes(2);
    });

    it("handleHostHeatDrop should update heats and autoSave when reordered", () => {
      const reordered = [localHeats[1], localHeats[0]];
      spyOn(heatDragController, "handleDrop").and.returnValue({
        reordered: true,
        newHeats: reordered,
      });

      handleHostHeatDrop(mockHost, {} as CdkDragDrop<Heat[]>);
      expect(localHeats).toEqual(reordered);
      expect(mockHost.autoSave).toHaveBeenCalled();
    });
  });

  describe("heat add/remove and regenerate handlers", () => {
    it("handleHostAddHeat should add a heat when not saving", () => {
      const before = localHeats.length;
      savingFlag = true;
      handleHostAddHeat(mockHost);
      expect(localHeats.length).toBe(before);

      savingFlag = false;
      handleHostAddHeat(mockHost);
      expect(localHeats.length).toBe(before + 1);
      expect(mockHost.autoSave).toHaveBeenCalled();
    });

    it("handleHostRemoveHeat should remove an unstarted heat", () => {
      const before = localHeats.length;
      handleHostRemoveHeat(mockHost, 1);
      expect(localHeats.length).toBe(before - 1);
      expect(mockHost.autoSave).toHaveBeenCalled();
    });

    it("handleHostRemoveFromHeat should remove a driver from an unstarted heat", () => {
      handleHostRemoveFromHeat(mockHost, 0, 0);
      expect(localHeats[0].heatDrivers.length).toBe(0);
      expect(mockHost.autoSave).toHaveBeenCalled();
    });

    it("handleHostRegenerate should clear error/conflicts and regenerate heats", () => {
      errorVal = "previous";
      conflictsVal = [{ heatNumber: 1 }];
      handleHostRegenerate(mockHost);
      expect(errorVal).toBeUndefined();
      expect(conflictsVal).toBeNull();
      expect(mockHost.autoSave).toHaveBeenCalled();
    });
  });

  it("handleHostApplyLaneChoice should apply lane choice and switch back to grid", () => {
    handleHostApplyLaneChoice(mockHost);
    expect(mockLaneChoice.applyCompleteGroups).toHaveBeenCalled();
    expect(mockHost.refreshAllPools).toHaveBeenCalledWith(false);
    expect(mockUndoManager.captureState).toHaveBeenCalled();
    expect(mockHost.autoSave).toHaveBeenCalledWith("push");
    expect(mockLaneChoice.setViewMode).toHaveBeenCalledWith("grid");
  });

  describe("performHostAutoSave", () => {
    it("should save successfully when validation passes", () => {
      performHostAutoSave(mockHost, "push", false);
      expect(errorVal).toBeUndefined();
      expect(mockHost.onLaneCheck).toHaveBeenCalledWith(false);
      expect(mockDataService.modifyHeats).toHaveBeenCalled();
      expect(hasUnsavedChanges).toBeFalse();
    });

    it("should revert on save failure without leaving recovering true", () => {
      mockDataService.modifyHeats.and.returnValue(
        throwError(() => new Error("Save error")),
      );
      performHostAutoSave(mockHost, "push", false);
      expect(recoveringFlag).toBeFalse();
      expect(hasUnsavedChanges).toBeFalse();
      expect(mockUndoManager.undo).toHaveBeenCalled();
    });
  });
});
