package com.antigravity.race;

import com.antigravity.context.DatabaseContext;
import com.antigravity.race.prediction.PredictionEngine;
import com.antigravity.race.prediction.PredictionEngine.DriverHeatState;
import com.antigravity.service.RacePredictionService;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/** Builds per-driver heat snapshots and asynchronously schedules realtime race predictions. */
final class RealtimePredictionHelper {

  private static final Logger logger = LoggerFactory.getLogger(RealtimePredictionHelper.class);
  private static final ExecutorService predictionExecutor =
      Executors.newSingleThreadExecutor(
          r -> {
            Thread t = new Thread(r, "Prediction-Worker");
            t.setDaemon(true);
            return t;
          });
  private static final AtomicReference<PendingPredictionData> pendingPrediction =
      new AtomicReference<>();
  private static final AtomicBoolean predictionScheduled = new AtomicBoolean(false);

  private RealtimePredictionHelper() {}

  static void clearPendingPredictions() {
    pendingPrediction.set(null);
    predictionScheduled.set(false);
  }

  static Map<String, DriverHeatState> buildDriverHeatStates(Race race) {
    Map<String, DriverHeatState> actualDriverStates = new HashMap<>();
    if (race == null) {
      return actualDriverStates;
    }
    List<Heat> heats = race.getHeats();
    int heatIdx = heats != null ? heats.indexOf(race.getCurrentHeat()) : 0;
    if (heatIdx < 0) {
      heatIdx = 0;
    }

    if (heats != null) {
      for (int i = 0; i <= heatIdx; i++) {
        Heat h;
        if (i == heatIdx && race.getCurrentHeat() != null) {
          h = race.getCurrentHeat();
        } else {
          h = heats.get(i);
        }
        if (h != null && h.getDrivers() != null) {
          for (DriverHeatData dhd : h.getDrivers()) {
            if (dhd == null || dhd.getDriver() == null) continue;

            String driverId = PredictionEngine.getParticipantId(dhd.getDriver());

            if (driverId != null && !driverId.isEmpty()) {
              DriverHeatState state =
                  actualDriverStates.computeIfAbsent(driverId, k -> new DriverHeatState());

              if (i < heatIdx) {
                state.totalLapsCompleted += dhd.getLapCount();
                double pastElapsed = Math.max(0, dhd.getReactionTime());
                if (dhd.getLaps() != null) {
                  for (DriverHeatData.LapData lap : dhd.getLaps()) {
                    if (lap != null && lap.getLapTime() > 0) {
                      pastElapsed += lap.getLapTime();
                      state.allRaceLapTimes.add(lap.getLapTime());
                    }
                  }
                }
                state.totalElapsedSec += pastElapsed;
              } else {
                state.totalLapsCompleted += dhd.getLapCount();
                state.currentHeatLapsCompleted = dhd.getLapCount();
                double elapsed = Math.max(0, dhd.getReactionTime());
                if (dhd.getLaps() != null) {
                  for (DriverHeatData.LapData lap : dhd.getLaps()) {
                    if (lap != null && lap.getLapTime() > 0) {
                      state.currentHeatLapTimes.add(lap.getLapTime());
                      state.allRaceLapTimes.add(lap.getLapTime());
                      elapsed += lap.getLapTime();
                    }
                  }
                }
                elapsed += Math.max(0, dhd.getPendingLapTime());
                state.currentHeatPendingLapTime = Math.max(0, dhd.getPendingLapTime());
                state.currentHeatElapsedSec = elapsed;
              }
            }
          }
        }
      }
    }
    return actualDriverStates;
  }

