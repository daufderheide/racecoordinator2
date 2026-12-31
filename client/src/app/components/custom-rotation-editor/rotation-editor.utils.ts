import { CdkDragDrop } from "@angular/cdk/drag-drop";
import { EditorCardNav } from "@app/components/shared/editor-section-nav/editor-card-nav";
import { getEditorToolbarHelpStep } from "@app/components/shared/toolbar/toolbar.component";
import { CustomRotationSet } from "@app/models/custom-rotation-set";
import {
  IAssetMessage,
  ICustomHeat,
  ICustomRotation,
} from "@app/proto/antigravity";

export interface FillRotationOption {
  value: string;
  labelKey: string;
}

export const BUILTIN_FILL_ROTATION_OPTIONS: readonly FillRotationOption[] = [
  { value: "RoundRobin", labelKey: "RE_ROTATION_ROUND_ROBIN" },
  { value: "FriendlyRoundRobin", labelKey: "RE_ROTATION_FRIENDLY_ROUND_ROBIN" },
  { value: "EuropeanRoundRobin", labelKey: "RE_ROTATION_EUROPEAN_ROUND_ROBIN" },
  { value: "SingleHeat", labelKey: "RE_ROTATION_SINGLE_HEAT" },
  { value: "SingleHeatSolo", labelKey: "RE_ROTATION_SINGLE_HEAT_SOLO" },
  {
    value: "SingleHeatSoloAllLanes",
    labelKey: "RE_ROTATION_SINGLE_HEAT_SOLO_ALL_LANES",
  },
];

/** Converts `/api/heats/preview` heats from the server into CustomHeat entries. */
export function convertPreviewHeatsToCustomHeats(
  previewHeats: any[],
  numLanes: number,
): ICustomHeat[] {
  const lanesCount = Math.max(0, Math.floor(numLanes || 0));
  return (Array.isArray(previewHeats) ? previewHeats : []).map((h) => {
    const lanes = Array.isArray(h?.lanes) ? h.lanes : [];
    const driverIndices = Array.from({ length: lanesCount }, (_, idx) => {
      const lane = lanes[idx];
      if (!lane) return 0;
      if (lane.isStepUp && typeof lane.stepUpIndex === "number") {
        return -(Math.abs(lane.stepUpIndex) + 1);
      }
      const num = Number(lane.driverNumber ?? 0);
      return Number.isFinite(num) && num > 0 ? Math.floor(num) : 0;
    });
    return {
      driverIndices,
      group: typeof h?.group === "number" ? h.group : 0,
      isStepUpBoundary: !!h?.isStepUpBoundary,
      step: typeof h?.step === "number" && h.step > 0 ? h.step : 1,
    };
  });
}
import { GuideStep } from "@app/services/help.service";
import { LoggerService } from "@app/services/logger.service";
import { TranslationService } from "@app/services/translation.service";
import { deepCopy } from "@app/utils/clone.utils";

import {
  assignCustomRotationStepNumbers,
  buildRotationsAssetExportJson,
  buildSingleRotationExportJson,
  downloadJsonFile,
  findSortedInsertionIndex,
  LocalRotation,
  sortRotationsByDrivers,
} from "./rotation-export.utils";
import { filterRotationHeats } from "./rotation-filter.helper";

export interface VirtualDriver {
  id: number;
  name: string;
}

export interface StepUpDriver {
  id: number;
  stepUpIndex: number;
  name: string;
}

export function generateVirtualDrivers(count: number): VirtualDriver[] {
  const list: VirtualDriver[] = [];
  for (let i = 1; i <= count; i++) {
    list.push({ id: i, name: `Driver ${i}` });
  }
  return list;
}

export function generateStepUpDrivers(count: number): StepUpDriver[] {
  const list: StepUpDriver[] = [];
  for (let i = 1; i <= count; i++) {
    list.push({
      id: -i,
      stepUpIndex: i,
      name: `Step-Up ${i}`,
    });
  }
  return list;
}

