import { RaceState } from "@app/proto/antigravity";
import { isRacingState } from "@app/utils/race-state.utils";

import { RacedayLapAudioHelper } from "./raceday-lap-audio.helper";

export class RacedayLapAdjustmentsHelper {
  static handleNumberLapSections(host: any, event: number): void {
    if (!host.selectedHeatDriver) return;
    const hd = host.selectedHeatDriver;
    host.dataService?.updateUserLaps(hd.laneIndex, event).subscribe({
      next: (response: any) => {
        if (response && response.adjustedLapCount !== undefined) {
          hd.adjustedLapCount = response.adjustedLapCount;
          hd.userLaps = event;
          if (response.totalTime !== undefined) {
            hd.totalTime = response.totalTime;
          }
          if (
            isRacingState(host.raceState) ||
            host.raceState === RaceState.PAUSED
          ) {
            RacedayLapAudioHelper.syncLeaderLapsFromHeat(host);
          }
          host.cdr?.markForCheck();
        }
      },
      error: (error: any) => {
        host.logger?.error("Error updating user laps from dialog:", error);
      },
    });
  }

  static handleBatchLapSections(host: any, updates: any[]): void {
    host.dataService?.updateBatchUserLaps(updates).subscribe({
      next: () => {
        for (const u of updates) {
          const targetHeat = host.heats?.find(
            (h: any) => h.heatNumber === u.heatNumber,
          );
          if (targetHeat && targetHeat.heatDrivers) {
            const hd =
              targetHeat.heatDrivers.find(
                (d: any) => d?.laneIndex === u.laneIndex,
              ) || targetHeat.heatDrivers[u.laneIndex];
            if (hd) {
              hd.userLaps = u.userLaps;
              if (u.userTime !== undefined) {
                hd.userTime = u.userTime;
              }
              if (u.crashes !== undefined) {
                hd.crashes = u.crashes;
              }
              if (u.cpsCompleted !== undefined) {
                hd.cpsCompleted = u.cpsCompleted;
              }
              if (u.waivePitPenalty) {
                hd.pitPenaltyStatus = "WAIVED";
              }
              host.cdr?.markForCheck();
            }
          }
        }
      },
      error: (error: any) => {
        host.logger?.error(
          "Error updating batch user laps from dialog:",
          error,
        );
      },
    });
  }

  static handleCurrentHeatDriverLapSections(host: any, event: any): void {
    if (!host.selectedHeatDriver) return;
    const hd = host.selectedHeatDriver;
    const userLaps = event.userLaps;
    const userTime = event.userTime ?? 0;
    const crashes = event.crashes;
    const extra = buildPitExtra(event);
    const request$ = extra
      ? host.dataService?.updateUserLaps(
          hd.laneIndex,
          userLaps,
          userTime,
          crashes,
          extra,
        )
      : crashes !== undefined
        ? host.dataService?.updateUserLaps(
            hd.laneIndex,
            userLaps,
            userTime,
            crashes,
          )
        : host.dataService?.updateUserLaps(hd.laneIndex, userLaps, userTime);
    request$?.subscribe({
      next: (response: any) => {
        if (response && response.adjustedLapCount !== undefined) {
          applyAdjustmentResponse(hd, response, userLaps, userTime, event);
          syncLeaderIfActive(host);
          host.cdr?.markForCheck();
        }
      },
      error: (error: any) => {
        host.logger?.error("Error updating user laps from dialog:", error);
      },
    });
  }

  static handleHeatDriverLapSections(host: any, event: any): void {
    const { heatNumber, laneIndex, userLaps, userTime, crashes } = event;
    const extra = buildPitExtra(event);
    const request$ = extra
      ? host.dataService?.updateHeatUserLaps(
          heatNumber,
          laneIndex,
          userLaps,
          userTime ?? 0,
          crashes,
          extra,
        )
      : crashes !== undefined
        ? host.dataService?.updateHeatUserLaps(
            heatNumber,
            laneIndex,
            userLaps,
            userTime ?? 0,
            crashes,
          )
        : host.dataService?.updateHeatUserLaps(
            heatNumber,
            laneIndex,
            userLaps,
            userTime ?? 0,
          );
    request$?.subscribe({
      next: (response: any) => {
        const targetHeat = host.heats?.find(
          (h: any) => h.heatNumber === heatNumber,
        );
        const hd = targetHeat?.heatDrivers?.[laneIndex];
        if (hd && response && response.adjustedLapCount !== undefined) {
          applyAdjustmentResponse(hd, response, userLaps, userTime, event);
          const currentHeat = host.raceService?.getCurrentHeat?.() || host.heat;
          if (targetHeat === currentHeat) {
            syncLeaderIfActive(host);
          }
          host.cdr?.markForCheck();
        }
      },
      error: (error: any) => {
        host.logger?.error("Error updating heat user laps from dialog:", error);
      },
    });
  }

  static onAddLapSectionsConfirm(host: any, event: any): void {
    host.showAddLapSectionsDialog = false;
    if (typeof event === "number") {
      this.handleNumberLapSections(host, event);
    } else if (event && event.isBatch) {
      this.handleBatchLapSections(host, event.updates);
    } else if (
      event &&
      typeof event === "object" &&
      "userLaps" in event &&
      !("heatNumber" in event)
    ) {
      this.handleCurrentHeatDriverLapSections(host, event);
    } else {
      this.handleHeatDriverLapSections(host, event);
    }
  }
}

function buildPitExtra(
  event: any,
): { cpsCompleted?: number; waivePitPenalty?: boolean } | undefined {
  if (
    event?.cpsCompleted === undefined &&
    event?.waivePitPenalty === undefined
  ) {
    return undefined;
  }
  return {
    ...(event.cpsCompleted !== undefined
      ? { cpsCompleted: event.cpsCompleted }
      : {}),
    ...(event.waivePitPenalty !== undefined
      ? { waivePitPenalty: event.waivePitPenalty }
      : {}),
  };
}

function applyAdjustmentResponse(
  hd: any,
  response: any,
  userLaps: number,
  userTime: number | undefined,
  event: any,
): void {
  hd.adjustedLapCount = response.adjustedLapCount;
  hd.userLaps = userLaps;
  if (userTime !== undefined) {
    hd.userTime = userTime;
  }
  if (response.totalTime !== undefined) hd.totalTime = response.totalTime;
  if (response.crashes !== undefined) hd.crashes = response.crashes;
  if (response.disqualified !== undefined) {
    hd.isDisqualified = response.disqualified;
  }
  if (response.penaltyTime !== undefined) hd.penaltyTime = response.penaltyTime;
  if (response.cpsCompleted !== undefined) {
    hd.cpsCompleted = response.cpsCompleted;
  }
  if (event?.waivePitPenalty) {
    hd.pitPenaltyStatus = "WAIVED";
  }
}

function syncLeaderIfActive(host: any): void {
  if (isRacingState(host.raceState) || host.raceState === RaceState.PAUSED) {
    RacedayLapAudioHelper.syncLeaderLapsFromHeat(host);
  }
}
