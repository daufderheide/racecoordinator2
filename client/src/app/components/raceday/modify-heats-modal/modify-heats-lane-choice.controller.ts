import { computed, signal } from "@angular/core";
import { UndoManager } from "@app/components/shared/undo-redo-controls/undo-manager";
import { Race } from "@app/models/race";
import { RaceParticipant } from "@app/models/race_participant";
import { Track } from "@app/models/track";
import { Heat } from "@app/race/heat";

import {
  ActiveHeatSetInfo,
  GroupHeatSetStatus,
  LaneChoiceSlot,
  ModifyHeatsLaneChoiceHelper,
  StepUpHeatSetStatus,
} from "./modify-heats-lane-choice.helper";
import {
  AssignedPick,
  GroupPickSnapshot,
  LaneChoiceControllerDeps,
  LaneChoiceGroupTab,
  LaneChoiceSnapshot,
  ModifyHeatsLaneChoiceSetsHelper,
  SavedLaneChoicePick,
  SetDraftState,
} from "./modify-heats-lane-choice-sets.helper";
import {
  assignStepNumbers,
  isStepUpParticipant,
} from "./modify-heats-modal.utils";

export {
  GroupPickSnapshot,
  LaneChoiceControllerDeps,
  LaneChoiceGroupTab,
  LaneChoiceSnapshot,
  SavedLaneChoicePick,
};

export class ModifyHeatsLaneChoiceController {
  viewMode = signal<"grid" | "laneChoice">("grid");
  activeHeatSet = signal<ActiveHeatSetInfo | null>(null);
  selectionQueue = signal<RaceParticipant[]>([]);
  laneChoiceSlots = signal<LaneChoiceSlot[]>([]);
  currentPickerIndex = signal<number>(0);
  previewHeats = signal<Heat[]>([]);
  isMultiGroupMode = signal<boolean>(false);
  isMultiStepMode = signal<boolean>(false);
  isMultiSetMode = computed(
    () => this.isMultiGroupMode() || this.isMultiStepMode(),
  );
  activeSetKey = signal<string | null>(null);
  activeGroupIndex = signal<number | null>(null);
  setTabs = signal<LaneChoiceGroupTab[]>([]);
  groupTabs = computed(() => (this.isMultiGroupMode() ? this.setTabs() : []));
  assignedPicks: AssignedPick[] = [];
  private setStates = new Map<string, SetDraftState>();
  undoManager: UndoManager<LaneChoiceSnapshot>;

  currentPicker = computed(() => {
    const q = this.selectionQueue();
    const idx = this.currentPickerIndex();
    return idx < q.length ? q[idx] : null;
  });

  isAllPicksComplete = computed(() => {
    const q = this.selectionQueue();
    return q.length > 0 && this.currentPickerIndex() >= q.length;
  });

  laneSlots = computed(() =>
    this.laneChoiceSlots().filter((s) => s.type === "lane"),
  );

  sitOutSlots = computed(() =>
    this.laneChoiceSlots().filter((s) => s.type === "sitout"),
  );

  completedGroupCount = computed(
    () => this.setTabs().filter((t) => t.isApplied).length,
  );

  hasRemainingUnstartedGroups = computed(() =>
    this.setTabs().some((t) => !t.isStarted && !t.isApplied),
  );

  constructor(private deps: LaneChoiceControllerDeps) {
    this.undoManager = new UndoManager<LaneChoiceSnapshot>(
      {
        clonner: (state) =>
          ModifyHeatsLaneChoiceSetsHelper.cloneSnapshot(state),
        equalizer: (a, b) =>
          ModifyHeatsLaneChoiceSetsHelper.areSnapshotsEqual(a, b),
        applier: (state) => this.applySnapshot(state),
      },
      () => this.getSnapshot(),
    );
  }

