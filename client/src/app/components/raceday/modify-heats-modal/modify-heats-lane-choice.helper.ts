import { Driver } from "@app/models/driver";
import { Race } from "@app/models/race";
import { RaceParticipant } from "@app/models/race_participant";
import { Track } from "@app/models/track";
import { DriverHeatData } from "@app/race/driver_heat_data";
import { Heat } from "@app/race/heat";

import {
  LaneChoiceRotationOptions,
  ModifyHeatsLaneChoiceRotationHelper,
  SimulationResult,
} from "./modify-heats-lane-choice-rotation.helper";
import {
  createParticipantFromDriver,
  isPlaceholderParticipant,
  isStepUpParticipant,
} from "./modify-heats-modal.utils";

export {
  CustomHeatConfig,
  CustomRotationConfig,
  LaneChoiceRotationOptions,
} from "./modify-heats-lane-choice-rotation.helper";

export interface LaneChoiceSlot {
  slotId: string;
  type: "lane" | "sitout";
  laneIndex?: number; // 0-based lane index
  laneNumber?: number; // 1-based lane number
  laneColor?: string;
  laneName?: string;
  sitOutIndex?: number; // 1-based sit out number (1..N)
  entersAtHeat?: number; // 1-based heat relative to start of set
  virtualSeedIndex: number; // 0..D-1
  assignedParticipant?: RaceParticipant | null;
}

export interface ActiveHeatSetInfo {
  group: number;
  step: number;
  heatsInSet: Heat[];
  heatIndices: number[]; // indices in localHeats
  participants: RaceParticipant[];
  isStepUp: boolean;
  totalSteps: number;
  placeholders?: RaceParticipant[];
  stepUpOrderMap?: Map<string, number>;
}

export interface GroupHeatSetStatus {
  group: number;
  heatSet: ActiveHeatSetInfo;
  isStarted: boolean;
}

export interface StepUpHeatSetStatus {
  setKey: string;
  group: number;
  step: number;
  totalStepsInGroup: number;
  heatSet: ActiveHeatSetInfo;
  isStarted: boolean;
  hasPendingPlaceholders: boolean;
  hasAdvancingDrivers: boolean;
  assignedDrivers: RaceParticipant[];
  advancingDrivers: RaceParticipant[];
  placeholders: RaceParticipant[];
  stepUpOrderMap: Map<string, number>;
}

export class ModifyHeatsLaneChoiceHelper {
  public static getParticipantKey(
    p: RaceParticipant | null | undefined,
  ): string {
    if (!p) return "";
    return p.objectId || p.driver?.entity_id || p.team?.entity_id || "";
  }

  /**
   * Determines whether the current heat is eligible for setting lane choice.
   * Eligible heats are:
   * - Unstarted heats where automatic lane choice would trigger if configured
   *   (Heat 1 of the race, and the first heat of each step in step-up races)
   * - Plus the first heat a group runs in (for group races)
   * - Plus any step-up race while an unstarted step still has drivers eligible to pick.
   */
  public static isHeatEligibleForLaneChoice(
    localHeats: Heat[],
    race: Race | undefined,
    currentHeatNumber: number,
    isHeatStarted: (h: Heat) => boolean,
  ): boolean {
    if (!localHeats || localHeats.length === 0) {
      return false;
    }

    const isStepUpRace =
      (race?.step_up || 0) > 0 ||
      localHeats.some((h) => (h.step || 0) > 1 || Boolean(h.isStepUpBoundary));

    const targetHeat =
      currentHeatNumber > 0
        ? localHeats.find((h) => h.heatNumber === currentHeatNumber)
        : localHeats.find((h) => !isHeatStarted(h));

    if (targetHeat && !isHeatStarted(targetHeat)) {
      const isGroupRace = Boolean(race?.group_options?.enabled);
      const sameGroupHeats =
        isGroupRace || !race
          ? localHeats.filter((h) => (h.group || 0) === (targetHeat.group || 0))
          : localHeats;

      const heatIndex = sameGroupHeats.indexOf(targetHeat);
      if (heatIndex === 0) {
        return true;
      }

      if (isStepUpRace && heatIndex > 0) {
        const prevHeat = sameGroupHeats[heatIndex - 1];
        if (
          Boolean(prevHeat?.isStepUpBoundary) ||
          (targetHeat.step != null &&
            prevHeat?.step != null &&
            targetHeat.step > prevHeat.step)
        ) {
          return true;
        }
      }
    }

    if (isStepUpRace) {
      const stepSets = this.identifyAllStepUpHeatSets(
        localHeats,
        isHeatStarted,
      );
      if (
        stepSets.some(
          (s) =>
            !s.isStarted &&
            (s.assignedDrivers.length > 0 || s.advancingDrivers.length > 0),
        )
      ) {
        return true;
      }
    }

    return false;
  }

