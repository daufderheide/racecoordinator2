package com.antigravity.service;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertSame;
import static org.junit.Assert.assertTrue;

import com.antigravity.context.DatabaseContext;
import com.antigravity.context.RaceScope;
import com.antigravity.models.Driver;
import com.antigravity.models.GlobalStatistics;
import com.antigravity.models.PredictionEvaluationRecord;
import com.antigravity.models.PredictionEvaluationRecord.DriverEvaluation;
import com.antigravity.models.Race;
import com.antigravity.models.RaceHistoryRecord;
import com.antigravity.models.RacePredictionRecord;
import com.antigravity.models.RacePredictionRecord.DriverProjection;
import com.antigravity.models.RacePredictionRecord.PredictionSnapshot;
import com.antigravity.models.Season;
import com.antigravity.models.SeasonRaceRecord;
import com.antigravity.models.SeasonRaceRecord.SeasonDriverResult;
import com.antigravity.models.Team;
import com.antigravity.proto.CurrentRecords;
import com.antigravity.proto.OverallRecords;
import com.antigravity.proto.RecordData;
import com.antigravity.proto.RecordEntry;
import com.antigravity.race.DriverHeatData;
import com.antigravity.race.Heat;
import com.antigravity.race.RaceParticipant;
import com.antigravity.race.RaceSaveData;
import com.antigravity.repository.SqliteRepository;
import java.io.File;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

public class DriverRenamePropagatorTest {

  @Rule public TemporaryFolder tempFolder = new TemporaryFolder();

