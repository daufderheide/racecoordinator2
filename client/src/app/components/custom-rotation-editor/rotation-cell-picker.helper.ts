import { ICustomHeat, ICustomRotation } from "@app/proto/antigravity";

import { RotationChecks } from "./rotation-checks.utils";
import { LocalRotation } from "./rotation-export.utils";
import { heatSitsOut } from "./rotation-grid.helper";

export interface RotationCellPickerState {
  rotIdx: number;
  heatIdx: number;
  laneIdx: number;
  top: number;
  left: number;
  openUpward: boolean;
}

export interface CellPickerPositionResult {
  top: number;
  left: number;
  openUpward: boolean;
  scrollTop: number;
}

/** Computes viewport coordinates and scroll offset for anchoring the lane picker popover to a cell. */
export function computeCellPickerPosition(
  el: HTMLElement | null,
): CellPickerPositionResult {
  const scroller =
    (el?.closest?.(".rotation-sections-wrapper") as Element | null) ??
    (typeof document !== "undefined"
      ? document.querySelector(".rotation-sections-wrapper")
      : null);
  const scrollTop = scroller?.scrollTop ?? 0;

  const rect = el?.getBoundingClientRect?.();
  const width = 280;
  const maxHeight = 290;
  const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const left = rect ? Math.max(12, Math.min(rect.left, vw - width - 12)) : 120;
  const openUpward =
    !!rect && vh - rect.bottom < maxHeight && rect.top > vh - rect.bottom;
  const top = rect
    ? openUpward
      ? Math.max(maxHeight + 12, rect.top - 6)
      : Math.min(rect.bottom + 6, Math.max(12, vh - maxHeight - 12))
    : 160;

  return { top, left, openUpward, scrollTop };
}

/** Computes the current slot driver ID and available unscheduled drivers for an open lane picker. */
export function buildCellPickerOptions(
  picker: RotationCellPickerState | null,
  rotations: LocalRotation[],
  getChecks: (rotation: ICustomRotation) => RotationChecks,
): { current: number; available: { id: number; count: number }[] } {
  const rot = picker ? rotations[picker.rotIdx] : undefined;
  const heat = picker ? rot?.heats?.[picker.heatIdx] : undefined;
  if (!picker || !rot || !heat) {
    return { current: 0, available: [] };
  }
  const lanes = heat.driverIndices || [];
  const current = lanes[picker.laneIdx] || 0;
  const heatCounts = getChecks(rot).heatCounts;
  const available: { id: number; count: number }[] = [];

  for (let d = 1; d <= (rot.numDrivers || 0); d++) {
    if (lanes.indexOf(d) === -1) {
      available.push({ id: d, count: heatCounts[d - 1] ?? 0 });
    }
  }
  return { current, available };
}

/** Returns sit-out collapse keys (`rotIdx:heatIdx`) for visible heats that have sitting-out drivers. */
export function getRotationSitOutKeys(
  rotation: ICustomRotation,
  rotIdx: number,
  filteredHeats: ICustomHeat[],
): string[] {
  const allHeats = rotation.heats || [];
  const nDrivers = rotation.numDrivers || 0;
  return filteredHeats
    .filter((h) => heatSitsOut(h, nDrivers).length > 0)
    .map((h) => `${rotIdx}:${allHeats.indexOf(h)}`);
}