  private getSnapshot(): LaneChoiceSnapshot {
    if (this.setStates.size > 0) {
      this.syncActiveDraftFromSignals();
      const setDrafts: Record<string, GroupPickSnapshot> = {};
      for (const [key, draft] of this.setStates.entries()) {
        setDrafts[key] = {
          currentPickerIndex: draft.currentPickerIndex,
          isApplied: draft.isApplied,
          assignedPicks: draft.assignedPicks.map((p) => ({
            participant: p.participant,
            slotId: p.slot.slotId,
            isAutoSelected: p.isAutoSelected,
            isPreAssigned: p.isPreAssigned,
          })),
        };
      }
      return {
        activeSetKey: this.activeSetKey(),
        currentPickerIndex: this.currentPickerIndex(),
        assignedPicks: this.assignedPicks.map((p) => ({
          participant: p.participant,
          slotId: p.slot.slotId,
          isAutoSelected: p.isAutoSelected,
          isPreAssigned: p.isPreAssigned,
        })),
        setDrafts,
      };
    }

    return {
      currentPickerIndex: this.currentPickerIndex(),
      assignedPicks: this.assignedPicks.map((p) => ({
        participant: p.participant,
        slotId: p.slot.slotId,
        isAutoSelected: p.isAutoSelected,
        isPreAssigned: p.isPreAssigned,
      })),
    };
  }

  private applySnapshot(state: LaneChoiceSnapshot): void {
    if (this.setStates.size > 0 && state.setDrafts) {
      const currentActive = this.activeSetKey();
      let currentChanged = false;
      let firstChangedKey: string | null = null;

      for (const [key, draft] of this.setStates.entries()) {
        const snap = state.setDrafts[key];
        if (!snap) continue;
        const hadChanges =
          draft.currentPickerIndex !== snap.currentPickerIndex ||
          draft.isApplied !== snap.isApplied ||
          draft.assignedPicks.length !== snap.assignedPicks.length ||
          draft.assignedPicks.some(
            (p, i) =>
              p.slot.slotId !== snap.assignedPicks[i]?.slotId ||
              p.participant !== snap.assignedPicks[i]?.participant,
          );
        if (hadChanges) {
          if (key === currentActive) {
            currentChanged = true;
          } else if (firstChangedKey === null) {
            firstChangedKey = key;
          }
        }
        draft.assignedPicks =
          ModifyHeatsLaneChoiceSetsHelper.reconstructPicksIntoSlots(
            draft.slots,
            snap.assignedPicks,
          );
        draft.currentPickerIndex = snap.currentPickerIndex;
        draft.isApplied = snap.isApplied;
        draft.previewHeats = this.generatePreviewHeatsForSet(
          draft.heatSet,
          draft.slots,
          draft.hasPendingPlaceholders &&
            draft.currentPickerIndex >= draft.selectionQueue.length,
        );
      }

      const targetKey = currentChanged
        ? currentActive
        : firstChangedKey !== null
          ? firstChangedKey
          : state.activeSetKey != null && this.setStates.has(state.activeSetKey)
            ? state.activeSetKey
            : currentActive;
      if (targetKey != null) {
        this.activateSetDraft(targetKey);
      }
      this.refreshSetTabs();
      return;
    }

    const slots = this.laneChoiceSlots();
    this.assignedPicks =
      ModifyHeatsLaneChoiceSetsHelper.reconstructPicksIntoSlots(
        slots,
        state.assignedPicks,
      );
    this.currentPickerIndex.set(state.currentPickerIndex);
    this.laneChoiceSlots.set([...slots]);
    this.updatePreviewHeats();
  }

  isLaneChoiceEligible(): boolean {
    return ModifyHeatsLaneChoiceHelper.isHeatEligibleForLaneChoice(
      this.deps.getLocalHeats(),
      this.deps.getRace(),
      this.deps.getCurrentHeatNumber?.() ?? 0,
      this.deps.isHeatStarted,
    );
  }

  enforceEligibility(): void {
    if (this.viewMode() === "laneChoice") {
      if (!this.isLaneChoiceEligible()) {
        this.setViewMode("grid");
      } else if (this.isMultiStepMode() || this.setStates.size > 0) {
        const activeKey = this.activeSetKey();
        const activeDraft = activeKey ? this.setStates.get(activeKey) : null;
        if (
          activeDraft &&
          activeDraft.heatSet.heatsInSet.some((h) => this.deps.isHeatStarted(h))
        ) {
          this.initLaneChoiceState();
        }
      }
    }
  }

  syncOnInitializeState(): void {
    if (this.viewMode() === "laneChoice") {
      if (this.isLaneChoiceEligible()) {
        this.initLaneChoiceState();
      } else {
        this.setViewMode("grid");
      }
    }
  }

