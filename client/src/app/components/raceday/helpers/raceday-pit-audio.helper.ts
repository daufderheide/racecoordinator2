import { RACE_SLOT_KEYS, resolveRaceAudioConfig } from "@app/models/race-media";
import { PitWindowStatus, RaceState } from "@app/proto/antigravity";
import { createTTSContext } from "@app/utils/audio";
import { isRacingState } from "@app/utils/race-state.utils";

const BLOCKED_AUDIO_COOLDOWN_MS = 5000;

export class RacedayPitAudioHelper {
  static reset(host: any): void {
    host.lastPitWindowAudioStatus = undefined;
    host.lastPitWindowAudioIndex = undefined;
    host.lastCpsCompletedByLane = new Map<number, number>();
    host.lastPitBlockedAudioMsByLane = new Map<number, number>();
    host.lastPitPenaltyStatusByLane = new Map<number, string>();
    if (host.heat?.heatDrivers) {
      for (const hd of host.heat.heatDrivers) {
        if (!hd) continue;
        host.lastCpsCompletedByLane.set(hd.laneIndex, hd.cpsCompleted || 0);
        host.lastPitPenaltyStatusByLane.set(
          hd.laneIndex,
          hd.pitPenaltyStatus || "NONE",
        );
      }
    }
  }

  static handleRaceTimePitWindow(host: any, raceTime: any): void {
    if (!raceTime || host.isUIEditorMode?.() || host.isReviewingPastRace) {
      return;
    }
    const status = (raceTime.pitWindowStatus ??
      raceTime.pit_window_status ??
      PitWindowStatus.PIT_WINDOW_DISABLED) as PitWindowStatus;
    const windowIdx = Number(
      raceTime.activePitWindowIndex ?? raceTime.active_pit_window_index ?? 0,
    );
    const prevStatus: PitWindowStatus | undefined =
      host.lastPitWindowAudioStatus;
    const prevIdx: number | undefined = host.lastPitWindowAudioIndex;

    host.pitWindowStatus = status;
    host.pitWindowRemainingSeconds = Number(
      raceTime.pitWindowRemainingSeconds ??
        raceTime.pit_window_remaining_seconds ??
        0,
    );
    host.pitWindowRemainingLaps = Number(
      raceTime.pitWindowRemainingLaps ??
        raceTime.pit_window_remaining_laps ??
        0,
    );
    host.activePitWindowIndex = windowIdx;
    host.totalPitWindows = Number(
      raceTime.totalPitWindows ?? raceTime.total_pit_windows ?? 0,
    );
    host.pitWindowNotificationRemainingSeconds = Number(
      raceTime.pitWindowNotificationRemainingSeconds ??
        raceTime.pit_window_notification_remaining_seconds ??
        0,
    );

    if (prevStatus === undefined) {
      host.lastPitWindowAudioStatus = status;
      host.lastPitWindowAudioIndex = windowIdx;
      return;
    }

    if (!isRacingState(host.raceState)) {
      host.lastPitWindowAudioStatus = status;
      host.lastPitWindowAudioIndex = windowIdx;
      return;
    }

    if (
      status === PitWindowStatus.PIT_WINDOW_OPEN &&
      (prevStatus !== PitWindowStatus.PIT_WINDOW_OPEN || prevIdx !== windowIdx)
    ) {
      this.playPitWindowSound(
        host,
        RACE_SLOT_KEYS.AUDIO_PIT_WINDOW_OPEN,
        "urgent",
      );
    } else if (
      status === PitWindowStatus.PIT_WINDOW_CLOSING_SOON &&
      prevStatus !== PitWindowStatus.PIT_WINDOW_CLOSING_SOON
    ) {
      this.playPitWindowSound(
        host,
        RACE_SLOT_KEYS.AUDIO_PIT_WINDOW_CLOSING,
        "high",
      );
    } else if (
      (prevStatus === PitWindowStatus.PIT_WINDOW_OPEN ||
        prevStatus === PitWindowStatus.PIT_WINDOW_CLOSING_SOON) &&
      (status === PitWindowStatus.PIT_WINDOW_CLOSED ||
        status === PitWindowStatus.PIT_WINDOW_PENDING)
    ) {
      this.playPitWindowSound(
        host,
        RACE_SLOT_KEYS.AUDIO_PIT_WINDOW_CLOSED,
        "urgent",
      );
    }

    host.lastPitWindowAudioStatus = status;
    host.lastPitWindowAudioIndex = windowIdx;
  }

