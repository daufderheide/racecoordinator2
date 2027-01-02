package com.antigravity.protocols;

import com.antigravity.protocols.arduino.ArduinoConfig.LapPinPitBehavior;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import java.util.function.BooleanSupplier;
import java.util.function.Function;
import java.util.function.LongSupplier;
import java.util.function.Supplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Manages pit in, pit out, and pit in/out state transitions and periodic refueling telemetry.
 * Supports sharing across multiple track interfaces.
 */
public class PitManager {

  private static final Logger logger = LoggerFactory.getLogger(PitManager.class);
  private static final int REFUEL_INTERVAL_MS = 100;

  private final int numLanes;
  private final boolean[] laneInPits;
  private final boolean[] lastPitOutActive;
  private final boolean[] lastLapPinActive;
  private final long[] lastRefuelTimeMs;

  private final Function<Integer, Boolean> hasPitInConfiguredSupplier;
  private final Supplier<ProtocolListener> listenerSupplier;
  private final LongSupplier timeSupplier;
  private final Supplier<ScheduledExecutorService> schedulerSupplier;
  private final BooleanSupplier isFuelRaceSupplier;

  private ScheduledExecutorService internalScheduler;
  private ScheduledFuture<?> refuelFuture;
  private boolean isStarted = false;

  public PitManager(
      int numLanes,
      Function<Integer, Boolean> hasPitInConfiguredSupplier,
      Supplier<ProtocolListener> listenerSupplier) {
    this(
        numLanes,
        hasPitInConfiguredSupplier,
        listenerSupplier,
        System::currentTimeMillis,
        null,
        null);
  }

  public PitManager(
      int numLanes,
      Function<Integer, Boolean> hasPitInConfiguredSupplier,
      Supplier<ProtocolListener> listenerSupplier,
      LongSupplier timeSupplier,
      Supplier<ScheduledExecutorService> schedulerSupplier) {
    this(
        numLanes,
        hasPitInConfiguredSupplier,
        listenerSupplier,
        timeSupplier,
        schedulerSupplier,
        null);
  }

  public PitManager(
      int numLanes,
      Function<Integer, Boolean> hasPitInConfiguredSupplier,
      Supplier<ProtocolListener> listenerSupplier,
      LongSupplier timeSupplier,
      Supplier<ScheduledExecutorService> schedulerSupplier,
      BooleanSupplier isFuelRaceSupplier) {
    this.numLanes = Math.max(0, numLanes);
    this.laneInPits = new boolean[this.numLanes];
    this.lastPitOutActive = new boolean[this.numLanes];
    this.lastLapPinActive = new boolean[this.numLanes];
    this.lastRefuelTimeMs = new long[this.numLanes];
    this.hasPitInConfiguredSupplier =
        hasPitInConfiguredSupplier != null ? hasPitInConfiguredSupplier : lane -> false;
    this.listenerSupplier = listenerSupplier != null ? listenerSupplier : () -> null;
    this.timeSupplier = timeSupplier != null ? timeSupplier : System::currentTimeMillis;
    this.schedulerSupplier = schedulerSupplier;
    this.isFuelRaceSupplier =
        isFuelRaceSupplier != null
            ? isFuelRaceSupplier
            : () -> {
              ProtocolListener listener = this.listenerSupplier.get();
              return listener != null && listener.isFuelRace();
            };
  }

  public boolean isFuelRace() {
    return isFuelRaceSupplier != null && isFuelRaceSupplier.getAsBoolean();
  }

  public synchronized void start() {
    if (isStarted) {
      return;
    }
    isStarted = true;

    ScheduledExecutorService execToUse;
    if (schedulerSupplier != null && schedulerSupplier.get() != null) {
      execToUse = schedulerSupplier.get();
    } else {
      internalScheduler =
          Executors.newSingleThreadScheduledExecutor(
              r -> {
                Thread t = new Thread(r, "PitManager-RefuelScheduler");
                t.setDaemon(true);
                return t;
              });
      execToUse = internalScheduler;
    }

    try {
      refuelFuture =
          execToUse.scheduleAtFixedRate(
              this::onRefuelTick, REFUEL_INTERVAL_MS, REFUEL_INTERVAL_MS, TimeUnit.MILLISECONDS);
    } catch (RejectedExecutionException e) {
      logger.warn("PitManager refuel scheduler task rejected during startup: {}", e.getMessage());
    }
  }

  public synchronized void stop() {
    isStarted = false;
    if (refuelFuture != null) {
      refuelFuture.cancel(true);
      refuelFuture = null;
    }
    if (internalScheduler != null) {
      internalScheduler.shutdownNow();
      internalScheduler = null;
    }
  }

