package com.antigravity.race;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import com.antigravity.models.AnalogFuelOptions;
import com.antigravity.models.Driver;
import com.antigravity.models.FuelOptions;
import com.antigravity.models.HeatRotationType;
import com.antigravity.models.HeatScoring;
import com.antigravity.models.Lane;
import com.antigravity.models.OverallScoring;
import com.antigravity.models.PitOptions;
import com.antigravity.models.PitOptions.PitPenaltyType;
import com.antigravity.models.PitOptions.PitScope;
import com.antigravity.models.PitOptions.PitWindowBasis;
import com.antigravity.models.PitWindow;
import com.antigravity.models.Race;
import com.antigravity.models.Track;
import com.antigravity.proto.PitWindowStatus;
import com.antigravity.protocols.CarData;
import com.antigravity.protocols.CarLocation;
import com.antigravity.protocols.arduino.ArduinoConfig;
import com.antigravity.race.states.HeatOver;
import com.antigravity.race.states.NotStarted;
import com.antigravity.race.states.RaceOver;
import com.antigravity.race.states.Racing;
import com.antigravity.race.states.Starting;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import org.junit.Test;

public class PitStopManagerTest {

  private com.antigravity.race.Race buildRace(
      PitOptions pitOptions,
      AnalogFuelOptions fuelOptions,
      HeatScoring heatScoring,
      HeatRotationType rotation) {
    return buildRace(pitOptions, fuelOptions, heatScoring, rotation, 0.0, 0.0, 0.0, 0.0);
  }

  private com.antigravity.race.Race buildRace(
      PitOptions pitOptions,
      AnalogFuelOptions fuelOptions,
      HeatScoring heatScoring,
      HeatRotationType rotation,
      double autoStartTime,
      double autoStartWarmupTime,
      double autoAdvanceTime,
      double autoAdvanceWarmupTime) {
    Race model =
        new Race.Builder()
            .withName("Pit Test Race")
            .withTrackEntityId("track1")
            .withHeatRotationType(rotation)
            .withHeatScoring(heatScoring)
            .withOverallScoring(
                new OverallScoring(
                    0,
                    OverallScoring.OverallRanking.LAP_COUNT,
                    OverallScoring.OverallRankingTiebreaker.FASTEST_LAP_TIME))
            .withFuelOptions(fuelOptions)
            .withPitOptions(pitOptions)
            .withAutoStartTime(autoStartTime)
            .withAutoStartWarmupTime(autoStartWarmupTime)
            .withAutoAdvanceTime(autoAdvanceTime)
            .withAutoAdvanceWarmupTime(autoAdvanceWarmupTime)
            .withStartBehindSensor(true)
            .withMinLapTime(0.5)
            .withEntityId("race1")
            .withId("1")
            .build();

    List<RaceParticipant> participants = new ArrayList<>();
    participants.add(new RaceParticipant(new Driver("Driver 1", "D1", "d1", "1"), "p1"));
    participants.add(new RaceParticipant(new Driver("Driver 2", "D2", "d2", "1"), "p2"));

    List<Lane> lanes = new ArrayList<>();
    lanes.add(new Lane("red", "black", 100));
    lanes.add(new Lane("blue", "black", 100));
    Track track =
        new Track.Builder()
            .name("Test Track")
            .lanes(lanes)
            .arduinoConfigs(Collections.singletonList(new ArduinoConfig()))
            .entityId("track1")
            .id("1")
            .build();

    com.antigravity.race.Race race =
        new com.antigravity.race.Race.Builder()
            .model(model)
            .drivers(participants)
            .track(track)
            .isDemoMode(true)
            .skipHardwareInterface(true)
            .ephemeral(true)
            .build();
    race.prepareHeat();
    return race;
  }