  @Test
  public void testPropagateUpdatesAllPersistedTablesAndPreservesOtherDrivers() throws Exception {
    File dir = tempFolder.newFolder("db_propagate");
    DatabaseContext dbCtx = new DatabaseContext("test_db", null, dir.getAbsolutePath());
    try {
      Driver oldD1 = new Driver("Alice Smith", "Ali", "d1", null);
      Driver newD1 = new Driver("Alice Johnson", "Rocket", "d1", null);
      Driver otherD2 = new Driver("Bob Jones", "Bobby", "d2", null);

      SqliteRepository<Driver> driverRepo = new SqliteRepository<>(dbCtx, "drivers", Driver.class);
      driverRepo.save(newD1);
      driverRepo.save(otherD2);

      // 1. Season
      SeasonDriverResult res1 = new SeasonDriverResult("d1", "Ali", 1, 25.0, 5.0, 30.0);
      SeasonDriverResult res2 = new SeasonDriverResult("d2", "Bobby", 2, 18.0, 3.0, 21.0);
      SeasonRaceRecord sr = new SeasonRaceRecord("r1", "Cup", 1000L, Arrays.asList(res1, res2));
      Season season = new Season("Season 1", 0, Collections.singletonList(sr), "s1", null);
      SqliteRepository<Season> seasonRepo = new SqliteRepository<>(dbCtx, "seasons", Season.class);
      seasonRepo.save(season);

      // 2. Race history (both real and demo, including teamDrivers and heats, without pre-set fp)
      RaceHistoryRecord realHist = buildHistory("h1", oldD1, otherD2, false);
      String expectedRealFp = EloSyncService.getInstance().computeLocalFingerprint(realHist);
      new SqliteRepository<>(dbCtx, "race_history", RaceHistoryRecord.class).save(realHist);

      RaceHistoryRecord demoHist = buildHistory("h2", oldD1, otherD2, true);
      new SqliteRepository<>(dbCtx, "demo_race_history", RaceHistoryRecord.class).save(demoHist);

      // 3. Saved races (real & demo)
      RaceSaveData save = new RaceSaveData();
      save.setSaveName("autosave.json");
      save.setDemoMode(false);
      save.setDrivers(
          new ArrayList<>(Arrays.asList(new RaceParticipant(oldD1), new RaceParticipant(otherD2))));
      Heat saveHeat =
          new Heat(
              1,
              new ArrayList<>(
                  Arrays.asList(
                      new DriverHeatData(new RaceParticipant(oldD1), oldD1),
                      new DriverHeatData(new RaceParticipant(otherD2), otherD2))),
              false);
      save.setHeats(new ArrayList<>(Collections.singletonList(saveHeat)));
      DatabaseService.getInstance().saveManualRace(dbCtx, save);

      // 4. Global statistics (real & demo)
      GlobalStatistics gs = new GlobalStatistics("race1");
      gs.setFastestLapTime(3.2);
      gs.setFastestLapDriverName("Alice Smith");
      gs.setFastestLapDriverNickname("Ali");
      gs.setHighestScore(50.0);
      gs.setHighestScoreHolderName("Bob Jones");
      gs.setHighestScoreHolderNickname("Bobby");
      gs.setLaneFastestLapDriverNames(new ArrayList<>(Arrays.asList("Alice Smith", "Bob Jones")));
      gs.setLaneFastestLapDriverNicknames(new ArrayList<>(Arrays.asList("Ali", "Bobby")));
      gs.setLaneHighestScoreHolderNames(new ArrayList<>(Arrays.asList("Bob Jones", "Alice Smith")));
      gs.setLaneHighestScoreHolderNicknames(new ArrayList<>(Arrays.asList("Bobby", "Ali")));
      new SqliteRepository<>(dbCtx, "global_statistics", GlobalStatistics.class).save(gs);

      // 5. Race records (protobuf blob)
      RecordData recData =
          RecordData.newBuilder()
              .setOverall(
                  OverallRecords.newBuilder()
                      .setFastestLap(
                          RecordEntry.newBuilder()
                              .setValue(3.2)
                              .setHolderName("Alice Smith")
                              .setHolderNickname("Ali")
                              .build())
                      .setHighestScore(
                          RecordEntry.newBuilder()
                              .setValue(50.0)
                              .setHolderName("Bob Jones")
                              .setHolderNickname("Bobby")
                              .build())
                      .addLaneFastestLap(
                          RecordEntry.newBuilder()
                              .setValue(3.2)
                              .setHolderName("Alice Smith")
                              .setHolderNickname("Ali")
                              .build())
                      .addLaneHighestScore(
                          RecordEntry.newBuilder()
                              .setValue(48.0)
                              .setHolderName("Alice Smith")
                              .setHolderNickname("Ali")
                              .build())
                      .build())
              .setCurrent(
                  CurrentRecords.newBuilder()
                      .setHeatFastestLap(
                          RecordEntry.newBuilder()
                              .setValue(3.3)
                              .setHolderName("Alice Smith")
                              .setHolderNickname("Ali")
                              .build())
                      .build())
              .build();
      DatabaseService.getInstance().saveRaceRecords(dbCtx, "race1", recData.toByteArray(), false);

      // 6. Race predictions & evaluations
      DriverProjection dp1 =
          new DriverProjection(
              "d1",
              "Ali",
              1,
              20.0,
              60.0,
              0.7,
              0.9,
              3.0,
              0.1,
              10,
              new HashMap<>(),
              0,
              -1.0,
              70,
              100);
      DriverProjection dp2 =
          new DriverProjection(
              "d2",
              "Bobby",
              2,
              18.0,
              60.0,
              0.3,
              0.8,
              3.2,
              0.1,
              10,
              new HashMap<>(),
              0,
              -1.0,
              30,
              100);
      PredictionSnapshot preSnap =
          new PredictionSnapshot(
              0, 100, new HashMap<>(), new HashMap<>(), Arrays.asList(dp1, dp2), new ArrayList<>());
      RacePredictionRecord pred =
          new RacePredictionRecord("race1", "race1", 1000L, preSnap, new ArrayList<>());
      DatabaseService.getInstance().saveRacePredictionRecord(dbCtx, pred, false);

      PredictionEvaluationRecord eval =
          new PredictionEvaluationRecord(
              "race1",
              "race1",
              2000L,
              0.1,
              0.0,
              0.5,
              Arrays.asList(
                  new DriverEvaluation("d1", "Ali", 0.7, 1, 1, 20.0, 20.0),
                  new DriverEvaluation("d2", "Bobby", 0.3, 2, 2, 18.0, 18.0)));
      DatabaseService.getInstance().savePredictionEvaluationRecord(dbCtx, eval, false);

      // Execute propagation
      DriverRenamePropagator.propagate(dbCtx, oldD1, newD1);

      // Verify Season
      Season updatedSeason = seasonRepo.findByEntityId("s1");
      assertEquals(
          "Rocket", updatedSeason.getRaces().get(0).getDriverResults().get(0).getDriverName());
      assertEquals(
          "Bobby", updatedSeason.getRaces().get(0).getDriverResults().get(1).getDriverName());

      // Verify Race History (real & demo) + fingerprint preservation
      RaceHistoryRecord updatedReal =
          DatabaseService.getInstance().getRaceHistoryById(dbCtx, "h1", RaceScope.PRODUCTION);
      assertEquals("Alice Johnson", updatedReal.getDrivers().get(0).getDriver().getName());
      assertEquals("Rocket", updatedReal.getDrivers().get(0).getDriver().getNickname());
      assertEquals("Rocket", updatedReal.getDrivers().get(2).getTeamDrivers().get(0).getNickname());
      assertEquals(
          "Rocket",
          updatedReal.getHeats().get(0).getDrivers().get(0).getActualDriver().getNickname());
      assertEquals("Rocket", updatedReal.getDriverResults().get(0).getDriverName());
      assertEquals("Bobby", updatedReal.getDrivers().get(1).getDriver().getNickname());
      assertEquals(expectedRealFp, updatedReal.getPackageFingerprint());

      RaceHistoryRecord updatedDemo =
          DatabaseService.getInstance().getRaceHistoryById(dbCtx, "h2", RaceScope.DEMO);
      assertEquals("Rocket", updatedDemo.getDrivers().get(0).getDriver().getNickname());

      // Verify Saved Race
      RaceSaveData updatedSave =
          DatabaseService.getInstance().getSavedRace(dbCtx, "autosave.json", false);
      assertEquals("Rocket", updatedSave.getDrivers().get(0).getDriver().getNickname());
      assertEquals(
          "Rocket",
          updatedSave.getHeats().get(0).getDrivers().get(0).getActualDriver().getNickname());
      assertEquals("Bobby", updatedSave.getDrivers().get(1).getDriver().getNickname());

      // Verify Global Statistics
      GlobalStatistics updatedGs =
          DatabaseService.getInstance().getGlobalStatistics(dbCtx, "race1", false);
      assertEquals("Alice Johnson", updatedGs.getFastestLapDriverName());
      assertEquals("Rocket", updatedGs.getFastestLapDriverNickname());
      assertEquals("Bob Jones", updatedGs.getHighestScoreHolderName());
      assertEquals("Bobby", updatedGs.getHighestScoreHolderNickname());
      assertEquals(
          Arrays.asList("Alice Johnson", "Bob Jones"), updatedGs.getLaneFastestLapDriverNames());
      assertEquals(Arrays.asList("Rocket", "Bobby"), updatedGs.getLaneFastestLapDriverNicknames());
      assertEquals(
          Arrays.asList("Bob Jones", "Alice Johnson"), updatedGs.getLaneHighestScoreHolderNames());
      assertEquals(
          Arrays.asList("Bobby", "Rocket"), updatedGs.getLaneHighestScoreHolderNicknames());

      // Verify Race Records protobuf
      RecordData updatedRec = DatabaseService.getInstance().getRaceRecords(dbCtx, "race1", false);
      assertEquals("Alice Johnson", updatedRec.getOverall().getFastestLap().getHolderName());
      assertEquals("Rocket", updatedRec.getOverall().getFastestLap().getHolderNickname());
      assertEquals("Bob Jones", updatedRec.getOverall().getHighestScore().getHolderName());
      assertEquals("Bobby", updatedRec.getOverall().getHighestScore().getHolderNickname());
      assertEquals("Rocket", updatedRec.getOverall().getLaneFastestLap(0).getHolderNickname());
      assertEquals("Rocket", updatedRec.getOverall().getLaneHighestScore(0).getHolderNickname());
      assertEquals("Rocket", updatedRec.getCurrent().getHeatFastestLap().getHolderNickname());

      // Verify Predictions & Evaluations
      RacePredictionRecord updatedPred =
          DatabaseService.getInstance().getRacePredictionRecord(dbCtx, "race1", false);
      assertEquals(
          "Rocket", updatedPred.getPreRace().getProjectedStandings().get(0).getDriverName());
      assertEquals(
          "Bobby", updatedPred.getPreRace().getProjectedStandings().get(1).getDriverName());

      PredictionEvaluationRecord updatedEval =
          DatabaseService.getInstance().getPredictionEvaluationRecord(dbCtx, "race1", false);
      assertEquals("Rocket", updatedEval.getDriverEvaluations().get(0).getDriverName());
      assertEquals("Bobby", updatedEval.getDriverEvaluations().get(1).getDriverName());
    } finally {
      if (dbCtx.getConnection() != null) {
        dbCtx.getConnection().close();
      }
    }
  }