  setViewMode(mode: "grid" | "laneChoice"): void {
    if (mode === "laneChoice" && !this.isLaneChoiceEligible()) {
      return;
    }
    this.viewMode.set(mode);
    if (mode === "laneChoice") {
      this.initLaneChoiceState();
    }
  }

  initLaneChoiceState(): void {
    const localHeats = this.deps.getLocalHeats();
    const race = this.deps.getRace();
    const track = this.deps.getTrack();

    const isStepUp =
      (race?.step_up || 0) > 0 ||
      localHeats.some(
        (h) =>
          !!h.isStepUpBoundary ||
          (h.step || 0) > 1 ||
          h.heatDrivers?.some((d) => isStepUpParticipant(d.participant)),
      );
    const isGroupRace = Boolean(race?.group_options?.enabled);

    if (isGroupRace && !isStepUp) {
      const groupSets = ModifyHeatsLaneChoiceHelper.identifyAllGroupHeatSets(
        localHeats,
        this.deps.isHeatStarted,
      );
      if (groupSets.length > 1) {
        this.initMultiGroupState(groupSets, race, track);
        return;
      }
    }

    if (isStepUp) {
      const stepSets = ModifyHeatsLaneChoiceHelper.identifyAllStepUpHeatSets(
        localHeats,
        this.deps.isHeatStarted,
      );
      if (stepSets.length > 0) {
        this.initStepUpSetsState(stepSets, race, track);
        return;
      }
    }

    this.resetMultiSetSignals();

    const activeSet = ModifyHeatsLaneChoiceHelper.identifyActiveHeatSet(
      localHeats,
      this.deps.isHeatStarted,
    );
    this.activeHeatSet.set(activeSet);

    if (!activeSet || activeSet.participants.length === 0) {
      this.clearWorkingState();
      return;
    }

    const queue = ModifyHeatsLaneChoiceHelper.getSelectionOrder(
      activeSet.participants,
      activeSet.isStepUp,
      activeSet.step,
      activeSet.heatsInSet,
    );
    this.selectionQueue.set(queue);

    if (!track) {
      return;
    }

    const slots = ModifyHeatsLaneChoiceHelper.generateSlotsForSet(
      track,
      queue.length + (activeSet.placeholders?.length || 0),
      race,
      activeSet,
      localHeats,
    );
    this.laneChoiceSlots.set(slots);
    this.assignedPicks = [];
    this.currentPickerIndex.set(0);
    this.updatePreviewHeats();
    this.undoManager.initialize({
      currentPickerIndex: 0,
      assignedPicks: [],
    });
    this.checkAutoSelect();
  }

  private initMultiGroupState(
    groupSets: GroupHeatSetStatus[],
    race: Race | undefined,
    track: Track | undefined,
  ): void {
    if (!groupSets.some((g) => !g.isStarted)) {
      this.resetMultiSetSignals();
      this.activeHeatSet.set(null);
      this.clearWorkingState();
      return;
    }

    this.isMultiGroupMode.set(true);
    this.isMultiStepMode.set(false);
    this.setStates.clear();

    if (!track) return;

    for (const gs of groupSets) {
      const draft = ModifyHeatsLaneChoiceSetsHelper.buildMultiGroupDraft(
        gs,
        track,
        race,
        this.deps,
      );
      this.setStates.set(draft.setKey, draft);
    }

    this.finalizeMultiSetInit();
  }

  private initStepUpSetsState(
    stepSets: StepUpHeatSetStatus[],
    race: Race | undefined,
    track: Track | undefined,
  ): void {
    if (!stepSets.some((s) => !s.isStarted)) {
      this.resetMultiSetSignals();
      this.activeHeatSet.set(null);
      this.clearWorkingState();
      return;
    }

    this.isMultiGroupMode.set(false);
    this.isMultiStepMode.set(stepSets.length > 1);
    this.setStates.clear();

    if (!track) return;

    for (const ss of stepSets) {
      const draft = ModifyHeatsLaneChoiceSetsHelper.buildStepUpSetDraft(
        ss,
        track,
        race,
        this.deps,
      );
      this.setStates.set(draft.setKey, draft);
    }

    this.finalizeMultiSetInit();
  }