export function calculateMaxDriverAndStepUp(rotations: LocalRotation[]): {
  maxDriverId: number;
  maxStepUpId: number;
} {
  let maxDriverId = 0;
  let maxStepUpId = 0;
  rotations.forEach((rot) => {
    if (rot.numDrivers && rot.numDrivers > maxDriverId) {
      maxDriverId = rot.numDrivers;
    }
    rot.heats?.forEach((heat) => {
      heat.driverIndices?.forEach((id) => {
        if (id && id > maxDriverId) {
          maxDriverId = id;
        } else if (id && id < 0) {
          const stepUpIdx = -id;
          if (stepUpIdx > maxStepUpId) {
            maxStepUpId = stepUpIdx;
          }
        }
      });
    });
  });
  return { maxDriverId, maxStepUpId };
}

export function buildHeatDropListIds(
  rotations: LocalRotation[],
  numLanes: number,
  isHeatsOpen?: (rotIdx: number) => boolean,
): string[] {
  const ids: string[] = [];
  rotations.forEach((rot, rotIdx) => {
    if (rot.isExpanded && (!isHeatsOpen || isHeatsOpen(rotIdx))) {
      rot.heats?.forEach((h, hIdx) => {
        for (let lIdx = 0; lIdx < numLanes; lIdx++) {
          ids.push(`rot-${rotIdx}-heat-${hIdx}-lane-${lIdx}`);
        }
      });
    }
  });
  return ids;
}

export function adjustHeatLanes(
  rotations: LocalRotation[],
  numLanes: number,
): void {
  rotations.forEach((rot) => {
    rot.heats?.forEach((heat) => {
      const currentIndices = heat.driverIndices || [];
      if (currentIndices.length < numLanes) {
        heat.driverIndices = [
          ...currentIndices,
          ...new Array(numLanes - currentIndices.length).fill(0),
        ];
      } else if (currentIndices.length > numLanes) {
        heat.driverIndices = currentIndices.slice(0, numLanes);
      }
    });
  });
}

export function generateUniqueRotationSetName(
  baseName: string = "New Custom Rotation Set",
  allSets: CustomRotationSet[],
  forceSuffix: boolean = false,
): string {
  const pattern = /(_\d+)$/;
  const base =
    (baseName || "").replace(pattern, "").trim() || "New Custom Rotation Set";
  let counter = forceSuffix ? 1 : 0;
  while (true) {
    const candidate = counter === 0 ? base : `${base}_${counter}`;
    const exists = (allSets || []).some(
      (s) =>
        (s.name || "").trim().toLowerCase() === candidate.trim().toLowerCase(),
    );
    if (!exists && candidate.trim() !== "") {
      return candidate;
    }
    counter++;
  }
}

export function generateUniqueRotationAssetName(
  baseName: string = "New Custom Rotation",
  allAssets: IAssetMessage[],
  currentAssetId?: string,
): string {
  const pattern = /(_\d+|\s+\d+)$/;
  const base = baseName.replace(pattern, "");
  let index = 1;
  let candidate = `${base} ${index}`;
  while (
    allAssets.some(
      (a) =>
        a.type === "custom_rotation" &&
        a.name?.trim().toLowerCase() === candidate.toLowerCase() &&
        (!currentAssetId || a.model?.entityId !== currentAssetId),
    )
  ) {
    index++;
    candidate = `${base} ${index}`;
  }
  return candidate;
}

