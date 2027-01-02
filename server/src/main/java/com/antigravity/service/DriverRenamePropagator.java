package com.antigravity.service;

import com.antigravity.context.DatabaseContext;
import com.antigravity.context.RaceScope;
import com.antigravity.models.Driver;
import com.antigravity.models.GlobalStatistics;
import com.antigravity.models.PredictionEvaluationRecord;
import com.antigravity.models.PredictionEvaluationRecord.DriverEvaluation;
import com.antigravity.models.RaceHistoryRecord;
import com.antigravity.models.RacePredictionRecord;
import com.antigravity.models.RacePredictionRecord.DriverProjection;
import com.antigravity.models.RacePredictionRecord.PredictionSnapshot;
import com.antigravity.models.Season;
import com.antigravity.models.SeasonRaceRecord;
import com.antigravity.models.SeasonRaceRecord.SeasonDriverResult;
import com.antigravity.proto.CurrentRecords;
import com.antigravity.proto.OverallRecords;
import com.antigravity.proto.RecordData;
import com.antigravity.proto.RecordEntry;
import com.antigravity.race.DriverHeatData;
import com.antigravity.race.Heat;
import com.antigravity.race.RaceParticipant;
import com.antigravity.race.RaceSaveData;
import com.antigravity.repository.SqliteRepository;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Propagates driver renames (name and nickname updates) across persisted race history, seasons,
 * global statistics, race records, saved races, and prediction records, and provides read-time
 * hydration helpers so stats and rankings always reflect current driver display names.
 */
public final class DriverRenamePropagator {

  private static final Logger logger = LoggerFactory.getLogger(DriverRenamePropagator.class);

  private DriverRenamePropagator() {}

  /** Loads all drivers from the database keyed by {@code entity_id}. */
  public static Map<String, Driver> loadDriversById(DatabaseContext context) {
    if (context == null || context.getConnection() == null) {
      return Collections.emptyMap();
    }
    List<Driver> all = new SqliteRepository<>(context, "drivers", Driver.class).findAll();
    Map<String, Driver> byId = new HashMap<>();
    for (Driver d : all) {
      if (d != null && d.getEntityId() != null && !d.getEntityId().isEmpty()) {
        byId.put(d.getEntityId(), d);
      }
    }
    return byId;
  }

  /**
   * Loads current display names (nickname falling back to name) keyed by driver {@code entity_id}.
   */
  public static Map<String, String> loadDriverDisplayNames(DatabaseContext context) {
    Map<String, Driver> byId = loadDriversById(context);
    if (byId.isEmpty()) {
      return Collections.emptyMap();
    }
    Map<String, String> names = new HashMap<>();
    for (Map.Entry<String, Driver> e : byId.entrySet()) {
      String display = e.getValue().getDisplayName();
      if (display != null && !display.trim().isEmpty()) {
        names.put(e.getKey(), display);
      }
    }
    return names;
  }

  /**
   * Propagates an updated driver across all persisted tables in both production and demo scopes.
   */
  public static void propagate(
      DatabaseContext context, Driver previousDriver, Driver updatedDriver) {
    if (context == null
        || context.getConnection() == null
        || updatedDriver == null
        || updatedDriver.getEntityId() == null
        || updatedDriver.getEntityId().trim().isEmpty()) {
      return;
    }

    try {
      propagateToSeasons(context, updatedDriver);
      boolean nameChanged = hasNameOrNicknameChanged(previousDriver, updatedDriver);
      for (RaceScope scope : RaceScope.values()) {
        boolean isDemo = scope.isDemo();
        propagateToRaceHistory(context, updatedDriver, isDemo);
        propagateToSavedRaces(context, updatedDriver, isDemo);
        propagateToPredictions(context, updatedDriver, isDemo);
        propagateToPredictionEvaluations(context, updatedDriver, isDemo);
        if (nameChanged) {
          propagateToGlobalStatistics(context, previousDriver, updatedDriver, isDemo);
          propagateToRaceRecords(context, previousDriver, updatedDriver, isDemo);
        }
      }
    } catch (Exception e) {
      logger.error("Failed to propagate driver update for id={}", updatedDriver.getEntityId(), e);
    }
  }

