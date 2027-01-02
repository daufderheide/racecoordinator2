package com.antigravity.protocols.demo;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import com.antigravity.mocks.MockProtocolListener;
import com.antigravity.mocks.MockRandom;
import com.antigravity.mocks.MockScheduler;
import com.antigravity.proto.DemoConfig;
import com.antigravity.proto.InterfaceEvent;
import com.antigravity.proto.InterfaceStatus;
import com.antigravity.protocols.CarData;
import com.antigravity.protocols.CarLocation;
import com.antigravity.protocols.PartialTime;
import com.antigravity.protocols.ProtocolListener;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.Before;
import org.junit.Test;

public class DemoTest {

  private TestableDemo demo;
  private MockScheduler scheduler;
  private MockProtocolListener listener;

  private static class TestableDemo extends Demo {

    long mockedTime = 10000; // Start at arbitrary non-zero time
    MockScheduler mockScheduler;

    public TestableDemo(
        int numLanes, MockScheduler scheduler, MockRandom random, boolean isFuelRace) {
      this(numLanes, scheduler, random, isFuelRace, null, true);
    }

    public TestableDemo(
        int numLanes,
        MockScheduler scheduler,
        MockRandom random,
        boolean isFuelRace,
        boolean startBehindSensor) {
      this(numLanes, scheduler, random, isFuelRace, null, startBehindSensor);
    }

    public TestableDemo(
        int numLanes,
        MockScheduler scheduler,
        MockRandom random,
        boolean isFuelRace,
        DemoConfig config) {
      this(numLanes, scheduler, random, isFuelRace, config, true);
    }

    public TestableDemo(
        int numLanes,
        MockScheduler scheduler,
        MockRandom random,
        boolean isFuelRace,
        DemoConfig config,
        boolean startBehindSensor) {
      super(numLanes, random, isFuelRace, config, startBehindSensor);
      this.mockScheduler = scheduler;
    }

    @Override
    protected long now() {
      return mockedTime;
    }

    @Override
    protected ScheduledExecutorService createScheduler() {
      return mockScheduler;
    }

    void advanceTime(long millis) {
      mockedTime += millis;
    }
  }

  @Before
  public void setUp() {
    scheduler = new MockScheduler();
    MockRandom random = new MockRandom();
    // Lane 0 target = 1 + 100 = 101ms
    random.addNextInt(100);
    // Lane 1 target = 1 + 400 = 401ms
    random.addNextInt(400);

    // Future random calls for next targets (not relevant for this specific setup
    // but good to be safe)
    random.addNextInt(1000);
    random.addNextInt(1000);

    demo = new TestableDemo(2, scheduler, random, false); // 2 lanes
    listener = new MockProtocolListener();
    demo.setListener(listener);
  }

  @Test
  public void testOpen() {
    assertTrue(demo.open());
  }

  @Test
  public void testLifecycle() {
    demo.startTimer();
    assertFalse(scheduler.isShutdown());

    // Advance time 200ms.
    // Lane 0 (target 101) should complete a lap and reset start time to T0+200.
    // Lane 1 (target 401) should not complete. Start time remains T0.
    demo.advanceTime(200);
    scheduler.tick();

    List<PartialTime> partials = demo.stopTimer();
    assertTrue(scheduler.isShutdown());
    assertEquals(2, partials.size()); // 2 lanes

    // Check that times are different
    // Lane 0: elapsed since reset (0ms if we stop exactly at update, but here 200ms
    // elapsed total)
    // Lane 1: elapsed since start = 200.

    assertEquals(
        "Lane 0 should have just reset (0.0s elapsed)", 0.0, partials.get(0).getLapTime(), 0.001);
    assertEquals(
        "Lane 1 should have 200ms elapsed (0.2s)", 0.2, partials.get(1).getLapTime(), 0.001);
  }

  @Test
  public void testLapGeneration() {
    demo.startTimer();

    // Initial state: Random target lap duration is set in constructor.
    // LaneState init:
    // First lap target: 1 + random(500) ms. Max 501ms.

    // Advance time by 600ms to guarantee first lap on all lanes
    demo.advanceTime(600);
    scheduler.tick(); // Trigger the lap check

    // Should have laps for both lanes?
    // Logic: if (totalElapsed >= state.targetLapDuration) -> onLap
    // Since max target is 501ms, and we advanced 600ms, yes.

    assertEquals("Should receive 2 laps (init reaction time)", 2, listener.laps.size());

    // Now next target is "Regular lap time: [3s, 5s]" (3000 + random(2001))
    // Max is 5001ms.

    listener.laps.clear();
    demo.advanceTime(2000);
    scheduler.tick();
    assertEquals("Should not have new laps yet (2s elapsed vs 3s min)", 0, listener.laps.size());

    demo.advanceTime(3100); // Total 5100ms since last lap, enough to cover max 5001ms
    scheduler.tick();
    assertEquals("Should receive 2 more laps", 2, listener.laps.size());
  }

