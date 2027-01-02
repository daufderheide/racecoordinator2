package com.antigravity.handlers;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertSame;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.antigravity.context.DatabaseContext;
import com.antigravity.models.HeatScoring;
import com.antigravity.models.OverallScoring;
import com.antigravity.models.RaceHistoryRecord;
import com.antigravity.race.DriverHeatData;
import com.antigravity.race.Heat;
import com.antigravity.race.Race;
import com.antigravity.race.RaceStatistics;
import com.antigravity.service.DatabaseService;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import org.junit.Test;

public class HistoryLapEditHelperTest {

  @Test
  public void testApplyLapSectionUpdates_UpdatesValuesAndStandingsForTouchedHeatsOnly() {
    Race mockRace = mock(Race.class);
    com.antigravity.models.Race raceModel = mock(com.antigravity.models.Race.class);
    HeatScoring heatScoring = new HeatScoring();
    OverallScoring overallScoring = new OverallScoring();
    when(mockRace.getRaceModel()).thenReturn(raceModel);
    when(raceModel.getHeatScoring()).thenReturn(heatScoring);
    when(raceModel.getOverallScoring()).thenReturn(overallScoring);
    when(raceModel.isPractice()).thenReturn(true);

    Heat heat1 = mock(Heat.class);
    Heat heat2 = mock(Heat.class);
    Heat heat3 = mock(Heat.class);
    DriverHeatData dhd0 = new DriverHeatData();
    DriverHeatData dhd1 = new DriverHeatData();
    DriverHeatData dhdHeat2 = new DriverHeatData();

    when(heat1.getHeatNumber()).thenReturn(1);
    when(heat1.getDrivers()).thenReturn(Arrays.asList(dhd0, dhd1));
    when(heat2.getHeatNumber()).thenReturn(2);
    when(heat2.getDrivers()).thenReturn(Collections.singletonList(dhdHeat2));
    when(heat3.getHeatNumber()).thenReturn(3);
    when(heat3.getDrivers()).thenReturn(Collections.singletonList(new DriverHeatData()));

    when(mockRace.getHeats()).thenReturn(Arrays.asList(heat1, heat2, heat3));

    Map<String, Object> updateByLaneIndex = new HashMap<>();
    updateByLaneIndex.put("heatNumber", 1);
    updateByLaneIndex.put("laneIndex", 1);
    updateByLaneIndex.put("userLaps", 12.5);
    updateByLaneIndex.put("userTime", 45.25);

    Map<String, Object> updateByLaneKey = new HashMap<>();
    updateByLaneKey.put("heatNumber", 2);
    updateByLaneKey.put("lane", 0);
    updateByLaneKey.put("userLaps", 8.0);

    Map<String, Object> noOpUpdate = new HashMap<>();
    noOpUpdate.put("heatNumber", 3);
    noOpUpdate.put("laneIndex", 0);

    String err =
        HistoryLapEditHelper.applyLapSectionUpdates(
            mockRace, Arrays.asList(updateByLaneIndex, updateByLaneKey, noOpUpdate));

    assertNull(err);
    assertEquals(12.5, dhd1.getUserLaps(), 0.0001);
    assertEquals(45.25, dhd1.getUserTime(), 0.0001);
    assertEquals(8.0, dhdHeat2.getUserLaps(), 0.0001);
    verify(heat1).initializeStandings(heatScoring, overallScoring, true);
    verify(heat2).initializeStandings(heatScoring, overallScoring, true);
    verify(heat3, never()).initializeStandings(any(), any(), anyBoolean());
    verify(mockRace).updateAndBroadcastOverallStandings();
    verify(mockRace).updateScoreRecords();
  }