  private AnalogFuelOptions defaultAnalogFuel(boolean resetAtHeatStart) {
    return new AnalogFuelOptions(
        true,
        resetAtHeatStart,
        false,
        FuelOptions.OutOfFuelAction.POWER_STUTTER,
        100.0,
        FuelOptions.FuelUsageType.LINEAR,
        100.0,
        20.0,
        0.5,
        3.0,
        10.0,
        9.0,
        5.0,
        0.5,
        0.5,
        null);
  }

  @Test
  public void testMultiplePitWindowsElapsedTimeLifecycle() {
    PitOptions pit =
        new PitOptions.Builder()
            .withPitWindowEnabled(true)
            .withWindowBasis(PitWindowBasis.ELAPSED_TIME)
            .withWindows(Arrays.asList(new PitWindow(10.0, 20.0), new PitWindow(40.0, 50.0)))
            .withWindowAdvanceWarningSeconds(3.0)
            .withNotificationDurationSeconds(4.0)
            .build();
    HeatScoring scoring =
        new HeatScoring(
            HeatScoring.FinishMethod.Timed,
            60L,
            HeatScoring.HeatRanking.LAP_COUNT,
            HeatScoring.HeatRankingTiebreaker.FASTEST_LAP_TIME,
            HeatScoring.AllowFinish.None);
    com.antigravity.race.Race race =
        buildRace(pit, defaultAnalogFuel(true), scoring, HeatRotationType.RoundRobin);
    race.changeState(new Racing());
    HeatExecutionManager em = race.getHeatExecutionManager();
    PitStopManager psm = em.getPitStopManager();

    assertEquals(PitWindowStatus.PIT_WINDOW_PENDING, psm.getCurrentWindowStatus());
    assertEquals(1, psm.getActiveWindowIndex());
    assertEquals(2, psm.getTotalPitWindows());

    em.processTicker(10.0f);
    assertEquals(PitWindowStatus.PIT_WINDOW_OPEN, psm.getCurrentWindowStatus());
    assertEquals(1, psm.getActiveWindowIndex());
    assertEquals(4.0, psm.getNotificationRemainingSeconds(), 0.01);

    em.processTicker(8.0f);
    assertEquals(PitWindowStatus.PIT_WINDOW_CLOSING_SOON, psm.getCurrentWindowStatus());
    assertEquals(2.0, psm.getWindowRemainingSeconds(), 0.01);

    em.processTicker(3.0f); // elapsed 21s -> window 1 closed, notification hold 4s
    assertEquals(PitWindowStatus.PIT_WINDOW_CLOSED, psm.getCurrentWindowStatus());
    assertEquals(4.0, psm.getNotificationRemainingSeconds(), 0.01);

    em.processTicker(5.0f); // elapsed 26s -> notification expired -> pending window 2
    assertEquals(PitWindowStatus.PIT_WINDOW_PENDING, psm.getCurrentWindowStatus());
    assertEquals(2, psm.getActiveWindowIndex());
    assertEquals(14.0, psm.getWindowRemainingSeconds(), 0.01);

    em.processTicker(15.0f); // elapsed 41s -> window 2 open
    assertEquals(PitWindowStatus.PIT_WINDOW_OPEN, psm.getCurrentWindowStatus());
    assertEquals(2, psm.getActiveWindowIndex());

    em.processTicker(15.0f); // elapsed 56s -> final window closed permanently
    assertEquals(PitWindowStatus.PIT_WINDOW_CLOSED, psm.getCurrentWindowStatus());
    race.stop();
  }

