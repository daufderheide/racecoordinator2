import { OverallRanking } from "@app/models/overall_scoring";
import { RaceState } from "@app/proto/antigravity";

import { RacedayHeatDriverReorderHelper } from "./raceday-heat-driver-reorder.helper";

describe("RacedayHeatDriverReorderHelper.loadRaceData", () => {
  function createHost(race: any, layout: any) {
    return {
      logger: { debug: jasmine.createSpy("debug") },
      raceService: {
        getRace: jasmine.createSpy("getRace").and.returnValue(race),
      },
      route: { snapshot: { queryParams: {} } },
      race: null as any,
      track: null as any,
      raceState: RaceState.NOT_STARTED,
      raceHasEnded: false,
      currentRacedayLayout: layout,
      layout: null as any,
      columns: [] as any[],
      leaderboardEntries: [] as any[],
      groupLeaderboardEntries: [] as any[],
      latestPredictionRecord: null as any,
      laneQrCodeCache: new Map<number, string>(),
      generatingLaneQrCodes: new Set<number>(),
      isDestroyed: false,
      preloadCountdownAudio: jasmine.createSpy("preloadCountdownAudio"),
      syncNewRaceTimers: jasmine.createSpy("syncNewRaceTimers"),
      handleRaceEndedState: jasmine.createSpy("handleRaceEndedState"),
      getDefaultLayout: jasmine
        .createSpy("getDefaultLayout")
        .and.returnValue({ widgets: [] }),
      updateScale: jasmine.createSpy("updateScale"),
      loadColumns: jasmine.createSpy("loadColumns").and.callFake(function (
        this: any,
      ) {
        this.columns = [{ propertyName: "lapCount" }];
      }),
      initializeHeat: jasmine.createSpy("initializeHeat"),
      syncStartingCountdownLamps: jasmine.createSpy(
        "syncStartingCountdownLamps",
      ),
      checkDriverLaneSelection: jasmine.createSpy("checkDriverLaneSelection"),
      cdr: { markForCheck: jasmine.createSpy("markForCheck") },
    };
  }

  it("preserves layout reference, predictions, scale, and columns on same-race updates", () => {
    const race = {
      entity_id: "race-1",
      layout_id: "layout-1",
      track: { lanes: [] },
      state: RaceState.RACING,
    };
    const layout = { widgets: [{ id: "w1", widgetType: "timer" }] };
    const host = createHost(race, layout);

    // First load: new race initializes everything
    RacedayHeatDriverReorderHelper.loadRaceData(host);
    const initialLayoutRef = host.layout;
    host.latestPredictionRecord = { id: "pred-1" };

    expect(host.preloadCountdownAudio).toHaveBeenCalledTimes(1);
    expect(host.updateScale).toHaveBeenCalledTimes(1);
    expect(host.loadColumns).toHaveBeenCalledTimes(1);

    // Second load for the same race and same layout reference (e.g. pause / state update)
    RacedayHeatDriverReorderHelper.loadRaceData(host);

    expect(host.layout).toBe(initialLayoutRef);
    expect(host.latestPredictionRecord).toEqual({ id: "pred-1" });
    expect(host.preloadCountdownAudio).toHaveBeenCalledTimes(1);
    expect(host.updateScale).toHaveBeenCalledTimes(1);
    expect(host.loadColumns).toHaveBeenCalledTimes(1);
    expect(host.initializeHeat).toHaveBeenCalledTimes(2);
  });

  it("re-clones layout and refreshes scale/columns when currentRacedayLayout changes", () => {
    const race = {
      entity_id: "race-1",
      layout_id: "layout-1",
      track: { lanes: [] },
      state: RaceState.RACING,
    };
    const layout1 = { widgets: [{ id: "w1", widgetType: "timer" }] };
    const layout2 = { widgets: [{ id: "w2", widgetType: "flag" }] };
    const host = createHost(race, layout1);

    RacedayHeatDriverReorderHelper.loadRaceData(host);
    const firstLayoutRef = host.layout;

    host.currentRacedayLayout = layout2;
    RacedayHeatDriverReorderHelper.loadRaceData(host);

    expect(host.layout).not.toBe(firstLayoutRef);
    expect(host.layout.widgets[0].id).toBe("w2");
    expect(host.updateScale).toHaveBeenCalledTimes(2);
    expect(host.loadColumns).toHaveBeenCalledTimes(2);
  });

  it("refreshes leaderboard score types after loading race data without clobbering rank or score", () => {
    const race = {
      entity_id: "race-1",
      layout_id: "layout-1",
      track: { lanes: [] },
      state: RaceState.PAUSED,
      overall_scoring: { rankingMethod: OverallRanking.OR_TOTAL_TIME },
    };
    const host = createHost(race, { widgets: [] });
    host.leaderboardEntries = [
      {
        entityId: "d1",
        name: "Alice",
        rank: 10,
        score: 12.345,
        isTime: undefined,
      },
    ];
    host.groupLeaderboardEntries = [
      {
        entityId: "d1",
        name: "Alice",
        rank: 3,
        score: 12.345,
        isTime: undefined,
      },
    ];
    (host as any).participants = [
      { driver: { entity_id: "d1", name: "Alice" }, rank: 0, rankValue: 0 },
    ];

    RacedayHeatDriverReorderHelper.loadRaceData(host);

    expect(host.race).toBe(race);
    expect(host.leaderboardEntries[0]).toEqual({
      entityId: "d1",
      name: "Alice",
      rank: 10,
      score: 12.345,
      isTime: true,
    });
    expect(host.groupLeaderboardEntries[0]).toEqual({
      entityId: "d1",
      name: "Alice",
      rank: 3,
      score: 12.345,
      isTime: true,
    });
  });
});
