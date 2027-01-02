package com.antigravity.protocols.demo;

import com.antigravity.proto.DemoConfig;
import com.antigravity.proto.DemoPinId;
import com.antigravity.proto.InterfaceStatus;
import com.antigravity.proto.RaceFlag;
import com.antigravity.proto.RaceState;
import com.antigravity.protocols.CarData;
import com.antigravity.protocols.CarLocation;
import com.antigravity.protocols.DefaultProtocol;
import com.antigravity.protocols.PartialTime;
import com.antigravity.protocols.ProtocolListener;
import com.antigravity.protocols.arduino.ArduinoConfig.LapPinPitBehavior;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public class Demo extends DefaultProtocol {
  private static final Logger logger = LoggerFactory.getLogger(Demo.class);

  private ScheduledExecutorService scheduler;
  private ScheduledExecutorService statusScheduler;
  private ScheduledFuture<?> statusFuture;
  private ScheduledFuture<?> timerHandle;
  private volatile boolean manualMode = false;
  private volatile boolean timerRunning = false;
  private final Random random;
  private final boolean isFuelRace;
  private final DemoConfig config;
  final boolean startBehindSensor;

  class LaneState {

    long currentLapElapsedTime = 0;
    long targetLapDuration;
    long currentLapStartTime = 0;
    long lastStopTimeMs = 0;
    boolean manualInPits = false;
    long manualPitStartTime = 0;
    long manualPitElapsedTime = 0;
    boolean isFirstLap = true;
    int lapsUntilNextPit = 0;
    boolean isPitLap = false;
    long pitEntryOffset = 0;
    long pitExitOffset = 0;
    boolean pitEntrySent = false;
    boolean pitExitSent = false;
    final long[] segmentOffsets;
    final boolean[] segmentSent;

    LaneState() {
      segmentOffsets = new long[config.getNumSegments()];
      segmentSent = new boolean[config.getNumSegments()];
      setNextTarget();
    }

    void setNextTarget() {
      pitEntrySent = false;
      pitExitSent = false;
      for (int i = 0; i < segmentSent.length; i++) {
        segmentSent[i] = false;
      }
      if (isFirstLap && startBehindSensor) {
        // First lap is reaction time
        long minReaction = (long) config.getMinReactionTimeMs();
        long maxReaction = (long) config.getMaxReactionTimeMs();
        targetLapDuration =
            minReaction + random.nextInt((int) Math.max(1, maxReaction - minReaction + 1));
        isFirstLap = false;
        if (isFuelRace) {
          int minLaps = config.getMinLapsBetweenPits();
          int maxLaps = config.getMaxLapsBetweenPits();
          lapsUntilNextPit = minLaps + random.nextInt(Math.max(1, maxLaps - minLaps + 1));
        }
        return;
      }

      if (isFirstLap) {
        isFirstLap = false;
      }

      // Regular lap time
      long minLap = (long) config.getMinLapTimeMs();
      long maxLap = (long) config.getMaxLapTimeMs();
      long lapDuration = minLap + random.nextInt((int) Math.max(1, maxLap - minLap + 1));

      if (isFuelRace) {
        if (lapsUntilNextPit <= 0) {
          isPitLap = true;
          long minRefuel = (long) config.getMinRefuelTimeMs();
          long maxRefuel = (long) config.getMaxRefuelTimeMs();
          long pitDuration =
              minRefuel + random.nextInt((int) Math.max(1, maxRefuel - minRefuel + 1));
          targetLapDuration = lapDuration + pitDuration;

          long minPitOffset = (long) config.getMinPitEntryOffsetMs();
          long maxPitOffset = (long) config.getMaxPitEntryOffsetMs();
          pitEntryOffset =
              minPitOffset + random.nextInt((int) Math.max(1, maxPitOffset - minPitOffset + 1));
          pitExitOffset = pitEntryOffset + pitDuration;

          int minLaps = config.getMinLapsBetweenPits();
          int maxLaps = config.getMaxLapsBetweenPits();
          lapsUntilNextPit = minLaps + random.nextInt(Math.max(1, maxLaps - minLaps + 1));
          logger.info(
              "Demo: Lane scheduled for pit stop. Duration: {}ms, Lap Total: {}ms",
              pitDuration,
              targetLapDuration);
        } else {
          isPitLap = false;
          targetLapDuration = lapDuration;
          lapsUntilNextPit--;
        }
      } else {
        isPitLap = false;
        targetLapDuration = lapDuration;
      }
      // Calculate segment offsets
      int numSegments = config.getNumSegments();
      if (numSegments == 1) {
        segmentOffsets[0] = (long) (targetLapDuration * 1.0 / 2.0);
      } else if (numSegments >= 2 && numSegments <= 4) {
        double[] percentages;
        if (numSegments == 2) {
          percentages = new double[] {0.35, 1.0};
        } else if (numSegments == 3) {
          percentages = new double[] {0.25, 0.60, 1.0};
        } else {
          percentages = new double[] {0.15, 0.40, 0.60, 1.0};
        }
        for (int i = 0; i < segmentOffsets.length; i++) {
          segmentOffsets[i] = (long) (targetLapDuration * percentages[i]);
        }
      } else if (numSegments > 4) {
        // Linear distribution for other counts
        for (int i = 0; i < numSegments; i++) {
          segmentOffsets[i] = (long) (targetLapDuration * (i + 1.0) / numSegments);
        }
      }
    }

    void reset() {
      currentLapElapsedTime = 0;
      currentLapStartTime = 0;
      lastStopTimeMs = 0;
      manualInPits = false;
      manualPitStartTime = 0;
      manualPitElapsedTime = 0;
      isFirstLap = true;
      isPitLap = false;
      pitEntrySent = false;
      pitExitSent = false;
      for (int i = 0; i < segmentSent.length; i++) {
        segmentSent[i] = false;
      }
      for (int i = 0; i < segmentOffsets.length; i++) {
        segmentOffsets[i] = 0;
      }
      setNextTarget();
    }
  }

  final LaneState[] laneStates;

  public Demo(int numLanes, boolean isFuelRace) {
    this(numLanes, new Random(), isFuelRace, null, true);
  }

  public Demo(int numLanes, boolean isFuelRace, DemoConfig config) {
    this(numLanes, new Random(), isFuelRace, config, true);
  }

  public Demo(int numLanes, boolean isFuelRace, DemoConfig config, boolean startBehindSensor) {
    this(numLanes, new Random(), isFuelRace, config, startBehindSensor);
  }

  protected Demo(
      int numLanes,
      Random random,
      boolean isFuelRace,
      DemoConfig config,
      boolean startBehindSensor) {
    super(numLanes);
    this.random = random;
    this.isFuelRace = isFuelRace;
    this.config = config != null ? config : createDefaultConfig();
    this.startBehindSensor = startBehindSensor;
    laneStates = new LaneState[numLanes];
    for (int i = 0; i < numLanes; i++) {
      laneStates[i] = new LaneState();
    }
  }

  public static DemoConfig createDefaultConfig() {
    return DemoConfig.newBuilder()
        .setMinLapTimeMs(3000)
        .setMaxLapTimeMs(5000)
        .setMinRefuelTimeMs(5000)
        .setMaxRefuelTimeMs(10000)
        .setNumSegments(2)
        .setMinLapsBetweenPits(3)
        .setMaxLapsBetweenPits(7)
        .setMinReactionTimeMs(1)
        .setMaxReactionTimeMs(500)
        .setMinPitEntryOffsetMs(500)
        .setMaxPitEntryOffsetMs(1000)
        .build();
  }

  public boolean isManualMode() {
    return manualMode;
  }

  private static final long MIN_POST_PIT_REMAINING_MS = 500;
  private static final long MIN_SEGMENT_BUFFER_MS = 100;

  public synchronized void setManualMode(boolean manualMode) {
    if (this.manualMode == manualMode) {
      return;
    }
    this.manualMode = manualMode;
    long nowMs = now();
    for (LaneState state : laneStates) {
      state.currentLapStartTime = nowMs;
      state.currentLapElapsedTime = 0;
      state.lastStopTimeMs = 0;
      if (!manualMode) {
        if (state.manualInPits) {
          state.manualPitStartTime = nowMs;
          state.manualPitElapsedTime = 0;
        }
        state.setNextTarget();
      }
    }
    if (manualMode) {
      stopGeneratorScheduler();
    } else if (timerRunning) {
      startGeneratorScheduler();
    }
    logger.info("Demo: manualMode set to {}", manualMode);
  }

  public void simulateLap(int laneIndex) {
    if (laneIndex < 0 || laneIndex >= laneStates.length) {
      return;
    }
    List<Runnable> pendingCallbacks = new ArrayList<>();
    synchronized (this) {
      long nowMs = now();
      LaneState state = laneStates[laneIndex];
      boolean wasPaused = !timerRunning && state.lastStopTimeMs > 0;
      double lapTime;
      if (timerRunning) {
        long startMs = state.currentLapStartTime > 0 ? state.currentLapStartTime : nowMs;
        lapTime = Math.max(0.001, (nowMs - startMs) / 1000.0);
        state.currentLapStartTime = nowMs;
        state.currentLapElapsedTime = 0;
      } else if (state.lastStopTimeMs > 0) {
        lapTime = Math.max(0.001, (nowMs - state.lastStopTimeMs) / 1000.0);
        state.lastStopTimeMs = nowMs;
        state.currentLapElapsedTime = 0;
      } else {
        long startMs = state.currentLapStartTime > 0 ? state.currentLapStartTime : nowMs;
        lapTime = Math.max(0.001, (nowMs - startMs) / 1000.0);
        state.currentLapStartTime = nowMs;
      }
      ProtocolListener currentListener = this.listener;
      if (currentListener != null) {
        if (timerRunning && !manualMode) {
          if (!state.manualInPits && state.isPitLap && state.pitEntrySent && !state.pitExitSent) {
            state.pitExitSent = true;
            CarData exitData =
                new CarData(
                    laneIndex, lapTime, 0.5, 0.5, false, CarLocation.Main, CarLocation.PitRow, 0);
            pendingCallbacks.add(() -> currentListener.onCarData(exitData));
          }
          emitClosingSegmentIfNeeded(laneIndex, state, lapTime, currentListener, pendingCallbacks);
        }
        int laneInterfaceId = DemoPinId.DEMO_PIN_ID_LANE_BASE_VALUE.getNumber() + laneIndex;
        int interfaceIdx = getInterfaceIndex();
        pendingCallbacks.add(
            () -> currentListener.onLap(laneIndex, lapTime, laneInterfaceId, interfaceIdx));
      }
      if ((timerRunning || wasPaused) && !manualMode) {
        state.setNextTarget();
      }
    }
    dispatchCallbacks(pendingCallbacks);
  }

  private void emitClosingSegmentIfNeeded(
      int laneIndex,
      LaneState state,
      double lapTime,
      ProtocolListener currentListener,
      List<Runnable> pendingCallbacks) {
    int numSegments = config.getNumSegments();
    if (numSegments <= 1) {
      return;
    }
    int lastSegIdx = numSegments - 1;
    if (state.segmentOffsets[lastSegIdx] <= 0 || state.segmentSent[lastSegIdx]) {
      return;
    }
    int lastSentIdx = -1;
    for (int j = lastSegIdx - 1; j >= 0; j--) {
      if (state.segmentSent[j]) {
        lastSentIdx = j;
        break;
      }
    }
    if (lastSentIdx >= 0) {
      state.segmentSent[lastSegIdx] = true;
      int segmentId = 101 + laneIndex;
      double segTime = Math.max(0.001, lapTime - (state.segmentOffsets[lastSentIdx] / 1000.0));
      int interfaceIdx = getInterfaceIndex();
      pendingCallbacks.add(
          () -> currentListener.onSegment(laneIndex, segTime, segmentId, interfaceIdx));
    }
  }

  public void simulateRefueling(int laneIndex, boolean beginRefuel) {
    if (laneIndex < 0 || laneIndex >= laneStates.length) {
      return;
    }
    CarData carDataToEmit = null;
    ProtocolListener currentListener;
    synchronized (this) {
      long nowMs = now();
      LaneState state = laneStates[laneIndex];
      if (beginRefuel) {
        if (!state.manualInPits) {
          state.manualInPits = true;
          state.manualPitStartTime = nowMs;
          state.manualPitElapsedTime = 0;
        }
        if (state.isPitLap) {
          if (state.pitEntrySent && !state.pitExitSent) {
            state.pitExitSent = true;
          } else if (!state.pitEntrySent) {
            state.isPitLap = false;
          }
        }
      } else {
        boolean wasManualInPits = state.manualInPits;
        boolean wasAutoInPits =
            !wasManualInPits && state.isPitLap && state.pitEntrySent && !state.pitExitSent;
        state.manualInPits = false;
        if (wasManualInPits) {
          if (!manualMode && timerRunning) {
            long pitElapsed =
                state.manualPitStartTime > 0 ? Math.max(0, nowMs - state.manualPitStartTime) : 0;
            long totalElapsed =
                state.currentLapStartTime > 0 ? Math.max(0, nowMs - state.currentLapStartTime) : 0;
            shiftLaneTargets(state, pitElapsed);
            if (state.targetLapDuration < totalElapsed + MIN_POST_PIT_REMAINING_MS) {
              long bump = (totalElapsed + MIN_POST_PIT_REMAINING_MS) - state.targetLapDuration;
              shiftLaneTargets(state, bump);
            }
          }
          state.manualPitStartTime = 0;
          state.manualPitElapsedTime = 0;
        } else if (wasAutoInPits) {
          state.pitExitSent = true;
          if (!manualMode && timerRunning) {
            long totalElapsed =
                state.currentLapStartTime > 0 ? Math.max(0, nowMs - state.currentLapStartTime) : 0;
            long remainingAutoPit = Math.max(0, state.pitExitOffset - totalElapsed);
            long newTarget =
                Math.max(
                    totalElapsed + MIN_POST_PIT_REMAINING_MS,
                    state.targetLapDuration - remainingAutoPit);
            long delta = state.targetLapDuration - newTarget;
            state.targetLapDuration = newTarget;
            for (int j = 0; j < state.segmentOffsets.length; j++) {
              if (!state.segmentSent[j] && state.segmentOffsets[j] > 0) {
                if (j == state.segmentOffsets.length - 1 && config.getNumSegments() > 1) {
                  state.segmentOffsets[j] = newTarget;
                } else {
                  state.segmentOffsets[j] =
                      Math.max(
                          totalElapsed + MIN_SEGMENT_BUFFER_MS, state.segmentOffsets[j] - delta);
                }
              }
            }
          }
        }
      }
      currentListener = this.listener;
      if (currentListener != null) {
        carDataToEmit =
            beginRefuel
                ? new CarData(
                    laneIndex, 0.0, 0.0, 0.0, true, CarLocation.PitRow, CarLocation.Main, 0)
                : new CarData(
                    laneIndex, 0.0, 0.5, 0.5, false, CarLocation.Main, CarLocation.PitRow, 0);
      }
    }
    if (currentListener != null && carDataToEmit != null) {
      currentListener.onCarData(carDataToEmit);
    }
  }

  private void shiftLaneTargets(LaneState state, long shiftMs) {
    if (shiftMs <= 0) {
      return;
    }
    state.targetLapDuration += shiftMs;
    for (int j = 0; j < state.segmentOffsets.length; j++) {
      if (!state.segmentSent[j] && state.segmentOffsets[j] > 0) {
        state.segmentOffsets[j] += shiftMs;
      }
    }
  }

  @Override
  public synchronized void setRaceState(RaceState state, RaceFlag flag, double countdown) {
    if (state == RaceState.NOT_STARTED) {
      long nowMs = now();
      for (LaneState laneState : laneStates) {
        laneState.reset();
        laneState.currentLapStartTime = nowMs;
      }
    }
  }

  @Override
  public boolean open() {
    logger.debug("Opening Demo Protocol for {} lanes", getNumLanes());
    startStatusScheduler();
    return true;
  }

  @Override
  public void close() {
    if (timerHandle != null) {
      timerHandle.cancel(true);
      timerHandle = null;
    }
    if (scheduler != null) {
      scheduler.shutdown();
      scheduler = null;
    }
    if (statusFuture != null) {
      statusFuture.cancel(true);
      statusFuture = null;
    }
    if (statusScheduler != null) {
      statusScheduler.shutdown();
      statusScheduler = null;
    }
  }

  @Override
  public ScheduledExecutorService getScheduler() {
    return statusScheduler != null ? statusScheduler : scheduler;
  }

  @Override
  protected void startStatusScheduler() {
    if (statusFuture != null && !statusFuture.isCancelled()) {
      return;
    }
    if (statusScheduler == null || statusScheduler.isShutdown()) {
      statusScheduler = createScheduler();
    }
    statusFuture =
        statusScheduler.scheduleAtFixedRate(
            () -> {
              try {
                if (listener != null) {
                  listener.onInterfaceStatus(InterfaceStatus.CONNECTED, getInterfaceIndex());
                }
              } catch (Exception e) {
                logger.error("Demo: Error reporting status", e);
              }
            },
            0,
            1,
            TimeUnit.SECONDS);
  }

  @Override
  public synchronized void startTimer() {
    if (timerRunning) {
      return;
    }
    timerRunning = true;

    long nowMs = now();
    for (LaneState state : laneStates) {
      if (state.currentLapElapsedTime > 0 && !manualMode) {
        state.targetLapDuration =
            Math.max(1, state.targetLapDuration - state.currentLapElapsedTime);
        if (state.isPitLap) {
          state.pitEntryOffset = Math.max(0, state.pitEntryOffset - state.currentLapElapsedTime);
          state.pitExitOffset = Math.max(0, state.pitExitOffset - state.currentLapElapsedTime);
        }
        for (int j = 0; j < state.segmentOffsets.length; j++) {
          if (state.segmentOffsets[j] > 0) {
            state.segmentOffsets[j] =
                Math.max(0, state.segmentOffsets[j] - state.currentLapElapsedTime);
          }
        }
      }
      state.currentLapStartTime = nowMs;
      state.currentLapElapsedTime = 0;
      state.lastStopTimeMs = 0;
      if (state.manualInPits) {
        state.manualPitStartTime = nowMs - state.manualPitElapsedTime;
        state.manualPitElapsedTime = 0;
      }
    }

    if (!manualMode) {
      startGeneratorScheduler();
    }
  }

  private void startGeneratorScheduler() {
    if (scheduler != null && !scheduler.isShutdown()) {
      return;
    }
    scheduler = createScheduler();
    timerHandle = scheduler.scheduleAtFixedRate(createLapGenerator(), 0, 50, TimeUnit.MILLISECONDS);
  }

  private void stopGeneratorScheduler() {
    if (timerHandle != null) {
      timerHandle.cancel(false);
      timerHandle = null;
    }
    if (scheduler != null) {
      scheduler.shutdown();
      scheduler = null;
    }
  }

  private Runnable createLapGenerator() {
    return new Runnable() {
      @Override
      public void run() {
        try {
          List<Runnable> pendingCallbacks = new ArrayList<>();
          synchronized (Demo.this) {
            if (!timerRunning || manualMode) {
              return;
            }
            long nowMs = now();
            ProtocolListener currentListener = listener;
            for (int i = 0; i < laneStates.length; i++) {
              generateLapsForLane(i, nowMs, currentListener, pendingCallbacks);
            }
          }
          dispatchCallbacks(pendingCallbacks);
        } catch (Exception e) {
          logger.error("Error in demo lap generator", e);
        }
      }
    };
  }

  private void dispatchCallbacks(List<Runnable> pendingCallbacks) {
    for (Runnable callback : pendingCallbacks) {
      callback.run();
    }
  }

  private void generateLapsForLane(
      int i, long nowMs, ProtocolListener currentListener, List<Runnable> pendingCallbacks) {
    LaneState state = laneStates[i];
    if (state.manualInPits) {
      return;
    }
    long totalElapsed = nowMs - state.currentLapStartTime;

    if (state.isPitLap) {
      if (totalElapsed >= state.pitEntryOffset && !state.pitEntrySent) {
        state.pitEntrySent = true;
        if (currentListener != null) {
          CarData carData =
              new CarData(
                  i,
                  totalElapsed / 1000.0,
                  0.0,
                  0.0,
                  true,
                  CarLocation.PitRow,
                  CarLocation.Main,
                  0);
          pendingCallbacks.add(() -> currentListener.onCarData(carData));
        }
      }
      if (totalElapsed >= state.pitExitOffset && !state.pitExitSent) {
        state.pitExitSent = true;
        if (currentListener != null) {
          CarData carData =
              new CarData(
                  i,
                  totalElapsed / 1000.0,
                  0.5,
                  0.5,
                  false,
                  CarLocation.Main,
                  CarLocation.PitRow,
                  0);
          pendingCallbacks.add(() -> currentListener.onCarData(carData));
        }
      }
    }

    // Handle segment hits
    if (!state.isFirstLap) {
      int segmentsToCheck =
          config.getNumSegments() > 1
              ? state.segmentOffsets.length - 1
              : state.segmentOffsets.length;
      for (int j = 0; j < segmentsToCheck; j++) {
        if (state.segmentOffsets[j] > 0
            && totalElapsed >= state.segmentOffsets[j]
            && !state.segmentSent[j]) {
          state.segmentSent[j] = true;
          if (currentListener != null) {
            int segmentId = 101 + i;
            long prevOffset = (j == 0) ? 0 : state.segmentOffsets[j - 1];
            double segTime = (state.segmentOffsets[j] - prevOffset) / 1000.0;
            int interfaceIdx = getInterfaceIndex();
            pendingCallbacks.add(
                () -> currentListener.onSegment(i, segTime, segmentId, interfaceIdx));
          }
        }
      }
    }

    if (totalElapsed >= state.targetLapDuration) {
      double lapTime = totalElapsed / 1000.0;

      if (currentListener != null) {
        int numSegments = config.getNumSegments();
        if (numSegments > 1) {
          int lastSegIdx = numSegments - 1;
          if (state.segmentOffsets[lastSegIdx] > 0 && !state.segmentSent[lastSegIdx]) {
            state.segmentSent[lastSegIdx] = true;
            int segmentId = 101 + i;
            long prevOffset = state.segmentOffsets[lastSegIdx - 1];
            double segTime = lapTime - (prevOffset / 1000.0);
            int interfaceIdx = getInterfaceIndex();
            pendingCallbacks.add(
                () -> currentListener.onSegment(i, segTime, segmentId, interfaceIdx));
          }
        }

        int laneInterfaceId = DemoPinId.DEMO_PIN_ID_LANE_BASE_VALUE.getNumber() + i;
        int interfaceIdx = getInterfaceIndex();
        pendingCallbacks.add(
            () -> currentListener.onLap(i, lapTime, laneInterfaceId, interfaceIdx));
      }

      // Reset for next lap
      state.currentLapElapsedTime = 0;
      state.currentLapStartTime = nowMs;
      state.setNextTarget();
    }
  }

  @Override
  public synchronized List<PartialTime> stopTimer() {
    timerRunning = false;
    stopGeneratorScheduler();

    // Save state
    long nowMs = now();
    List<PartialTime> partialTimes = new ArrayList<>();
    for (int i = 0; i < laneStates.length; i++) {
      LaneState state = laneStates[i];
      state.currentLapElapsedTime =
          state.currentLapStartTime > 0 ? Math.max(0, nowMs - state.currentLapStartTime) : 0;
      state.lastStopTimeMs = nowMs;
      if (state.manualInPits && state.manualPitStartTime > 0) {
        state.manualPitElapsedTime = Math.max(0, nowMs - state.manualPitStartTime);
      }
      partialTimes.add(new PartialTime(i, state.currentLapElapsedTime / 1000.0, 0.0));
    }

    return partialTimes;
  }

  protected long now() {
    return System.currentTimeMillis();
  }

  @Override
  public boolean isHealthy() {
    return true;
  }

  protected ScheduledExecutorService createScheduler() {
    return Executors.newSingleThreadScheduledExecutor(
        r -> {
          Thread thread = new Thread(r, "DemoProtocol-Scheduler");
          thread.setDaemon(true);
          return thread;
        });
  }

  @Override
  protected boolean isNormallyClosedLaneSensors() {
    return true;
  }

  @Override
  protected boolean isNormallyClosedRelays() {
    return true;
  }

  @Override
  protected LapPinPitBehavior getLapPinPitBehavior() {
    return LapPinPitBehavior.NONE;
  }

  @Override
  protected boolean useLapsForSegments() {
    return false;
  }

  @Override
  protected double getHardwareDebounceUs() {
    return 0;
  }

  @Override
  public boolean hasPitInConfigured(int laneIndex) {
    return false;
  }

  @Override
  protected boolean isConnected() {
    return true;
  }
}