  @Test
  public void testPitStopSimulation() {
    MockRandom random = new MockRandom();
    // Lane 0: first lap reaction (100ms)
    random.addNextInt(100);
    // lapsUntilNextPit = 3 + 0 = 3
    random.addNextInt(0);

    // Regular lap 1 (target 4000ms)
    random.addNextInt(1000);
    // lapsUntilNextPit decr to 2

    // Regular lap 2 (target 4000ms)
    random.addNextInt(1000);
    // lapsUntilNextPit decr to 1

    // Regular lap 3 (target 4000ms)
    random.addNextInt(1000);
    // lapsUntilNextPit decr to 0 (pit scheduled for NEXT lap)

    // Pit Lap: lapDuration (4000) + pitDuration (6000) = 10000ms
    random.addNextInt(1000); // lapDuration offset
    random.addNextInt(1000); // pitDuration offset
    random.addNextInt(100); // pitEntryOffset offset
    // lapsUntilNextPit reset to 3 + 1 = 4
    random.addNextInt(1);

    TestableDemo fuelDemo = new TestableDemo(1, scheduler, random, true);
    MockProtocolListener fuelListener = new MockProtocolListener();
    fuelDemo.setListener(fuelListener);
    fuelDemo.startTimer();

    // 1. Reaction lap (100ms)
    fuelDemo.advanceTime(150);
    scheduler.tick();
    assertEquals(1, fuelListener.laps.size());
    fuelListener.laps.clear();

    // 2. Lap 1 (4000ms)
    fuelDemo.advanceTime(4100);
    scheduler.tick();
    assertEquals(1, fuelListener.laps.size());
    fuelListener.laps.clear();

    // 3. Lap 2 (4000ms)
    fuelDemo.advanceTime(4100);
    scheduler.tick();
    assertEquals(1, fuelListener.laps.size());
    fuelListener.laps.clear();

    // 4. Lap 3 (4000ms)
    fuelDemo.advanceTime(4100);
    scheduler.tick();
    assertEquals(1, fuelListener.laps.size());
    fuelListener.laps.clear();

    // 5. Pit Lap (10000ms). Pit scheduled for here.
    // target = 4000 + 6000 = 10000.
    // pitEntryOffset = 500 + 100 = 600.
    // pitExitOffset = 600 + 6000 = 6600.

    // Advance past pitEntryOffset
    fuelDemo.advanceTime(700);
    scheduler.tick();
    assertEquals("Should have sent pit entry CarData", 1, fuelListener.carData.size());
    assertEquals(CarLocation.PitRow, fuelListener.carData.get(0).getLocation());
    assertTrue(fuelListener.carData.get(0).getCanRefuel());

    // Advance past pitExitOffset
    fuelDemo.advanceTime(6000); // Total 6700ms since lap start
    scheduler.tick();
    assertEquals("Should have sent pit exit CarData", 2, fuelListener.carData.size());
    assertEquals(CarLocation.Main, fuelListener.carData.get(1).getLocation());
    assertFalse(fuelListener.carData.get(1).getCanRefuel());

    // Advance past targetLapDuration (10000)
    fuelDemo.advanceTime(3500); // Total 10200ms
    scheduler.tick();
    assertEquals("Should have completed pit lap", 1, fuelListener.laps.size());
    assertEquals(10.2, fuelListener.laps.get(0), 0.001);
  }

  @Test
  public void testSegmentGeneration() {
    MockRandom random = new MockRandom();
    // Lane 0: first lap reaction (100ms)
    random.addNextInt(100);
    // Regular lap 1 (target 5000ms)
    random.addNextInt(2000);

    TestableDemo segmentDemo = new TestableDemo(1, scheduler, random, false);
    MockProtocolListener segmentListener = new MockProtocolListener();
    segmentDemo.setListener(segmentListener);
    segmentDemo.startTimer();

    // 1. Reaction lap (100ms)
    segmentDemo.advanceTime(150);
    scheduler.tick();
    assertEquals("Should have 1 lap (reaction)", 1, segmentListener.laps.size());
    assertEquals("Should have 0 segments during reaction lap", 0, segmentListener.segments.size());
    segmentListener.laps.clear();

    // 2. Regular Lap (5000ms)
    // target = 5000.
    // offsets = [1750, 5000]

    // Advance to Segment 1 (1750ms)
    segmentDemo.advanceTime(1800); // 1800 total
    scheduler.tick();
    assertEquals("Should have 1 segment hit", 1, segmentListener.segments.size());
    assertEquals(1.750, segmentListener.segments.get(0).time, 0.001);

    // Advance to Lap Complete
    segmentDemo.advanceTime(3300); // 5100 total
    scheduler.tick();
    assertEquals("Should have completed the lap", 1, segmentListener.laps.size());
    assertEquals(5.1, segmentListener.laps.get(0), 0.001);

    assertEquals("Should have 2 segment hits", 2, segmentListener.segments.size());
    assertEquals(3.350, segmentListener.segments.get(1).time, 0.001); // 5.100 - 1.750 = 3.350
  }

  @Test
  public void testInterfaceIndexReporting() {
    // Create a listener that also tracks interfaceIndex
    final int[] lastStatusIndex = {-1};
    final int[] lastLapIndex = {-1};
    MockProtocolListener indexListener =
        new MockProtocolListener() {
          @Override
          public void onInterfaceStatus(
              com.antigravity.proto.InterfaceStatus status, int interfaceIndex) {
            super.onInterfaceStatus(status, interfaceIndex);
            lastStatusIndex[0] = interfaceIndex;
          }

          @Override
          public void onLap(int lane, double lapTime, int interfaceId, int interfaceIndex) {
            super.onLap(lane, lapTime, interfaceId, interfaceIndex);
            lastLapIndex[0] = interfaceIndex;
          }
        };

    TestableDemo indexDemo = new TestableDemo(2, scheduler, new MockRandom(), false);
    indexDemo.setListener(indexListener);
    indexDemo.setInterfaceIndex(12);
    indexDemo.open();

    // Trigger status report (Demo sends it on open via statusScheduler)
    scheduler.tick();
    assertEquals("Status interfaceIndex should be 12", 12, lastStatusIndex[0]);

    // Start timer and generate a lap
    indexDemo.startTimer();
    indexDemo.advanceTime(1000);
    scheduler.tick();
    assertEquals("Lap interfaceIndex should be 12", 12, lastLapIndex[0]);
  }