  private finalizeMultiSetInit(): void {
    let firstPending: SetDraftState | undefined;
    let firstUnstarted: SetDraftState | undefined;
    for (const draft of this.setStates.values()) {
      if (!draft.isStarted) {
        if (!firstUnstarted) firstUnstarted = draft;
        if (!draft.isApplied && !firstPending) {
          firstPending = draft;
          break;
        }
      }
    }
    const initial = firstPending || firstUnstarted;
    if (initial) {
      this.activateSetDraft(initial.setKey);
    }

    this.refreshSetTabs();
    this.undoManager.initialize(this.getSnapshot());

    if (!this.isAllPicksComplete()) {
      this.checkAutoSelect();
    }
  }

  private resetMultiSetSignals(): void {
    this.isMultiGroupMode.set(false);
    this.isMultiStepMode.set(false);
    this.setStates.clear();
    this.activeSetKey.set(null);
    this.activeGroupIndex.set(null);
    this.setTabs.set([]);
  }

  private clearWorkingState(): void {
    this.selectionQueue.set([]);
    this.laneChoiceSlots.set([]);
    this.currentPickerIndex.set(0);
    this.previewHeats.set([]);
    this.assignedPicks = [];
  }

  selectGroup(groupIdx: number): void {
    if (!this.isMultiGroupMode()) return;
    this.selectSet(`group-${groupIdx}`);
  }

  selectSet(setKey: string): void {
    if (!this.isMultiSetMode()) return;
    if (this.activeSetKey() === setKey) return;

    const target = this.setStates.get(setKey);
    if (!target || target.isStarted) return;

    this.syncActiveDraftFromSignals();
    this.activateSetDraft(setKey);
    if (!this.isAllPicksComplete()) {
      this.checkAutoSelect();
    }
    this.refreshSetTabs();
  }

  selectNextIncompleteGroup(): boolean {
    if (!this.isMultiSetMode()) return false;
    this.syncActiveDraftFromSignals();
    for (const draft of this.setStates.values()) {
      if (!draft.isStarted && !draft.isApplied) {
        this.activateSetDraft(draft.setKey);
        if (!this.isAllPicksComplete()) {
          this.checkAutoSelect();
        }
        this.refreshSetTabs();
        return true;
      }
    }
    return false;
  }

  private activateSetDraft(setKey: string): void {
    const draft = this.setStates.get(setKey);
    if (!draft) return;
    this.activeSetKey.set(setKey);
    this.activeGroupIndex.set(this.isMultiGroupMode() ? draft.group : null);
    this.activeHeatSet.set(draft.heatSet);
    this.selectionQueue.set(draft.selectionQueue);
    this.laneChoiceSlots.set([...draft.slots]);
    this.assignedPicks = [...draft.assignedPicks];
    this.currentPickerIndex.set(draft.currentPickerIndex);
    this.previewHeats.set(draft.previewHeats);
  }

  private syncActiveDraftFromSignals(): void {
    const activeKey = this.activeSetKey();
    if (activeKey === null) return;
    const draft = this.setStates.get(activeKey);
    if (!draft) return;
    draft.slots = this.laneChoiceSlots();
    draft.assignedPicks = [...this.assignedPicks];
    draft.currentPickerIndex = this.currentPickerIndex();
    draft.previewHeats = this.previewHeats();
  }

  private refreshSetTabs(): void {
    if (!this.isMultiSetMode()) {
      this.setTabs.set([]);
      return;
    }
    this.syncActiveDraftFromSignals();
    const tabs: LaneChoiceGroupTab[] = [];
    for (const draft of this.setStates.values()) {
      const participantsCount = draft.selectionQueue.length;
      const pickedCount = draft.assignedPicks.length;
      const isComplete =
        participantsCount > 0 && draft.currentPickerIndex >= participantsCount;
      tabs.push({
        setKey: draft.setKey,
        group: draft.group,
        step: draft.step,
        label: this.resolveSetLabel(draft),
        heatsCount: draft.heatSet.heatsInSet.length,
        participantsCount,
        pickedCount,
        isStarted: draft.isStarted,
        isComplete,
        isApplied: draft.isApplied,
        needsPicks: !draft.isStarted && !draft.isApplied,
      });
    }
    this.setTabs.set(tabs);
  }

  private resolveSetLabel(draft: SetDraftState): string {
    if (this.isMultiGroupMode()) {
      return this.resolveGroupLabel(draft.group);
    }
    const isGroupRace = Boolean(this.deps.getRace()?.group_options?.enabled);
    const hasGroup = isGroupRace || draft.group > 0;
    const stepLabel =
      this.deps.getDefaultStepLabel?.(draft.step) || `Step ${draft.step}`;
    if (hasGroup) {
      return `${this.resolveGroupLabel(draft.group)} - ${stepLabel}`;
    }
    return stepLabel;
  }

