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

export interface SavedLaneChoicePick {
  slotId: string;
  participantKey: string;
}

export interface LaneChoiceControllerDeps {
  getLocalHeats: () => Heat[];
  getRace: () => Race | undefined;
  getTrack: () => Track | undefined;
  getCurrentHeatNumber?: () => number;
  isHeatStarted: (h: Heat) => boolean;
  getCustomGroupName?: (groupIdx: number) => string;
  getDefaultGroupLabel?: (groupIdx: number) => string;
  getDefaultStepLabel?: (step: number) => string;
  hasCompletedGroup?: (groupIdx: number) => boolean;
  getCompletedGroupPicks?: (
    groupIdx: number,
  ) => SavedLaneChoicePick[] | undefined;
  recordCompletedGroup?: (
    groupIdx: number,
    picks: SavedLaneChoicePick[],
  ) => void;
  hasCompletedSet?: (setKey: string) => boolean;
  getCompletedSetPicks?: (setKey: string) => SavedLaneChoicePick[] | undefined;
  recordCompletedSet?: (setKey: string, picks: SavedLaneChoicePick[]) => void;
}

export interface LaneChoiceGroupTab {
  setKey: string;
  group: number;
  step: number;
  label: string;
  heatsCount: number;
  participantsCount: number;
  pickedCount: number;
  isStarted: boolean;
  isComplete: boolean;
  isApplied: boolean;
  needsPicks: boolean;
}

export interface AssignedPick {
  participant: RaceParticipant;
  slot: LaneChoiceSlot;
  isAutoSelected?: boolean;
  isPreAssigned?: boolean;
}

export interface SetDraftState {
  setKey: string;
  group: number;
  step: number;
  totalStepsInGroup: number;
  heatSet: ActiveHeatSetInfo;
  isStarted: boolean;
  isApplied: boolean;
  hasPendingPlaceholders: boolean;
  selectionQueue: RaceParticipant[];
  slots: LaneChoiceSlot[];
  assignedPicks: AssignedPick[];
  currentPickerIndex: number;
  previewHeats: Heat[];
}

export interface GroupPickSnapshot {
  currentPickerIndex: number;
  isApplied: boolean;
  assignedPicks: {
    participant: RaceParticipant;
    slotId: string;
    isAutoSelected?: boolean;
    isPreAssigned?: boolean;
  }[];
}

export interface LaneChoiceSnapshot {
  activeSetKey?: string | null;
  currentPickerIndex: number;
  assignedPicks: {
    participant: RaceParticipant;
    slotId: string;
    isAutoSelected?: boolean;
    isPreAssigned?: boolean;
  }[];
  setDrafts?: Record<string, GroupPickSnapshot>;
}

export class ModifyHeatsLaneChoiceSetsHelper {
  public static cloneSnapshot(state: LaneChoiceSnapshot): LaneChoiceSnapshot {
    const clonedDrafts: Record<string, GroupPickSnapshot> | undefined =
      state.setDrafts ? {} : undefined;
    if (state.setDrafts && clonedDrafts) {
      for (const key of Object.keys(state.setDrafts)) {
        const d = state.setDrafts[key];
        clonedDrafts[key] = {
          currentPickerIndex: d.currentPickerIndex,
          isApplied: d.isApplied,
          assignedPicks: d.assignedPicks.map((p) => ({ ...p })),
        };
      }
    }
    return {
      activeSetKey: state.activeSetKey,
      currentPickerIndex: state.currentPickerIndex,
      assignedPicks: state.assignedPicks.map((p) => ({ ...p })),
      setDrafts: clonedDrafts,
    };
  }

  public static areSnapshotsEqual(
    a: LaneChoiceSnapshot,
    b: LaneChoiceSnapshot,
  ): boolean {
    if (a.setDrafts && b.setDrafts) {
      if (a.activeSetKey !== b.activeSetKey) return false;
      const keysA = Object.keys(a.setDrafts);
      const keysB = Object.keys(b.setDrafts);
      if (keysA.length !== keysB.length) return false;
      return keysA.every((k) => {
        const da = a.setDrafts![k];
        const db = b.setDrafts![k];
        return (
          !!db &&
          da.currentPickerIndex === db.currentPickerIndex &&
          da.isApplied === db.isApplied &&
          da.assignedPicks.length === db.assignedPicks.length &&
          da.assignedPicks.every(
            (p, i) =>
              p.slotId === db.assignedPicks[i]?.slotId &&
              p.participant === db.assignedPicks[i]?.participant,
          )
        );
      });
    }
    return (
      a.currentPickerIndex === b.currentPickerIndex &&
      a.assignedPicks.length === b.assignedPicks.length &&
      a.assignedPicks.every(
        (p, i) =>
          p.slotId === b.assignedPicks[i]?.slotId &&
          p.participant === b.assignedPicks[i]?.participant,
      )
    );
  }