  @Test
  public void testApplyLapSectionUpdates_ReturnsErrorWhenHeatMissingOrLaneInvalid() {
    Race mockRace = mock(Race.class);
    Heat heat1 = mock(Heat.class);
    when(heat1.getHeatNumber()).thenReturn(1);
    when(heat1.getDrivers()).thenReturn(Collections.singletonList(new DriverHeatData()));
    when(mockRace.getHeats()).thenReturn(Collections.singletonList(heat1));

    Map<String, Object> missingHeat = new HashMap<>();
    missingHeat.put("heatNumber", 99);
    missingHeat.put("laneIndex", 0);
    missingHeat.put("userLaps", 5.0);

    assertEquals(
        "Heat not found: 99",
        HistoryLapEditHelper.applyLapSectionUpdates(
            mockRace, Collections.singletonList(missingHeat)));

    Map<String, Object> negativeLane = new HashMap<>();
    negativeLane.put("heatNumber", 1);
    negativeLane.put("laneIndex", -1);
    assertEquals(
        "Invalid lane index: -1",
        HistoryLapEditHelper.applyLapSectionUpdates(
            mockRace, Collections.singletonList(negativeLane)));

    Map<String, Object> outOfBoundsLane = new HashMap<>();
    outOfBoundsLane.put("heatNumber", 1);
    outOfBoundsLane.put("lane", 1);
    assertEquals(
        "Invalid lane index: 1",
        HistoryLapEditHelper.applyLapSectionUpdates(
            mockRace, Collections.singletonList(outOfBoundsLane)));

    verify(mockRace, never()).updateAndBroadcastOverallStandings();
    verify(mockRace, never()).updateScoreRecords();
  }

  @Test
  public void testPostProcessHistoricalSectionUpdates_ResolvesSeasonAndUpdatesStats() {
    DatabaseContext dbCtx = mock(DatabaseContext.class);
    DatabaseService dbService = mock(DatabaseService.class);
    Race mockRace = mock(Race.class);
    com.antigravity.models.Race raceModel = mock(com.antigravity.models.Race.class);
    RaceStatistics stats = mock(RaceStatistics.class);

    when(mockRace.getSeasonEntityId()).thenReturn("");
    when(mockRace.getRaceModel()).thenReturn(raceModel);
    when(raceModel.getName()).thenReturn("Grand Prix");
    when(raceModel.getEntityId()).thenReturn("race_1");
    when(mockRace.getStatistics()).thenReturn(stats);
    when(stats.getStartMillis()).thenReturn(123456L);
    when(mockRace.getHistoryRecordId()).thenReturn("hist_1");
    when(mockRace.isDemoMode()).thenReturn(true);
    when(mockRace.getDrivers()).thenReturn(Collections.emptyList());
    when(dbService.findSeasonIdForHistoryRecord(dbCtx, "hist_1", 123456L, "Grand Prix", true))
        .thenReturn("season_42");

    HistoryLapEditHelper.postProcessHistoricalSectionUpdates(dbCtx, mockRace, dbService);

    verify(dbService).saveRaceHistory(dbCtx, mockRace);
    verify(mockRace).setSeasonEntityId("season_42");
    verify(dbService)
        .updateSeasonRaceResults(
            eq(dbCtx),
            eq("season_42"),
            eq("hist_1"),
            eq(123456L),
            eq("Grand Prix"),
            eq(true),
            anyList());
    verify(dbService).recalculateStatisticsAfterHistoryEdit(dbCtx, "race_1", true);
    verify(dbService).updateDriverTrackStats(dbCtx, mockRace, true);
    verify(dbService).saveRaceRecords(dbCtx, mockRace);
  }

  @Test
  public void
      testPostProcessHistoricalSectionUpdates_SkipsLookupWhenSeasonSetAndHandlesNullModel() {
    DatabaseContext dbCtx = mock(DatabaseContext.class);
    DatabaseService dbService = mock(DatabaseService.class);
    Race mockRace = mock(Race.class);

    when(mockRace.getSeasonEntityId()).thenReturn("existing_season");
    when(mockRace.getRaceModel()).thenReturn(null);
    when(mockRace.getStatistics()).thenReturn(null);
    when(mockRace.getHistoryRecordId()).thenReturn("hist_2");
    when(mockRace.isDemoMode()).thenReturn(false);
    when(mockRace.getDrivers()).thenReturn(Collections.emptyList());

    HistoryLapEditHelper.postProcessHistoricalSectionUpdates(dbCtx, mockRace, dbService);

    verify(dbService, never())
        .findSeasonIdForHistoryRecord(any(), any(), eq(0L), any(), anyBoolean());
    verify(dbService)
        .updateSeasonRaceResults(
            eq(dbCtx),
            eq("existing_season"),
            eq("hist_2"),
            eq(0L),
            eq("Race"),
            eq(false),
            anyList());
    verify(dbService, never()).recalculateStatisticsAfterHistoryEdit(any(), any(), anyBoolean());
    verify(dbService).updateDriverTrackStats(dbCtx, mockRace, false);
    verify(dbService).saveRaceRecords(dbCtx, mockRace);
  }

