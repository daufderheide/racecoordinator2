import { ICustomHeat, ICustomRotation } from "@app/proto/antigravity";

export interface CustomRotationSet {
  entity_id?: string;
  _id?: string;
  name: string;
  num_lanes: number;
  custom_rotations: ICustomRotation[];
}

function normalizeHeat(raw: any): ICustomHeat {
  const driverIndices = Array.isArray(raw?.driverIndices)
    ? raw.driverIndices
    : Array.isArray(raw?.driver_indices)
      ? raw.driver_indices
      : [];
  return {
    driverIndices: driverIndices.map((n: any) => Number(n) || 0),
    group: Number(raw?.group ?? 0) || 0,
    isStepUpBoundary: Boolean(
      raw?.isStepUpBoundary ?? raw?.is_step_up_boundary ?? false,
    ),
    step: Number(raw?.step ?? 0) || 0,
  };
}

function normalizeRotation(raw: any): ICustomRotation {
  const heats = Array.isArray(raw?.heats) ? raw.heats.map(normalizeHeat) : [];
  return {
    numDrivers: Number(raw?.numDrivers ?? raw?.num_drivers ?? 0) || 0,
    description: typeof raw?.description === "string" ? raw.description : "",
    heats,
  };
}

export function normalizeCustomRotationSet(raw: any): CustomRotationSet {
  const entityId =
    raw?.entity_id || raw?.entityId || raw?.model?.entityId || "";
  const rawRotations =
    raw?.custom_rotations ?? raw?.customRotations ?? raw?.rotations ?? [];
  return {
    entity_id: entityId || undefined,
    _id: raw?._id,
    name: typeof raw?.name === "string" ? raw.name : "",
    num_lanes: Number(raw?.num_lanes ?? raw?.numLanes ?? 4) || 4,
    custom_rotations: Array.isArray(rawRotations)
      ? rawRotations.map(normalizeRotation)
      : [],
  };
}

export function toCustomRotationSetPayload(
  name: string,
  numLanes: number,
  rotations: ICustomRotation[],
  entityId?: string,
): Record<string, any> {
  return {
    ...(entityId ? { entity_id: entityId } : {}),
    name: (name || "").trim(),
    num_lanes: numLanes || 4,
    custom_rotations: (rotations || []).map((rot) => ({
      num_drivers: rot.numDrivers || 0,
      description: rot.description || "",
      heats: (rot.heats || []).map((h) => ({
        driver_indices: [...(h.driverIndices || [])],
        group: h.group || 0,
        is_step_up_boundary: !!h.isStepUpBoundary,
        step: h.step || 0,
      })),
    })),
  };
}
