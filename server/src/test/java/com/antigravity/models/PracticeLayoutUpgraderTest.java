package com.antigravity.models;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.Test;

public class PracticeLayoutUpgraderTest {

  private static final ObjectMapper MAPPER = new ObjectMapper();

  @Test
  public void testNullEmptyInvalidAndNonDefaultDimensionsReturnUnchanged() {
    assertNull(PracticeLayoutUpgrader.ensurePracticeLayoutUpdated(null, null));
    assertEquals("", PracticeLayoutUpgrader.ensurePracticeLayoutUpdated("", null));
    assertEquals("not json", PracticeLayoutUpgrader.ensurePracticeLayoutUpdated("not json", null));
    assertEquals("[]", PracticeLayoutUpgrader.ensurePracticeLayoutUpdated("[]", null));

    String customDims = "{\"baseWidth\":1280,\"baseHeight\":720,\"widgets\":[]}";
    assertEquals(customDims, PracticeLayoutUpgrader.ensurePracticeLayoutUpdated(customDims, null));
  }

  @Test
  public void testCurrentFactoryPracticeLayoutIsNotDowngradedOrRewritten() {
    String currentFactory = CustomUI.createPractice().getLayoutJson();
    assertFalse(PracticeLayoutUpgrader.isUncustomizedFactoryPracticeLayout(currentFactory, null));
    assertEquals(
        currentFactory, PracticeLayoutUpgrader.ensurePracticeLayoutUpdated(currentFactory, null));
  }

  @Test
  public void testUpgradesUncustomizedGridAndEvolutionVariants() throws Exception {
    String currentFactory = CustomUI.createPractice().getLayoutJson();
    String oldGrid = CustomUI.loadResourceLayout("/defaults/legacy_grid_practice_ui_layout.json");

    assertTrue(PracticeLayoutUpgrader.isUncustomizedFactoryPracticeLayout(oldGrid, null));
    assertEquals(currentFactory, PracticeLayoutUpgrader.ensurePracticeLayoutUpdated(oldGrid, null));

    // Pre-top-row coordinates, old timer font 100, minFontSize/maxFontSize, missing expand flag
    ObjectNode root = (ObjectNode) MAPPER.readTree(oldGrid);
    ArrayNode widgets = (ArrayNode) root.get("widgets");
    for (JsonNode wNode : widgets) {
      ObjectNode w = (ObjectNode) wNode;
      String id = w.path("id").asText();
      if ("widget-menu-bar".equals(id)) {
        w.put("height", 55);
      } else if ("widget-timer".equals(id)) {
        w.put("y", 49);
        w.put("height", 112);
        ((ObjectNode) w.get("customSettings")).put("timeFontSize", 100);
      } else if ("widget-qr".equals(id)) {
        w.put("y", 50);
        w.put("height", 111);
      } else if ("lane-column".equals(w.path("widgetType").asText())) {
        ObjectNode cs = (ObjectNode) w.get("customSettings");
        cs.remove("expandToMatchLaneCount");
        cs.put("minFontSize", 0);
        cs.put("maxFontSize", 60);
        if ("lastLapTime".equals(cs.path("columnKey").asText())) {
          cs.remove("insets");
        }
      }
    }
    String evolvedVariant = MAPPER.writeValueAsString(root);
    assertEquals(
        currentFactory, PracticeLayoutUpgrader.ensurePracticeLayoutUpdated(evolvedVariant, null));
  }

  @Test
  public void testUpgradesUncustomizedLegacyLaneViewWithAndWithoutCountdown() throws Exception {
    String currentFactory = CustomUI.createPractice().getLayoutJson();
    String legacyLaneView = CustomUI.loadResourceLayout("/defaults/legacy_practice_ui_layout.json");

    assertEquals(
        currentFactory, PracticeLayoutUpgrader.ensurePracticeLayoutUpdated(legacyLaneView, null));
    assertEquals(
        currentFactory, PracticeLayoutUpgrader.ensurePracticeLayoutUpdated(legacyLaneView, "[]"));
    assertEquals(
        currentFactory,
        PracticeLayoutUpgrader.ensurePracticeLayoutUpdated(
            legacyLaneView,
            "[\"laneNumber\",\"lastLapTime\",\"bestLapTime\",\"lastLaps\",\"lapCount\"]"));

    // Legacy lane-view without countdown widget also upgrades
    ObjectNode noCountdownRoot = (ObjectNode) MAPPER.readTree(legacyLaneView);
    ArrayNode filtered = MAPPER.createArrayNode();
    for (JsonNode w : noCountdownRoot.get("widgets")) {
      if (!"widget-countdown".equals(w.path("id").asText())) {
        filtered.add(w);
      }
    }
    noCountdownRoot.set("widgets", filtered);
    String legacyNoCountdown = MAPPER.writeValueAsString(noCountdownRoot);
    assertEquals(
        currentFactory,
        PracticeLayoutUpgrader.ensurePracticeLayoutUpdated(legacyNoCountdown, "[]"));
  }