  @Test
  public void testPostProcessHistoricalSectionUpdates_SkipsSeasonUpdateWhenNoSeasonFound() {
    DatabaseContext dbCtx = mock(DatabaseContext.class);
    DatabaseService dbService = mock(DatabaseService.class);
    Race mockRace = mock(Race.class);
    com.antigravity.models.Race raceModel = mock(com.antigravity.models.Race.class);

    when(mockRace.getSeasonEntityId()).thenReturn(null);
    when(mockRace.getRaceModel()).thenReturn(raceModel);
    when(raceModel.getEntityId()).thenReturn("");
    when(raceModel.getName()).thenReturn("Club Race");
    when(mockRace.getHistoryRecordId()).thenReturn("hist_3");
    when(dbService.findSeasonIdForHistoryRecord(dbCtx, "hist_3", 0L, "Club Race", false))
        .thenReturn(null);

    HistoryLapEditHelper.postProcessHistoricalSectionUpdates(dbCtx, mockRace, dbService);

    verify(mockRace, never()).setSeasonEntityId(any());
    verify(dbService, never())
        .updateSeasonRaceResults(any(), any(), any(), eq(0L), any(), anyBoolean(), anyList());
    verify(dbService, never()).recalculateStatisticsAfterHistoryEdit(any(), any(), anyBoolean());
  }

  @Test
  public void testFindHistoryDriverHeatData_CoversDirectLookupScanFallbackAndMissingCases() {
    RaceHistoryRecord emptyHistory = new RaceHistoryRecord();
    assertNull(HistoryLapEditHelper.findHistoryDriverHeatData(emptyHistory, 1, 0));

    Heat nullDriversHeat = new Heat();
    nullDriversHeat.setHeatNumber(1);
    nullDriversHeat.setDrivers(null);
    emptyHistory.setHeats(Collections.singletonList(nullDriversHeat));
    assertNull(HistoryLapEditHelper.findHistoryDriverHeatData(emptyHistory, 1, 0));
    assertNull(HistoryLapEditHelper.findHistoryDriverHeatData(emptyHistory, 99, 0));

    DriverHeatData d0 = new DriverHeatData();
    d0.setLane(0);
    DriverHeatData d1 = new DriverHeatData();
    d1.setLane(2);
    DriverHeatData d2 = new DriverHeatData();
    d2.setLane(1);

    Heat unorderedHeat = new Heat();
    unorderedHeat.setHeatNumber(2);
    unorderedHeat.setDrivers(Arrays.asList(d0, d1, d2));

    DriverHeatData zeroLaneDirect = new DriverHeatData();
    zeroLaneDirect.setLane(0);
    DriverHeatData mismatchedNoMatch = new DriverHeatData();
    mismatchedNoMatch.setLane(5);
    Heat fallbackHeat = new Heat();
    fallbackHeat.setHeatNumber(3);
    fallbackHeat.setDrivers(Arrays.asList(zeroLaneDirect, mismatchedNoMatch));

    RaceHistoryRecord history = new RaceHistoryRecord();
    history.setHeats(Arrays.asList(unorderedHeat, fallbackHeat));

    assertSame(d0, HistoryLapEditHelper.findHistoryDriverHeatData(history, 2, 0));
    assertSame(d2, HistoryLapEditHelper.findHistoryDriverHeatData(history, 2, 1));
    assertSame(d1, HistoryLapEditHelper.findHistoryDriverHeatData(history, 2, 2));
    assertNull(HistoryLapEditHelper.findHistoryDriverHeatData(history, 2, 3));
    assertNull(HistoryLapEditHelper.findHistoryDriverHeatData(history, 2, -1));

    assertSame(zeroLaneDirect, HistoryLapEditHelper.findHistoryDriverHeatData(history, 3, 0));
    assertSame(mismatchedNoMatch, HistoryLapEditHelper.findHistoryDriverHeatData(history, 3, 1));
  }
}