  /**
   * Identifies the current unstarted heat set from local heats.
   */
  public static identifyActiveHeatSet(
    localHeats: Heat[],
    isHeatStarted?: (h: Heat) => boolean,
  ): ActiveHeatSetInfo | null {
    if (!localHeats || localHeats.length === 0) {
      return null;
    }

    const checkStarted = isHeatStarted || ((h: Heat) => !!h.started);

    const firstUnstartedIdx = localHeats.findIndex((h) => !checkStarted(h));
    if (firstUnstartedIdx === -1) {
      return null;
    }

    const unstartedHeat = localHeats[firstUnstartedIdx];
    const group = unstartedHeat.group || 0;
    const step = unstartedHeat.step || 1;

    const isStepUp = localHeats.some(
      (h) => (h.step || 0) > 1 || !!h.isStepUpBoundary,
    );

    let totalSteps = 1;
    if (isStepUp) {
      const groupHeats = localHeats.filter((h) => (h.group || 0) === group);
      for (const h of groupHeats) {
        if ((h.step || 1) > totalSteps) {
          totalSteps = h.step || 1;
        }
      }
    }

    const heatIndices: number[] = [];
    const heatsInSet: Heat[] = [];

    for (let i = 0; i < localHeats.length; i++) {
      const h = localHeats[i];
      const match = isStepUp
        ? (h.group || 0) === group && (h.step || 1) === step
        : (h.group || 0) === group;

      if (match) {
        heatIndices.push(i);
        heatsInSet.push(h);
      }
    }

    const participants = this.collectDistinctParticipants(heatsInSet);
    const placeholders = isStepUp
      ? this.collectStepUpPlaceholders(heatsInSet)
      : [];
    const stepUpOrderMap = isStepUp
      ? this.getStepUpOrderMap(heatsInSet)
      : new Map<string, number>();

    return {
      group,
      step,
      heatsInSet,
      heatIndices,
      participants,
      isStepUp,
      totalSteps,
      placeholders,
      stepUpOrderMap,
    };
  }

  /**
   * Identifies all step-up heat sets across groups and steps, ordered by first appearance.
   */
  public static identifyAllStepUpHeatSets(
    localHeats: Heat[],
    isHeatStarted?: (h: Heat) => boolean,
  ): StepUpHeatSetStatus[] {
    if (!localHeats || localHeats.length === 0) {
      return [];
    }

    const checkStarted = isHeatStarted || ((h: Heat) => !!h.started);
    const setOrder: string[] = [];
    const setMap = new Map<
      string,
      { group: number; step: number; heatsInSet: Heat[]; heatIndices: number[] }
    >();
    const totalStepsByGroup = new Map<number, number>();

    for (let i = 0; i < localHeats.length; i++) {
      const h = localHeats[i];
      const group = h.group || 0;
      const step = h.step || 1;
      totalStepsByGroup.set(
        group,
        Math.max(totalStepsByGroup.get(group) || 1, step),
      );
      const mapKey = `${group}:${step}`;
      let entry = setMap.get(mapKey);
      if (!entry) {
        entry = { group, step, heatsInSet: [], heatIndices: [] };
        setMap.set(mapKey, entry);
        setOrder.push(mapKey);
      }
      entry.heatIndices.push(i);
      entry.heatsInSet.push(h);
    }

    const result: StepUpHeatSetStatus[] = [];

    for (const mapKey of setOrder) {
      const { group, step, heatsInSet, heatIndices } = setMap.get(mapKey)!;
      const participants = this.collectDistinctParticipants(heatsInSet);
      const placeholders = this.collectStepUpPlaceholders(heatsInSet);
      const stepUpOrderMap = this.getStepUpOrderMap(heatsInSet);

      const assignedDrivers = participants.filter(
        (p) => (stepUpOrderMap.get(this.getParticipantKey(p)) ?? 0) === 0,
      );
      const advancingDrivers = participants.filter(
        (p) => (stepUpOrderMap.get(this.getParticipantKey(p)) ?? 0) > 0,
      );

      const hasPendingPlaceholders = placeholders.length > 0;
      const hasAdvancingDrivers = advancingDrivers.length > 0;

      if (hasPendingPlaceholders && assignedDrivers.length === 0) {
        continue;
      }
      if (!hasPendingPlaceholders && participants.length === 0) {
        continue;
      }

      const isStarted = heatsInSet.some((h) => checkStarted(h));
      const totalStepsInGroup = totalStepsByGroup.get(group) || 1;
      const setKey = hasPendingPlaceholders
        ? `pending-group-${group}-step-${step}`
        : step > 1 && hasAdvancingDrivers
          ? `advancing-group-${group}-step-${step}`
          : `group-${group}-step-${step}`;

      result.push({
        setKey,
        group,
        step,
        totalStepsInGroup,
        isStarted,
        hasPendingPlaceholders,
        hasAdvancingDrivers,
        assignedDrivers,
        advancingDrivers,
        placeholders,
        stepUpOrderMap,
        heatSet: {
          group,
          step,
          heatsInSet,
          heatIndices,
          participants,
          isStepUp: true,
          totalSteps: totalStepsInGroup,
          placeholders,
          stepUpOrderMap,
        },
      });
    }

    return result;
  }

