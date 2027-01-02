package com.antigravity.handlers;

import com.antigravity.context.DatabaseContext;
import com.antigravity.models.RaceHistoryRecord;
import com.antigravity.models.SeasonRaceRecord.SeasonDriverResult;
import com.antigravity.race.DriverHeatData;
import com.antigravity.race.Heat;
import com.antigravity.race.Race;
import com.antigravity.service.DatabaseService;
import com.antigravity.util.SeasonPointsCalculator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Package-private helpers for editing historical heat lap sections and record statuses. */
final class HistoryLapEditHelper {

  private HistoryLapEditHelper() {}

  static String applyLapSectionUpdates(Race race, List<Map<String, Object>> updates) {
    Set<Heat> heatsToRecalc = new HashSet<>();
    for (Map<String, Object> u : updates) {
      int heatNumber = ((Number) u.get("heatNumber")).intValue();
      int lane =
          u.containsKey("laneIndex")
              ? ((Number) u.get("laneIndex")).intValue()
              : ((Number) u.get("lane")).intValue();
      Heat targetHeat = null;
      for (Heat h : race.getHeats()) {
        if (h.getHeatNumber() == heatNumber) {
          targetHeat = h;
          break;
        }
      }
      if (targetHeat == null) {
        return "Heat not found: " + heatNumber;
      }
      if (lane < 0 || lane >= targetHeat.getDrivers().size()) {
        return "Invalid lane index: " + lane;
      }
      boolean updated = false;
      if (u.containsKey("userLaps")) {
        double userLaps = ((Number) u.get("userLaps")).doubleValue();
        targetHeat.getDrivers().get(lane).setUserLaps(userLaps);
        updated = true;
      }
      if (u.containsKey("userTime")) {
        double userTime = ((Number) u.get("userTime")).doubleValue();
        targetHeat.getDrivers().get(lane).setUserTime(userTime);
        updated = true;
      }
      if (updated) {
        heatsToRecalc.add(targetHeat);
      }
    }

    for (Heat h : heatsToRecalc) {
      h.initializeStandings(
          race.getRaceModel().getHeatScoring(),
          race.getRaceModel().getOverallScoring(),
          race.getRaceModel().isPractice());
    }
    race.updateAndBroadcastOverallStandings();
    race.updateScoreRecords();
    return null;
  }

  static void postProcessHistoricalSectionUpdates(
      DatabaseContext databaseContext, Race race, DatabaseService dbService) {
    dbService.saveRaceHistory(databaseContext, race);
    String seasonEntityId = race.getSeasonEntityId();
    String raceName = race.getRaceModel() != null ? race.getRaceModel().getName() : "Race";
    long raceStart = race.getStatistics() != null ? race.getStatistics().getStartMillis() : 0L;
    if (seasonEntityId == null || seasonEntityId.isEmpty()) {
      seasonEntityId =
          dbService.findSeasonIdForHistoryRecord(
              databaseContext, race.getHistoryRecordId(), raceStart, raceName, race.isDemoMode());
      if (seasonEntityId != null) {
        race.setSeasonEntityId(seasonEntityId);
      }
    }

    if (seasonEntityId != null && !seasonEntityId.isEmpty()) {
      List<SeasonDriverResult> newSeasonResults =
          SeasonPointsCalculator.calculateDriverResultsForRace(race);
      dbService.updateSeasonRaceResults(
          databaseContext,
          seasonEntityId,
          race.getHistoryRecordId(),
          raceStart,
          raceName,
          race.isDemoMode(),
          newSeasonResults);
    }

    String raceEntityId = race.getRaceModel() != null ? race.getRaceModel().getEntityId() : null;
    if (raceEntityId != null && !raceEntityId.isEmpty()) {
      dbService.recalculateStatisticsAfterHistoryEdit(
          databaseContext, raceEntityId, race.isDemoMode());
    }
    dbService.updateDriverTrackStats(databaseContext, race, race.isDemoMode());
    dbService.saveRaceRecords(databaseContext, race);
  }

  static DriverHeatData findHistoryDriverHeatData(
      RaceHistoryRecord history, int heatNumber, int lane) {
    if (history.getHeats() == null) return null;
    for (Heat h : history.getHeats()) {
      if (h.getHeatNumber() == heatNumber) {
        if (h.getDrivers() == null) return null;
        if (lane >= 0 && lane < h.getDrivers().size()) {
          DriverHeatData direct = h.getDrivers().get(lane);
          if (direct != null && (direct.getLane() == lane || direct.getLane() == 0)) {
            return direct;
          }
        }
        for (DriverHeatData d : h.getDrivers()) {
          if (d.getLane() == lane) {
            return d;
          }
        }
        if (lane >= 0 && lane < h.getDrivers().size()) {
          return h.getDrivers().get(lane);
        }
        return null;
      }
    }
    return null;
  }
}