  /** Returns a copy of {@code season} with driver names refreshed from {@code driversById}. */
  public static Season hydrateSeasonDriverNames(Season season, Map<String, Driver> driversById) {
    if (season == null
        || driversById == null
        || driversById.isEmpty()
        || season.getRaces() == null
        || season.getRaces().isEmpty()) {
      return season;
    }
    List<SeasonRaceRecord> updatedRaces = new ArrayList<>(season.getRaces().size());
    boolean anyChanged = false;
    for (SeasonRaceRecord sr : season.getRaces()) {
      SeasonRaceRecord updated = updateSeasonRaceRecord(sr, driversById);
      if (updated != sr) {
        anyChanged = true;
      }
      updatedRaces.add(updated);
    }
    if (!anyChanged) {
      return season;
    }
    return new Season(
        season.getName(), season.getDrops(), updatedRaces, season.getEntityId(), season.getId());
  }

  /**
   * Refreshes driver snapshots and season driver_results in {@code record} from {@code
   * driversById}.
   */
  public static boolean hydrateHistoryDriverNames(
      RaceHistoryRecord record, Map<String, Driver> driversById) {
    if (record == null || driversById == null || driversById.isEmpty()) {
      return false;
    }
    boolean changed = updateParticipantsDrivers(record.getDrivers(), driversById);
    if (updateHeatsDrivers(record.getHeats(), driversById)) {
      changed = true;
    }
    List<SeasonDriverResult> results = record.getDriverResults();
    if (results != null && !results.isEmpty()) {
      List<SeasonDriverResult> updated = updateDriverResultsList(results, driversById);
      if (updated != results) {
        record.setDriverResults(updated);
        changed = true;
      }
    }
    return changed;
  }

  /** Checks whether a stored (name, nickname) record holder matches {@code previousDriver}. */
  public static boolean matchesHolder(
      String holderName, String holderNickname, Driver previousDriver) {
    if (previousDriver == null) {
      return false;
    }
    String prevName = trim(previousDriver.getName());
    String prevNick = trim(previousDriver.getNickname());
    String prevDisplay = trim(previousDriver.getDisplayName());
    String hName = trim(holderName);
    String hNick = trim(holderNickname);

    if (!hName.isEmpty() && !hNick.isEmpty()) {
      return !prevName.isEmpty()
          && hName.equalsIgnoreCase(prevName)
          && (hNick.equalsIgnoreCase(prevNick) || hNick.equalsIgnoreCase(prevDisplay));
    }
    if (!hName.isEmpty()) {
      return !prevName.isEmpty() && hName.equalsIgnoreCase(prevName);
    }
    if (!hNick.isEmpty()) {
      return (!prevNick.isEmpty() && hNick.equalsIgnoreCase(prevNick))
          || (!prevDisplay.isEmpty() && hNick.equalsIgnoreCase(prevDisplay));
    }
    return false;
  }

  private static boolean hasNameOrNicknameChanged(Driver previousDriver, Driver updatedDriver) {
    if (previousDriver == null || updatedDriver == null) {
      return false;
    }
    return !trim(previousDriver.getName()).equals(trim(updatedDriver.getName()))
        || !trim(previousDriver.getNickname()).equals(trim(updatedDriver.getNickname()));
  }

  private static void propagateToSeasons(DatabaseContext context, Driver updatedDriver) {
    SqliteRepository<Season> repo = new SqliteRepository<>(context, "seasons", Season.class);
    Map<String, Driver> map = Collections.singletonMap(updatedDriver.getEntityId(), updatedDriver);
    for (Season season : repo.findAll()) {
      Season updated = hydrateSeasonDriverNames(season, map);
      if (updated != season) {
        repo.save(updated);
      }
    }
  }

  private static SeasonRaceRecord updateSeasonRaceRecord(
      SeasonRaceRecord sr, Map<String, Driver> driversById) {
    if (sr == null) {
      return null;
    }
    List<SeasonDriverResult> existingResults = sr.getDriverResults();
    if (existingResults == null || existingResults.isEmpty()) {
      return sr;
    }
    List<SeasonDriverResult> updatedResults = updateDriverResultsList(existingResults, driversById);
    if (updatedResults == existingResults) {
      return sr;
    }
    return new SeasonRaceRecord(
        sr.getRaceId(),
        sr.getRaceName(),
        sr.getTimestamp(),
        sr.isDemo(),
        updatedResults,
        sr.getHistoryRecordId());
  }