  @Test
  public void testResetEveryHeat() {
    MockRandom random = new MockRandom();
    // Heat 1:
    // Reaction hit (target 100ms)
    random.addNextInt(100);
    // Regular lap hit (target 3000ms)
    random.addNextInt(0);
    // Setup for Heat 1's 3rd lap (consumed but not hit)
    random.addNextInt(999);

    // Heat 2 (after reset):
    // Reaction hit (target 200ms)
    random.addNextInt(200);
    // Setup for Heat 2's 2nd lap
    random.addNextInt(888);

    TestableDemo resetDemo = new TestableDemo(1, scheduler, random, false);
    MockProtocolListener resetListener = new MockProtocolListener();
    resetDemo.setListener(resetListener);
    resetDemo.startTimer();

    // 1. First heat, first hit (Reaction)
    resetDemo.advanceTime(150);
    scheduler.tick();
    assertEquals("First hit should be reaction", 1, resetListener.laps.size());
    assertEquals(0.15, resetListener.laps.get(0), 0.001);
    resetListener.laps.clear();

    // 2. First heat, second hit (Regular Lap)
    resetDemo.advanceTime(3100);
    scheduler.tick();
    assertEquals("Second hit should be regular lap", 1, resetListener.laps.size());
    assertEquals(3.1, resetListener.laps.get(0), 0.001);
    resetListener.laps.clear();

    // Now if we start Heat 2 WITHOUT reset, the first hit would be a regular lap (3s+)
    // But we will reset.
    resetDemo.stopTimer();
    scheduler.reset(); // Crucial to allow MockScheduler to run again
    resetDemo.setRaceState(com.antigravity.proto.RaceState.NOT_STARTED, null, 0);
    resetDemo.startTimer();

    // 3. Second heat, first hit should be Reaction again (target 200ms)
    resetDemo.advanceTime(250);
    scheduler.tick();
    assertEquals("After reset, first hit should be reaction again", 1, resetListener.laps.size());
    assertEquals(0.25, resetListener.laps.get(0), 0.001);
  }

  @Test
  public void testCustomConfig() {
    DemoConfig customConfig =
        DemoConfig.newBuilder()
            .setMinLapTimeMs(1000)
            .setMaxLapTimeMs(1000)
            .setMinReactionTimeMs(500)
            .setMaxReactionTimeMs(500)
            .setNumSegments(2)
            .build();

    MockRandom random = new MockRandom();
    TestableDemo customDemo = new TestableDemo(1, scheduler, random, false, customConfig);
    MockProtocolListener customListener = new MockProtocolListener();
    customDemo.setListener(customListener);
    customDemo.startTimer();

    // 1. Reaction lap (fixed 500ms)
    customDemo.advanceTime(600);
    scheduler.tick();
    assertEquals(1, customListener.laps.size());
    assertEquals(0.6, customListener.laps.get(0), 0.001);
    customListener.laps.clear();

    // 2. Regular lap (fixed 1000ms)
    // 2 segments should be at 0.35 and 1.0 of 1000ms -> [350, 1000]

    // Advance to Segment 1 (350ms)
    customDemo.advanceTime(400); // 400ms since lap start
    scheduler.tick();
    assertEquals("Should have 1 segment hit", 1, customListener.segments.size());
    assertEquals(0.350, customListener.segments.get(0).time, 0.001);

    // Advance to Lap Complete (1000ms)
    customDemo.advanceTime(600); // 1000ms total
    scheduler.tick();
    assertEquals("Should have completed the lap", 1, customListener.laps.size());
    assertEquals(1.0, customListener.laps.get(0), 0.001);

    assertEquals("Should have 2 segment hits", 2, customListener.segments.size());
    assertEquals(0.650, customListener.segments.get(1).time, 0.001); // 1.0 - 0.350 = 0.650
  }

  @Test
  public void testResumeTimerAdjustsTargets() {
    MockRandom random = new MockRandom();
    // First lap reaction (100ms target)
    random.addNextInt(100);
    // Regular lap 1 (target 5000ms)
    random.addNextInt(2000);

    TestableDemo resumeDemo = new TestableDemo(1, scheduler, random, false);
    MockProtocolListener resumeListener = new MockProtocolListener();
    resumeDemo.setListener(resumeListener);
    resumeDemo.startTimer();

    // 1. Complete reaction lap (100ms target)
    resumeDemo.advanceTime(150);
    scheduler.tick();
    resumeListener.laps.clear();

    // Now on regular lap 1 (target 5000ms)
    assertEquals(5000, resumeDemo.laneStates[0].targetLapDuration);

    // Advance 2000ms
    resumeDemo.advanceTime(2000);

    // Pause the race
    List<PartialTime> partials = resumeDemo.stopTimer();
    assertEquals(2.0, partials.get(0).getLapTime(), 0.001);
    assertEquals(2000, resumeDemo.laneStates[0].currentLapElapsedTime);

    // Resume the race
    scheduler.reset();
    resumeDemo.startTimer();

    // Verify adjusted target duration and reset elapsed/start times
    assertEquals(3000, resumeDemo.laneStates[0].targetLapDuration);
    assertEquals(0, resumeDemo.laneStates[0].currentLapElapsedTime);
    assertEquals(resumeDemo.now(), resumeDemo.laneStates[0].currentLapStartTime);

    // Advance 3100ms (total since resume = 3100ms)
    resumeDemo.advanceTime(3100);
    scheduler.tick();

    // Verify lap completed and recorded time since resume
    assertEquals(1, resumeListener.laps.size());
    assertEquals(3.1, resumeListener.laps.get(0), 0.001);
  }

