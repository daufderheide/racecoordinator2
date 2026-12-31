package com.antigravity.service;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

import com.antigravity.context.DatabaseContext;
import com.antigravity.models.CustomUI;
import com.antigravity.repository.SqliteRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.File;
import java.util.ArrayList;
import java.util.List;
import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

public class CustomUiViewMenuCleanerTest {
  private static final ObjectMapper MAPPER = new ObjectMapper();

  @Rule public TemporaryFolder tempFolder = new TemporaryFolder();

  private DatabaseContext context;
  private SqliteRepository<CustomUI> uiRepo;

  @Before
  public void setUp() throws Exception {
    String rootDir = tempFolder.newFolder("db_root").getAbsolutePath() + File.separator;
    context = new DatabaseContext("test_db", null, rootDir);
    uiRepo = new SqliteRepository<>(context, "custom_uis", CustomUI.class);
  }

  private static CustomUI layoutWithMenu(String id, String name, String menuItemsJson) {
    String cs = menuItemsJson == null ? "{}" : "{\"windowsMenuItems\":" + menuItemsJson + "}";
    String layoutJson =
        "{\"widgets\":[{\"id\":\"widget-menu-bar\",\"widgetType\":\"menu-bar\",\"customSettings\":"
            + cs
            + "}]}";
    return new CustomUI(name, false, layoutJson, "[]", "{}", "{}", "{}", "{}", id, null);
  }

  private static List<JsonNode> readMenuItems(CustomUI ui) throws Exception {
    JsonNode root = MAPPER.readTree(ui.getLayoutJson());
    JsonNode items = root.get("widgets").get(0).get("customSettings").get("windowsMenuItems");
    List<JsonNode> list = new ArrayList<>();
    if (items != null && items.isArray()) {
      for (JsonNode n : items) {
        list.add(n);
      }
    }
    return list;
  }

  @Test
  public void testRemoveDeletedLayoutFromViewMenus_MatchesByIdNotNameAndNormalizesSeparators()
      throws Exception {
    String hostMenu =
        "["
            + "{\"id\":\"sep0\",\"kind\":\"separator\",\"visible\":true},"
            + "{\"id\":\"l_old\",\"kind\":\"layout\",\"layoutId\":\"pit-old\",\"label\":\"Pit Wall\",\"visible\":true},"
            + "{\"id\":\"sep1\",\"kind\":\"separator\",\"visible\":true},"
            + "{\"id\":\"b_race\",\"kind\":\"builtin\",\"action\":\"RACE_RESULTS\",\"visible\":true},"
            + "{\"id\":\"sep2\",\"kind\":\"separator\",\"visible\":true},"
            + "{\"id\":\"l_new\",\"kind\":\"layout\",\"layoutId\":\"pit-new\",\"label\":\"Pit Wall\",\"visible\":true},"
            + "{\"id\":\"sep3\",\"kind\":\"separator\",\"visible\":true}"
            + "]";
    uiRepo.save(layoutWithMenu("host-1", "Main", hostMenu));
    uiRepo.save(layoutWithMenu("pit-new", "Pit Wall", "[]"));

    CustomUiViewMenuCleaner.removeDeletedLayoutFromViewMenus(uiRepo, "pit-old");

    CustomUI updatedHost = uiRepo.findByEntityId("host-1");
    assertNotNull(updatedHost);
    List<JsonNode> items = readMenuItems(updatedHost);
    assertEquals(3, items.size());
    assertEquals("b_race", items.get(0).get("id").asText());
    assertEquals("sep2", items.get(1).get("id").asText());
    assertEquals("l_new", items.get(2).get("id").asText());
    assertEquals("pit-new", items.get(2).get("layoutId").asText());
  }

  @Test
  public void
      testRemoveDeletedLayoutFromViewMenus_DeletingCustomLayoutWithBuiltinNamePreservesBuiltin()
          throws Exception {
    String hostMenu =
        "["
            + "{\"id\":\"b_heat\",\"kind\":\"builtin\",\"action\":\"HEAT_RESULTS\",\"visible\":true},"
            + "{\"id\":\"l_custom\",\"kind\":\"layout\",\"layoutId\":\"custom-hr-1\",\"label\":\"Heat Results (RC2)\",\"visible\":true}"
            + "]";
    uiRepo.save(layoutWithMenu("host-1", "Main", hostMenu));

    CustomUiViewMenuCleaner.removeDeletedLayoutFromViewMenus(uiRepo, "custom-hr-1");

    CustomUI updatedHost = uiRepo.findByEntityId("host-1");
    List<JsonNode> items = readMenuItems(updatedHost);
    assertEquals(1, items.size());
    assertEquals("HEAT_RESULTS", items.get(0).get("action").asText());
  }

