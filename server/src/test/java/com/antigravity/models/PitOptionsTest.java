package com.antigravity.models;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotEquals;
import static org.junit.Assert.assertTrue;

import com.antigravity.converters.RaceConverter;
import com.antigravity.models.PitOptions.PitPenaltyType;
import com.antigravity.models.PitOptions.PitScope;
import com.antigravity.models.PitOptions.PitWindowBasis;
import com.antigravity.service.RaceCompatibilityEvaluator;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import org.junit.Test;

public class PitOptionsTest {

  private final ObjectMapper mapper = new ObjectMapper();

  @Test
  public void testDefaultsPreserveExistingRefuelBehavior() {
    PitOptions opts = new PitOptions();
    assertEquals(PitScope.PER_HEAT, opts.getScope());
    assertFalse(opts.isPitWindowEnabled());
    assertEquals(PitWindowBasis.ELAPSED_TIME, opts.getWindowBasis());
    assertTrue(opts.getWindows().isEmpty());
    assertFalse(opts.isEnforceWindowOnRefuel());
    assertTrue(opts.isAllowActiveStopToFinish());
    assertFalse(opts.isStopRefuelOnRaceTimerZero());
    assertEquals(0.0, opts.getWindowAdvanceWarningSeconds(), 0.001);
    assertEquals(5.0, opts.getNotificationDurationSeconds(), 0.001);
    assertEquals(0, opts.getMinLapsBeforeRefuel());
    assertEquals(0.0, opts.getMinElapsedTimeBeforeRefuel(), 0.001);
    assertEquals(0.0, opts.getRecoveryFuelPct(), 0.001);
    assertFalse(opts.isCpsEnabled());
    assertEquals(1, opts.getRequiredStops());
    assertFalse(opts.isCpsPerWindow());
    assertEquals(0.0, opts.getCpsMinStationarySeconds(), 0.001);
    assertEquals(0.0, opts.getCpsMinFuelAdded(), 0.001);
    assertFalse(opts.isCpsMinFuelAddedIsPct());
    assertTrue(opts.isCpsRequireWindow());
    assertEquals(PitPenaltyType.WARNING, opts.getCpsPenaltyType());
    assertEquals(0.0, opts.getCpsPenaltyValue(), 0.001);
    assertEquals(PitPenaltyType.NONE, opts.getOutsideWindowPenaltyType());
    assertEquals(0.0, opts.getOutsideWindowPenaltyValue(), 0.001);
    assertEquals(0, opts.getEffectiveRequiredStops());
  }

  @Test
  public void testJsonRoundTripAndEffectiveRequiredStops() throws Exception {
    PitOptions opts =
        new PitOptions.Builder()
            .withScope(PitScope.ENTIRE_RACE)
            .withPitWindowEnabled(true)
            .withWindowBasis(PitWindowBasis.REMAINING_TIME)
            .withWindows(Arrays.asList(new PitWindow(90.0, 60.0), new PitWindow(40.0, 20.0)))
            .withEnforceWindowOnRefuel(true)
            .withAllowActiveStopToFinish(false)
            .withStopRefuelOnRaceTimerZero(true)
            .withWindowAdvanceWarningSeconds(10.0)
            .withNotificationDurationSeconds(6.0)
            .withMinLapsBeforeRefuel(2)
            .withMinElapsedTimeBeforeRefuel(15.0)
            .withRecoveryFuelPct(12.5)
            .withCpsEnabled(true)
            .withRequiredStops(2)
            .withCpsPerWindow(true)
            .withCpsMinStationarySeconds(3.0)
            .withCpsMinFuelAdded(25.0)
            .withCpsMinFuelAddedIsPct(true)
            .withCpsRequireWindow(true)
            .withCpsPenaltyType(PitPenaltyType.TIME)
            .withCpsPenaltyValue(15.0)
            .withOutsideWindowPenaltyType(PitPenaltyType.LAP)
            .withOutsideWindowPenaltyValue(1.5)
            .build();

    assertEquals(4, opts.getEffectiveRequiredStops());
    String json = mapper.writeValueAsString(opts);
    PitOptions back = mapper.readValue(json, PitOptions.class);
    assertEquals(opts, back);
    assertEquals(opts.hashCode(), back.hashCode());
    assertEquals(2, back.getWindows().size());
    assertEquals(90.0, back.getWindows().get(0).getOpenValue(), 0.001);
    assertEquals(60.0, back.getWindows().get(0).getCloseValue(), 0.001);
  }

  @Test
  public void testRaceBuilderConverterAndCompatibility() {
    PitOptions opts =
        new PitOptions.Builder()
            .withPitWindowEnabled(true)
            .withWindows(Collections.singletonList(new PitWindow(30.0, 90.0)))
            .withCpsEnabled(true)
            .withRequiredStops(1)
            .withCpsPenaltyType(PitPenaltyType.LAP)
            .withCpsPenaltyValue(2.0)
            .build();

    Race race = new Race.Builder().withName("Enduro").withPitOptions(opts).build();
    assertEquals(opts, race.getPitOptions());
    assertEquals(opts, new Race.Builder().from(race).build().getPitOptions());

    Track track =
        new Track.Builder()
            .name("T1")
            .lanes(Collections.singletonList(new Lane("red", "black", 100)))
            .entityId("t1")
            .build();
    com.antigravity.proto.RaceModel proto = // fqn-collision
        RaceConverter.toProto(race, track, new HashSet<>());
    assertTrue(proto.hasPitOptions());
    assertTrue(proto.getPitOptions().getPitWindowEnabled());
    assertEquals(1, proto.getPitOptions().getWindowsCount());
    assertEquals(30.0, proto.getPitOptions().getWindows(0).getOpenValue(), 0.001);
    assertEquals(90.0, proto.getPitOptions().getWindows(0).getCloseValue(), 0.001);
    assertEquals(
        com.antigravity.proto.PitPenaltyType.PIT_PENALTY_LAP, // fqn-collision
        proto.getPitOptions().getCpsPenaltyType());

    assertNotEquals(opts, new PitOptions());
    assertTrue(RaceCompatibilityEvaluator.KNOWN_RACE_FIELDS.contains("pit_options"));
    assertTrue(RaceCompatibilityEvaluator.KNOWN_RACE_FIELDS.contains("pitOptions"));
  }
}