  private static List<SeasonDriverResult> updateDriverResultsList(
      List<SeasonDriverResult> results, Map<String, Driver> driversById) {
    List<SeasonDriverResult> out = new ArrayList<>(results.size());
    boolean changed = false;
    for (SeasonDriverResult res : results) {
      if (res != null && res.getDriverId() != null) {
        Driver d = driversById.get(res.getDriverId());
        if (d != null) {
          String newName = d.getDisplayName();
          if (newName != null
              && !newName.trim().isEmpty()
              && !newName.equals(res.getDriverName())) {
            out.add(
                new SeasonDriverResult(
                    res.getDriverId(),
                    newName,
                    res.getOverallRank(),
                    res.getOverallPoints(),
                    res.getOverallBonusPoints(),
                    res.getOverallBonusBreakdown(),
                    res.getHeatPoints(),
                    res.getHeatBonusPoints(),
                    res.getHeatBonusBreakdown(),
                    res.getTotalPoints()));
            changed = true;
            continue;
          }
        }
      }
      out.add(res);
    }
    return changed ? out : results;
  }

  private static void propagateToRaceHistory(
      DatabaseContext context, Driver updatedDriver, boolean isDemo) {
    String table = RaceScope.fromBoolean(isDemo).getCollectionName("race_history");
    SqliteRepository<RaceHistoryRecord> repo =
        new SqliteRepository<>(context, table, RaceHistoryRecord.class);
    Map<String, Driver> map = Collections.singletonMap(updatedDriver.getEntityId(), updatedDriver);
    for (RaceHistoryRecord rec : repo.findAll()) {
      if (rec == null) continue;
      // Preserve pre-rename fingerprint so ELO sync and duplicate-import checks stay stable.
      String existingFp = rec.getPackageFingerprint();
      String computedFp =
          (existingFp == null || existingFp.trim().isEmpty())
              ? EloSyncService.getInstance().computeLocalFingerprint(rec)
              : null;
      if (hydrateHistoryDriverNames(rec, map)) {
        if (computedFp != null && !computedFp.isEmpty()) {
          rec.setPackageFingerprint(computedFp);
        }
        repo.save(rec);
      }
    }
  }

  private static void propagateToSavedRaces(
      DatabaseContext context, Driver updatedDriver, boolean isDemo) {
    DatabaseService db = DatabaseService.getInstance();
    List<RaceSaveData> saves = db.getSavedRaces(context, isDemo);
    Map<String, Driver> map = Collections.singletonMap(updatedDriver.getEntityId(), updatedDriver);
    for (RaceSaveData save : saves) {
      if (save == null || save.isCorrupt()) continue;
      boolean changed = updateParticipantsDrivers(save.getDrivers(), map);
      if (updateHeatsDrivers(save.getHeats(), map)) {
        changed = true;
      }
      if (changed) {
        db.saveManualRace(context, save);
      }
    }
  }

  private static void propagateToPredictions(
      DatabaseContext context, Driver updatedDriver, boolean isDemo) {
    String table = RaceScope.fromBoolean(isDemo).getCollectionName("race_predictions");
    SqliteRepository<RacePredictionRecord> repo =
        new SqliteRepository<>(context, table, RacePredictionRecord.class);
    String targetId = updatedDriver.getEntityId();
    String newName = updatedDriver.getDisplayName();
    for (RacePredictionRecord rec : repo.findAll()) {
      if (rec == null) continue;
      boolean changed = updatePredictionSnapshot(rec.getPreRace(), targetId, newName);
      if (rec.getRealtimeSnapshots() != null) {
        for (PredictionSnapshot snap : rec.getRealtimeSnapshots()) {
          if (updatePredictionSnapshot(snap, targetId, newName)) {
            changed = true;
          }
        }
      }
      if (changed) {
        repo.save(rec);
      }
    }
  }