  @Test
  public void testResumeTimerAdjustsPitOffsets() {
    MockRandom random = new MockRandom();
    // 1. Constructor: Reaction lap (100ms target)
    random.addNextInt(100);
    // 2. Constructor: lapsUntilNextPit reset to 3 + 0 = 3
    random.addNextInt(0);

    // 3. Lap 1 regular duration (minLap + 1000 = 4000ms)
    random.addNextInt(1000);
    // 4. Lap 2 regular duration (minLap + 1000 = 4000ms)
    random.addNextInt(1000);
    // 5. Lap 3 regular duration (minLap + 1000 = 4000ms)
    random.addNextInt(1000);

    // 6. Pit Lap: regular duration offset (1000) -> 4000ms
    random.addNextInt(1000);
    // 7. Pit Lap: pitDuration offset (1000) -> 6000ms (Total target 10000ms)
    random.addNextInt(1000);
    // 8. Pit Lap: pitEntryOffset offset (100) -> 600ms
    random.addNextInt(100);
    // 9. Pit Lap: lapsUntilNextPit reset offset (1) -> 4 laps
    random.addNextInt(1);

    TestableDemo fuelDemo = new TestableDemo(1, scheduler, random, true);
    MockProtocolListener fuelListener = new MockProtocolListener();
    fuelDemo.setListener(fuelListener);
    fuelDemo.startTimer();

    // 1. Reaction lap (100ms)
    fuelDemo.advanceTime(150);
    scheduler.tick();
    fuelListener.laps.clear();

    // 2. Lap 1 (4000ms)
    fuelDemo.advanceTime(4100);
    scheduler.tick();
    fuelListener.laps.clear();

    // 3. Lap 2 (4000ms)
    fuelDemo.advanceTime(4100);
    scheduler.tick();
    fuelListener.laps.clear();

    // 4. Lap 3 (4000ms)
    fuelDemo.advanceTime(4100);
    scheduler.tick();
    fuelListener.laps.clear();

    // Now we are on Pit Lap:
    // target = 10000ms.
    // pitEntryOffset = 600ms.
    // pitExitOffset = 6600ms.
    assertTrue(fuelDemo.laneStates[0].isPitLap);
    assertEquals(10000, fuelDemo.laneStates[0].targetLapDuration);
    assertEquals(600, fuelDemo.laneStates[0].pitEntryOffset);
    assertEquals(6600, fuelDemo.laneStates[0].pitExitOffset);

    // Advance 400ms (before pitEntryOffset)
    fuelDemo.advanceTime(400);

    // Pause the race
    fuelDemo.stopTimer();
    assertEquals(400, fuelDemo.laneStates[0].currentLapElapsedTime);

    // Resume the race
    scheduler.reset();
    fuelDemo.startTimer();

    // Verify adjusted offsets
    assertEquals(9600, fuelDemo.laneStates[0].targetLapDuration);
    assertEquals(200, fuelDemo.laneStates[0].pitEntryOffset);
    assertEquals(6200, fuelDemo.laneStates[0].pitExitOffset);

    // Advance past pitEntryOffset (200ms target since resume)
    fuelDemo.advanceTime(250);
    scheduler.tick();
    assertEquals("Should have sent pit entry CarData", 1, fuelListener.carData.size());
    assertEquals(CarLocation.PitRow, fuelListener.carData.get(0).getLocation());

    // Advance past pitExitOffset (6200ms target since resume, total 6250ms)
    fuelDemo.advanceTime(6000);
    scheduler.tick();
    assertEquals("Should have sent pit exit CarData", 2, fuelListener.carData.size());
    assertEquals(CarLocation.Main, fuelListener.carData.get(1).getLocation());

    // Advance past targetLapDuration (9600ms target since resume, total 9750ms)
    fuelDemo.advanceTime(3500);
    scheduler.tick();
    assertEquals("Should have completed pit lap", 1, fuelListener.laps.size());
    assertEquals(9.75, fuelListener.laps.get(0), 0.001);
  }

  @Test
  public void testResumeTimerAdjustsSegmentOffsets() {
    MockRandom random = new MockRandom();
    // Reaction lap (100ms)
    random.addNextInt(100);
    // Regular lap 1 (target 5000ms)
    random.addNextInt(2000);

    TestableDemo segmentDemo = new TestableDemo(1, scheduler, random, false);
    MockProtocolListener segmentListener = new MockProtocolListener();
    segmentDemo.setListener(segmentListener);
    segmentDemo.startTimer();

    // 1. Reaction lap (100ms)
    segmentDemo.advanceTime(150);
    scheduler.tick();
    segmentListener.laps.clear();

    // Now on regular lap 1 (target 5000ms)
    // offsets = [1750, 5000]
    assertEquals(5000, segmentDemo.laneStates[0].targetLapDuration);
    assertEquals(1750, segmentDemo.laneStates[0].segmentOffsets[0]);
    assertEquals(5000, segmentDemo.laneStates[0].segmentOffsets[1]);

    // Advance past first segment hit (1800ms total elapsed)
    segmentDemo.advanceTime(1800);
    scheduler.tick();
    assertEquals("Should have 1 segment hit", 1, segmentListener.segments.size());
    assertEquals(1.750, segmentListener.segments.get(0).time, 0.001);

    // Pause the race
    segmentDemo.stopTimer();
    assertEquals(1800, segmentDemo.laneStates[0].currentLapElapsedTime);

    // Resume the race
    scheduler.reset();
    segmentDemo.startTimer();

    // Verify adjusted segment offsets
    assertEquals(3200, segmentDemo.laneStates[0].targetLapDuration);
    assertEquals(0, segmentDemo.laneStates[0].segmentOffsets[0]); // was 1750 - 1800 -> 0
    assertEquals(3200, segmentDemo.laneStates[0].segmentOffsets[1]); // was 5000 - 1800 -> 3200

    // Advance 3200ms since resume (total 3200ms) - triggers lap
    segmentDemo.advanceTime(3200);
    scheduler.tick();

    // Verify Segment 2 (index 1) is sent
    assertEquals("Should have 2 segment hits total", 2, segmentListener.segments.size());
    assertEquals(
        3.200, segmentListener.segments.get(1).time, 0.001); // 3.200 - 0 = 3.200ms offset trigger
  }