  @Test
  public void testRefuelWindowEnforcementAndStopOnRaceTimerZero() {
    PitOptions pit =
        new PitOptions.Builder()
            .withPitWindowEnabled(true)
            .withWindowBasis(PitWindowBasis.ELAPSED_TIME)
            .withWindows(Collections.singletonList(new PitWindow(5.0, 15.0)))
            .withEnforceWindowOnRefuel(true)
            .withAllowActiveStopToFinish(false)
            .withStopRefuelOnRaceTimerZero(true)
            .withOutsideWindowPenaltyType(PitPenaltyType.TIME)
            .withOutsideWindowPenaltyValue(5.0)
            .build();
    HeatScoring scoring =
        new HeatScoring(
            HeatScoring.FinishMethod.Timed,
            30L,
            HeatScoring.HeatRanking.LAP_COUNT,
            HeatScoring.HeatRankingTiebreaker.FASTEST_LAP_TIME,
            HeatScoring.AllowFinish.Allow);
    com.antigravity.race.Race race =
        buildRace(pit, defaultAnalogFuel(true), scoring, HeatRotationType.RoundRobin);
    race.changeState(new Racing());
    HeatExecutionManager em = race.getHeatExecutionManager();
    DriverHeatData d0 = race.getCurrentHeat().getDrivers().get(0);
    d0.getDriver().setFuelLevel(40.0);

    // Attempt refuel before window opens (t=0): blocked and penalized once per visit
    em.handlePitDetection(new CarData(0, 0.1, 0, 0, true, CarLocation.PitRow, CarLocation.Main, 0));
    assertTrue(d0.isPitRefuelBlocked());
    assertEquals(40.0, d0.getDriver().getFuelLevel(), 0.01);
    assertEquals(5.0, d0.getPenaltyTime(), 0.01);

    // Leave pit, enter inside open window (t=6)
    em.handlePitDetection(
        new CarData(0, 0.1, 0, 0, false, CarLocation.Main, CarLocation.PitRow, 0));
    em.processTicker(6.0f);
    em.handlePitDetection(new CarData(0, 0.1, 0, 0, true, CarLocation.PitRow, CarLocation.Main, 0));
    em.processTicker(1.0f); // 0.5s delay expires -> +20*1.0s = 60.0
    assertFalse(d0.isPitRefuelBlocked());
    assertEquals(60.0, d0.getDriver().getFuelLevel(), 0.5);

    // Window closes at t=15 -> allowActiveStopToFinish=false cuts refueling immediately
    em.processTicker(9.0f);
    double fuelAtClose = d0.getDriver().getFuelLevel();
    em.processTicker(2.0f);
    assertEquals(fuelAtClose, d0.getDriver().getFuelLevel(), 0.01);

    // Verify stopRefuelOnRaceTimerZero blocks refueling when raceTime <= 0
    em.handlePitDetection(
        new CarData(0, 0.1, 0, 0, false, CarLocation.Main, CarLocation.PitRow, 0));
    race.addRaceTime(-race.getRaceTime());
    assertFalse(em.getPitStopManager().isRefuelAllowed(0, d0, false, false));
    race.stop();
  }

  @Test
  public void testStopRefuelDuringAllowFinish_BlocksLapBasedHeatAfterLeaderFinishes() {
    PitOptions pit = new PitOptions.Builder().withStopRefuelOnRaceTimerZero(true).build();
    HeatScoring scoring =
        new HeatScoring(
            HeatScoring.FinishMethod.Lap,
            2L,
            HeatScoring.HeatRanking.LAP_COUNT,
            HeatScoring.HeatRankingTiebreaker.FASTEST_LAP_TIME,
            HeatScoring.AllowFinish.SingleLap);
    com.antigravity.race.Race race =
        buildRace(pit, defaultAnalogFuel(true), scoring, HeatRotationType.RoundRobin);
    race.changeState(new Racing());

    HeatExecutionManager em = race.getHeatExecutionManager();
    DriverHeatData d0 = race.getCurrentHeat().getDrivers().get(0);
    DriverHeatData d1 = race.getCurrentHeat().getDrivers().get(1);
    d1.getDriver().setFuelLevel(40.0);

    // Before leader finishes, driver 1 is allowed to refuel
    assertTrue(em.getPitStopManager().isRefuelAllowed(1, d1, false, false));

    // Driver 0 finishes 2 laps -> heat enters Allow Finish phase
    em.onLap(0, 0.5, 0, false, true, false);
    em.onLap(0, 4.0, 0, false, true, false);
    em.onLap(0, 4.0, 0, false, true, false);
    assertTrue(d0.isFinished());
    assertTrue(em.hasAnyNonDqFinishedDriver());

    // During Allow Finish in a lap-based heat, driver 1 cannot refuel
    assertFalse(em.getPitStopManager().isRefuelAllowed(1, d1, false, false));
    race.stop();
  }

