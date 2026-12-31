package com.antigravity.models;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Arrays;
import java.util.Collections;
import org.junit.Test;

public class CustomRotationSetTest {

  @Test
  public void testBuilderAndCopyConstructor() {
    CustomHeat heat = new CustomHeat(Arrays.asList(1, 2, 3, 4), 0, true, 1);
    CustomRotation rotation = new CustomRotation(4, Collections.singletonList(heat), "Main");
    CustomRotationSet original =
        new CustomRotationSet.Builder()
            .withName("Club 4-Lane")
            .withNumLanes(4)
            .withCustomRotations(Collections.singletonList(rotation))
            .withEntityId("rot-1")
            .build();

    CustomRotationSet copied = CustomRotationSet.Builder.from(original).withName("Copy").build();
    assertEquals("Copy", copied.getName());
    assertEquals(4, copied.getNumLanes());
    assertEquals("rot-1", copied.getEntityId());
    assertEquals(1, copied.getCustomRotations().size());
    assertEquals(4, copied.getCustomRotations().get(0).getNumDrivers());
    assertEquals("Main", copied.getCustomRotations().get(0).getDescription());
  }

  @Test
  public void testJsonRoundTrip() throws Exception {
    ObjectMapper mapper = new ObjectMapper();
    CustomHeat heat = new CustomHeat(Arrays.asList(1, 2, 3, 4), 0, true, 1);
    CustomRotation rotation = new CustomRotation(4, Collections.singletonList(heat), "Club");
    CustomRotationSet original =
        new CustomRotationSet.Builder()
            .withName("Speedway Set")
            .withNumLanes(4)
            .withCustomRotations(Collections.singletonList(rotation))
            .withEntityId("entity-123")
            .build();

    String json = mapper.writeValueAsString(original);
    CustomRotationSet deserialized = mapper.readValue(json, CustomRotationSet.class);

    assertNotNull(deserialized);
    assertEquals("Speedway Set", deserialized.getName());
    assertEquals(4, deserialized.getNumLanes());
    assertEquals("entity-123", deserialized.getEntityId());
    assertEquals(1, deserialized.getCustomRotations().size());
    assertEquals(1, deserialized.getCustomRotations().get(0).getHeats().size());
    assertEquals(
        Arrays.asList(1, 2, 3, 4),
        deserialized.getCustomRotations().get(0).getHeats().get(0).getDriverIndices());
  }
}