  static handleCarDataPitState(host: any, carData: any, hd: any): void {
    if (
      !carData ||
      !hd ||
      host.isUIEditorMode?.() ||
      host.isReviewingPastRace
    ) {
      return;
    }
    const lane = hd.laneIndex ?? carData.lane;
    if (carData.pitRefuelBlocked != null) {
      hd.pitRefuelBlocked = Boolean(carData.pitRefuelBlocked);
    }
    if (carData.pitStopElapsed != null) {
      hd.pitStopElapsed = Number(carData.pitStopElapsed);
    }
    if (carData.cpsCompleted != null) {
      hd.cpsCompleted = Number(carData.cpsCompleted);
    }
    if (carData.cpsSatisfied != null) {
      hd.cpsSatisfied = Boolean(carData.cpsSatisfied);
    }

    if (!isRacingState(host.raceState)) {
      return;
    }

    if (hd.pitRefuelBlocked) {
      if (!host.lastPitBlockedAudioMsByLane) {
        host.lastPitBlockedAudioMsByLane = new Map<number, number>();
      }
      const now = Date.now();
      const lastPlayed = host.lastPitBlockedAudioMsByLane.get(lane) ?? 0;
      if (now - lastPlayed >= BLOCKED_AUDIO_COOLDOWN_MS) {
        host.lastPitBlockedAudioMsByLane.set(lane, now);
        this.playLanePitAudio(
          host,
          RACE_SLOT_KEYS.AUDIO_PIT_REFUEL_BLOCKED,
          "urgent",
          hd,
        );
      }
    }

    this.checkLaneCpsAndPenaltyAudio(host, hd);
  }

  static handleHeatPitUpdates(host: any, heat: any): void {
    if (
      !heat?.heatDrivers ||
      host.isUIEditorMode?.() ||
      host.isReviewingPastRace
    ) {
      return;
    }
    for (const hd of heat.heatDrivers) {
      if (!hd) continue;
      this.checkLaneCpsAndPenaltyAudio(host, hd);
    }
  }

  private static checkLaneCpsAndPenaltyAudio(host: any, hd: any): void {
    const lane = hd.laneIndex;
    if (lane == null) return;
    if (!host.lastCpsCompletedByLane) {
      host.lastCpsCompletedByLane = new Map<number, number>();
    }
    if (!host.lastPitPenaltyStatusByLane) {
      host.lastPitPenaltyStatusByLane = new Map<number, string>();
    }

    const prevCps = host.lastCpsCompletedByLane.get(lane);
    const currCps = Number(hd.cpsCompleted ?? 0);
    if (prevCps === undefined) {
      host.lastCpsCompletedByLane.set(lane, currCps);
    } else if (currCps > prevCps && isRacingState(host.raceState)) {
      host.lastCpsCompletedByLane.set(lane, currCps);
      this.playLanePitAudio(
        host,
        RACE_SLOT_KEYS.AUDIO_CPS_COMPLETED,
        "high",
        hd,
      );
    } else {
      host.lastCpsCompletedByLane.set(lane, currCps);
    }

    const prevPenalty = host.lastPitPenaltyStatusByLane.get(lane);
    const currPenalty = String(hd.pitPenaltyStatus || "NONE");
    if (prevPenalty === undefined) {
      host.lastPitPenaltyStatusByLane.set(lane, currPenalty);
    } else if (
      currPenalty !== prevPenalty &&
      (currPenalty === "PENALIZED" || currPenalty === "WARNING") &&
      (isRacingState(host.raceState) ||
        host.raceState === RaceState.HEAT_OVER ||
        host.raceState === RaceState.RACE_OVER)
    ) {
      host.lastPitPenaltyStatusByLane.set(lane, currPenalty);
      this.playLanePitAudio(
        host,
        RACE_SLOT_KEYS.AUDIO_CPS_PENALTY,
        "urgent",
        hd,
      );
    } else {
      host.lastPitPenaltyStatusByLane.set(lane, currPenalty);
    }
  }

  private static playPitWindowSound(
    host: any,
    slotKey: string,
    priority: "urgent" | "high",
  ): void {
    const race = host.race || host.raceService?.getRace?.();
    const config = resolveRaceAudioConfig(race, slotKey);
    if (!config || config.type === "none") return;
    if (config.type === "tts" && !config.text?.trim()) return;
    if (config.type !== "tts" && !config.url?.trim()) return;
    const playableUrl =
      config.type !== "tts" && host.resolveAssetPlayableUrl
        ? host.resolveAssetPlayableUrl(config.url)
        : config.url;
    const ttsContext = {
      window: {
        index: host.activePitWindowIndex || 0,
        total: host.totalPitWindows || 0,
        remaining: Math.ceil(host.pitWindowRemainingSeconds || 0),
      },
    };
    host.audioService?.playCallout?.(
      config,
      priority,
      ttsContext,
      playableUrl,
      {
        widgetType: "pit-window",
      },
    );
  }

  private static playLanePitAudio(
    host: any,
    slotKey: string,
    priority: "urgent" | "high",
    hd: any,
  ): void {
    const race = host.race || host.raceService?.getRace?.();
    const config = resolveRaceAudioConfig(race, slotKey);
    if (!config || config.type === "none") return;
    if (config.type === "tts" && !config.text?.trim()) return;
    if (config.type !== "tts" && !config.url?.trim()) return;
    const driver =
      hd.actualDriver ||
      hd.participant?.driver ||
      hd.driver?.driver ||
      hd.driver;
    const ttsContext = createTTSContext(
      driver,
      hd,
      race,
      host.track,
      host.heat,
    );
    const playableUrl =
      config.type !== "tts" && host.resolveAssetPlayableUrl
        ? host.resolveAssetPlayableUrl(config.url)
        : config.url;
    host.audioService?.playCallout?.(
      config,
      priority,
      ttsContext,
      playableUrl,
      {
        widgetType: "lane-view",
        laneIndex: hd.laneIndex,
        driverId: driver?.entity_id || driver?.id || driver?.objectId,
      },
    );
  }
}