  /**
   * Identifies all group heat sets in a group-only race, ordered by group index.
   */
  public static identifyAllGroupHeatSets(
    localHeats: Heat[],
    isHeatStarted?: (h: Heat) => boolean,
  ): GroupHeatSetStatus[] {
    if (!localHeats || localHeats.length === 0) {
      return [];
    }

    const checkStarted = isHeatStarted || ((h: Heat) => !!h.started);
    const groupMap = new Map<
      number,
      { heatsInSet: Heat[]; heatIndices: number[] }
    >();

    for (let i = 0; i < localHeats.length; i++) {
      const h = localHeats[i];
      const g = h.group || 0;
      let entry = groupMap.get(g);
      if (!entry) {
        entry = { heatsInSet: [], heatIndices: [] };
        groupMap.set(g, entry);
      }
      entry.heatIndices.push(i);
      entry.heatsInSet.push(h);
    }

    const sortedGroups = Array.from(groupMap.keys()).sort((a, b) => a - b);
    const result: GroupHeatSetStatus[] = [];

    for (const group of sortedGroups) {
      const { heatsInSet, heatIndices } = groupMap.get(group)!;
      const participants = this.collectDistinctParticipants(heatsInSet);
      if (participants.length === 0) {
        continue;
      }
      const isStarted = heatsInSet.some((h) => checkStarted(h));
      result.push({
        group,
        isStarted,
        heatSet: {
          group,
          step: 1,
          heatsInSet,
          heatIndices,
          participants,
          isStepUp: false,
          totalSteps: 1,
        },
      });
    }

    return result;
  }

  public static countDistinctParticipants(heats: Heat[]): number {
    return this.collectDistinctParticipants(heats || []).length;
  }

  private static collectDistinctParticipants(
    heatsInSet: Heat[],
  ): RaceParticipant[] {
    const seenIds = new Set<string>();
    const participants: RaceParticipant[] = [];

    for (const h of heatsInSet) {
      for (const dhd of h.heatDrivers || []) {
        const p = dhd.participant;
        if (p && !isPlaceholderParticipant(p) && !isStepUpParticipant(p)) {
          const key = p.objectId || p.driver?.entity_id || p.team?.entity_id;
          if (key && !seenIds.has(key)) {
            seenIds.add(key);
            participants.push(p);
          }
        }
      }
    }

    return participants;
  }

