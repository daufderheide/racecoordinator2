package com.antigravity.race;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotSame;
import static org.junit.Assert.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.mockStatic;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.antigravity.context.DatabaseContext;
import com.antigravity.models.Driver;
import com.antigravity.race.prediction.PredictionEngine.DriverHeatState;
import com.antigravity.service.RacePredictionService;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.MockedStatic;

public class RealtimePredictionHelperTest {

  private DatabaseContext previousClientDbCtx;

  @Before
  public void setUp() {
    previousClientDbCtx = ClientSubscriptionManager.getInstance().getDatabaseContext();
    ClientSubscriptionManager.getInstance().setDatabaseContext(null);
    RealtimePredictionHelper.clearPendingPredictions();
    RealtimePredictionHelper.flushPredictions();
  }

  @After
  public void tearDown() {
    RealtimePredictionHelper.clearPendingPredictions();
    RealtimePredictionHelper.flushPredictions();
    ClientSubscriptionManager.getInstance().setDatabaseContext(previousClientDbCtx);
  }

  private static DriverHeatData createHeatDriver(String id, String name) {
    Driver driver = new Driver(name, name, id, null);
    return new DriverHeatData(new RaceParticipant(driver));
  }

  @Test
  public void testBuildDriverHeatStatesHandlesNullRace() {
    assertTrue(RealtimePredictionHelper.buildDriverHeatStates(null).isEmpty());
  }

  @Test
  public void testBuildDriverHeatStatesAggregatesPastAndCurrentHeats() {
    DriverHeatData pastAlice = createHeatDriver("d1", "Alice");
    pastAlice.setReactionTime(0.5);
    pastAlice.addLap(5.0, false, true);
    pastAlice.addLap(0.0, false, true); // non-positive lap time ignored for elapsed/list
    pastAlice.addLap(4.5, false, true);

    DriverHeatData pastBob = createHeatDriver("d2", "Bob");
    pastBob.setReactionTime(-1.0); // negative reaction time clamped to 0
    pastBob.addLap(6.0, false, true);

    DriverHeatData nullParticipantDriver = new DriverHeatData();
    RaceParticipant emptyParticipant = mock(RaceParticipant.class);
    when(emptyParticipant.getObjectId()).thenReturn("");
    DriverHeatData emptyIdDriver = new DriverHeatData(emptyParticipant);

    Heat heat1 =
        new Heat(1, Arrays.asList(pastAlice, pastBob, nullParticipantDriver, emptyIdDriver), false);

    DriverHeatData currentAlice = createHeatDriver("d1", "Alice");
    currentAlice.setReactionTime(0.4);
    currentAlice.addLap(4.2, false, true);
    currentAlice.setPendingLapTime(1.3);

    Heat heat2 = mock(Heat.class);
    when(heat2.getDrivers()).thenReturn(Arrays.asList(currentAlice, null));

    // Future heat should not be included because currentHeat is heat2
    DriverHeatData futureAlice = createHeatDriver("d1", "Alice");
    futureAlice.addLap(9.9, false, true);
    Heat heat3 = new Heat(3, Collections.singletonList(futureAlice), false);

    Race race = mock(Race.class);
    when(race.getHeats()).thenReturn(Arrays.asList(heat1, heat2, heat3));
    when(race.getCurrentHeat()).thenReturn(heat2);

    Map<String, DriverHeatState> states = RealtimePredictionHelper.buildDriverHeatStates(race);

    assertEquals(2, states.size());

    DriverHeatState alice = states.get("d1");
    assertEquals(4.0, alice.totalLapsCompleted, 0.0001);
    assertEquals(10.0, alice.totalElapsedSec, 0.0001); // 0.5 + 5.0 + 4.5 from heat1
    assertEquals(1.0, alice.currentHeatLapsCompleted, 0.0001);
    assertEquals(Collections.singletonList(4.2), alice.currentHeatLapTimes);
    assertEquals(Arrays.asList(5.0, 4.5, 4.2), alice.allRaceLapTimes);
    assertEquals(1.3, alice.currentHeatPendingLapTime, 0.0001);
    assertEquals(5.9, alice.currentHeatElapsedSec, 0.0001); // 0.4 + 4.2 + 1.3

    DriverHeatState bob = states.get("d2");
    assertEquals(1.0, bob.totalLapsCompleted, 0.0001);
    assertEquals(6.0, bob.totalElapsedSec, 0.0001);
    assertEquals(0.0, bob.currentHeatLapsCompleted, 0.0001);
    assertEquals(Collections.singletonList(6.0), bob.allRaceLapTimes);
  }