  public static reconstructPicksIntoSlots(
    slots: LaneChoiceSlot[],
    picks: {
      participant: RaceParticipant;
      slotId: string;
      isAutoSelected?: boolean;
      isPreAssigned?: boolean;
    }[],
  ): AssignedPick[] {
    for (const slot of slots) {
      slot.assignedParticipant = null;
    }

    const reconstructed: AssignedPick[] = [];
    for (const pick of picks) {
      const slot = slots.find((s) => s.slotId === pick.slotId);
      if (slot) {
        slot.assignedParticipant = pick.participant;
        reconstructed.push({
          participant: pick.participant,
          slot,
          isAutoSelected: pick.isAutoSelected,
          isPreAssigned: pick.isPreAssigned,
        });
      }
    }
    return reconstructed;
  }

  public static restoreSavedPicksIntoSlots(
    savedPicks: SavedLaneChoicePick[] | undefined,
    slots: LaneChoiceSlot[],
    queue: RaceParticipant[],
    assignedPicks: AssignedPick[],
    preAssignedKeys?: Set<string>,
  ): number {
    if (!savedPicks || savedPicks.length === 0) {
      return 0;
    }
    for (const pick of savedPicks) {
      const slot = slots.find((s) => s.slotId === pick.slotId);
      const participant = queue.find(
        (p) =>
          ModifyHeatsLaneChoiceHelper.getParticipantKey(p) ===
          pick.participantKey,
      );
      if (slot && participant) {
        slot.assignedParticipant = participant;
        assignedPicks.push({
          participant,
          slot,
          isPreAssigned: Boolean(preAssignedKeys?.has(pick.participantKey)),
        });
      }
    }
    if (assignedPicks.length === queue.length) {
      return queue.length;
    }
    for (const s of slots) {
      s.assignedParticipant = null;
    }
    assignedPicks.length = 0;
    return 0;
  }

  public static buildMultiGroupDraft(
    gs: GroupHeatSetStatus,
    track: Track,
    race: Race | undefined,
    deps: LaneChoiceControllerDeps,
  ): SetDraftState {
    const setKey = `group-${gs.group}`;
    const queue = ModifyHeatsLaneChoiceHelper.getSelectionOrder(
      gs.heatSet.participants,
      false,
      1,
    );
    const localHeats = deps.getLocalHeats();
    const slots = ModifyHeatsLaneChoiceHelper.generateSlotsForSet(
      track,
      queue.length,
      race,
      gs.heatSet,
      localHeats,
    );

    const isApplied =
      gs.isStarted || Boolean(deps.hasCompletedGroup?.(gs.group));
    const assignedPicks: AssignedPick[] = [];
    let currentPickerIndex = 0;

    if (isApplied && !gs.isStarted) {
      currentPickerIndex = this.restoreSavedPicksIntoSlots(
        deps.getCompletedGroupPicks?.(gs.group),
        slots,
        queue,
        assignedPicks,
      );
    }

    const previewHeats =
      isApplied && assignedPicks.length === 0
        ? gs.heatSet.heatsInSet
        : ModifyHeatsLaneChoiceHelper.generateHeatsFromPicksForSet(
            gs.heatSet,
            slots,
            track,
            race,
            localHeats,
          );

    return {
      setKey,
      group: gs.group,
      step: 1,
      totalStepsInGroup: 1,
      heatSet: gs.heatSet,
      isStarted: gs.isStarted,
      isApplied,
      hasPendingPlaceholders: false,
      selectionQueue: queue,
      slots,
      assignedPicks,
      currentPickerIndex,
      previewHeats,
    };
  }

  public static buildStepUpSetDraft(
    ss: StepUpHeatSetStatus,
    track: Track,
    race: Race | undefined,
    deps: LaneChoiceControllerDeps,
  ): SetDraftState {
    const localHeats = deps.getLocalHeats();
    const totalSeats = ss.heatSet.participants.length + ss.placeholders.length;
    const slots = ModifyHeatsLaneChoiceHelper.generateSlotsForSet(
      track,
      totalSeats,
      race,
      ss.heatSet,
      localHeats,
    );

    const completedInService = Boolean(deps.hasCompletedSet?.(ss.setKey));
    const init = this.initializeStepUpPicks(
      ss,
      slots,
      track,
      race,
      localHeats,
      completedInService ? deps.getCompletedSetPicks?.(ss.setKey) : undefined,
      ss.isStarted || completedInService,
    );

    const isComplete =
      init.queue.length > 0 && init.currentPickerIndex >= init.queue.length;
    const previewHeats =
      init.isApplied && init.assignedPicks.length === 0
        ? ss.heatSet.heatsInSet
        : ModifyHeatsLaneChoiceHelper.generateHeatsFromPicksForSet(
            ss.heatSet,
            slots,
            track,
            race,
            localHeats,
            ss.hasPendingPlaceholders && isComplete,
          );

    return {
      setKey: ss.setKey,
      group: ss.group,
      step: ss.step,
      totalStepsInGroup: ss.totalStepsInGroup,
      heatSet: ss.heatSet,
      isStarted: ss.isStarted,
      isApplied: init.isApplied,
      hasPendingPlaceholders: ss.hasPendingPlaceholders,
      selectionQueue: init.queue,
      slots,
      assignedPicks: init.assignedPicks,
      currentPickerIndex: init.currentPickerIndex,
      previewHeats,
    };
  }

