import { UndoManager } from "@app/components/shared/undo-redo-controls/undo-manager";
import { CarChoice } from "@app/models/car-choice";
import { Event as EventModel } from "@app/models/event";
import { Race } from "@app/models/race";
import { Season } from "@app/models/season";

import { RacedaySetupHeatsHelper } from "./raceday-setup-heats.helper";
import {
  getParticipantUniqueId,
  Participant,
} from "./raceday-setup-participant.helper";
import { RacedaySetupPredictionHelper } from "./raceday-setup-prediction.helper";

/** Undoable setup state on the Race Day Setup page. */
export interface RacedaySetupSnapshot {
  participantIds: string[];
  selectedRaceId: string;
  isEventMode: boolean;
  selectedSeasonId: string;
  carChoices: Record<string, CarChoice>;
  laneCars: Record<string, string[]>;
}

function cloneCarChoices(
  choices: Record<string, CarChoice> | undefined,
): Record<string, CarChoice> {
  const result: Record<string, CarChoice> = {};
  for (const [id, choice] of Object.entries(choices || {})) {
    result[id] = {
      carId: choice?.carId || "",
      carPerDriver: Boolean(choice?.carPerDriver),
      driverCars: { ...(choice?.driverCars || {}) },
    };
  }
  return result;
}

function cloneLaneCars(
  laneCars: Record<string, string[]> | undefined,
): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const [trackId, ids] of Object.entries(laneCars || {})) {
    result[trackId] = [...(ids || [])];
  }
  return result;
}

export function cloneRacedaySetupSnapshot(
  snap: RacedaySetupSnapshot,
): RacedaySetupSnapshot {
  return {
    participantIds: [...snap.participantIds],
    selectedRaceId: snap.selectedRaceId,
    isEventMode: snap.isEventMode,
    selectedSeasonId: snap.selectedSeasonId,
    carChoices: cloneCarChoices(snap.carChoices),
    laneCars: cloneLaneCars(snap.laneCars),
  };
}

function areStringArraysEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function areCarChoicesEqual(
  a: Record<string, CarChoice>,
  b: Record<string, CarChoice>,
): boolean {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    const ca = a[key];
    const cb = b[key];
    if (!cb) return false;
    if (
      ca.carId !== cb.carId ||
      Boolean(ca.carPerDriver) !== Boolean(cb.carPerDriver)
    ) {
      return false;
    }
    const dcA = ca.driverCars || {};
    const dcB = cb.driverCars || {};
    const dcKeysA = Object.keys(dcA);
    if (dcKeysA.length !== Object.keys(dcB).length) return false;
    for (const dKey of dcKeysA) {
      if (dcA[dKey] !== dcB[dKey]) return false;
    }
  }
  return true;
}

function areLaneCarsEqual(
  a: Record<string, string[]>,
  b: Record<string, string[]>,
): boolean {
  const keysA = Object.keys(a);
  if (keysA.length !== Object.keys(b).length) return false;
  for (const key of keysA) {
    if (!b[key] || !areStringArraysEqual(a[key], b[key])) return false;
  }
  return true;
}

export function areRacedaySetupSnapshotsEqual(
  a: RacedaySetupSnapshot,
  b: RacedaySetupSnapshot,
): boolean {
  return (
    a.selectedRaceId === b.selectedRaceId &&
    a.isEventMode === b.isEventMode &&
    a.selectedSeasonId === b.selectedSeasonId &&
    areStringArraysEqual(a.participantIds, b.participantIds) &&
    areCarChoicesEqual(a.carChoices, b.carChoices) &&
    areLaneCarsEqual(a.laneCars, b.laneCars)
  );
}