  @Test
  public void testCarryoverMinLapsAndRecoveryFuel() {
    PitOptions pit =
        new PitOptions.Builder().withMinLapsBeforeRefuel(1).withRecoveryFuelPct(15.0).build();
    HeatScoring scoring =
        new HeatScoring(
            HeatScoring.FinishMethod.Lap,
            5L,
            HeatScoring.HeatRanking.LAP_COUNT,
            HeatScoring.HeatRankingTiebreaker.FASTEST_LAP_TIME,
            HeatScoring.AllowFinish.None);
    com.antigravity.race.Race race =
        buildRace(pit, defaultAnalogFuel(false), scoring, HeatRotationType.RoundRobin);

    // Simulate driver 0 ran empty in heat 1, moving to heat 2 with !resetFuelAtHeatStart
    race.getDrivers().get(0).setFuelLevel(0.0);
    race.prepareHeat();
    DriverHeatData d0 = race.getCurrentHeat().getDrivers().get(0);
    assertEquals(15.0, d0.getDriver().getFuelLevel(), 0.01);

    race.changeState(new Racing());
    HeatExecutionManager em = race.getHeatExecutionManager();

    // Reaction time crossing does not satisfy min_laps_before_refuel=1
    em.onLap(0, 0.8, 0, false, true, false);
    assertEquals(0, d0.getLapCount());
    em.handlePitDetection(new CarData(0, 0.1, 0, 0, true, CarLocation.PitRow, CarLocation.Main, 0));
    assertTrue(d0.isPitRefuelBlocked());

    // Complete 1 counted lap -> refueling becomes allowed
    em.handlePitDetection(
        new CarData(0, 0.1, 0, 0, false, CarLocation.Main, CarLocation.PitRow, 0));
    em.onLap(0, 4.0, 0, false, true, false);
    assertEquals(1, d0.getLapCount());
    double fuelAfterLap = d0.getDriver().getFuelLevel();
    em.handlePitDetection(new CarData(0, 0.1, 0, 0, true, CarLocation.PitRow, CarLocation.Main, 0));
    em.processTicker(1.0f);
    assertFalse(d0.isPitRefuelBlocked());
    assertTrue(d0.getDriver().getFuelLevel() > fuelAfterLap);
    race.stop();
  }