  public static collectStepUpPlaceholders(
    heatsInSet: Heat[],
  ): RaceParticipant[] {
    const byIndex = new Map<number, RaceParticipant>();
    for (const h of heatsInSet || []) {
      for (const dhd of h.heatDrivers || []) {
        const p = dhd.participant;
        if (!p || !isStepUpParticipant(p)) {
          continue;
        }
        let idx =
          dhd.stepUpLaneIndex && dhd.stepUpLaneIndex > 0
            ? dhd.stepUpLaneIndex
            : p.stepUpIndex && p.stepUpIndex > 0
              ? p.stepUpIndex
              : 0;
        if (idx <= 0) {
          const match =
            p.objectId?.match(/step_up_(\d+)/i) ||
            p.driver?.entity_id?.match(/step_up_(\d+)/i);
          idx = match ? parseInt(match[1], 10) + 1 : byIndex.size + 1;
        }
        if (!byIndex.has(idx)) {
          byIndex.set(idx, p);
        }
      }
    }
    return Array.from(byIndex.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([, p]) => p);
  }

  public static getStepUpOrderMap(heatsInSet: Heat[]): Map<string, number> {
    const map = new Map<string, number>();
    for (const h of heatsInSet || []) {
      for (const dhd of h.heatDrivers || []) {
        const p = dhd.participant;
        if (!p || isPlaceholderParticipant(p) || isStepUpParticipant(p)) {
          continue;
        }
        const key = this.getParticipantKey(p);
        if (!key) {
          continue;
        }
        const order =
          dhd.stepUpLaneIndex && dhd.stepUpLaneIndex > 0
            ? dhd.stepUpLaneIndex
            : p.stepUpIndex && p.stepUpIndex > 0
              ? p.stepUpIndex
              : 0;
        if (order > 0 && !map.has(key)) {
          map.set(key, order);
        }
      }
    }
    return map;
  }

  /**
   * Determines the turn-based selection order for drivers in this heat set.
   * For step > 1 in step-up races, direct-assigned drivers choose first by seed,
   * followed by advancing drivers ordered by their finish position in the previous step.
   */
  public static getSelectionOrder(
    participants: RaceParticipant[],
    isStepUp: boolean,
    stepNumber: number,
    heatsInSet?: Heat[],
  ): RaceParticipant[] {
    const list = [...participants];

    if (!isStepUp || stepNumber <= 1) {
      list.sort((a, b) => this.compareBySeedThenName(a, b));
      return list;
    }

    const orderMap = heatsInSet
      ? this.getStepUpOrderMap(heatsInSet)
      : new Map<string, number>();
    const directSeeds: RaceParticipant[] = [];
    const stepUpDrivers: Array<{ p: RaceParticipant; order: number }> = [];

    for (const p of list) {
      const key = this.getParticipantKey(p);
      const mapOrder = key ? orderMap.get(key) : undefined;
      const order =
        mapOrder && mapOrder > 0
          ? mapOrder
          : p.stepUpIndex != null && p.stepUpIndex > 0
            ? p.stepUpIndex
            : 0;
      if (order > 0) {
        stepUpDrivers.push({ p, order });
      } else {
        directSeeds.push(p);
      }
    }

    directSeeds.sort((a, b) => this.compareBySeedThenName(a, b));
    stepUpDrivers.sort((a, b) => {
      if (a.order !== b.order) return a.order - b.order;
      return this.compareBySeedThenName(a.p, b.p);
    });

    return [...directSeeds, ...stepUpDrivers.map((entry) => entry.p)];
  }

  private static compareBySeedThenName(
    a: RaceParticipant,
    b: RaceParticipant,
  ): number {
    const seedA = a.seed != null && a.seed > 0 ? a.seed : 9999;
    const seedB = b.seed != null && b.seed > 0 ? b.seed : 9999;
    if (seedA !== seedB) return seedA - seedB;
    return (a.driver?.name || a.team?.name || "").localeCompare(
      b.driver?.name || b.team?.name || "",
    );
  }