  static void scheduleRealtimePrediction(Race race) {
    try {
      if (race == null || race.getRaceModel() == null) {
        return;
      }
      DatabaseContext dbCtx = ClientSubscriptionManager.getInstance().getDatabaseContext();
      if (dbCtx == null) {
        dbCtx = race.getDatabaseContext();
      }
      if (dbCtx == null) {
        return;
      }
      String rawRaceId = race.getRaceModel().getEntityId();
      String raceId = rawRaceId == null || rawRaceId.isEmpty() ? "current" : rawRaceId;
      List<Heat> heats = race.getHeats();
      int heatIdx =
          heats != null && race.getCurrentHeat() != null ? heats.indexOf(race.getCurrentHeat()) : 0;
      Map<String, DriverHeatState> actualLaps = buildDriverHeatStates(race);
      List<RaceParticipant> drivers =
          race.getDrivers() != null ? new ArrayList<>(race.getDrivers()) : new ArrayList<>();

      PendingPredictionData data =
          new PendingPredictionData(
              RacePredictionService.getInstance(),
              dbCtx,
              raceId,
              race.getRaceModel(),
              drivers,
              heats,
              Math.max(0, heatIdx),
              actualLaps,
              race.isDemoMode());
      pendingPrediction.set(data);
      if (predictionScheduled.compareAndSet(false, true)) {
        predictionExecutor.submit(RealtimePredictionHelper::processPendingPrediction);
      }
    } catch (Exception e) {
      logger.error("Error scheduling realtime prediction snapshot", e);
    }
  }

  static void updateRealtimePredictionOnLap(Race race) {
    try {
      if (race == null || race.getRaceModel() == null) {
        return;
      }
      String raceId = race.getRaceModel().getEntityId();
      if (raceId == null || raceId.isEmpty()) {
        return;
      }

      DatabaseContext dbCtx = race.getDatabaseContext();

      Map<String, DriverHeatState> actualDriverStates = buildDriverHeatStates(race);
      List<Heat> heats = race.getHeats();
      int rawHeatIdx = heats != null ? heats.indexOf(race.getCurrentHeat()) : 0;
      final int heatIdx = Math.max(0, rawHeatIdx);

      com.antigravity.models.Race raceModel = race.getRaceModel(); // fqn-collision
      List<RaceParticipant> drivers = new ArrayList<>(race.getDrivers());
      boolean demoMode = race.isDemoMode();

      RacePredictionService predictionService = RacePredictionService.getInstance();
      PendingPredictionData data =
          new PendingPredictionData(
              predictionService,
              dbCtx,
              raceId,
              raceModel,
              drivers,
              heats,
              heatIdx,
              actualDriverStates,
              demoMode);
      pendingPrediction.set(data);

      if (predictionScheduled.compareAndSet(false, true)) {
        predictionExecutor.submit(RealtimePredictionHelper::processPendingPrediction);
      }
    } catch (Exception e) {
      logger.error("Error updating realtime prediction on lap", e);
    }
  }

  private static void processPendingPrediction() {
    PendingPredictionData data = pendingPrediction.getAndSet(null);
    predictionScheduled.set(false);
    if (data != null) {
      try {
        data.predictionService.updateRealtimePrediction(
            data.dbCtx,
            data.raceId,
            data.raceModel,
            data.drivers,
            data.heats,
            data.heatIdx,
            data.actualDriverStates,
            data.demoMode);
      } catch (Exception e) {
        logger.error("Error updating realtime prediction on lap in background", e);
      }
    }
    if (pendingPrediction.get() != null && predictionScheduled.compareAndSet(false, true)) {
      predictionExecutor.submit(RealtimePredictionHelper::processPendingPrediction);
    }
  }

  static void flushPredictions() {
    try {
      for (int i = 0; i < 2; i++) {
        predictionExecutor.submit(() -> {}).get(2, TimeUnit.SECONDS);
      }
    } catch (Exception ignored) {
    }
  }

  private static class PendingPredictionData {
    final RacePredictionService predictionService;
    final DatabaseContext dbCtx;
    final String raceId;
    final com.antigravity.models.Race raceModel; // fqn-collision
    final List<RaceParticipant> drivers;
    final List<Heat> heats;
    final int heatIdx;
    final Map<String, DriverHeatState> actualDriverStates;
    final boolean demoMode;

    PendingPredictionData(
        RacePredictionService predictionService,
        DatabaseContext dbCtx,
        String raceId,
        com.antigravity.models.Race raceModel, // fqn-collision
        List<RaceParticipant> drivers,
        List<Heat> heats,
        int heatIdx,
        Map<String, DriverHeatState> actualDriverStates,
        boolean demoMode) {
      this.predictionService = predictionService;
      this.dbCtx = dbCtx;
      this.raceId = raceId;
      this.raceModel = raceModel;
      this.drivers = drivers;
      this.heats = heats;
      this.heatIdx = heatIdx;
      this.actualDriverStates = actualDriverStates;
      this.demoMode = demoMode;
    }
  }
}