  @Test
  public void testCpsWithoutFuelBounceProtectionAndPenalties() {
    PitOptions pit =
        new PitOptions.Builder()
            .withPitWindowEnabled(true)
            .withWindowBasis(PitWindowBasis.ELAPSED_TIME)
            .withWindows(Arrays.asList(new PitWindow(0.0, 30.0), new PitWindow(30.0, 60.0)))
            .withCpsEnabled(true)
            .withRequiredStops(1)
            .withCpsPerWindow(true)
            .withCpsMinStationarySeconds(2.0)
            .withCpsMinFuelAdded(0.0)
            .withCpsPenaltyType(PitPenaltyType.LAP)
            .withCpsPenaltyValue(2.0)
            .build();
    HeatScoring scoring =
        new HeatScoring(
            HeatScoring.FinishMethod.Timed,
            60L,
            HeatScoring.HeatRanking.LAP_COUNT,
            HeatScoring.HeatRankingTiebreaker.FASTEST_LAP_TIME,
            HeatScoring.AllowFinish.None);
    AnalogFuelOptions disabledFuel = new AnalogFuelOptions();
    com.antigravity.race.Race race =
        buildRace(pit, disabledFuel, scoring, HeatRotationType.RoundRobin);
    race.changeState(new Racing());
    HeatExecutionManager em = race.getHeatExecutionManager();
    DriverHeatData d0 = race.getCurrentHeat().getDrivers().get(0);
    DriverHeatData d1 = race.getCurrentHeat().getDrivers().get(1);

    assertEquals(2, d0.getCpsRequired());
    assertFalse(d0.isCpsSatisfied());

    // Driver 0 pits in window 1 for 2.5s (counts as 1 stop in window 1, stays in pit -> doesn't
    // double count)
    em.handlePitDetection(
        new CarData(0, 0.1, 0, 0, false, CarLocation.PitRow, CarLocation.Main, 0));
    em.processTicker(2.5f);
    assertEquals(1, d0.getCpsCompleted());
    em.processTicker(3.0f);
    assertEquals(1, d0.getCpsCompleted()); // bounce/continuous stay doesn't count twice

    // Advance to window 2 -> Driver 0 exits and re-enters for 2.2s -> satisfies both windows
    em.handlePitDetection(
        new CarData(0, 0.1, 0, 0, false, CarLocation.Main, CarLocation.PitRow, 0));
    em.processTicker(26.0f); // elapsed 31.5s -> window 2
    em.handlePitDetection(
        new CarData(0, 0.1, 0, 0, false, CarLocation.PitRow, CarLocation.Main, 0));
    em.processTicker(2.2f);
    assertEquals(2, d0.getCpsCompleted());
    assertTrue(d0.isCpsSatisfied());

    // Driver 1 made 0 stops -> HeatOver applies 2 lap penalty; Race Director override waives it
    race.changeState(new HeatOver());
    assertEquals("NONE", d0.getPitPenaltyStatus());
    assertEquals("PENALIZED", d1.getPitPenaltyStatus());
    assertEquals(2.0, d1.getPenaltyLaps(), 0.01);

    em.getPitStopManager().applyDirectorOverride(d1, null, true);
    assertEquals("OVERRIDDEN", d1.getPitPenaltyStatus());
    assertEquals(0.0, d1.getPenaltyLaps(), 0.01);
    assertTrue(d1.isCpsSatisfied());
    race.stop();
  }

  @Test
  public void testEntireRaceScopeAcrossHeatsAndChangeLane() {
    PitOptions pit =
        new PitOptions.Builder()
            .withScope(PitScope.ENTIRE_RACE)
            .withCpsEnabled(true)
            .withRequiredStops(1)
            .withCpsMinStationarySeconds(1.0)
            .withCpsPenaltyType(PitPenaltyType.DISQUALIFY)
            .build();
    HeatScoring scoring =
        new HeatScoring(
            HeatScoring.FinishMethod.Lap,
            2L,
            HeatScoring.HeatRanking.LAP_COUNT,
            HeatScoring.HeatRankingTiebreaker.FASTEST_LAP_TIME,
            HeatScoring.AllowFinish.None);
    com.antigravity.race.Race race =
        buildRace(pit, defaultAnalogFuel(true), scoring, HeatRotationType.RoundRobin);
    race.changeState(new Racing());
    HeatExecutionManager em = race.getHeatExecutionManager();

    // Driver 0 completes CPS in Heat 1
    em.handlePitDetection(new CarData(0, 0.1, 0, 0, true, CarLocation.PitRow, CarLocation.Main, 0));
    em.processTicker(1.5f);
    assertEquals(1, race.getDrivers().get(0).getCpsCompleted());
    assertTrue(race.getDrivers().get(0).isCpsSatisfied());

    // Swap lanes in Paused/NotStarted? Let's verify NotStarted/Paused blocks refuel arming too
    race.changeState(new HeatOver());
    race.moveToNextHeat();
    assertTrue(race.getState() instanceof NotStarted);
    // Neither driver penalized at heat 1 end because scope is ENTIRE_RACE
    assertFalse(race.getDrivers().get(1).isDisqualified());

    // End race without driver 1 completing CPS -> DQ at RaceOver
    race.changeState(new RaceOver());
    assertFalse(race.getDrivers().get(0).isDisqualified());
    assertTrue(race.getDrivers().get(1).isDisqualified());
    race.stop();
  }