  private static boolean updatePredictionSnapshot(
      PredictionSnapshot snap, String targetId, String newName) {
    if (snap == null || snap.getProjectedStandings() == null) {
      return false;
    }
    boolean changed = false;
    for (DriverProjection dp : snap.getProjectedStandings()) {
      if (dp != null
          && targetId.equals(dp.getDriverId())
          && !Objects.equals(dp.getDriverName(), newName)) {
        dp.setDriverName(newName);
        changed = true;
      }
    }
    return changed;
  }

  private static void propagateToPredictionEvaluations(
      DatabaseContext context, Driver updatedDriver, boolean isDemo) {
    String table = RaceScope.fromBoolean(isDemo).getCollectionName("prediction_evaluations");
    SqliteRepository<PredictionEvaluationRecord> repo =
        new SqliteRepository<>(context, table, PredictionEvaluationRecord.class);
    String targetId = updatedDriver.getEntityId();
    String newName = updatedDriver.getDisplayName();
    for (PredictionEvaluationRecord eval : repo.findAll()) {
      if (eval == null || eval.getDriverEvaluations() == null) continue;
      boolean changed = false;
      for (DriverEvaluation de : eval.getDriverEvaluations()) {
        if (de != null
            && targetId.equals(de.getDriverId())
            && !Objects.equals(de.getDriverName(), newName)) {
          de.setDriverName(newName);
          changed = true;
        }
      }
      if (changed) {
        repo.save(eval);
      }
    }
  }

  private static void propagateToGlobalStatistics(
      DatabaseContext context, Driver prev, Driver next, boolean isDemo) {
    String table = RaceScope.fromBoolean(isDemo).getCollectionName("global_statistics");
    SqliteRepository<GlobalStatistics> repo =
        new SqliteRepository<>(context, table, GlobalStatistics.class);
    for (GlobalStatistics stats : repo.findAll()) {
      if (stats == null) continue;
      boolean changed = false;
      if (matchesHolder(
          stats.getFastestLapDriverName(), stats.getFastestLapDriverNickname(), prev)) {
        stats.setFastestLapDriverName(next.getName());
        stats.setFastestLapDriverNickname(next.getNickname());
        changed = true;
      }
      if (matchesHolder(
          stats.getHighestScoreHolderName(), stats.getHighestScoreHolderNickname(), prev)) {
        stats.setHighestScoreHolderName(next.getName());
        stats.setHighestScoreHolderNickname(next.getNickname());
        changed = true;
      }
      if (updateLaneHolderLists(
          stats.getLaneFastestLapDriverNames(),
          stats.getLaneFastestLapDriverNicknames(),
          prev,
          next)) {
        changed = true;
      }
      if (updateLaneHolderLists(
          stats.getLaneHighestScoreHolderNames(),
          stats.getLaneHighestScoreHolderNicknames(),
          prev,
          next)) {
        changed = true;
      }
      if (changed) {
        repo.save(stats);
      }
    }
  }

  private static boolean updateLaneHolderLists(
      List<String> names, List<String> nicknames, Driver prev, Driver next) {
    int count =
        Math.max(names != null ? names.size() : 0, nicknames != null ? nicknames.size() : 0);
    boolean changed = false;
    for (int i = 0; i < count; i++) {
      String hName = (names != null && i < names.size()) ? names.get(i) : "";
      String hNick = (nicknames != null && i < nicknames.size()) ? nicknames.get(i) : "";
      if (matchesHolder(hName, hNick, prev)) {
        if (names != null && i < names.size()) {
          names.set(i, next.getName());
        }
        if (nicknames != null && i < nicknames.size()) {
          nicknames.set(i, next.getNickname());
        }
        changed = true;
      }
    }
    return changed;
  }