  @Test
  public void testScheduleRealtimePredictionGuardsAndFallbacks() {
    RacePredictionService mockService = mock(RacePredictionService.class);
    try (MockedStatic<RacePredictionService> mockedStatic =
        mockStatic(RacePredictionService.class)) {
      mockedStatic.when(RacePredictionService::getInstance).thenReturn(mockService);

      // Null race / null model / null dbCtx are ignored
      RealtimePredictionHelper.scheduleRealtimePrediction(null);
      Race noModelRace = mock(Race.class);
      RealtimePredictionHelper.scheduleRealtimePrediction(noModelRace);

      com.antigravity.models.Race raceModel = mock(com.antigravity.models.Race.class);
      when(raceModel.getEntityId()).thenReturn("");
      Race noDbRace = mock(Race.class);
      when(noDbRace.getRaceModel()).thenReturn(raceModel);
      RealtimePredictionHelper.scheduleRealtimePrediction(noDbRace);
      RealtimePredictionHelper.flushPredictions();

      verify(mockService, never())
          .updateRealtimePrediction(
              any(), anyString(), any(), any(), any(), anyInt(), any(), anyBoolean());

      // Falls back to race.getDatabaseContext() and "current" raceId when entityId is empty
      DatabaseContext raceDb = mock(DatabaseContext.class);
      DriverHeatData dhd = createHeatDriver("d1", "Alice");
      Heat heat = new Heat(1, Collections.singletonList(dhd), false);
      List<RaceParticipant> drivers = Collections.singletonList(dhd.getDriver());

      Race validRace = mock(Race.class);
      when(validRace.getRaceModel()).thenReturn(raceModel);
      when(validRace.getDatabaseContext()).thenReturn(raceDb);
      when(validRace.getHeats()).thenReturn(Collections.singletonList(heat));
      when(validRace.getCurrentHeat()).thenReturn(heat);
      when(validRace.getDrivers()).thenReturn(drivers);
      when(validRace.isDemoMode()).thenReturn(true);

      RealtimePredictionHelper.scheduleRealtimePrediction(validRace);

      @SuppressWarnings("unchecked")
      ArgumentCaptor<List<RaceParticipant>> driversCaptor = ArgumentCaptor.forClass(List.class);
      verify(mockService, timeout(2000))
          .updateRealtimePrediction(
              eq(raceDb),
              eq("current"),
              eq(raceModel),
              driversCaptor.capture(),
              any(),
              eq(0),
              any(),
              eq(true));
      assertNotSame(drivers, driversCaptor.getValue());
      assertEquals(drivers, driversCaptor.getValue());
    }
  }