  /**
   * Matches direct-assigned drivers in a stepped-up heat set to the lane or sit-out
   * slots they already occupy in the existing heats.
   */
  public static matchExistingSlotsForAssignedDrivers(
    assignedDrivers: RaceParticipant[],
    heatsInSet: Heat[],
    slots: LaneChoiceSlot[],
    track: Track,
    race: Race | undefined,
    localHeats: Heat[],
    heatSet: ActiveHeatSetInfo,
  ): {
    matched: Array<{ participant: RaceParticipant; slot: LaneChoiceSlot }>;
    unmatched: RaceParticipant[];
  } {
    const orderedAssigned = [...assignedDrivers].sort((a, b) =>
      this.compareBySeedThenName(a, b),
    );
    if (!heatsInSet?.length || !slots?.length) {
      return { matched: [], unmatched: orderedAssigned };
    }

    const rotationType = race?.heat_rotation_type || "RoundRobin";
    const simulatedHeats = this.simulateRotation(
      track?.lanes?.length || 0,
      slots.length,
      rotationType,
      race?.custom_rotation_sequence,
      race?.heat_times_through || 1,
      race?.reverse_heats || false,
      {
        ...this.buildRotationOptionsForSet(race, heatSet, localHeats),
        templateHeats: heatsInSet,
      },
    );

    const usedSlotIds = new Set<string>();
    const matched: Array<{
      participant: RaceParticipant;
      slot: LaneChoiceSlot;
    }> = [];
    const unmatched: RaceParticipant[] = [];

    for (const p of orderedAssigned) {
      const slot = this.findExistingSlotForParticipant(
        p,
        heatsInSet,
        slots,
        simulatedHeats,
        rotationType,
        usedSlotIds,
      );
      if (slot) {
        usedSlotIds.add(slot.slotId);
        matched.push({ participant: p, slot });
      } else {
        unmatched.push(p);
      }
    }
    return { matched, unmatched };
  }

  private static findExistingSlotForParticipant(
    p: RaceParticipant,
    heatsInSet: Heat[],
    slots: LaneChoiceSlot[],
    simulatedHeats: number[][],
    rotationType: string,
    usedSlotIds: Set<string>,
  ): LaneChoiceSlot | undefined {
    const key = this.getParticipantKey(p);
    if (!key) return undefined;

    const findDhd = (heat: Heat) =>
      heat?.heatDrivers?.find(
        (d) =>
          !isPlaceholderParticipant(d.participant) &&
          this.getParticipantKey(d.participant) === key,
      );

    const firstHeatDhd = findDhd(heatsInSet[0]);
    if (firstHeatDhd) {
      const isAllLanes =
        rotationType === "SingleHeatSoloAllLanes" ||
        rotationType === "SingleHeatSoloAllLanesAccumulate";
      return isAllLanes
        ? slots.find((s) => s.type === "lane" && !usedSlotIds.has(s.slotId))
        : slots.find(
            (s) =>
              s.type === "lane" &&
              s.laneIndex === firstHeatDhd.laneIndex &&
              !usedSlotIds.has(s.slotId),
          );
    }

    for (let hIdx = 1; hIdx < heatsInSet.length; hIdx++) {
      const dhd = findDhd(heatsInSet[hIdx]);
      if (!dhd) continue;
      const vIdx = simulatedHeats[hIdx]?.[dhd.laneIndex];
      const heatNum = heatsInSet[hIdx].heatNumber ?? hIdx + 1;
      return (
        (vIdx !== undefined && vIdx >= 0
          ? slots.find(
              (s) =>
                s.type === "sitout" &&
                !usedSlotIds.has(s.slotId) &&
                s.virtualSeedIndex === vIdx,
            )
          : undefined) ??
        slots.find(
          (s) =>
            s.type === "sitout" &&
            !usedSlotIds.has(s.slotId) &&
            s.entersAtHeat === heatNum,
        ) ??
        slots.find((s) => s.type === "sitout" && !usedSlotIds.has(s.slotId))
      );
    }
    return undefined;
  }

  public static getRotationSequence(
    numLanes: number,
    rotationType: string,
    customSequence?: number[],
  ): number[] {
    return ModifyHeatsLaneChoiceRotationHelper.getRotationSequence(
      numLanes,
      rotationType,
      customSequence,
    );
  }

  public static simulateRotation(
    numLanes: number,
    driverCount: number,
    rotationType: string,
    customSequence?: number[],
    timesThrough: number = 1,
    reverseHeats: boolean = false,
    options?: LaneChoiceRotationOptions,
  ): number[][] {
    return ModifyHeatsLaneChoiceRotationHelper.simulateRotationInternal(
      numLanes,
      driverCount,
      rotationType,
      customSequence,
      timesThrough,
      reverseHeats,
      options,
      options?.templateHeats?.length
        ? () =>
            this.extractSimulationFromTemplateHeats(
              options.templateHeats!,
              numLanes,
              options,
            )
        : undefined,
    ).heats;
  }