export function handleRotationDrop(
  event: CdkDragDrop<any>,
  internalRotations: LocalRotation[],
): boolean {
  const fromId = event.previousContainer.id;
  const toId = event.container.id;

  if (
    (fromId === "driver-pool" || fromId === "step-up-pool") &&
    toId.startsWith("rot-")
  ) {
    const parts = toId.split("-");
    const rotIdx = parseInt(parts[1], 10);
    const heatIdx = parseInt(parts[3], 10);
    const laneIdx = parseInt(parts[5], 10);

    const rotation = internalRotations[rotIdx];
    const heat = rotation?.heats?.[heatIdx];
    if (heat && heat.driverIndices) {
      const driverId = event.item.data.id;
      heat.driverIndices[laneIdx] = driverId;
      return true;
    }
  } else if (fromId.startsWith("rot-") && toId.startsWith("rot-")) {
    const fromParts = fromId.split("-");
    const fromRotIdx = parseInt(fromParts[1], 10);
    const fromHeatIdx = parseInt(fromParts[3], 10);
    const fromLaneIdx = parseInt(fromParts[5], 10);

    const parts = toId.split("-");
    const rotIdx = parseInt(parts[1], 10);
    const heatIdx = parseInt(parts[3], 10);
    const laneIdx = parseInt(parts[5], 10);

    if (fromRotIdx === rotIdx) {
      const rotation = internalRotations[rotIdx];
      const fromHeat = rotation?.heats?.[fromHeatIdx];
      const toHeat = rotation?.heats?.[heatIdx];

      if (
        fromHeat &&
        toHeat &&
        fromHeat.driverIndices &&
        toHeat.driverIndices
      ) {
        const temp = fromHeat.driverIndices[fromLaneIdx];
        fromHeat.driverIndices[fromLaneIdx] = toHeat.driverIndices[laneIdx];
        toHeat.driverIndices[laneIdx] = temp;
        return true;
      }
    }
  } else if (
    fromId.startsWith("rot-") &&
    (toId === "driver-pool" || toId === "step-up-pool")
  ) {
    const fromParts = fromId.split("-");
    const fromRotIdx = parseInt(fromParts[1], 10);
    const fromHeatIdx = parseInt(fromParts[3], 10);
    const fromLaneIdx = parseInt(fromParts[5], 10);

    const rotation = internalRotations[fromRotIdx];
    const heat = rotation?.heats?.[fromHeatIdx];
    if (heat && heat.driverIndices) {
      heat.driverIndices[fromLaneIdx] = 0;
      return true;
    }
  }
  return false;
}

export function syncRotationDriverCounts(rotations: LocalRotation[]): void {
  rotations.forEach((rot) => {
    let maxDriverInHeats = 0;
    rot.heats?.forEach((heat) => {
      heat.driverIndices?.forEach((id) => {
        if (id && id > maxDriverInHeats) {
          maxDriverInHeats = id;
        }
      });
    });
    if (maxDriverInHeats > (rot.numDrivers || 0)) {
      rot.numDrivers = maxDriverInHeats;
    }
  });
}

export function restoreRotationsWithExpandedState(
  stateRotations: ICustomRotation[],
  currentRotations: LocalRotation[],
): LocalRotation[] {
  const oldMap = new Map<number, boolean>();
  currentRotations.forEach((r) => {
    if (r.numDrivers !== undefined && r.numDrivers !== null) {
      oldMap.set(r.numDrivers, !!r.isExpanded);
    }
  });

  return deepCopy(stateRotations).map((r: any) => ({
    ...r,
    isExpanded:
      r.numDrivers !== undefined && r.numDrivers !== null
        ? oldMap.has(r.numDrivers)
          ? oldMap.get(r.numDrivers)
          : true
        : true,
  }));
}

export function isRotationSetNameUnique(
  name: string,
  allSets: CustomRotationSet[],
  currentSetId?: string,
): boolean {
  const trimmed = (name || "").trim();
  if (!trimmed) {
    return false;
  }
  return !(allSets || []).some(
    (s) =>
      s.name?.trim().toLowerCase() === trimmed.toLowerCase() &&
      s.entity_id !== currentSetId,
  );
}