  private static void propagateToRaceRecords(
      DatabaseContext context, Driver prev, Driver next, boolean isDemo) {
    String table = RaceScope.fromBoolean(isDemo).getCollectionName("race_records");
    if (!tableExists(context.getConnection(), table)) {
      return;
    }
    Map<String, byte[]> updates = new LinkedHashMap<>();
    String sql = "SELECT race_id, records_blob FROM " + table;
    try (PreparedStatement pstmt = context.getConnection().prepareStatement(sql);
        ResultSet rs = pstmt.executeQuery()) {
      while (rs.next()) {
        String raceId = rs.getString("race_id");
        byte[] bytes = rs.getBytes("records_blob");
        if (raceId == null || bytes == null || bytes.length == 0) continue;
        RecordData parsed = RecordData.parseFrom(bytes);
        RecordData updated = updateRecordData(parsed, prev, next);
        if (updated != null) {
          updates.put(raceId, updated.toByteArray());
        }
      }
    } catch (Exception e) {
      logger.error("Failed reading {} for driver rename propagation", table, e);
      return;
    }
    DatabaseService db = DatabaseService.getInstance();
    for (Map.Entry<String, byte[]> e : updates.entrySet()) {
      db.saveRaceRecords(context, e.getKey(), e.getValue(), isDemo);
    }
  }

  private static RecordData updateRecordData(RecordData data, Driver prev, Driver next) {
    boolean changed = false;
    RecordData.Builder builder = data.toBuilder();
    if (data.hasOverall()) {
      OverallRecords updatedOverall = updateOverallRecords(data.getOverall(), prev, next);
      if (updatedOverall != null) {
        builder.setOverall(updatedOverall);
        changed = true;
      }
    }
    if (data.hasCurrent()) {
      CurrentRecords updatedCurrent = updateCurrentRecords(data.getCurrent(), prev, next);
      if (updatedCurrent != null) {
        builder.setCurrent(updatedCurrent);
        changed = true;
      }
    }
    return changed ? builder.build() : null;
  }

  private static OverallRecords updateOverallRecords(
      OverallRecords overall, Driver prev, Driver next) {
    boolean changed = false;
    OverallRecords.Builder b = overall.toBuilder();
    if (overall.hasFastestLap()) {
      RecordEntry updated = updateRecordEntry(overall.getFastestLap(), prev, next);
      if (updated != null) {
        b.setFastestLap(updated);
        changed = true;
      }
    }
    if (overall.hasHighestScore()) {
      RecordEntry updated = updateRecordEntry(overall.getHighestScore(), prev, next);
      if (updated != null) {
        b.setHighestScore(updated);
        changed = true;
      }
    }
    for (int i = 0; i < overall.getLaneFastestLapCount(); i++) {
      RecordEntry updated = updateRecordEntry(overall.getLaneFastestLap(i), prev, next);
      if (updated != null) {
        b.setLaneFastestLap(i, updated);
        changed = true;
      }
    }
    for (int i = 0; i < overall.getLaneHighestScoreCount(); i++) {
      RecordEntry updated = updateRecordEntry(overall.getLaneHighestScore(i), prev, next);
      if (updated != null) {
        b.setLaneHighestScore(i, updated);
        changed = true;
      }
    }
    return changed ? b.build() : null;
  }

  private static CurrentRecords updateCurrentRecords(
      CurrentRecords current, Driver prev, Driver next) {
    boolean changed = false;
    CurrentRecords.Builder b = current.toBuilder();
    if (current.hasFastestLap()) {
      RecordEntry updated = updateRecordEntry(current.getFastestLap(), prev, next);
      if (updated != null) {
        b.setFastestLap(updated);
        changed = true;
      }
    }
    if (current.hasHighestScore()) {
      RecordEntry updated = updateRecordEntry(current.getHighestScore(), prev, next);
      if (updated != null) {
        b.setHighestScore(updated);
        changed = true;
      }
    }
    if (current.hasHeatFastestLap()) {
      RecordEntry updated = updateRecordEntry(current.getHeatFastestLap(), prev, next);
      if (updated != null) {
        b.setHeatFastestLap(updated);
        changed = true;
      }
    }
    for (int i = 0; i < current.getLaneFastestLapCount(); i++) {
      RecordEntry updated = updateRecordEntry(current.getLaneFastestLap(i), prev, next);
      if (updated != null) {
        b.setLaneFastestLap(i, updated);
        changed = true;
      }
    }
    for (int i = 0; i < current.getLaneHighestScoreCount(); i++) {
      RecordEntry updated = updateRecordEntry(current.getLaneHighestScore(i), prev, next);
      if (updated != null) {
        b.setLaneHighestScore(i, updated);
        changed = true;
      }
    }
    return changed ? b.build() : null;
  }