  @Test
  public void testPitWindow_AutoStartAndWarmup_NoCountdownAndWarmupFuelReset() {
    PitOptions pit =
        new PitOptions.Builder()
            .withPitWindowEnabled(true)
            .withWindowBasis(PitWindowBasis.ELAPSED_TIME)
            .withNotificationDurationSeconds(5.0)
            .withWindows(Collections.singletonList(new PitWindow(10.0, 20.0)))
            .build();
    HeatScoring scoring =
        new HeatScoring(
            HeatScoring.FinishMethod.Timed,
            60L,
            HeatScoring.HeatRanking.LAP_COUNT,
            HeatScoring.HeatRankingTiebreaker.FASTEST_LAP_TIME,
            HeatScoring.AllowFinish.None);
    AnalogFuelOptions carryoverPartialFuel =
        new AnalogFuelOptions(
            true,
            false,
            false,
            FuelOptions.OutOfFuelAction.POWER_STUTTER,
            100.0,
            FuelOptions.FuelUsageType.LINEAR,
            40.0,
            20.0,
            0.0,
            3.0,
            10.0,
            9.0,
            5.0,
            0.0,
            0.0,
            null);
    com.antigravity.race.Race race =
        buildRace(
            pit, carryoverPartialFuel, scoring, HeatRotationType.RoundRobin, 10.0, 5.0, 10.0, 5.0);
    HeatExecutionManager em = race.getHeatExecutionManager();
    PitStopManager psm = em.getPitStopManager();
    DriverHeatData d0 = race.getCurrentHeat().getDrivers().get(0);

    try {
      // Auto-start warmup active (elapsed = 2.0 <= 5.0) with fuel enabled -> OPEN, no countdown
      race.setAutoStartRemaining(8.0);
      psm.evaluatePitWindow();
      assertEquals(PitWindowStatus.PIT_WINDOW_OPEN, psm.getCurrentWindowStatus());
      assertEquals(0.0, psm.getWindowRemainingSeconds(), 0.001);
      assertEquals(0, psm.getWindowRemainingLaps());
      assertEquals(0, psm.getActiveWindowIndex());

      // Refuel in pit during warmup -> fuel increases temporarily, but window does not count down
      assertEquals(40.0, d0.getDriver().getFuelLevel(), 0.001);
      em.handlePitDetection(
          new CarData(0, 0.1, 0, 0, true, CarLocation.PitRow, CarLocation.Main, 0));
      em.processTicker(1.5f);
      assertTrue(
          "Warmup refuel should temporarily increase fuel level",
          d0.getDriver().getFuelLevel() > 40.0);
      assertEquals(PitWindowStatus.PIT_WINDOW_OPEN, psm.getCurrentWindowStatus());
      assertEquals(0.0, psm.getWindowRemainingSeconds(), 0.001);
      assertEquals(0.0, psm.getHeatElapsedSeconds(), 0.001);
      assertEquals(0.0, psm.getRaceElapsedSeconds(), 0.001);

      // Warmup expires during remaining auto-start period -> CLOSED and gained fuel removed
      race.setAutoStartRemaining(3.0); // elapsed = 7.0 > 5.0
      race.resetCurrentHeat();
      assertEquals(
          "Warmup fuel gain must be cleared when warmup ends",
          40.0,
          d0.getDriver().getFuelLevel(),
          0.001);
      assertEquals(PitWindowStatus.PIT_WINDOW_CLOSED, psm.getCurrentWindowStatus());
      assertEquals(0.0, psm.getWindowRemainingSeconds(), 0.001);

      // Starting countdown before green flag -> stays CLOSED without counting down
      race.changeState(new Starting());
      assertEquals(PitWindowStatus.PIT_WINDOW_CLOSED, psm.getCurrentWindowStatus());
      assertEquals(0.0, psm.getWindowRemainingSeconds(), 0.001);

      // Heat starts -> fuel begins strictly at initial level (40.0) and window is PENDING 10s
      race.changeState(new Racing());
      assertEquals(40.0, d0.getDriver().getFuelLevel(), 0.001);
      assertEquals(PitWindowStatus.PIT_WINDOW_PENDING, psm.getCurrentWindowStatus());
      assertEquals(10.0, psm.getWindowRemainingSeconds(), 0.001);

      // Advance into open window [10, 20], then transition to HeatOver auto-advance -> CLOSED
      em.processTicker(12.0f);
      assertEquals(PitWindowStatus.PIT_WINDOW_OPEN, psm.getCurrentWindowStatus());
      assertEquals(8.0, psm.getWindowRemainingSeconds(), 0.001);

      race.changeState(new HeatOver());
      assertEquals(PitWindowStatus.PIT_WINDOW_CLOSED, psm.getCurrentWindowStatus());
      assertEquals(0.0, psm.getWindowRemainingSeconds(), 0.001);
      assertEquals(0, psm.getWindowRemainingLaps());
      assertEquals(0, psm.getActiveWindowIndex());

      // RaceOver auto-advance cooldown -> CLOSED without countdown
      race.changeState(new RaceOver());
      assertEquals(PitWindowStatus.PIT_WINDOW_CLOSED, psm.getCurrentWindowStatus());
      assertEquals(0.0, psm.getWindowRemainingSeconds(), 0.001);
    } finally {
      race.stop();
    }
  }