  private static extractSimulationFromTemplateHeats(
    templateHeats: Heat[],
    numLanes: number,
    options?: LaneChoiceRotationOptions,
  ): SimulationResult {
    const distinctParticipants =
      this.collectDistinctParticipants(templateHeats);
    const ordered = this.getSelectionOrder(
      distinctParticipants,
      Boolean(options?.isStepUp),
      options?.step ?? 1,
      templateHeats,
    );
    const placeholders = this.collectStepUpPlaceholders(templateHeats);
    const allOrdered = [...ordered, ...placeholders];
    const keyToVirtualIdx = new Map<string, number>();
    allOrdered.forEach((p, idx) => {
      const key = this.getParticipantKey(p);
      if (key) {
        keyToVirtualIdx.set(key, idx);
      }
    });

    const heats: number[][] = [];
    const meta = [];
    for (const h of templateHeats) {
      const heatLanes: number[] = new Array(numLanes).fill(-1);
      for (const dhd of h.heatDrivers || []) {
        const p = dhd.participant;
        if (!p || isPlaceholderParticipant(p)) {
          continue;
        }
        const key = this.getParticipantKey(p);
        const vIdx = key ? keyToVirtualIdx.get(key) : undefined;
        if (
          vIdx !== undefined &&
          dhd.laneIndex >= 0 &&
          dhd.laneIndex < numLanes
        ) {
          heatLanes[dhd.laneIndex] = vIdx;
        }
      }
      heats.push(heatLanes);
      meta.push({
        group: h.group ?? 0,
        step: h.step ?? 0,
        isStepUpBoundary: Boolean(h.isStepUpBoundary),
      });
    }
    return { heats, meta };
  }

  public static buildRotationOptionsForSet(
    race: Race | undefined,
    heatSet: ActiveHeatSetInfo,
    localHeats: Heat[],
  ): LaneChoiceRotationOptions {
    const totalDriverCount =
      this.countDistinctParticipants(localHeats) || heatSet.participants.length;
    const placeholders =
      heatSet.placeholders ??
      (heatSet.isStepUp
        ? this.collectStepUpPlaceholders(heatSet.heatsInSet)
        : []);
    const stepUpOrderMap =
      heatSet.stepUpOrderMap ??
      (heatSet.isStepUp
        ? this.getStepUpOrderMap(heatSet.heatsInSet)
        : undefined);
    return {
      customRotations: race?.custom_rotations,
      soloLaneIndex: race?.solo_lane_index,
      templateHeats: heatSet.heatsInSet,
      group: heatSet.group,
      step: heatSet.step,
      isStepUp: heatSet.isStepUp,
      totalDriverCount,
      stepUp: race?.step_up,
      placeholders,
      stepUpOrderMap,
    };
  }

  /**
   * Generates the available lane and sit-out slots for a heat set,
   * using the race's full rotation configuration.
   */
  public static generateSlotsForSet(
    track: Track,
    driverCount: number,
    race: Race | undefined,
    heatSet: ActiveHeatSetInfo,
    localHeats: Heat[],
  ): LaneChoiceSlot[] {
    return this.generateSlots(
      track,
      driverCount,
      race?.heat_rotation_type || "RoundRobin",
      race?.custom_rotation_sequence,
      race?.heat_times_through || 1,
      race?.reverse_heats || false,
      heatSet.heatsInSet,
      this.buildRotationOptionsForSet(race, heatSet, localHeats),
    );
  }