  private resolveGroupLabel(groupIdx: number): string {
    const custom = this.deps.getCustomGroupName?.(groupIdx);
    if (custom) return custom;
    const defaultLabel = this.deps.getDefaultGroupLabel?.(groupIdx);
    return defaultLabel || `Group ${groupIdx + 1}`;
  }

  private getParticipantKey(p: RaceParticipant): string {
    return ModifyHeatsLaneChoiceHelper.getParticipantKey(p);
  }

  getStepUpFinishOrder(p: RaceParticipant | null | undefined): number {
    if (!p) return 0;
    const key = this.getParticipantKey(p);
    const mapOrder = key
      ? this.activeHeatSet()?.stepUpOrderMap?.get(key)
      : undefined;
    if (mapOrder && mapOrder > 0) {
      return mapOrder;
    }
    return p.stepUpIndex != null && p.stepUpIndex > 0 ? p.stepUpIndex : 0;
  }

  hasUserPicks(): boolean {
    return this.assignedPicks.some(
      (p) => !p.isPreAssigned && !p.isAutoSelected,
    );
  }

  isCurrentPicker(p: RaceParticipant | null | undefined): boolean {
    if (!p) return false;
    const current = this.currentPicker();
    if (!current) return false;
    if (p === current) return true;
    const pKey = this.getParticipantKey(p);
    const currentKey = this.getParticipantKey(current);
    return Boolean(pKey && currentKey && pKey === currentKey);
  }

  handleSlotDrop(
    draggedParticipant: RaceParticipant | undefined,
    slot: LaneChoiceSlot,
  ): boolean {
    if (!draggedParticipant || !this.isCurrentPicker(draggedParticipant)) {
      return false;
    }
    if (slot.assignedParticipant || this.isAllPicksComplete()) {
      return false;
    }
    this.selectSlot(slot);
    return true;
  }

  selectSlot(slot: LaneChoiceSlot, isAutoSelected = false): void {
    const current = this.currentPicker();
    if (!current || slot.assignedParticipant) {
      return;
    }

    slot.assignedParticipant = current;
    this.assignedPicks.push({
      participant: current,
      slot,
      isAutoSelected,
      isPreAssigned: false,
    });
    this.currentPickerIndex.update((idx) => idx + 1);
    this.laneChoiceSlots.set([...this.laneChoiceSlots()]);

    const activeKey = this.activeSetKey();
    const draft = activeKey ? this.setStates.get(activeKey) : undefined;
    if (draft) {
      draft.isApplied = false;
    }

    this.updatePreviewHeats();
    this.refreshSetTabs();
    if (!this.isAllPicksComplete()) {
      this.checkAutoSelect();
    }

    if (!isAutoSelected) {
      this.undoManager.captureState();
    }
  }

  private checkAutoSelect(): void {
    const current = this.currentPicker();
    if (!current || this.isAllPicksComplete()) {
      return;
    }

    const availableSlots = this.laneChoiceSlots().filter(
      (s) => !s.assignedParticipant,
    );
    const remainingPickers =
      this.selectionQueue().length - this.currentPickerIndex();

    if (availableSlots.length === 1 && remainingPickers === 1) {
      this.selectSlot(availableSlots[0], true);
    }
  }

  undoLastPick(): void {
    this.undoManager.undo();
  }

  undo(): void {
    this.undoManager.undo();
  }

  redo(): void {
    this.undoManager.redo();
  }

  get canUndo(): boolean {
    return this.undoManager.canUndo();
  }

  get canRedo(): boolean {
    return this.undoManager.canRedo();
  }

  resetPicks(): void {
    const activeKey = this.activeSetKey();
    const draft = activeKey ? this.setStates.get(activeKey) : undefined;

    if (!this.hasUserPicks() && !draft?.isApplied) {
      return;
    }

    const preAssignedPicks = this.assignedPicks.filter((p) => p.isPreAssigned);
    const preAssignedSlotIds = new Set(
      preAssignedPicks.map((p) => p.slot.slotId),
    );
    for (const s of this.laneChoiceSlots()) {
      if (!preAssignedSlotIds.has(s.slotId)) {
        s.assignedParticipant = null;
      }
    }
    this.assignedPicks = [...preAssignedPicks];
    this.currentPickerIndex.set(preAssignedPicks.length);
    this.laneChoiceSlots.set([...this.laneChoiceSlots()]);
    if (draft) {
      draft.isApplied = false;
    }
    this.updatePreviewHeats();
    this.refreshSetTabs();
    this.undoManager.captureState();
  }