export function isRotationNameUnique(
  name: string,
  allAssets: IAssetMessage[],
  currentAssetId?: string,
): boolean {
  const trimmed = (name || "").trim();
  if (!trimmed) {
    return false;
  }
  return !allAssets.some(
    (a) =>
      a.type === "custom_rotation" &&
      a.name?.trim().toLowerCase() === trimmed.toLowerCase() &&
      a.model?.entityId !== currentAssetId,
  );
}

export function getRotationUnsavedReasons(
  assetName: string,
  isNameUnique: boolean,
  rotations: LocalRotation[],
  hasValidationErrors: boolean,
  isSaving: boolean,
  isDirty: boolean,
): string[] {
  const reasons: string[] = [];
  const nameTrimmed = (assetName || "").trim();
  if (!nameTrimmed) {
    reasons.push("DISCARD_REASON_ROTATION_NAME_EMPTY");
  } else if (!isNameUnique) {
    reasons.push("DISCARD_REASON_ROTATION_NAME_DUPLICATE");
  }

  if (rotations.length === 0) {
    reasons.push("DISCARD_REASON_ROTATION_EMPTY");
  } else if (hasValidationErrors) {
    reasons.push("DISCARD_REASON_ROTATION_ERRORS");
  }

  if (isSaving) {
    reasons.push("DISCARD_REASON_SAVING");
  } else if (reasons.length === 0 && isDirty) {
    reasons.push("DISCARD_REASON_EXIT_TOO_QUICKLY");
  }

  return reasons;
}

export function calculateWindowScale(
  windowWidth: number,
  windowHeight: number,
  targetWidth = 1600,
  targetHeight = 900,
): number {
  const scaleX = windowWidth / targetWidth;
  const scaleY = windowHeight / targetHeight;
  return Math.min(scaleX, scaleY);
}

export function insertRotationSorted(
  rotations: LocalRotation[],
  newRot: LocalRotation,
): void {
  const insertIdx = findSortedInsertionIndex(rotations, newRot.numDrivers || 0);
  if (insertIdx === -1) {
    rotations.push(newRot);
  } else {
    rotations.splice(insertIdx, 0, newRot);
  }
}

export function areAllRotationsExpanded(rotations: LocalRotation[]): boolean {
  return rotations.length > 0 && rotations.every((r) => !!r.isExpanded);
}

export function toggleAllRotationsExpanded(
  rotations: LocalRotation[],
  forcedState?: boolean,
): void {
  if (rotations.length === 0) {
    return;
  }
  const next =
    forcedState !== undefined
      ? forcedState
      : !areAllRotationsExpanded(rotations);
  rotations.forEach((r) => {
    r.isExpanded = next;
  });
}

export function appendHeatToRotation(
  rotation: ICustomRotation,
  numLanes: number,
): void {
  if (!rotation.heats) {
    rotation.heats = [];
  }
  rotation.heats.push({
    driverIndices: new Array(numLanes).fill(0),
    group: 0,
    isStepUpBoundary: false,
    step: 1,
  });
  assignCustomRotationStepNumbers(rotation);
}

export function reorderFilteredRotationHeat(
  rotation: LocalRotation,
  previousIndex: number,
  currentIndex: number,
): boolean {
  if (!rotation.heats || previousIndex === currentIndex) {
    return false;
  }
  const filtered = filterRotationHeats(rotation);
  const realPrevIndex = rotation.heats.indexOf(filtered[previousIndex]);
  const realTargetIndex = rotation.heats.indexOf(filtered[currentIndex]);
  if (realPrevIndex === -1 || realTargetIndex === -1) {
    return false;
  }
  const [moved] = rotation.heats.splice(realPrevIndex, 1);
  rotation.heats.splice(realTargetIndex, 0, moved);
  assignCustomRotationStepNumbers(rotation);
  return true;
}

export async function exportSingleRotationHelper(
  assetName: string,
  numLanes: number,
  rotation: LocalRotation,
  logger: LoggerService,
): Promise<void> {
  const { fileName, jsonContent } = buildSingleRotationExportJson(
    assetName,
    numLanes,
    rotation,
  );
  await downloadJsonFile(fileName, jsonContent);
  logger.info(
    `Exported rotation for ${rotation.numDrivers || 0} drivers completed`,
  );
}

