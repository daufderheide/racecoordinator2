package com.antigravity.models;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertSame;
import static org.junit.Assert.assertTrue;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.Test;

public class DriverStationThemeTest {
  private static final String OLD_BOX =
      "{\"widgetType\":\"lane-column\",\"customSettings\":{\"columnKey\":\"%s\","
          + "\"borderColor\":\"rgba(0,0,0,0.1)\",\"backgroundColor\":\"rgba(255,255,255,0.1)\","
          + "\"useLaneColors\":true}}";
  private static final String OLD_GAUGE =
      "{\"widgetType\":\"progress-gauge\",\"customSettings\":{\"gaugeType\":\"%s\","
          + "\"borderColor\":\"#ffffff\",\"fillColor\":\"#d3d3d3\"}}";

  private static JsonNode settings(String json, int index) throws Exception {
    return new ObjectMapper().readTree(json).get("widgets").get(index).get("customSettings");
  }

  @Test
  public void restylesOldBoxesWithLaneColours() throws Exception {
    String json =
        "{\"widgets\":["
            + String.format(OLD_BOX, "driver.nickname")
            + ","
            + String.format(OLD_BOX, "lapCount")
            + "]}";
    String result = DriverStationTheme.apply(json);

    JsonNode name = settings(result, 0);
    assertTrue(name.get("useLaneColors").asBoolean());
    assertEquals(DriverStationTheme.NAME_PANEL, name.get("backgroundColor").asText());
    assertEquals(DriverStationTheme.ACCENT, name.get("borderColor").asText());

    JsonNode lap = settings(result, 1);
    assertTrue(lap.get("useLaneColors").asBoolean());
    assertEquals(DriverStationTheme.PANEL, lap.get("backgroundColor").asText());
    assertEquals(DriverStationTheme.HEADING, lap.get("headerTextColor").asText());
    assertSame(result, DriverStationTheme.apply(result));
  }

  @Test
  public void enablesLaneColoursOnPreviousBlueThemeBoxes() throws Exception {
    String json =
        "{\"widgets\":["
            + "{\"widgetType\":\"lane-column\",\"customSettings\":{"
            + "\"columnKey\":\"driver.nickname\",\"useLaneColors\":false,"
            + "\"borderColor\":\""
            + DriverStationTheme.ACCENT
            + "\",\"backgroundColor\":\""
            + DriverStationTheme.NAME_PANEL
            + "\",\"headerBackgroundColor\":\""
            + DriverStationTheme.NAME_PANEL
            + "\",\"headerTextColor\":\""
            + DriverStationTheme.HEADING
            + "\"}},"
            + "{\"widgetType\":\"lane-column\",\"customSettings\":{"
            + "\"columnKey\":\"lapCount\",\"useLaneColors\":false,"
            + "\"borderColor\":\""
            + DriverStationTheme.PANEL_BORDER
            + "\",\"backgroundColor\":\""
            + DriverStationTheme.PANEL
            + "\",\"headerBackgroundColor\":\""
            + DriverStationTheme.PANEL
            + "\",\"headerTextColor\":\""
            + DriverStationTheme.HEADING
            + "\"}}"
            + "]}";
    String result = DriverStationTheme.apply(json);

    assertTrue(settings(result, 0).get("useLaneColors").asBoolean());
    assertEquals(
        DriverStationTheme.NAME_PANEL, settings(result, 0).get("backgroundColor").asText());
    assertTrue(settings(result, 1).get("useLaneColors").asBoolean());
    assertEquals(DriverStationTheme.PANEL, settings(result, 1).get("backgroundColor").asText());
    assertSame(result, DriverStationTheme.apply(result));
  }

  @Test
  public void restylesOldGauges() throws Exception {
    String json =
        "{\"widgets\":["
            + String.format(OLD_GAUGE, "heat-progress")
            + ","
            + String.format(OLD_GAUGE, "fuel")
            + "]}";
    String result = DriverStationTheme.apply(json);
    assertEquals(DriverStationTheme.ACCENT, settings(result, 0).get("fillColor").asText());
    assertEquals(DriverStationTheme.FUEL, settings(result, 1).get("fillColor").asText());
    assertEquals(DriverStationTheme.PANEL_BORDER, settings(result, 1).get("borderColor").asText());
  }

  @Test
  public void keepsColoursSomeoneChose() {
    String json =
        "{\"widgets\":[{\"widgetType\":\"lane-column\",\"customSettings\":{"
            + "\"borderColor\":\"#ff0000\",\"backgroundColor\":\"#00ff00\",\"useLaneColors\":true}}]}";
    assertSame(json, DriverStationTheme.apply(json));

    String customUnchecked =
        "{\"widgets\":[{\"widgetType\":\"lane-column\",\"customSettings\":{"
            + "\"borderColor\":\"#ff0000\",\"backgroundColor\":\"#00ff00\",\"useLaneColors\":false}}]}";
    assertSame(customUnchecked, DriverStationTheme.apply(customUnchecked));
  }

  @Test
  public void leavesEmptyOrBrokenLayoutsAlone() {
    assertNull(DriverStationTheme.apply(null));
    assertEquals("", DriverStationTheme.apply(""));
    assertEquals("not json", DriverStationTheme.apply("not json"));
    assertEquals("{\"x\":1}", DriverStationTheme.apply("{\"x\":1}"));
  }
}