  @Test
  public void testHydrateSeasonAndMatchesHolderEdgeCases() {
    Driver prev = new Driver("Alice Smith", "Ali", "d1", null);
    assertTrue(DriverRenamePropagator.matchesHolder("Alice Smith", "Ali", prev));
    assertTrue(DriverRenamePropagator.matchesHolder("alice smith", "", prev));
    assertTrue(DriverRenamePropagator.matchesHolder("", "ali", prev));
    assertFalse(DriverRenamePropagator.matchesHolder("Alice Smith", "OtherNick", prev));
    assertFalse(DriverRenamePropagator.matchesHolder("Bob Jones", "Ali", prev));
    assertFalse(DriverRenamePropagator.matchesHolder("", "", prev));
    assertFalse(DriverRenamePropagator.matchesHolder("Alice Smith", "Ali", null));

    Driver fresh = new Driver("Alice Smith", "Rocket", "d1", null);
    Map<String, Driver> map = Collections.singletonMap("d1", fresh);

    SeasonDriverResult r1 = new SeasonDriverResult("d1", "Ali", 1, 25.0, 0.0, 25.0);
    Season season =
        new Season(
            "S",
            0,
            Collections.singletonList(
                new SeasonRaceRecord("r1", "Race", 100L, Collections.singletonList(r1))),
            "s1",
            null);
    Season hydrated = DriverRenamePropagator.hydrateSeasonDriverNames(season, map);
    assertEquals("Rocket", hydrated.getRaces().get(0).getDriverResults().get(0).getDriverName());

    // When already up to date, returns same instance without reallocation.
    assertSame(hydrated, DriverRenamePropagator.hydrateSeasonDriverNames(hydrated, map));
  }