  /**
   * Generates the available lane and sit-out slots for a heat set,
   * with the exact 1-to-1 virtual seed mapping and sit-out entry heat hints.
   */
  public static generateSlots(
    track: Track,
    driverCount: number,
    rotationType: string,
    customSequence?: number[],
    timesThrough: number = 1,
    reverseHeats: boolean = false,
    templateHeats?: Heat[],
    options?: LaneChoiceRotationOptions,
  ): LaneChoiceSlot[] {
    const lanes = track?.lanes || [];
    const numLanes = lanes.length;
    const effectiveTemplateHeats = templateHeats ?? options?.templateHeats;
    const isStandardRoundRobinFamily =
      rotationType === "RoundRobin" ||
      rotationType === "FriendlyRoundRobin" ||
      rotationType === "EuropeanRoundRobin";
    const hasCustomRoundRobinPad =
      rotationType === "CustomRoundRobin" &&
      Boolean(customSequence && customSequence.length > 0) &&
      customSequence!.every((l) => l > 0 && l <= numLanes);
    let simDriverCount = driverCount;
    if (isStandardRoundRobinFamily) {
      simDriverCount = Math.max(driverCount, numLanes);
    } else if (hasCustomRoundRobinPad) {
      simDriverCount = Math.max(driverCount, customSequence!.length);
    }
    const simulatedHeats = this.simulateRotation(
      numLanes,
      simDriverCount,
      rotationType,
      customSequence,
      timesThrough,
      reverseHeats,
      {
        ...options,
        templateHeats: effectiveTemplateHeats,
      },
    );

    const firstHeat = simulatedHeats[0] || [];
    const slots: LaneChoiceSlot[] = [];
    const activeInFirstHeat = new Set<number>();

    for (let l = 0; l < numLanes; l++) {
      const virtualSeedIndex = firstHeat[l];
      if (
        virtualSeedIndex == null ||
        virtualSeedIndex < 0 ||
        activeInFirstHeat.has(virtualSeedIndex)
      ) {
        continue;
      }
      activeInFirstHeat.add(virtualSeedIndex);
      slots.push({
        slotId: `lane-${l + 1}`,
        type: "lane",
        laneIndex: l,
        laneNumber: l + 1,
        laneColor: lanes[l]?.background_color || "",
        laneName: `Lane ${l + 1}`,
        virtualSeedIndex,
        assignedParticipant: null,
      });
    }

    const sitOutData: Array<{
      virtualSeedIndex: number;
      entersAtHeat: number;
    }> = [];

    for (let d = 0; d < simDriverCount; d++) {
      if (!activeInFirstHeat.has(d)) {
        let entersAtHeat =
          effectiveTemplateHeats &&
          effectiveTemplateHeats[1]?.heatNumber != null
            ? effectiveTemplateHeats[1].heatNumber
            : 2;
        for (let h = 1; h < simulatedHeats.length; h++) {
          if (simulatedHeats[h].includes(d)) {
            entersAtHeat =
              effectiveTemplateHeats &&
              effectiveTemplateHeats[h]?.heatNumber != null
                ? effectiveTemplateHeats[h].heatNumber
                : h + 1;
            break;
          }
        }
        sitOutData.push({ virtualSeedIndex: d, entersAtHeat });
      }
    }

    sitOutData.sort((a, b) => a.entersAtHeat - b.entersAtHeat);

    for (let s = 0; s < sitOutData.length; s++) {
      slots.push({
        slotId: `sitout-${s + 1}`,
        type: "sitout",
        sitOutIndex: s + 1,
        entersAtHeat: sitOutData[s].entersAtHeat,
        virtualSeedIndex: sitOutData[s].virtualSeedIndex,
        assignedParticipant: null,
      });
    }

    return slots;
  }

  /**
   * Applies the user-assigned lane choices to generate the new heats for a heat set.
   */
  public static generateHeatsFromPicksForSet(
    heatSet: ActiveHeatSetInfo,
    slots: LaneChoiceSlot[],
    track: Track,
    race: Race | undefined,
    localHeats: Heat[],
    fillPlaceholders = false,
  ): Heat[] {
    const options = this.buildRotationOptionsForSet(race, heatSet, localHeats);
    options.fillPlaceholders = fillPlaceholders;
    return this.generateHeatsFromPicks(
      heatSet.heatsInSet,
      slots,
      track,
      race?.heat_rotation_type || "RoundRobin",
      race?.custom_rotation_sequence,
      race?.heat_times_through || 1,
      race?.reverse_heats || false,
      options,
    );
  }