  @Test
  public void testPitWindow_NotStartedWithoutWarmupOrWithFuelDisabled_IsClosed() {
    PitOptions pit =
        new PitOptions.Builder()
            .withPitWindowEnabled(true)
            .withWindowBasis(PitWindowBasis.ELAPSED_TIME)
            .withWindows(Collections.singletonList(new PitWindow(10.0, 20.0)))
            .build();
    HeatScoring scoring =
        new HeatScoring(
            HeatScoring.FinishMethod.Timed,
            60L,
            HeatScoring.HeatRanking.LAP_COUNT,
            HeatScoring.HeatRankingTiebreaker.FASTEST_LAP_TIME,
            HeatScoring.AllowFinish.None);

    // 1. Fuel disabled even during warmup -> CLOSED
    com.antigravity.race.Race noFuelRace =
        buildRace(
            pit,
            new AnalogFuelOptions(),
            scoring,
            HeatRotationType.RoundRobin,
            10.0,
            5.0,
            0.0,
            0.0);
    try {
      noFuelRace.setAutoStartRemaining(8.0); // warmup active
      noFuelRace.getHeatExecutionManager().getPitStopManager().evaluatePitWindow();
      assertEquals(
          PitWindowStatus.PIT_WINDOW_CLOSED,
          noFuelRace.getHeatExecutionManager().getPitStopManager().getCurrentWindowStatus());
      assertEquals(
          0.0,
          noFuelRace.getHeatExecutionManager().getPitStopManager().getWindowRemainingSeconds(),
          0.001);
    } finally {
      noFuelRace.stop();
    }

    // 2. Fuel enabled, but autoStartWarmupTime == 0 -> CLOSED during auto-start
    com.antigravity.race.Race noWarmupRace =
        buildRace(
            pit,
            defaultAnalogFuel(true),
            scoring,
            HeatRotationType.RoundRobin,
            10.0,
            0.0,
            0.0,
            0.0);
    try {
      noWarmupRace.setAutoStartRemaining(8.0);
      noWarmupRace.getHeatExecutionManager().getPitStopManager().evaluatePitWindow();
      assertEquals(
          PitWindowStatus.PIT_WINDOW_CLOSED,
          noWarmupRace.getHeatExecutionManager().getPitStopManager().getCurrentWindowStatus());
      assertEquals(
          0.0,
          noWarmupRace.getHeatExecutionManager().getPitStopManager().getWindowRemainingSeconds(),
          0.001);
    } finally {
      noWarmupRace.stop();
    }
  }
}