  private static RaceHistoryRecord buildHistory(String id, Driver d1, Driver d2, boolean isDemo) {
    RaceParticipant rp1 = new RaceParticipant(d1);
    rp1.setRank(1);
    RaceParticipant rp2 = new RaceParticipant(d2);
    rp2.setRank(2);
    Team team = new Team("Team A", null, Collections.singletonList(d1.getEntityId()), "t1", null);
    RaceParticipant teamRp = new RaceParticipant(team);
    teamRp.setTeamDrivers(new ArrayList<>(Collections.singletonList(d1)));
    teamRp.setRank(3);

    Heat heat =
        new Heat(
            1,
            new ArrayList<>(
                Arrays.asList(
                    new DriverHeatData(new RaceParticipant(d1), d1),
                    new DriverHeatData(new RaceParticipant(d2), d2))),
            false);

    RaceHistoryRecord rec = new RaceHistoryRecord();
    rec.setId(id);
    rec.setOriginalEntityId("race1");
    rec.setTimestamp(1000L);
    rec.setDemo(isDemo);
    rec.setModel(new Race.Builder().withEntityId("race1").withName("Sprint").build());
    rec.setDrivers(new ArrayList<>(Arrays.asList(rp1, rp2, teamRp)));
    rec.setHeats(new ArrayList<>(Collections.singletonList(heat)));
    rec.setDriverResults(
        new ArrayList<>(
            Arrays.asList(
                new SeasonDriverResult("d1", d1.getDisplayName(), 1, 25.0, 0.0, 25.0),
                new SeasonDriverResult("d2", d2.getDisplayName(), 2, 18.0, 0.0, 18.0))));
    return rec;
  }
}