  /**
   * Applies the user-assigned lane choices to generate the new heats for the set.
   */
  public static generateHeatsFromPicks(
    heatsInSet: Heat[],
    slots: LaneChoiceSlot[],
    track: Track,
    rotationType: string,
    customSequence?: number[],
    timesThrough: number = 1,
    reverseHeats: boolean = false,
    options?: LaneChoiceRotationOptions,
  ): Heat[] {
    const numLanes = track?.lanes?.length || 0;
    const orderedParticipants = this.buildOrderedParticipantsForSet(
      slots,
      options,
    );
    const effectiveTemplateHeats = options?.templateHeats ?? heatsInSet;
    const mergedOptions: LaneChoiceRotationOptions = {
      ...options,
      templateHeats: effectiveTemplateHeats,
    };
    const { heats: simulatedHeats, meta: simulatedMeta } =
      ModifyHeatsLaneChoiceRotationHelper.simulateRotationInternal(
        numLanes,
        slots.length,
        rotationType,
        customSequence,
        timesThrough,
        reverseHeats,
        mergedOptions,
        effectiveTemplateHeats?.length
          ? () =>
              this.extractSimulationFromTemplateHeats(
                effectiveTemplateHeats,
                numLanes,
                mergedOptions,
              )
          : undefined,
      );

    return simulatedHeats.map((laneOccupants, hIdx) =>
      this.buildGeneratedHeat(
        hIdx,
        laneOccupants,
        numLanes,
        orderedParticipants,
        heatsInSet[hIdx],
        simulatedMeta[hIdx],
        options,
      ),
    );
  }

  private static buildOrderedParticipantsForSet(
    slots: LaneChoiceSlot[],
    options?: LaneChoiceRotationOptions,
  ): Array<RaceParticipant | null> {
    const orderedParticipants: Array<RaceParticipant | null> = new Array(
      slots.length,
    ).fill(null);
    for (const slot of slots) {
      if (slot.assignedParticipant && slot.virtualSeedIndex >= 0) {
        orderedParticipants[slot.virtualSeedIndex] = slot.assignedParticipant;
      }
    }
    if (options?.fillPlaceholders && options.placeholders?.length) {
      const unassignedSlots = slots.filter(
        (s) => !s.assignedParticipant && s.virtualSeedIndex >= 0,
      );
      for (
        let i = 0;
        i < options.placeholders.length && i < unassignedSlots.length;
        i++
      ) {
        const vIdx = unassignedSlots[i].virtualSeedIndex;
        if (
          vIdx >= 0 &&
          vIdx < slots.length &&
          orderedParticipants[vIdx] === null
        ) {
          orderedParticipants[vIdx] = options.placeholders[i];
        }
      }
    }
    return orderedParticipants;
  }

  private static buildGeneratedHeat(
    hIdx: number,
    laneOccupants: number[],
    numLanes: number,
    orderedParticipants: Array<RaceParticipant | null>,
    templateHeat: Heat | undefined,
    heatMeta: { group?: number; step?: number; isStepUpBoundary?: boolean },
    options?: LaneChoiceRotationOptions,
  ): Heat {
    const objectId = templateHeat?.objectId || `gen-heat-${hIdx}-${Date.now()}`;
    const heatDrivers: DriverHeatData[] = [];

    for (let l = 0; l < numLanes; l++) {
      const dummyIdx = laneOccupants[l];
      const participant = dummyIdx >= 0 ? orderedParticipants[dummyIdx] : null;
      if (participant) {
        const dhd = new DriverHeatData(
          `dhd-${objectId}-lane-${l}`,
          participant,
          l,
          participant.driver,
        );
        if (isStepUpParticipant(participant)) {
          dhd.stepUpLaneIndex = participant.stepUpIndex || 1;
        } else if (options?.stepUpOrderMap) {
          const key = this.getParticipantKey(participant);
          dhd.stepUpLaneIndex = (key && options.stepUpOrderMap.get(key)) || 0;
        }
        heatDrivers.push(dhd);
      } else {
        const emptyP = createParticipantFromDriver(
          new Driver("EMPTY_LANE", "Empty", "Empty"),
        );
        heatDrivers.push(
          new DriverHeatData(`dhd-empty-${objectId}-lane-${l}`, emptyP, l),
        );
      }
    }

    const heat = new Heat(
      objectId,
      templateHeat?.heatNumber ?? hIdx + 1,
      heatDrivers,
    );
    heat.group = templateHeat?.group ?? heatMeta?.group ?? 0;
    heat.step = templateHeat?.step ?? heatMeta?.step ?? 0;
    heat.isStepUpBoundary =
      templateHeat?.isStepUpBoundary ?? heatMeta?.isStepUpBoundary ?? false;
    return heat;
  }
}