  public void onRefuelTick() {
    try {
      ProtocolListener listener = listenerSupplier.get();
      if (listener == null) {
        return;
      }
      long currentTime = timeSupplier.getAsLong();
      List<CarData> events = new ArrayList<>();
      synchronized (this) {
        for (int laneIndex = 0; laneIndex < numLanes; laneIndex++) {
          if (laneInPits[laneIndex]) {
            double deltaTimeSeconds = 0.0;
            if (lastRefuelTimeMs[laneIndex] > 0) {
              deltaTimeSeconds = (currentTime - lastRefuelTimeMs[laneIndex]) / 1000.0;
            }
            lastRefuelTimeMs[laneIndex] = currentTime;

            events.add(
                new CarData(
                    laneIndex,
                    deltaTimeSeconds,
                    0.0,
                    0.0,
                    true,
                    CarLocation.PitRow,
                    CarLocation.PitRow,
                    -1));
          }
        }
      }
      for (CarData event : events) {
        listener.onCarData(event);
      }
    } catch (Exception e) {
      logger.error("Error in PitManager refuel scheduler tick", e);
    }
  }

  public synchronized boolean isLaneInPits(int laneIndex) {
    if (laneIndex < 0 || laneIndex >= numLanes) {
      return false;
    }
    return laneInPits[laneIndex];
  }

  public void handlePitIn(int laneIndex, boolean active) {
    CarData event = null;
    synchronized (this) {
      if (laneIndex < 0 || laneIndex >= numLanes) {
        return;
      }
      if (active) {
        event = updatePitStateLocked(laneIndex, true);
      }
    }
    dispatchCarData(event);
  }

  public void handlePitOut(int laneIndex, boolean active) {
    CarData event = null;
    synchronized (this) {
      if (laneIndex < 0 || laneIndex >= numLanes) {
        return;
      }
      boolean pairedPitIn = Boolean.TRUE.equals(hasPitInConfiguredSupplier.apply(laneIndex));
      if (pairedPitIn) {
        if (lastPitOutActive[laneIndex] && !active) {
          event = updatePitStateLocked(laneIndex, false);
        }
      } else {
        event = updatePitStateLocked(laneIndex, active);
      }
      lastPitOutActive[laneIndex] = active;
    }
    dispatchCarData(event);
  }

  public void handlePitOutPulse(int laneIndex) {
    handlePitOut(laneIndex, true);
    handlePitOut(laneIndex, false);
  }

  public void handlePitInOut(int laneIndex, boolean active) {
    CarData event;
    synchronized (this) {
      if (laneIndex < 0 || laneIndex >= numLanes) {
        return;
      }
      event = updatePitStateLocked(laneIndex, active);
    }
    dispatchCarData(event);
  }

  public void handleLapPinPit(int laneIndex, LapPinPitBehavior behavior, boolean active) {
    CarData event = null;
    synchronized (this) {
      if (laneIndex < 0 || laneIndex >= numLanes || behavior == null) {
        return;
      }

      boolean pairedPitIn = Boolean.TRUE.equals(hasPitInConfiguredSupplier.apply(laneIndex));
      boolean wasActive = lastLapPinActive[laneIndex];

      if (active) {
        if (behavior == LapPinPitBehavior.PIT_IN || behavior == LapPinPitBehavior.PIT_IN_OUT) {
          event = updatePitStateLocked(laneIndex, true);
        } else if (behavior == LapPinPitBehavior.PIT_OUT) {
          if (!pairedPitIn) {
            event = updatePitStateLocked(laneIndex, false);
          }
        }
      } else {
        if (behavior == LapPinPitBehavior.PIT_IN_OUT) {
          event = updatePitStateLocked(laneIndex, false);
        } else if (behavior == LapPinPitBehavior.PIT_OUT) {
          if (pairedPitIn && wasActive) {
            event = updatePitStateLocked(laneIndex, false);
          }
        }
      }
      lastLapPinActive[laneIndex] = active;
    }
    dispatchCarData(event);
  }

  public void updatePitState(int laneIndex, boolean inPits) {
    CarData event;
    synchronized (this) {
      event = updatePitStateLocked(laneIndex, inPits);
    }
    dispatchCarData(event);
  }

  private CarData updatePitStateLocked(int laneIndex, boolean inPits) {
    if (laneIndex < 0 || laneIndex >= numLanes) {
      return null;
    }
    if (laneInPits[laneIndex] != inPits) {
      if (isFuelRace()) {
        logger.debug(
            "updatePitState: Lane {} transition to {}", laneIndex, inPits ? "IN_PITS" : "OUT_PITS");
      }
      laneInPits[laneIndex] = inPits;

      if (inPits) {
        lastRefuelTimeMs[laneIndex] = timeSupplier.getAsLong();
        return new CarData(laneIndex, 0.0, 0, 0, true, CarLocation.PitRow, CarLocation.Main, -1);
      } else {
        lastRefuelTimeMs[laneIndex] = 0;
        return new CarData(laneIndex, 0.0, 0, 0, false, CarLocation.Main, CarLocation.PitRow, -1);
      }
    }
    return null;
  }

  private void dispatchCarData(CarData event) {
    if (event != null) {
      ProtocolListener listener = listenerSupplier.get();
      if (listener != null) {
        listener.onCarData(event);
      }
    }
  }

  public synchronized void reset() {
    for (int i = 0; i < numLanes; i++) {
      laneInPits[i] = false;
      lastPitOutActive[i] = false;
      lastLapPinActive[i] = false;
      lastRefuelTimeMs[i] = 0;
    }
  }
}
