import { of } from "rxjs";
import { Driver } from "@app/models/driver";
import { Team } from "@app/models/team";

import {
  areRacedaySetupSnapshotsEqual,
  buildRacedaySetupSnapshot,
  cloneRacedaySetupSnapshot,
  createRacedaySetupUndoManager,
} from "./raceday-setup-undo.helper";

describe("raceday-setup-undo.helper", () => {
  const driver1 = new Driver("d1", "Alice");
  const driver2 = new Driver("d2", "Bob");
  const team1 = new Team("t1", "Team Alpha", "", ["d1", "d2"]);
  const race1 = { entity_id: "r1", name: "Sprint" };
  const race2 = { entity_id: "r2", name: "Enduro" };
  const event1 = { entity_id: "e1", name: "Club Night" };
  const season1 = { entity_id: "s1", name: "Spring Cup", rounds: [] };

  function createHost(): any {
    const settings: any = {
      selectedRaceId: "r1",
      isEventMode: false,
      selectedDriverIds: ["d_d1"],
      selectedSeasonId: "s1",
      selectedCarChoices: {},
      selectedLaneCars: {},
    };
    const host: any = {
      allDrivers: [driver1, driver2],
      allTeams: [team1],
      races: [race1, race2],
      events: [event1],
      seasons: [season1],
      selectedParticipants: [driver1],
      unselectedParticipants: [driver2, team1],
      selectedRace: race1,
      selectedEvent: undefined,
      selectedSeason: season1,
      carChoices: {},
      laneCars: {},
      isApplyingUndoRedo: false,
      cdr: { detectChanges: jasmine.createSpy("detectChanges") },
      dataService: {
        getSeasonStandings: jasmine
          .createSpy("getSeasonStandings")
          .and.returnValue(of([{ driverId: "d1", points: 10 }])),
      },
      settingsService: {
        getSettings: () => settings,
        saveSettings: jasmine.createSpy("saveSettings"),
      },
      updateUnselectedParticipants: jasmine
        .createSpy("updateUnselectedParticipants")
        .and.callFake(() => {
          const ids = new Set(
            host.selectedParticipants.map((p: any) =>
              p instanceof Team ? `t_${p.entity_id}` : `d_${p.entity_id}`,
            ),
          );
          host.unselectedParticipants = [
            ...host.allDrivers.filter(
              (d: Driver) => !ids.has(`d_${d.entity_id}`),
            ),
            ...host.allTeams.filter((t: Team) => !ids.has(`t_${t.entity_id}`)),
          ];
        }),
      calculateSeasonStandings: jasmine.createSpy("calculateSeasonStandings"),
    };
    return host;
  }

  it("clones and compares snapshots accurately including car choices and lane cars", () => {
    const host = createHost();
    host.carChoices = {
      d_d1: { carId: "c1", carPerDriver: false, driverCars: {} },
      t_t1: { carId: "", carPerDriver: true, driverCars: { d1: "c2" } },
    };
    host.laneCars = { track1: ["c1", "c2"] };

    const snap = buildRacedaySetupSnapshot(host);
    const cloned = cloneRacedaySetupSnapshot(snap);
    expect(areRacedaySetupSnapshotsEqual(snap, cloned)).toBeTrue();

    cloned.participantIds.push("d_d2");
    expect(areRacedaySetupSnapshotsEqual(snap, cloned)).toBeFalse();

    const carDiff = cloneRacedaySetupSnapshot(snap);
    carDiff.carChoices["t_t1"].driverCars["d1"] = "c3";
    expect(areRacedaySetupSnapshotsEqual(snap, carDiff)).toBeFalse();

    const laneDiff = cloneRacedaySetupSnapshot(snap);
    laneDiff.laneCars["track1"][1] = "c4";
    expect(areRacedaySetupSnapshotsEqual(snap, laneDiff)).toBeFalse();
  });

  it("undoes and redoes lineup, race/event, season, carChoices, and laneCars while persisting settings", () => {
    const host = createHost();
    const manager = createRacedaySetupUndoManager(host);
    manager.initialize(buildRacedaySetupSnapshot(host));

    // Change lineup, switch to event mode, clear season, and set car/lane picks
    host.selectedParticipants = [driver2, driver1];
    host.selectedEvent = event1;
    host.selectedRace = undefined;
    host.selectedSeason = undefined;
    host.carChoices = {
      d_d2: { carId: "c9", carPerDriver: false, driverCars: {} },
    };
    host.laneCars = { track1: ["c9"] };
    manager.captureState();

    expect(manager.canUndo()).toBeTrue();
    expect(manager.canRedo()).toBeFalse();

    // Undo back to initial state
    manager.undo();
    expect(host.selectedParticipants.map((p: any) => p.entity_id)).toEqual([
      "d1",
    ]);
    expect(host.selectedRace).toBe(race1);
    expect(host.selectedEvent).toBeUndefined();
    expect(host.selectedSeason).toBe(season1);
    expect(host.carChoices).toEqual({});
    expect(host.laneCars).toEqual({});
    expect(host.updateUnselectedParticipants).toHaveBeenCalled();
    expect(host.calculateSeasonStandings).toHaveBeenCalled();
    expect(host.dataService.getSeasonStandings).toHaveBeenCalledWith("s1");
    expect(host.settingsService.saveSettings).toHaveBeenCalled();
    expect(host.isApplyingUndoRedo).toBeFalse();
    expect(manager.canRedo()).toBeTrue();

    // Redo back to modified state
    manager.redo();
    expect(host.selectedParticipants.map((p: any) => p.entity_id)).toEqual([
      "d2",
      "d1",
    ]);
    expect(host.selectedEvent).toBe(event1);
    expect(host.selectedRace).toBeUndefined();
    expect(host.selectedSeason).toBeUndefined();
    expect(host.carChoices["d_d2"]?.carId).toBe("c9");
    expect(host.laneCars["track1"]).toEqual(["c9"]);
    expect(host.isApplyingUndoRedo).toBeFalse();

    manager.destroy();
  });
});