  applyCompleteGroups(
    localHeats: Heat[],
    isStepUpEnabled: boolean,
    stepUp?: number,
  ): boolean {
    if (this.setStates.size === 0) {
      return this.applyPicks(localHeats, isStepUpEnabled, stepUp);
    }

    if (!this.isAllPicksComplete()) {
      return false;
    }

    this.syncActiveDraftFromSignals();
    let anyApplied = false;
    let activeAlreadyApplied = false;
    const activeKey = this.activeSetKey();

    for (const draft of this.setStates.values()) {
      if (draft.isStarted) continue;
      const isComplete =
        draft.selectionQueue.length > 0 &&
        draft.currentPickerIndex >= draft.selectionQueue.length;
      if (!isComplete) continue;

      if (!draft.isApplied) {
        if (this.applyDraftToHeats(localHeats, draft)) {
          draft.isApplied = true;
          this.recordDraftCompleted(draft);
          anyApplied = true;
          this.resyncSetHeatIndices(localHeats);
        }
      } else if (draft.setKey === activeKey) {
        activeAlreadyApplied = true;
      }
    }

    if (!anyApplied && !activeAlreadyApplied) {
      return false;
    }

    if (anyApplied) {
      localHeats.forEach((h, idx) => {
        h.heatNumber = idx + 1;
      });
      if (isStepUpEnabled) {
        assignStepNumbers(localHeats, stepUp);
      }
      this.resyncSetHeatIndices(localHeats);
    }

    this.refreshSetTabs();
    return true;
  }

  private recordDraftCompleted(draft: SetDraftState): void {
    const savedPicks = draft.assignedPicks.map((p) => ({
      slotId: p.slot.slotId,
      participantKey: this.getParticipantKey(p.participant),
    }));
    if (this.isMultiGroupMode()) {
      this.deps.recordCompletedGroup?.(draft.group, savedPicks);
    } else {
      this.deps.recordCompletedSet?.(draft.setKey, savedPicks);
    }
  }

  private resyncSetHeatIndices(localHeats: Heat[]): void {
    const isStepUp = this.isMultiStepMode() || this.activeHeatSet()?.isStepUp;
    for (const draft of this.setStates.values()) {
      const heatIndices: number[] = [];
      const heatsInSet: Heat[] = [];
      for (let i = 0; i < localHeats.length; i++) {
        const h = localHeats[i];
        const matches = isStepUp
          ? (h.group || 0) === draft.group && (h.step || 1) === draft.step
          : (h.group || 0) === draft.group;
        if (matches) {
          heatIndices.push(i);
          heatsInSet.push(h);
        }
      }
      draft.heatSet = {
        ...draft.heatSet,
        heatIndices,
        heatsInSet,
      };
    }
    const activeKey = this.activeSetKey();
    if (activeKey !== null) {
      const activeDraft = this.setStates.get(activeKey);
      if (activeDraft) {
        this.activeHeatSet.set(activeDraft.heatSet);
      }
    }
  }

  applyPicks(
    localHeats: Heat[],
    isStepUpEnabled: boolean,
    stepUp?: number,
  ): boolean {
    if (!this.isAllPicksComplete()) return false;
    const activeSet = this.activeHeatSet();
    if (!activeSet) return false;

    this.updatePreviewHeats();
    const newHeats = this.previewHeats();
    if (!newHeats || newHeats.length === 0) return false;

    this.spliceHeatsIntoSet(localHeats, activeSet, newHeats);

    localHeats.forEach((h, idx) => {
      h.heatNumber = idx + 1;
    });

    if (isStepUpEnabled) {
      assignStepNumbers(localHeats, stepUp);
    }

    const activeKey = this.activeSetKey();
    const draft = activeKey ? this.setStates.get(activeKey) : undefined;
    if (draft) {
      draft.isApplied = true;
      this.recordDraftCompleted(draft);
      this.resyncSetHeatIndices(localHeats);
      this.refreshSetTabs();
    }
    return true;
  }