  private static RecordEntry updateRecordEntry(RecordEntry entry, Driver prev, Driver next) {
    if (entry == null || !matchesHolder(entry.getHolderName(), entry.getHolderNickname(), prev)) {
      return null;
    }
    return entry.toBuilder()
        .setHolderName(nonNull(next.getName()))
        .setHolderNickname(nonNull(next.getNickname()))
        .build();
  }

  private static boolean updateParticipantsDrivers(
      List<RaceParticipant> participants, Map<String, Driver> driversById) {
    if (participants == null || participants.isEmpty()) {
      return false;
    }
    boolean changed = false;
    for (RaceParticipant rp : participants) {
      if (updateParticipantDrivers(rp, driversById)) {
        changed = true;
      }
    }
    return changed;
  }

  private static boolean updateParticipantDrivers(
      RaceParticipant rp, Map<String, Driver> driversById) {
    if (rp == null) {
      return false;
    }
    boolean changed = false;
    Driver d = rp.getDriver();
    if (d != null && d.getEntityId() != null) {
      Driver fresh = driversById.get(d.getEntityId());
      if (fresh != null && !sameDriverIdentityFields(d, fresh)) {
        rp.setDriver(mergeDriverFields(d, fresh));
        changed = true;
      }
    }
    List<Driver> teamDrivers = rp.getTeamDrivers();
    if (teamDrivers != null && !teamDrivers.isEmpty()) {
      for (int i = 0; i < teamDrivers.size(); i++) {
        Driver td = teamDrivers.get(i);
        if (td != null && td.getEntityId() != null) {
          Driver fresh = driversById.get(td.getEntityId());
          if (fresh != null && !sameDriverIdentityFields(td, fresh)) {
            teamDrivers.set(i, mergeDriverFields(td, fresh));
            changed = true;
          }
        }
      }
    }
    return changed;
  }

  private static boolean updateHeatsDrivers(List<Heat> heats, Map<String, Driver> driversById) {
    if (heats == null || heats.isEmpty()) {
      return false;
    }
    boolean changed = false;
    for (Heat heat : heats) {
      if (heat == null || heat.getDrivers() == null) continue;
      for (DriverHeatData dhd : heat.getDrivers()) {
        if (dhd == null) continue;
        Driver actual = dhd.getActualDriver();
        if (actual != null && actual.getEntityId() != null) {
          Driver fresh = driversById.get(actual.getEntityId());
          if (fresh != null && !sameDriverIdentityFields(actual, fresh)) {
            dhd.setActualDriver(mergeDriverFields(actual, fresh));
            changed = true;
          }
        }
        if (updateParticipantDrivers(dhd.getDriver(), driversById)) {
          changed = true;
        }
      }
    }
    return changed;
  }

  private static boolean sameDriverIdentityFields(Driver existing, Driver fresh) {
    return Objects.equals(existing.getName(), fresh.getName())
        && Objects.equals(existing.getNickname(), fresh.getNickname())
        && Objects.equals(existing.getAvatarUrl(), fresh.getAvatarUrl())
        && Objects.equals(existing.getLabelIds(), fresh.getLabelIds());
  }

  private static Driver mergeDriverFields(Driver existing, Driver fresh) {
    return Driver.Builder.from(existing)
        .withName(fresh.getName())
        .withNickname(fresh.getNickname())
        .withAvatarUrl(fresh.getAvatarUrl())
        .withLabelIds(fresh.getLabelIds())
        .build();
  }

  private static boolean tableExists(Connection conn, String tableName) {
    if (conn == null || tableName == null) {
      return false;
    }
    String sql = "SELECT 1 FROM sqlite_master WHERE type='table' AND name=?";
    try (PreparedStatement pstmt = conn.prepareStatement(sql)) {
      pstmt.setString(1, tableName);
      try (ResultSet rs = pstmt.executeQuery()) {
        return rs.next();
      }
    } catch (Exception e) {
      return false;
    }
  }

  private static String trim(String s) {
    return s == null ? "" : s.trim();
  }

  private static String nonNull(String s) {
    return s == null ? "" : s;
  }
}