  @Test
  public void testUpdateRealtimePredictionOnLapGuardsAndExecution() {
    RacePredictionService mockService = mock(RacePredictionService.class);
    try (MockedStatic<RacePredictionService> mockedStatic =
        mockStatic(RacePredictionService.class)) {
      mockedStatic.when(RacePredictionService::getInstance).thenReturn(mockService);

      RealtimePredictionHelper.updateRealtimePredictionOnLap(null);
      Race noModel = mock(Race.class);
      RealtimePredictionHelper.updateRealtimePredictionOnLap(noModel);

      com.antigravity.models.Race emptyIdModel = mock(com.antigravity.models.Race.class);
      when(emptyIdModel.getEntityId()).thenReturn("");
      Race emptyIdRace = mock(Race.class);
      when(emptyIdRace.getRaceModel()).thenReturn(emptyIdModel);
      RealtimePredictionHelper.updateRealtimePredictionOnLap(emptyIdRace);
      RealtimePredictionHelper.flushPredictions();

      verify(mockService, never())
          .updateRealtimePrediction(
              any(), anyString(), any(), any(), any(), anyInt(), any(), anyBoolean());

      com.antigravity.models.Race raceModel = mock(com.antigravity.models.Race.class);
      when(raceModel.getEntityId()).thenReturn("race-42");
      DatabaseContext dbCtx = mock(DatabaseContext.class);
      DriverHeatData dhd = createHeatDriver("d1", "Alice");
      dhd.addLap(3.5, false, true);
      Heat heat1 = new Heat(1, Collections.singletonList(dhd), false);
      Heat heat2 = new Heat(2, Collections.singletonList(dhd), false);
      List<RaceParticipant> drivers = Collections.singletonList(dhd.getDriver());

      Race race = mock(Race.class);
      when(race.getRaceModel()).thenReturn(raceModel);
      when(race.getDatabaseContext()).thenReturn(dbCtx);
      when(race.getHeats()).thenReturn(Arrays.asList(heat1, heat2));
      when(race.getCurrentHeat()).thenReturn(heat2);
      when(race.getDrivers()).thenReturn(drivers);
      when(race.isDemoMode()).thenReturn(false);

      RealtimePredictionHelper.updateRealtimePredictionOnLap(race);

      verify(mockService, timeout(2000))
          .updateRealtimePrediction(
              eq(dbCtx), eq("race-42"), eq(raceModel), any(), any(), eq(1), any(), eq(false));
    }
  }

  @Test
  public void testClearPendingPredictionsDropsQueuedWork() throws Exception {
    RacePredictionService mockService = mock(RacePredictionService.class);
    CountDownLatch started = new CountDownLatch(1);
    CountDownLatch release = new CountDownLatch(1);

    doAnswer(
            inv -> {
              started.countDown();
              release.await(5, TimeUnit.SECONDS);
              return null;
            })
        .when(mockService)
        .updateRealtimePrediction(
            any(), anyString(), any(), any(), any(), anyInt(), any(), anyBoolean());

    try (MockedStatic<RacePredictionService> mockedStatic =
        mockStatic(RacePredictionService.class)) {
      mockedStatic.when(RacePredictionService::getInstance).thenReturn(mockService);

      com.antigravity.models.Race raceModel = mock(com.antigravity.models.Race.class);
      when(raceModel.getEntityId()).thenReturn("race-clear");
      DatabaseContext dbCtx = mock(DatabaseContext.class);
      Heat heat = new Heat(1, Collections.emptyList(), false);

      Race race = mock(Race.class);
      when(race.getRaceModel()).thenReturn(raceModel);
      when(race.getDatabaseContext()).thenReturn(dbCtx);
      when(race.getHeats()).thenReturn(Collections.singletonList(heat));
      when(race.getCurrentHeat()).thenReturn(heat);
      when(race.getDrivers()).thenReturn(Collections.emptyList());

      RealtimePredictionHelper.updateRealtimePredictionOnLap(race);
      assertTrue(started.await(5, TimeUnit.SECONDS));

      // Queue a second snapshot while worker is blocked, then clear before releasing
      RealtimePredictionHelper.updateRealtimePredictionOnLap(race);
      RealtimePredictionHelper.clearPendingPredictions();
      release.countDown();
      RealtimePredictionHelper.flushPredictions();

      verify(mockService, org.mockito.Mockito.times(1))
          .updateRealtimePrediction(
              any(), anyString(), any(), any(), any(), anyInt(), any(), anyBoolean());
    }
  }
}