  @Test
  public void testPreservesUserCustomizedPracticeLayouts() throws Exception {
    String oldGrid = CustomUI.loadResourceLayout("/defaults/legacy_grid_practice_ui_layout.json");
    String legacyLaneView = CustomUI.loadResourceLayout("/defaults/legacy_practice_ui_layout.json");

    // 1. Preserved legacy heat view flag
    String preservedLegacy =
        legacyLaneView.replaceFirst("\\{", "{\"preserveLegacyHeatView\":true,");
    assertEquals(
        preservedLegacy, PracticeLayoutUpgrader.ensurePracticeLayoutUpdated(preservedLegacy, "[]"));

    // 2. Customized columns or invalid columns on legacy lane-view
    assertEquals(
        legacyLaneView,
        PracticeLayoutUpgrader.ensurePracticeLayoutUpdated(
            legacyLaneView, "[\"driver.nickname\",\"lapCount\"]"));
    assertEquals(
        legacyLaneView,
        PracticeLayoutUpgrader.ensurePracticeLayoutUpdated(legacyLaneView, "not-json"));

    // 3. Customized timer size or countdown glow setting or geometry
    String customizedTimer = oldGrid.replace("\"timeFontSize\":90", "\"timeFontSize\":72");
    assertEquals(
        customizedTimer, PracticeLayoutUpgrader.ensurePracticeLayoutUpdated(customizedTimer, null));

    String customizedCountdown =
        oldGrid.replace("\"glowGreenOverlap\":25", "\"glowGreenOverlap\":55");
    assertEquals(
        customizedCountdown,
        PracticeLayoutUpgrader.ensurePracticeLayoutUpdated(customizedCountdown, null));

    // 4. Customized inset or widget textColor/backgroundColor
    ObjectNode modifiedInset = (ObjectNode) MAPPER.readTree(oldGrid);
    for (JsonNode w : modifiedInset.get("widgets")) {
      if ("widget-1783269787601-migrated-2".equals(w.path("id").asText())) {
        ((ObjectNode) w.get("customSettings").get("insets")).put("bottom-center", "averageLapTime");
      }
    }
    String customInsetStr = MAPPER.writeValueAsString(modifiedInset);
    assertEquals(
        customInsetStr, PracticeLayoutUpgrader.ensurePracticeLayoutUpdated(customInsetStr, null));

    // 5. Duplicate widget id
    ObjectNode dupIdRoot = (ObjectNode) MAPPER.readTree(oldGrid);
    ((ObjectNode) dupIdRoot.get("widgets").get(1)).put("id", "widget-menu-bar");
    String dupIdStr = MAPPER.writeValueAsString(dupIdRoot);
    assertFalse(PracticeLayoutUpgrader.isUncustomizedFactoryPracticeLayout(dupIdStr, null));
  }

  @Test
  public void testUpgradesHardcodedLaneHeaderToCustomLabelKeyWhilePreservingUserText()
      throws Exception {
    String currentFactory = CustomUI.createPractice().getLayoutJson();
    ObjectNode root = (ObjectNode) MAPPER.readTree(currentFactory);
    for (JsonNode wNode : root.get("widgets")) {
      String id = wNode.path("id").asText("");
      if ("widget-1797998954683".equals(id) || id.startsWith("widget-1797998954683_grid_")) {
        ObjectNode cs = (ObjectNode) wNode.get("customSettings");
        cs.put("customLabel", "Lane");
        cs.remove("customLabelKey");
      }
    }
    String withHardcodedLane = MAPPER.writeValueAsString(root);
    String upgraded = PracticeLayoutUpgrader.ensurePracticeLayoutUpdated(withHardcodedLane, null);
    JsonNode upgradedRoot = MAPPER.readTree(upgraded);
    for (JsonNode wNode : upgradedRoot.get("widgets")) {
      String id = wNode.path("id").asText("");
      if ("widget-1797998954683".equals(id) || id.startsWith("widget-1797998954683_grid_")) {
        JsonNode cs = wNode.get("customSettings");
        assertEquals("", cs.path("customLabel").asText());
        assertEquals("RD_COL_LANE", cs.path("customLabelKey").asText());
      }
    }

    // If the user explicitly renamed "Lane" to "Pilot", keep their text untouched
    ObjectNode customRenamed = (ObjectNode) MAPPER.readTree(withHardcodedLane);
    for (JsonNode wNode : customRenamed.get("widgets")) {
      if ("widget-1797998954683_grid_header".equals(wNode.path("id").asText(""))) {
        ((ObjectNode) wNode.get("customSettings")).put("customLabel", "Pilot");
      }
    }
    String upgradedCustom =
        PracticeLayoutUpgrader.ensurePracticeLayoutUpdated(
            MAPPER.writeValueAsString(customRenamed), null);
    JsonNode customRoot = MAPPER.readTree(upgradedCustom);
    for (JsonNode wNode : customRoot.get("widgets")) {
      if ("widget-1797998954683_grid_header".equals(wNode.path("id").asText(""))) {
        assertEquals("Pilot", wNode.get("customSettings").path("customLabel").asText());
      }
    }
  }
}