  @Test
  public void testStartBehindSensorFalseBypassesReactionTime() {
    MockRandom random = new MockRandom();
    // Regular lap 1 (target 3000 + 1000 = 4000ms)
    random.addNextInt(1000);
    // Regular lap 2 (target 3000 + 2000 = 5000ms)
    random.addNextInt(2000);

    TestableDemo testDemo = new TestableDemo(1, scheduler, random, false, false);
    MockProtocolListener testListener = new MockProtocolListener();
    testDemo.setListener(testListener);
    testDemo.startTimer();

    // With startBehindSensor = false, first lap should be a regular lap (target 4000ms)
    // segments should be calculated for a 4000ms lap.
    // Let's verify that after advancing 200ms, no lap is generated (since it is regular lap, not
    // reaction time which is max 501ms)
    testDemo.advanceTime(200);
    scheduler.tick();
    assertEquals(
        "Should not complete lap yet (200ms elapsed vs 4000ms target)",
        0,
        testListener.laps.size());

    // Advance total 4100ms
    testDemo.advanceTime(3900);
    scheduler.tick();
    assertEquals("Should complete regular lap 1", 1, testListener.laps.size());
    assertEquals(4.1, testListener.laps.get(0), 0.001);
  }

  @Test
  public void testResetClearsSegmentOffsets() {
    MockRandom random = new MockRandom();
    // Regular lap target
    random.addNextInt(2000);
    // Reaction lap target
    random.addNextInt(100);

    TestableDemo testDemo = new TestableDemo(1, scheduler, random, false, true);
    MockProtocolListener testListener = new MockProtocolListener();
    testDemo.setListener(testListener);

    // Simulate first lap finished
    testDemo.laneStates[0].isFirstLap = false;
    testDemo.laneStates[0].setNextTarget();

    // Verify offsets are set
    assertTrue("Segment offsets should be positive", testDemo.laneStates[0].segmentOffsets[0] > 0);

    // Reset the demo (simulates heat restart)
    testDemo.laneStates[0].reset();

    // Verify segmentOffsets are cleared
    for (long offset : testDemo.laneStates[0].segmentOffsets) {
      assertEquals("Segment offset should be cleared to 0 on reset", 0, offset);
    }
  }

  @Test
  public void testStatusSchedulerCleanup() throws Exception {
    Demo realDemo = new Demo(2, false);
    final java.util.concurrent.atomic.AtomicInteger statusUpdates =
        new java.util.concurrent.atomic.AtomicInteger(0);

    com.antigravity.protocols.ProtocolListener mockListener =
        new com.antigravity.protocols.ProtocolListener() {
          @Override
          public void onLap(int lane, double lapTime, int interfaceId, int interfaceIndex) {}

          @Override
          public void onSegment(
              int lane, double segmentTime, int interfaceId, int interfaceIndex) {}

          @Override
          public void onCallbutton(int lane, int interfaceIndex) {}

          @Override
          public void onCarData(com.antigravity.protocols.CarData carData) {}

          @Override
          public void onInterfaceStatus(
              com.antigravity.proto.InterfaceStatus status, int interfaceIndex) {
            if (status == com.antigravity.proto.InterfaceStatus.CONNECTED) {
              statusUpdates.incrementAndGet();
            }
          }

          @Override
          public void onInterfaceEvent(com.antigravity.proto.InterfaceEvent event) {}
        };

    realDemo.setListener(mockListener);
    realDemo.open();

    long start = System.currentTimeMillis();
    while (statusUpdates.get() == 0 && (System.currentTimeMillis() - start) < 2000) {
      Thread.sleep(100);
    }

    assertTrue("Should have received at least one CONNECTED status", statusUpdates.get() > 0);

    realDemo.close();
    Thread.sleep(1000);
    statusUpdates.set(0);
    Thread.sleep(1000);

    assertEquals("Should receive 0 updates after close", 0, statusUpdates.get());
  }

  @Test
  public void testManualModeSuppressesRandomEventsAndResumesWhenDisabled() {
    demo.setManualMode(true);
    assertTrue(demo.isManualMode());
    demo.startTimer();

    demo.advanceTime(20000);
    scheduler.tick();

    assertEquals("Manual mode must not generate random laps", 0, listener.laps.size());
    assertEquals("Manual mode must not generate random segments", 0, listener.segments.size());
    assertEquals("Manual mode must not generate random carData", 0, listener.carData.size());

    // Disabling manual mode while timer is running resumes random generation
    demo.setManualMode(false);
    assertFalse(demo.isManualMode());
    demo.advanceTime(6000);
    scheduler.tick();

    assertTrue(
        "Auto lap generation should resume when manual mode is disabled", listener.laps.size() > 0);
  }

  @Test
  public void testSimulateLapInManualMode() {
    demo.setManualMode(true);
    demo.startTimer();

    demo.advanceTime(3250);
    demo.simulateLap(0);

    assertEquals(1, listener.laps.size());
    assertEquals(3.25, listener.laps.get(0), 0.001);

    demo.advanceTime(1750);
    demo.simulateLap(0);
    assertEquals(2, listener.laps.size());
    assertEquals(1.75, listener.laps.get(1), 0.001);

    // Invalid lane indices are safely ignored
    demo.simulateLap(-1);
    demo.simulateLap(5);
    assertEquals(2, listener.laps.size());
  }

