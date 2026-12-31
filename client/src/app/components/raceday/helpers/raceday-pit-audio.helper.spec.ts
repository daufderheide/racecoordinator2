import { RACE_SLOT_KEYS } from "@app/models/race-media";
import { PitWindowStatus, RaceState } from "@app/proto/antigravity";

import { RacedayPitAudioHelper } from "./raceday-pit-audio.helper";

describe("RacedayPitAudioHelper", () => {
  let mockHost: any;
  let playSpy: jasmine.Spy;

  beforeEach(() => {
    playSpy = jasmine.createSpy("playCallout");
    mockHost = {
      raceState: RaceState.RACING,
      race: {
        assets: [],
        audioSlots: {
          [RACE_SLOT_KEYS.AUDIO_PIT_WINDOW_OPEN]: {
            type: "tts",
            text: "Pit open",
          },
          [RACE_SLOT_KEYS.AUDIO_PIT_WINDOW_CLOSING]: {
            type: "tts",
            text: "Pit closing",
          },
          [RACE_SLOT_KEYS.AUDIO_PIT_WINDOW_CLOSED]: {
            type: "tts",
            text: "Pit closed",
          },
          [RACE_SLOT_KEYS.AUDIO_CPS_COMPLETED]: {
            type: "tts",
            text: "Stop done",
          },
          [RACE_SLOT_KEYS.AUDIO_PIT_REFUEL_BLOCKED]: {
            type: "tts",
            text: "Pit locked",
          },
          [RACE_SLOT_KEYS.AUDIO_CPS_PENALTY]: {
            type: "tts",
            text: "Pit penalty",
          },
        },
        race_media: {},
      },
      track: { lanes: [{ lane_number: 1 }] },
      heat: { heatNumber: 1, heatDrivers: [] },
      audioService: { playCallout: playSpy },
      resolveAssetPlayableUrl: (u: string) => u,
    };
    RacedayPitAudioHelper.reset(mockHost);
  });

  it("plays pit window open, closing, and closed sounds on transitions during racing", () => {
    // First update establishes baseline state without replaying
    RacedayPitAudioHelper.handleRaceTimePitWindow(mockHost, {
      pitWindowStatus: PitWindowStatus.PIT_WINDOW_PENDING,
      activePitWindowIndex: 1,
      totalPitWindows: 2,
    });
    expect(playSpy).not.toHaveBeenCalled();

    RacedayPitAudioHelper.handleRaceTimePitWindow(mockHost, {
      pitWindowStatus: PitWindowStatus.PIT_WINDOW_OPEN,
      activePitWindowIndex: 1,
      totalPitWindows: 2,
      pitWindowRemainingSeconds: 30,
    });
    expect(playSpy).toHaveBeenCalledTimes(1);
    expect(playSpy.calls.mostRecent().args[0].text).toBe("Pit open");

    RacedayPitAudioHelper.handleRaceTimePitWindow(mockHost, {
      pitWindowStatus: PitWindowStatus.PIT_WINDOW_CLOSING_SOON,
      activePitWindowIndex: 1,
      totalPitWindows: 2,
      pitWindowRemainingSeconds: 5,
    });
    expect(playSpy).toHaveBeenCalledTimes(2);
    expect(playSpy.calls.mostRecent().args[0].text).toBe("Pit closing");

    RacedayPitAudioHelper.handleRaceTimePitWindow(mockHost, {
      pitWindowStatus: PitWindowStatus.PIT_WINDOW_CLOSED,
      activePitWindowIndex: 1,
      totalPitWindows: 2,
    });
    expect(playSpy).toHaveBeenCalledTimes(3);
    expect(playSpy.calls.mostRecent().args[0].text).toBe("Pit closed");
  });

  it("plays CPS completed and penalty audio on driver heat updates", () => {
    const hd: any = {
      laneIndex: 0,
      cpsCompleted: 0,
      pitPenaltyStatus: "NONE",
      participant: { objectId: "p1", driver: { name: "Alex", nickname: "Al" } },
    };
    mockHost.heat.heatDrivers = [hd];
    RacedayPitAudioHelper.reset(mockHost);

    RacedayPitAudioHelper.handleCarDataPitState(
      mockHost,
      { lane: 0, pitRefuelBlocked: true, cpsCompleted: 1, cpsSatisfied: true },
      hd,
    );
    // Blocked (1) + CPS completed (1)
    expect(playSpy).toHaveBeenCalledTimes(2);

    hd.pitPenaltyStatus = "PENALIZED";
    RacedayPitAudioHelper.handleHeatPitUpdates(mockHost, mockHost.heat);
    expect(playSpy).toHaveBeenCalledTimes(3);
    expect(playSpy.calls.mostRecent().args[0].text).toBe("Pit penalty");
  });
});