export async function exportRotationsAssetHelper(
  assetName: string,
  numLanes: number,
  rotations: LocalRotation[],
  logger: LoggerService,
): Promise<void> {
  const sortedRotations = sortRotationsByDrivers([...rotations]);
  const { fileName, jsonContent } = buildRotationsAssetExportJson(
    assetName,
    numLanes,
    sortedRotations,
  );
  await downloadJsonFile(fileName, jsonContent);
  logger.info("Export asset process completed");
}

export interface CustomRotationHelpOptions {
  translationService: TranslationService;
  hasRotations?: boolean;
  nav?: EditorCardNav;
  onEnsureRotationSectionExpanded?: (
    subCard: "general" | "heats" | "summary",
  ) => void;
}

export function buildCustomRotationHelpSteps(
  options: CustomRotationHelpOptions,
): GuideStep[] {
  const {
    translationService: t,
    hasRotations = true,
    nav,
    onEnsureRotationSectionExpanded,
  } = options;
  const steps: GuideStep[] = [
    // 1) Overview with link to the Help Center
    {
      title: t.translate("CRE_HELP_WELCOME_TITLE"),
      content: t.translate("CRE_HELP_WELCOME_CONTENT"),
      position: "center",
    },
    // 2) Set selector in the title bar
    {
      targetId: "editor-object-nav",
      selector: "#editor-object-nav",
      title: t.translate("CRE_HELP_SELECTOR_TITLE"),
      content: t.translate("CRE_HELP_SELECTOR_CONTENT"),
      position: "bottom",
    },
    // 3) Standard editor toolbar step pointing to the edit pencil
    getEditorToolbarHelpStep(t, true),
    // 4) Left panel: Set Name & section outline navigation
    {
      targetId: "custom-rotation-config-panel",
      selector: "#custom-rotation-config-panel",
      title: t.translate("CRE_HELP_LHS_TITLE"),
      content: t.translate("CRE_HELP_LHS_CONTENT"),
      position: "right",
    },
    // 5) Setup card: Track selection & Field Sizes fit table
    {
      targetId: "rotation-setup-section",
      selector: "#rotation-setup-section",
      title: t.translate("CRE_HELP_SETUP_TITLE"),
      content: t.translate("CRE_HELP_SETUP_CONTENT"),
      position: "left",
      onEnter: () => nav?.highlightForHelp("rotation-setup-section"),
    },
  ];

  if (hasRotations) {
    steps.push(
      // 6) Rotation General card: Description, Drivers, Step-Up, quick actions
      {
        targetId: "rotation-general-0",
        selector: "#rotation-general-0",
        title: t.translate("CRE_HELP_GENERAL_TITLE"),
        content: t.translate("CRE_HELP_GENERAL_CONTENT"),
        position: "left",
        onEnter: () => onEnsureRotationSectionExpanded?.("general"),
      },
      // 7) Heat List card: Inline lane picker, drag-drop swap, highlight pills, sit-outs & + Heat
      {
        targetId: "rotation-heats-0",
        selector: "#rotation-heats-0",
        title: t.translate("CRE_HELP_DRIVER_POOL_TITLE"),
        content: t.translate("CRE_HELP_DRIVER_POOL_CONTENT"),
        position: "left",
        onEnter: () => onEnsureRotationSectionExpanded?.("heats"),
      },
      // 8) Summary card: Lane Balance & Rest Between Heats
      {
        targetId: "rotation-summary-0",
        selector: "#rotation-summary-0",
        title: t.translate("CRE_HELP_SUMMARY_TITLE"),
        content: t.translate("CRE_HELP_SUMMARY_CONTENT"),
        position: "left",
        onEnter: () => onEnsureRotationSectionExpanded?.("summary"),
      },
    );
  }

  return steps;
}