  @Test
  public void testSimulateLapAfterStopTimerUsesPauseElapsedTime() {
    demo.setManualMode(true);
    demo.startTimer();
    demo.advanceTime(1000);
    demo.stopTimer();

    demo.advanceTime(500);
    demo.simulateLap(1);
    assertEquals(1, listener.laps.size());
    assertEquals(0.5, listener.laps.get(0), 0.001);
  }

  @Test
  public void testSimulateRefuelingBeginAndEnd() {
    demo.setManualMode(true);
    demo.simulateRefueling(0, true);
    demo.simulateRefueling(0, false);

    assertEquals(2, listener.carData.size());
    assertEquals(CarLocation.PitRow, listener.carData.get(0).getLocation());
    assertTrue(listener.carData.get(0).getCanRefuel());
    assertEquals(CarLocation.Main, listener.carData.get(1).getLocation());
    assertFalse(listener.carData.get(1).getCanRefuel());

    // Invalid lane indices are safely ignored
    demo.simulateRefueling(-1, true);
    demo.simulateRefueling(5, false);
    assertEquals(2, listener.carData.size());
  }

  @Test
  public void testSimulateLapInAutoDemoDuringReactionLapAdvancesToRegularLap() {
    DemoConfig customConfig =
        DemoConfig.newBuilder()
            .setMinLapTimeMs(4000)
            .setMaxLapTimeMs(4000)
            .setMinReactionTimeMs(500)
            .setMaxReactionTimeMs(500)
            .setNumSegments(2)
            .build();
    TestableDemo autoDemo = new TestableDemo(1, scheduler, new MockRandom(), false, customConfig);
    MockProtocolListener autoListener = new MockProtocolListener();
    autoDemo.setListener(autoListener);
    autoDemo.startTimer();

    // Trigger manual lap before reaction lap completes (at 150ms vs 500ms target)
    autoDemo.advanceTime(150);
    autoDemo.simulateLap(0);
    assertEquals(1, autoListener.laps.size());
    assertEquals(0.15, autoListener.laps.get(0), 0.001);
    assertEquals(0, autoListener.segments.size());
    autoListener.laps.clear();

    // Next target must now be regular lap (4000ms), NOT stale 500ms reaction target
    assertEquals(4000, autoDemo.laneStates[0].targetLapDuration);
    autoDemo.advanceTime(1000);
    scheduler.tick();
    assertEquals("Must not fire a premature min-lap-time lap", 0, autoListener.laps.size());

    autoDemo.advanceTime(3000);
    scheduler.tick();
    assertEquals(1, autoListener.laps.size());
    assertEquals(4.0, autoListener.laps.get(0), 0.001);
  }

  @Test
  public void testSimulateLapInAutoDemoMidLapEmitsClosingSegmentAndResetsTarget() {
    DemoConfig customConfig =
        DemoConfig.newBuilder()
            .setMinLapTimeMs(4000)
            .setMaxLapTimeMs(4000)
            .setMinReactionTimeMs(200)
            .setMaxReactionTimeMs(200)
            .setNumSegments(2)
            .build();
    TestableDemo autoDemo = new TestableDemo(1, scheduler, new MockRandom(), false, customConfig);
    MockProtocolListener autoListener = new MockProtocolListener();
    autoDemo.setListener(autoListener);
    autoDemo.startTimer();

    // Complete reaction lap
    autoDemo.advanceTime(250);
    scheduler.tick();
    assertEquals(1, autoListener.laps.size());
    autoListener.laps.clear();

    // Advance past segment 0 (0.35 * 4000 = 1400ms)
    autoDemo.advanceTime(1500);
    scheduler.tick();
    assertEquals(1, autoListener.segments.size());
    assertEquals(1.4, autoListener.segments.get(0).time, 0.001);

    // Manually trigger lap at 2200ms (before 4000ms auto target)
    autoDemo.advanceTime(700);
    autoDemo.simulateLap(0);
    assertEquals(1, autoListener.laps.size());
    assertEquals(2.2, autoListener.laps.get(0), 0.001);
    assertEquals("Closing segment should be emitted", 2, autoListener.segments.size());
    assertEquals(0.8, autoListener.segments.get(1).time, 0.001);
    autoListener.laps.clear();
    autoListener.segments.clear();

    // Next lap uses fresh 4000ms target starting from manual lap time
    autoDemo.advanceTime(2000);
    scheduler.tick();
    assertEquals(0, autoListener.laps.size());
    assertEquals(1, autoListener.segments.size());

    autoDemo.advanceTime(2000);
    scheduler.tick();
    assertEquals(1, autoListener.laps.size());
    assertEquals(4.0, autoListener.laps.get(0), 0.001);
  }

  @Test
  public void testSimulateLapInAutoDemoExitsOpenAutoPitStop() {
    MockRandom random = new MockRandom();
    random.addNextInt(100); // reaction
    random.addNextInt(0); // lapsUntilNextPit = 3 (pit after 0 more? wait: 3 regular laps)
    // Wait: setNextTarget on reaction sets lapsUntilNextPit = 3, then 3 laps needed
    random.addNextInt(1000); // lap 1
    random.addNextInt(1000); // lap 2
    random.addNextInt(1000); // lap 3
    random.addNextInt(1000); // pit lap regular duration (4000)
    random.addNextInt(1000); // pit duration (6000)
    random.addNextInt(100); // pitEntryOffset (600)
    random.addNextInt(1); // next lapsUntilNextPit
    random.addNextInt(1000); // lap after manual finish

    TestableDemo fuelDemo = new TestableDemo(1, scheduler, random, true);
    MockProtocolListener fuelListener = new MockProtocolListener();
    fuelDemo.setListener(fuelListener);
    fuelDemo.startTimer();

    // Reaction + 3 regular laps
    fuelDemo.advanceTime(150);
    scheduler.tick();
    for (int i = 0; i < 3; i++) {
      fuelDemo.advanceTime(4100);
      scheduler.tick();
    }
    fuelListener.laps.clear();
    fuelListener.carData.clear();

    // Auto pit entry at 600ms
    fuelDemo.advanceTime(700);
    scheduler.tick();
    assertEquals(1, fuelListener.carData.size());
    assertEquals(CarLocation.PitRow, fuelListener.carData.get(0).getLocation());

    // Manually trigger lap while auto pit stop is open
    fuelDemo.advanceTime(1000);
    fuelDemo.simulateLap(0);

    assertEquals("Should emit pit exit CarData before lap", 2, fuelListener.carData.size());
    assertEquals(CarLocation.Main, fuelListener.carData.get(1).getLocation());
    assertFalse(fuelListener.carData.get(1).getCanRefuel());
    assertEquals(1, fuelListener.laps.size());
    assertEquals(1.7, fuelListener.laps.get(0), 0.001);
  }