/** Captures the current Race Day Setup selections as a snapshot. */
export function buildRacedaySetupSnapshot(host: any): RacedaySetupSnapshot {
  const isEventMode = Boolean(host.selectedEvent);
  const selectedRaceId = isEventMode
    ? host.selectedEvent?.entity_id || ""
    : host.selectedRace?.entity_id || "";
  return {
    participantIds: (host.selectedParticipants || []).map((p: Participant) =>
      getParticipantUniqueId(p),
    ),
    selectedRaceId,
    isEventMode,
    selectedSeasonId: host.selectedSeason?.entity_id || "",
    carChoices: cloneCarChoices(host.carChoices),
    laneCars: cloneLaneCars(host.laneCars),
  };
}

function resolveParticipantsByIds(
  host: any,
  participantIds: string[],
): Participant[] {
  const byId = new Map<string, Participant>();
  for (const d of host.allDrivers || []) {
    byId.set(getParticipantUniqueId(d), d);
  }
  for (const t of host.allTeams || []) {
    byId.set(getParticipantUniqueId(t), t);
  }
  const result: Participant[] = [];
  for (const id of participantIds) {
    const match = byId.get(id);
    if (match) {
      result.push(match);
    }
  }
  return result;
}

/** Restores a snapshot onto the Race Day Setup host and persists settings. */
export function applyRacedaySetupSnapshot(
  host: any,
  snap: RacedaySetupSnapshot,
): void {
  host.isApplyingUndoRedo = true;
  try {
    host.selectedParticipants = resolveParticipantsByIds(
      host,
      snap.participantIds,
    );
    host.updateUnselectedParticipants?.();

    if (snap.isEventMode && snap.selectedRaceId) {
      host.selectedEvent = (host.events || []).find(
        (e: EventModel) => e.entity_id === snap.selectedRaceId,
      );
      host.selectedRace = undefined;
    } else if (snap.selectedRaceId) {
      host.selectedRace = (host.races || []).find(
        (r: Race) => r.entity_id === snap.selectedRaceId,
      );
      host.selectedEvent = undefined;
    } else {
      host.selectedRace = undefined;
      host.selectedEvent = undefined;
    }

    host.selectedSeason = snap.selectedSeasonId
      ? (host.seasons || []).find(
          (s: Season) => s.entity_id === snap.selectedSeasonId,
        )
      : undefined;
    host.calculateSeasonStandings?.();
    if (
      host.selectedSeason?.entity_id &&
      host.dataService?.getSeasonStandings
    ) {
      const seasonId = host.selectedSeason.entity_id;
      host.dataService.getSeasonStandings(seasonId).subscribe({
        next: (standings: any) => {
          if (host.selectedSeason?.entity_id === seasonId) {
            host.seasonStandings = standings;
            host.cdr?.detectChanges?.();
          }
        },
      });
    }

    host.carChoices = cloneCarChoices(snap.carChoices);
    host.laneCars = cloneLaneCars(snap.laneCars);

    const settings = host.settingsService?.getSettings?.();
    if (settings) {
      settings.selectedRaceId = snap.selectedRaceId;
      settings.isEventMode = snap.isEventMode;
      settings.selectedDriverIds = [...snap.participantIds];
      settings.selectedSeasonId = snap.selectedSeasonId;
      settings.selectedCarChoices = cloneCarChoices(snap.carChoices);
      settings.selectedLaneCars = cloneLaneCars(snap.laneCars);
      host.settingsService.saveSettings(settings);
    }

    RacedaySetupPredictionHelper.onLineupOrRaceChanged(host);
    RacedaySetupHeatsHelper.onLineupOrRaceChanged(host);
    host.cdr?.detectChanges?.();
  } finally {
    host.isApplyingUndoRedo = false;
  }
}

/** Creates an UndoManager bound to the Race Day Setup component. */
export function createRacedaySetupUndoManager(
  host: any,
): UndoManager<RacedaySetupSnapshot> {
  return new UndoManager<RacedaySetupSnapshot>(
    {
      clonner: cloneRacedaySetupSnapshot,
      equalizer: areRacedaySetupSnapshotsEqual,
      applier: (snap) => applyRacedaySetupSnapshot(host, snap),
    },
    () => buildRacedaySetupSnapshot(host),
  );
}
