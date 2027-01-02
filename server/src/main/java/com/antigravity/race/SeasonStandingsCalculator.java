package com.antigravity.race;

import com.antigravity.context.DatabaseContext;
import com.antigravity.models.Season;
import com.antigravity.models.SeasonRaceRecord;
import com.antigravity.models.SeasonStandingDetail;
import com.antigravity.models.SeasonStandingItem;
import com.antigravity.service.DriverRenamePropagator;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class SeasonStandingsCalculator {

  public static List<SeasonStandingItem> calculateStandings(Season season) {
    DatabaseContext dbCtx = null;
    try {
      dbCtx = ClientSubscriptionManager.getInstance().getDatabaseContext();
    } catch (Exception ignored) {
    }
    return calculateStandings(season, dbCtx);
  }

  public static List<SeasonStandingItem> calculateStandings(
      Season season, DatabaseContext databaseContext) {
    if (season == null || season.getRaces() == null || season.getRaces().isEmpty()) {
      return new ArrayList<>();
    }

    Map<String, String> currentDriverNames =
        DriverRenamePropagator.loadDriverDisplayNames(databaseContext);
    List<SeasonRaceRecord> races = new ArrayList<>(season.getRaces());
    // Sort races by date run (oldest to most recent)
    races.sort(Comparator.comparingLong(SeasonRaceRecord::getTimestamp));

    Map<String, DriverEntry> driverMap = new HashMap<>();

    for (SeasonRaceRecord race : races) {
      if (race.getDriverResults() == null) continue;
      for (SeasonRaceRecord.SeasonDriverResult res : race.getDriverResults()) {
        String resolvedName =
            currentDriverNames.getOrDefault(res.getDriverId(), res.getDriverName());
        DriverEntry entry =
            driverMap.computeIfAbsent(res.getDriverId(), k -> new DriverEntry(resolvedName));
        if (resolvedName != null && !resolvedName.trim().isEmpty()) {
          entry.driverName = resolvedName;
        }
        entry.scores.add(
            new SeasonStandingDetail(
                race.getRaceId(),
                race.getRaceName(),
                res.getOverallRank(),
                res.getOverallPoints(),
                res.getOverallBonusPoints(),
                res.getHeatPoints(),
                res.getHeatBonusPoints(),
                res.getTotalPoints()));
      }
    }

    List<SeasonStandingItem> result = new ArrayList<>();

    for (Map.Entry<String, DriverEntry> e : driverMap.entrySet()) {
      String driverId = e.getKey();
      DriverEntry entry = e.getValue();
      List<SeasonStandingDetail> scores = entry.scores;
      int drops = season.getDrops();
      int racesRun = scores.size();

      if (racesRun > drops && drops > 0) {
        // Find indices of lowest scores to drop
        List<Integer> sortedIndices = new ArrayList<>();
        for (int i = 0; i < scores.size(); i++) {
          sortedIndices.add(i);
        }
        sortedIndices.sort(Comparator.comparingDouble(i -> scores.get(i).getTotalPoints()));

        for (int i = 0; i < drops; i++) {
          scores.get(sortedIndices.get(i)).setDropped(true);
        }
      }

      double net = 0.0;
      double gross = 0.0;
      for (SeasonStandingDetail s : scores) {
        gross += s.getTotalPoints();
        if (!s.isDropped()) {
          net += s.getTotalPoints();
        }
      }

      result.add(
          new SeasonStandingItem(
              driverId,
              entry.driverName,
              Math.round(net * 100.0) / 100.0,
              Math.round(gross * 100.0) / 100.0,
              racesRun,
              scores));
    }

    result.sort(
        (a, b) -> {
          if (b.getNetPoints() != a.getNetPoints())
            return Double.compare(b.getNetPoints(), a.getNetPoints());
          if (b.getGrossPoints() != a.getGrossPoints())
            return Double.compare(b.getGrossPoints(), a.getGrossPoints());
          return Integer.compare(b.getRacesRun(), a.getRacesRun());
        });

    // Set rank
    int currentRank = 1;
    for (SeasonStandingItem item : result) {
      item.setRank(currentRank++);
    }

    return result;
  }

  private static class DriverEntry {
    String driverName;
    List<SeasonStandingDetail> scores = new ArrayList<>();

    DriverEntry(String driverName) {
      this.driverName = driverName;
    }
  }
}