  private applyDraftToHeats(localHeats: Heat[], draft: SetDraftState): boolean {
    const generated = this.generatePreviewHeatsForSet(
      draft.heatSet,
      draft.slots,
      draft.hasPendingPlaceholders,
    );
    if (!generated || generated.length === 0) {
      return false;
    }
    draft.previewHeats = generated;
    this.spliceHeatsIntoSet(localHeats, draft.heatSet, generated);
    return true;
  }

  private spliceHeatsIntoSet(
    localHeats: Heat[],
    activeSet: ActiveHeatSetInfo,
    newHeats: Heat[],
  ): void {
    const isContiguous = activeSet.heatIndices.every(
      (idx, i) => i === 0 || idx === activeSet.heatIndices[i - 1] + 1,
    );

    if (isContiguous) {
      const firstIdx = activeSet.heatIndices[0];
      const count = activeSet.heatIndices.length;
      localHeats.splice(firstIdx, count, ...newHeats);
      return;
    }

    const matchCount = Math.min(activeSet.heatIndices.length, newHeats.length);
    for (let i = 0; i < matchCount; i++) {
      localHeats[activeSet.heatIndices[i]] = newHeats[i];
    }
    if (activeSet.heatIndices.length > newHeats.length) {
      for (
        let i = activeSet.heatIndices.length - 1;
        i >= newHeats.length;
        i--
      ) {
        localHeats.splice(activeSet.heatIndices[i], 1);
      }
    } else if (newHeats.length > activeSet.heatIndices.length) {
      const lastIdx = activeSet.heatIndices[activeSet.heatIndices.length - 1];
      localHeats.splice(
        lastIdx + 1,
        0,
        ...newHeats.slice(activeSet.heatIndices.length),
      );
    }
  }

  updatePreviewHeats(): void {
    const activeSet = this.activeHeatSet();
    if (!activeSet) {
      return;
    }
    const activeKey = this.activeSetKey();
    const draft = activeKey ? this.setStates.get(activeKey) : undefined;
    const fillPlaceholders = Boolean(
      (draft?.hasPendingPlaceholders ||
        (!draft && (activeSet.placeholders?.length || 0) > 0)) &&
      this.isAllPicksComplete(),
    );
    const generated = this.generatePreviewHeatsForSet(
      activeSet,
      this.laneChoiceSlots(),
      fillPlaceholders,
    );
    this.previewHeats.set(generated);
  }

  private generatePreviewHeatsForSet(
    activeSet: ActiveHeatSetInfo,
    slots: LaneChoiceSlot[],
    fillPlaceholders = false,
  ): Heat[] {
    const race = this.deps.getRace();
    const track = this.deps.getTrack();
    if (!track) {
      return [];
    }

    return ModifyHeatsLaneChoiceHelper.generateHeatsFromPicksForSet(
      activeSet,
      slots,
      track,
      race,
      this.deps.getLocalHeats(),
      fillPlaceholders,
    );
  }

  getSlotForParticipant(p: RaceParticipant): LaneChoiceSlot | undefined {
    const key = this.getParticipantKey(p);
    return this.laneChoiceSlots().find((s) => {
      const occupant = s.assignedParticipant;
      if (!occupant) return false;
      return this.getParticipantKey(occupant) === key;
    });
  }

  getLaneColor(laneIndex: number): string {
    const track = this.deps.getTrack();
    return track?.lanes?.[laneIndex]?.background_color || "#38bdf8";
  }

  getHeatSetLabel(getCustomGroupName: (grpIdx: number) => string): string {
    const set = this.activeHeatSet();
    if (!set) return "";
    const isGroupRace = Boolean(this.deps.getRace()?.group_options?.enabled);
    const hasGroup = isGroupRace || set.group > 0;
    const groupIdx = isGroupRace ? set.group : set.group - 1;
    const groupName = hasGroup
      ? getCustomGroupName(groupIdx) || `Group ${groupIdx + 1}`
      : "";

    if (set.isStepUp && hasGroup) {
      return `${groupName} - Step ${set.step}`;
    }
    if (set.isStepUp) {
      return `Step ${set.step} of ${set.totalSteps}`;
    }
    if (hasGroup) {
      return groupName;
    }
    return "Heat Set";
  }
}