  @Test
  public void testManualRefuelPausesAndResumesSingleLaneInAutoDemo() {
    DemoConfig customConfig =
        DemoConfig.newBuilder()
            .setMinLapTimeMs(4000)
            .setMaxLapTimeMs(4000)
            .setMinReactionTimeMs(200)
            .setMaxReactionTimeMs(200)
            .setNumSegments(2)
            .setMinLapsBetweenPits(10)
            .setMaxLapsBetweenPits(10)
            .build();
    TestableDemo fuelDemo = new TestableDemo(2, scheduler, new MockRandom(), true, customConfig);
    MockProtocolListener fuelListener = new MockProtocolListener();
    fuelDemo.setListener(fuelListener);
    fuelDemo.startTimer();

    // Reaction lap on both lanes
    fuelDemo.advanceTime(250);
    scheduler.tick();
    assertEquals(2, fuelListener.laps.size());
    fuelListener.laps.clear();
    fuelListener.carData.clear();

    // Advance 1000ms into lap 1, then manually enter pits on lane 0
    fuelDemo.advanceTime(1000);
    fuelDemo.simulateRefueling(0, true);
    assertEquals(1, fuelListener.carData.size());
    assertEquals(CarLocation.PitRow, fuelListener.carData.get(0).getLocation());
    assertTrue(fuelListener.carData.get(0).getCanRefuel());

    // Advance 6000ms: lane 1 completes a lap, lane 0 stays in pits without completing a lap
    fuelDemo.advanceTime(6000);
    scheduler.tick();
    assertEquals(
        "Only lane 1 should complete a lap while lane 0 is in manual pits",
        1,
        fuelListener.laps.size());
    fuelListener.laps.clear();

    // Exit pits on lane 0 after 6000ms in pits
    fuelDemo.simulateRefueling(0, false);
    assertEquals(2, fuelListener.carData.size());
    assertEquals(CarLocation.Main, fuelListener.carData.get(1).getLocation());
    assertFalse(fuelListener.carData.get(1).getCanRefuel());

    // Immediately ticking must NOT fire an instant lap on lane 0
    scheduler.tick();
    assertEquals("Should not instantaneously fire lap on pit exit", 0, fuelListener.laps.size());

    // Remaining lap duration was 4000 - 1000 = 3000ms (+ 6000ms pit = 10000ms total)
    fuelDemo.advanceTime(3100);
    scheduler.tick();
    assertEquals(1, fuelListener.laps.size());
    assertEquals(10.1, fuelListener.laps.get(0), 0.001);
  }

  @Test
  public void testManualExitPitEndsActiveAutoPitStopCleanly() {
    MockRandom random = new MockRandom();
    random.addNextInt(100); // reaction
    random.addNextInt(0); // lapsUntilNextPit = 3
    random.addNextInt(1000); // lap 1
    random.addNextInt(1000); // lap 2
    random.addNextInt(1000); // lap 3
    random.addNextInt(1000); // pit lap regular duration (4000)
    random.addNextInt(4000); // pit duration (9000)
    random.addNextInt(100); // pitEntryOffset (600), pitExitOffset = 9600, target = 13000
    random.addNextInt(1); // next lapsUntilNextPit

    TestableDemo fuelDemo = new TestableDemo(1, scheduler, random, true);
    MockProtocolListener fuelListener = new MockProtocolListener();
    fuelDemo.setListener(fuelListener);
    fuelDemo.startTimer();

    fuelDemo.advanceTime(150);
    scheduler.tick();
    for (int i = 0; i < 3; i++) {
      fuelDemo.advanceTime(4100);
      scheduler.tick();
    }
    fuelListener.laps.clear();
    fuelListener.carData.clear();

    // Auto pit entry at 600ms
    fuelDemo.advanceTime(700);
    scheduler.tick();
    assertEquals(1, fuelListener.carData.size());
    assertEquals(CarLocation.PitRow, fuelListener.carData.get(0).getLocation());

    // User exits pit manually at 2000ms (instead of waiting until 9600ms)
    fuelDemo.advanceTime(1300);
    fuelDemo.simulateRefueling(0, false);
    assertEquals(2, fuelListener.carData.size());
    assertEquals(CarLocation.Main, fuelListener.carData.get(1).getLocation());
    assertFalse(fuelListener.carData.get(1).getCanRefuel());

    // Lap should finish around 2000 + (13000 - 9600) = 5400ms (no duplicate pit exit)
    fuelDemo.advanceTime(3500);
    scheduler.tick();
    assertEquals(1, fuelListener.laps.size());
    assertEquals(2, fuelListener.carData.size());
    assertEquals(5.5, fuelListener.laps.get(0), 0.001);
  }