  private static initializeStepUpPicks(
    ss: StepUpHeatSetStatus,
    slots: LaneChoiceSlot[],
    track: Track,
    race: Race | undefined,
    localHeats: Heat[],
    savedPicks: SavedLaneChoicePick[] | undefined,
    initiallyApplied: boolean,
  ): {
    queue: RaceParticipant[];
    assignedPicks: AssignedPick[];
    currentPickerIndex: number;
    isApplied: boolean;
  } {
    const assignedPicks: AssignedPick[] = [];
    let currentPickerIndex = 0;
    let isApplied = initiallyApplied;

    if (ss.hasPendingPlaceholders) {
      const queue = ModifyHeatsLaneChoiceHelper.getSelectionOrder(
        ss.assignedDrivers,
        false,
        1,
      );
      if (isApplied && !ss.isStarted) {
        currentPickerIndex = this.restoreSavedPicksIntoSlots(
          savedPicks,
          slots,
          queue,
          assignedPicks,
        );
        if (currentPickerIndex < queue.length) isApplied = false;
      }
      return { queue, assignedPicks, currentPickerIndex, isApplied };
    }

    if (ss.hasAdvancingDrivers) {
      return this.initializeAdvancingStepUpPicks(
        ss,
        slots,
        track,
        race,
        localHeats,
        savedPicks,
        initiallyApplied,
      );
    }

    const queue = ModifyHeatsLaneChoiceHelper.getSelectionOrder(
      ss.heatSet.participants,
      ss.heatSet.isStepUp,
      ss.heatSet.step,
      ss.heatSet.heatsInSet,
    );
    if (isApplied && !ss.isStarted) {
      currentPickerIndex = this.restoreSavedPicksIntoSlots(
        savedPicks,
        slots,
        queue,
        assignedPicks,
      );
      if (currentPickerIndex < queue.length) isApplied = false;
    }
    return { queue, assignedPicks, currentPickerIndex, isApplied };
  }

  private static initializeAdvancingStepUpPicks(
    ss: StepUpHeatSetStatus,
    slots: LaneChoiceSlot[],
    track: Track,
    race: Race | undefined,
    localHeats: Heat[],
    savedPicks: SavedLaneChoicePick[] | undefined,
    initiallyApplied: boolean,
  ): {
    queue: RaceParticipant[];
    assignedPicks: AssignedPick[];
    currentPickerIndex: number;
    isApplied: boolean;
  } {
    const assignedPicks: AssignedPick[] = [];
    const directOrdered = ModifyHeatsLaneChoiceHelper.getSelectionOrder(
      ss.assignedDrivers,
      false,
      1,
    );
    const advancingOrdered = ModifyHeatsLaneChoiceHelper.getSelectionOrder(
      ss.advancingDrivers,
      true,
      ss.step,
      ss.heatSet.heatsInSet,
    );
    const directKeys = new Set(
      directOrdered.map((p) =>
        ModifyHeatsLaneChoiceHelper.getParticipantKey(p),
      ),
    );

    if (initiallyApplied && !ss.isStarted) {
      const queue = [...directOrdered, ...advancingOrdered];
      const currentPickerIndex = this.restoreSavedPicksIntoSlots(
        savedPicks,
        slots,
        queue,
        assignedPicks,
        directKeys,
      );
      return {
        queue,
        assignedPicks,
        currentPickerIndex,
        isApplied: currentPickerIndex >= queue.length,
      };
    }

    if (!ss.isStarted) {
      const { matched, unmatched } =
        ModifyHeatsLaneChoiceHelper.matchExistingSlotsForAssignedDrivers(
          directOrdered,
          ss.heatSet.heatsInSet,
          slots,
          track,
          race,
          localHeats,
          ss.heatSet,
        );
      for (const m of matched) {
        m.slot.assignedParticipant = m.participant;
        assignedPicks.push({
          participant: m.participant,
          slot: m.slot,
          isPreAssigned: true,
        });
      }
      return {
        queue: [
          ...matched.map((m) => m.participant),
          ...unmatched,
          ...advancingOrdered,
        ],
        assignedPicks,
        currentPickerIndex: matched.length,
        isApplied: initiallyApplied,
      };
    }

    return {
      queue: [...directOrdered, ...advancingOrdered],
      assignedPicks,
      currentPickerIndex: 0,
      isApplied: initiallyApplied,
    };
  }
}