  @Test
  public void
      testRemoveDeletedLayoutFromViewMenus_DeletingDriverStationMaterializesAndRemovesBothActions()
          throws Exception {
    uiRepo.save(layoutWithMenu("host-unset", "Main", null));

    CustomUiViewMenuCleaner.removeDeletedLayoutFromViewMenus(uiRepo, CustomUI.DRIVER_STATION_UI_ID);

    CustomUI updatedHost = uiRepo.findByEntityId("host-unset");
    List<JsonNode> items = readMenuItems(updatedHost);
    assertFalse(items.isEmpty());
    for (JsonNode item : items) {
      String action = item.path("action").asText("");
      assertFalse("DRIVERS_STATION".equals(action));
      assertFalse("DRIVERS_VIEW".equals(action));
    }
    assertFalse("separator".equals(items.get(items.size() - 1).path("kind").asText("")));
  }

  @Test
  public void
      testCleanupMissingLayouts_RemovesDanglingDefaultAndCustomIdsWhileKeepingSameNameNewLayout()
          throws Exception {
    // Simulate a user who previously deleted Practice (RC2) and Heat Results (RC2),
    // and created new layouts with the exact same names.
    context.markDefaultArtifactDeleted("custom_ui", CustomUI.PRACTICE_UI_ID);
    context.markDefaultArtifactDeleted("custom_ui", CustomUI.HEAT_RESULTS_UI_ID);

    uiRepo.save(layoutWithMenu("new-practice-uuid", CustomUI.PRACTICE_UI_NAME, "[]"));
    uiRepo.save(layoutWithMenu("new-heat-uuid", CustomUI.HEAT_RESULTS_UI_NAME, "[]"));

    String hostMenu =
        "["
            + "{\"id\":\"b_heat\",\"kind\":\"builtin\",\"action\":\"HEAT_RESULTS\",\"visible\":true},"
            + "{\"id\":\"b_race\",\"kind\":\"builtin\",\"action\":\"RACE_RESULTS\",\"visible\":true},"
            + "{\"id\":\"l_old_prac\",\"kind\":\"layout\",\"layoutId\":\""
            + CustomUI.PRACTICE_UI_ID
            + "\",\"label\":\"\",\"visible\":true},"
            + "{\"id\":\"l_new_prac\",\"kind\":\"layout\",\"layoutId\":\"new-practice-uuid\",\"label\":\"\",\"visible\":true},"
            + "{\"id\":\"l_new_heat\",\"kind\":\"layout\",\"layoutId\":\"new-heat-uuid\",\"label\":\"\",\"visible\":true},"
            + "{\"id\":\"l_gone\",\"kind\":\"layout\",\"layoutId\":\"deleted-custom-id\",\"label\":\"Old\",\"visible\":true}"
            + "]";
    uiRepo.save(layoutWithMenu("host-1", "Main", hostMenu));
    uiRepo.save(layoutWithMenu("host-unset", "Secondary", null));

    CustomUiViewMenuCleaner.cleanupMissingLayouts(context, uiRepo);

    CustomUI updatedHost = uiRepo.findByEntityId("host-1");
    List<JsonNode> hostItems = readMenuItems(updatedHost);
    assertEquals(3, hostItems.size());
    assertEquals("RACE_RESULTS", hostItems.get(0).get("action").asText());
    assertEquals("new-practice-uuid", hostItems.get(1).get("layoutId").asText());
    assertEquals("new-heat-uuid", hostItems.get(2).get("layoutId").asText());

    CustomUI updatedUnset = uiRepo.findByEntityId("host-unset");
    List<JsonNode> unsetItems = readMenuItems(updatedUnset);
    assertTrue(
        unsetItems.stream().noneMatch(n -> "HEAT_RESULTS".equals(n.path("action").asText())));
    assertTrue(unsetItems.stream().anyMatch(n -> "RACE_RESULTS".equals(n.path("action").asText())));
  }
}