  @Test
  public void testCallbacksDoNotHoldDemoLock() {
    DemoConfig customConfig =
        DemoConfig.newBuilder()
            .setMinLapTimeMs(1000)
            .setMaxLapTimeMs(1000)
            .setMinReactionTimeMs(100)
            .setMaxReactionTimeMs(100)
            .setNumSegments(2)
            .setMinLapsBetweenPits(0)
            .setMaxLapsBetweenPits(0)
            .setMinRefuelTimeMs(500)
            .setMaxRefuelTimeMs(500)
            .setMinPitEntryOffsetMs(200)
            .setMaxPitEntryOffsetMs(200)
            .build();
    TestableDemo lockCheckDemo =
        new TestableDemo(1, scheduler, new MockRandom(), true, customConfig);
    AtomicBoolean heldLockInLap = new AtomicBoolean(false);
    AtomicBoolean heldLockInSegment = new AtomicBoolean(false);
    AtomicBoolean heldLockInCarData = new AtomicBoolean(false);
    AtomicInteger lapCount = new AtomicInteger(0);
    AtomicInteger segmentCount = new AtomicInteger(0);
    AtomicInteger carDataCount = new AtomicInteger(0);

    lockCheckDemo.setListener(
        new MockProtocolListener() {
          @Override
          public void onLap(int lane, double lapTime, int interfaceId, int interfaceIndex) {
            if (Thread.holdsLock(lockCheckDemo)) {
              heldLockInLap.set(true);
            }
            lapCount.incrementAndGet();
          }

          @Override
          public void onSegment(int lane, double time, int interfaceId, int interfaceIndex) {
            if (Thread.holdsLock(lockCheckDemo)) {
              heldLockInSegment.set(true);
            }
            segmentCount.incrementAndGet();
          }

          @Override
          public void onCarData(CarData carData) {
            if (Thread.holdsLock(lockCheckDemo)) {
              heldLockInCarData.set(true);
            }
            carDataCount.incrementAndGet();
          }
        });

    lockCheckDemo.startTimer();
    lockCheckDemo.advanceTime(150);
    scheduler.tick();
    lockCheckDemo.advanceTime(1600);
    scheduler.tick();
    lockCheckDemo.simulateRefueling(0, true);
    lockCheckDemo.simulateRefueling(0, false);
    lockCheckDemo.advanceTime(1200);
    lockCheckDemo.simulateLap(0);

    assertTrue(lapCount.get() >= 2);
    assertTrue(segmentCount.get() >= 2);
    assertTrue(carDataCount.get() >= 4);
    assertFalse("onLap must not hold Demo lock", heldLockInLap.get());
    assertFalse("onSegment must not hold Demo lock", heldLockInSegment.get());
    assertFalse("onCarData must not hold Demo lock", heldLockInCarData.get());
  }

  @Test
  public void testLapGeneratorIgnoresTickAfterStopTimer() {
    demo.startTimer();
    demo.stopTimer();
    demo.advanceTime(500);
    scheduler.tick();
    assertEquals(0, listener.laps.size());
  }

  @Test
  public void testNoDeadlockBetweenDemoLapCallbacksAndStopTimer() throws Exception {
    DemoConfig fastConfig =
        DemoConfig.newBuilder()
            .setMinLapTimeMs(10)
            .setMaxLapTimeMs(15)
            .setMinReactionTimeMs(5)
            .setMaxReactionTimeMs(10)
            .setNumSegments(2)
            .build();
    Demo concurrentDemo = new Demo(4, false, fastConfig);
    Object externalRaceLock = new Object();
    AtomicBoolean running = new AtomicBoolean(true);
    CountDownLatch startedLatch = new CountDownLatch(1);

    concurrentDemo.setListener(
        new ProtocolListener() {
          @Override
          public void onLap(int lane, double lapTime, int interfaceId, int interfaceIndex) {
            synchronized (externalRaceLock) {
              startedLatch.countDown();
            }
          }

          @Override
          public void onSegment(int lane, double time, int interfaceId, int interfaceIndex) {
            synchronized (externalRaceLock) {
              // Acquire Race-like lock inside callback
            }
          }

          @Override
          public void onCarData(CarData carData) {
            synchronized (externalRaceLock) {
              // Acquire Race-like lock inside callback
            }
          }

          @Override
          public void onCallbutton(int lane, int interfaceIndex) {}

          @Override
          public void onInterfaceStatus(InterfaceStatus status, int interfaceIndex) {}

          @Override
          public void onInterfaceEvent(InterfaceEvent event) {}

          @Override
          public void onLapSensor(int lane, boolean active, int interfaceIndex) {}

          @Override
          public void onStartTimer(int interfaceIndex) {}

          @Override
          public void onPauseTimer(int interfaceIndex) {}

          @Override
          public void onEndHeat(int interfaceIndex) {}

          @Override
          public void onAbort(int interfaceIndex) {}
        });

    Thread controllerThread =
        new Thread(
            () -> {
              for (int i = 0; i < 40 && running.get(); i++) {
                synchronized (externalRaceLock) {
                  concurrentDemo.startTimer();
                }
                try {
                  Thread.sleep(5);
                } catch (InterruptedException e) {
                  Thread.currentThread().interrupt();
                  break;
                }
                synchronized (externalRaceLock) {
                  concurrentDemo.stopTimer();
                }
              }
            },
            "TestRaceController");

    try {
      controllerThread.start();
      assertTrue("Expected Demo laps to run concurrently", startedLatch.await(3, TimeUnit.SECONDS));
      controllerThread.join(5000);
      assertFalse("Controller thread deadlocked", controllerThread.isAlive());
    } finally {
      running.set(false);
      concurrentDemo.close();
    }
  }
}
