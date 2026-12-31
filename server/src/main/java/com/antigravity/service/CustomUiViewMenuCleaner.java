package com.antigravity.service;

import com.antigravity.context.DatabaseContext;
import com.antigravity.models.CustomUI;
import com.antigravity.repository.SqliteRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Removes references to deleted layouts from menu-bar View menus ({@code
 * customSettings.windowsMenuItems}) across other {@link CustomUI} layouts, matching strictly by
 * layout entity ID.
 */
public final class CustomUiViewMenuCleaner {
  private static final Logger logger = LoggerFactory.getLogger(CustomUiViewMenuCleaner.class);
  private static final ObjectMapper MAPPER = new ObjectMapper();

  private static final Map<String, List<String>> BUILTIN_LAYOUT_TO_ACTIONS;

  static {
    Map<String, List<String>> map = new HashMap<>();
    map.put(CustomUI.HEAT_RESULTS_UI_ID, Collections.singletonList("HEAT_RESULTS"));
    map.put(CustomUI.RACE_RESULTS_UI_ID, Collections.singletonList("RACE_RESULTS"));
    map.put(CustomUI.SEASON_RESULTS_UI_ID, Collections.singletonList("SEASON_RESULTS"));
    map.put(CustomUI.PREDICTION_RESULTS_UI_ID, Collections.singletonList("PREDICTION_RESULTS"));
    map.put(CustomUI.ELO_RANKINGS_UI_ID, Collections.singletonList("ELO_RANKINGS"));
    map.put(CustomUI.DRIVER_STATION_UI_ID, Arrays.asList("DRIVERS_STATION", "DRIVERS_VIEW"));
    BUILTIN_LAYOUT_TO_ACTIONS = Collections.unmodifiableMap(map);
  }

  private static final class DefaultMenuItemSpec {
    final String id;
    final String kind;
    final String action;

    DefaultMenuItemSpec(String id, String kind, String action) {
      this.id = id;
      this.kind = kind;
      this.action = action;
    }
  }

  private static final List<DefaultMenuItemSpec> DEFAULT_WINDOWS_MENU_ITEMS =
      Collections.unmodifiableList(
          Arrays.asList(
              new DefaultMenuItemSpec("builtin_heat_results", "builtin", "HEAT_RESULTS"),
              new DefaultMenuItemSpec("builtin_race_results", "builtin", "RACE_RESULTS"),
              new DefaultMenuItemSpec("builtin_season_results", "builtin", "SEASON_RESULTS"),
              new DefaultMenuItemSpec("separator_1", "separator", null),
              new DefaultMenuItemSpec(
                  "builtin_prediction_results", "builtin", "PREDICTION_RESULTS"),
              new DefaultMenuItemSpec("builtin_elo_rankings", "builtin", "ELO_RANKINGS"),
              new DefaultMenuItemSpec("separator_2", "separator", null),
              new DefaultMenuItemSpec("builtin_drivers_station", "builtin", "DRIVERS_STATION"),
              new DefaultMenuItemSpec("builtin_drivers_view", "builtin", "DRIVERS_VIEW")));

  private CustomUiViewMenuCleaner() {}

  /**
   * Returns the built-in View menu actions backed by the given factory layout ID, or an empty set
   * if the ID does not correspond to a built-in View menu action.
   */
  public static Set<String> getBuiltinActionsForLayoutId(String layoutId) {
    if (layoutId == null || layoutId.isEmpty()) {
      return Collections.emptySet();
    }
    List<String> actions = BUILTIN_LAYOUT_TO_ACTIONS.get(layoutId);
    return actions == null ? Collections.emptySet() : new HashSet<>(actions);
  }

  /**
   * Removes {@code deletedLayoutId} (and any built-in View menu actions backed by it) from all
   * remaining layouts in {@code uiRepo}.
   */
  public static void removeDeletedLayoutFromViewMenus(
      SqliteRepository<CustomUI> uiRepo, String deletedLayoutId) {
    if (uiRepo == null || deletedLayoutId == null || deletedLayoutId.isEmpty()) {
      return;
    }
    Set<String> actionsToRemove = getBuiltinActionsForLayoutId(deletedLayoutId);
    Set<String> deletedIds = Collections.singleton(deletedLayoutId);

    for (CustomUI ui : uiRepo.findAll()) {
      if (ui == null || deletedLayoutId.equals(ui.getEntityId())) {
        continue;
      }
      String updatedLayoutJson =
          removeFromLayoutJson(ui.getLayoutJson(), deletedIds, null, actionsToRemove);
      if (updatedLayoutJson != null && !updatedLayoutJson.equals(ui.getLayoutJson())) {
        uiRepo.replace(ui.getEntityId(), ui.withLayoutJson(updatedLayoutJson));
        logger.info(
            "Removed deleted layout {} from View menu of layout '{}' ({})",
            deletedLayoutId,
            ui.getName(),
            ui.getEntityId());
      }
    }
  }

  /**
   * Scans all layouts in {@code uiRepo} and removes View menu entries referencing layouts that no
   * longer exist (including previously deleted default layouts). Matches strictly by entity ID.
   */
  public static void cleanupMissingLayouts(
      DatabaseContext context, SqliteRepository<CustomUI> uiRepo) {
    if (context == null || uiRepo == null) {
      return;
    }
    List<CustomUI> allUis = uiRepo.findAll();
    if (allUis.isEmpty()) {
      return;
    }

    Set<String> existingLayoutIds = collectExistingLayoutIds(allUis, null);
    Set<String> deletedBuiltinActions = collectDeletedBuiltinActions(context, existingLayoutIds);

    for (CustomUI ui : allUis) {
      if (ui == null) {
        continue;
      }
      String updatedLayoutJson =
          removeFromLayoutJson(ui.getLayoutJson(), null, existingLayoutIds, deletedBuiltinActions);
      if (updatedLayoutJson != null && !updatedLayoutJson.equals(ui.getLayoutJson())) {
        uiRepo.replace(ui.getEntityId(), ui.withLayoutJson(updatedLayoutJson));
        logger.info(
            "Cleaned up missing layout references in View menu of layout '{}' ({})",
            ui.getName(),
            ui.getEntityId());
      }
    }
  }

  /**
   * Cleans a single layout's JSON during create/update so it does not reference already-deleted
   * layouts or missing built-in View menu layouts.
   */
  public static String cleanLayoutJsonOnSave(
      DatabaseContext context,
      SqliteRepository<CustomUI> uiRepo,
      String layoutJson,
      String selfEntityId) {
    if (context == null || uiRepo == null || layoutJson == null || layoutJson.trim().isEmpty()) {
      return layoutJson;
    }
    List<CustomUI> allUis = uiRepo.findAll();
    Set<String> existingLayoutIds = collectExistingLayoutIds(allUis, selfEntityId);
    Set<String> deletedBuiltinActions = collectDeletedBuiltinActions(context, existingLayoutIds);
    return removeFromLayoutJson(layoutJson, null, existingLayoutIds, deletedBuiltinActions);
  }

  private static Set<String> collectExistingLayoutIds(
      List<CustomUI> allUis, String extraExistingId) {
    Set<String> existingIds = new HashSet<>();
    for (CustomUI ui : allUis) {
      if (ui != null && ui.getEntityId() != null && !ui.getEntityId().isEmpty()) {
        existingIds.add(ui.getEntityId());
      }
    }
    if (extraExistingId != null && !extraExistingId.isEmpty()) {
      existingIds.add(extraExistingId);
    }
    return existingIds;
  }

  private static Set<String> collectDeletedBuiltinActions(
      DatabaseContext context, Set<String> existingLayoutIds) {
    Set<String> deletedActions = new HashSet<>();
    for (Map.Entry<String, List<String>> entry : BUILTIN_LAYOUT_TO_ACTIONS.entrySet()) {
      String builtinId = entry.getKey();
      if (!existingLayoutIds.contains(builtinId)
          && context.isDefaultArtifactDeleted("custom_ui", builtinId)) {
        deletedActions.addAll(entry.getValue());
      }
    }
    return deletedActions;
  }

  static String removeFromLayoutJson(
      String layoutJson,
      Set<String> deletedLayoutIds,
      Set<String> existingLayoutIds,
      Set<String> actionsToRemove) {
    if (layoutJson == null || layoutJson.trim().isEmpty()) {
      return layoutJson;
    }
    try {
      JsonNode root = MAPPER.readTree(layoutJson);
      if (!(root instanceof ObjectNode)) {
        return layoutJson;
      }
      JsonNode widgetsNode = root.get("widgets");
      if (!(widgetsNode instanceof ArrayNode)) {
        return layoutJson;
      }
      boolean modified = false;
      for (JsonNode widgetNode : widgetsNode) {
        if (!(widgetNode instanceof ObjectNode)) {
          continue;
        }
        if (!"menu-bar".equals(widgetNode.path("widgetType").asText(""))) {
          continue;
        }
        if (cleanMenuBarWidget(
            (ObjectNode) widgetNode, deletedLayoutIds, existingLayoutIds, actionsToRemove)) {
          modified = true;
        }
      }
      return modified ? MAPPER.writeValueAsString(root) : layoutJson;
    } catch (Exception e) {
      logger.warn("Failed to inspect layout JSON for View menu cleanup", e);
      return layoutJson;
    }
  }

  private static boolean cleanMenuBarWidget(
      ObjectNode widgetNode,
      Set<String> deletedLayoutIds,
      Set<String> existingLayoutIds,
      Set<String> actionsToRemove) {
    JsonNode csNode = widgetNode.get("customSettings");
    JsonNode itemsNode = csNode instanceof ObjectNode ? csNode.get("windowsMenuItems") : null;

    if (itemsNode instanceof ArrayNode) {
      return cleanConfiguredItems(
          (ArrayNode) itemsNode, deletedLayoutIds, existingLayoutIds, actionsToRemove);
    }

    if (actionsToRemove == null || actionsToRemove.isEmpty()) {
      return false;
    }
    if (csNode != null && !csNode.isNull() && !(csNode instanceof ObjectNode)) {
      return false;
    }

    ArrayNode materialized = materializeDefaultItemsWithout(actionsToRemove);
    ObjectNode csObj =
        csNode instanceof ObjectNode ? (ObjectNode) csNode : MAPPER.createObjectNode();
    csObj.set("windowsMenuItems", materialized);
    widgetNode.set("customSettings", csObj);
    return true;
  }

  private static boolean cleanConfiguredItems(
      ArrayNode itemsNode,
      Set<String> deletedLayoutIds,
      Set<String> existingLayoutIds,
      Set<String> actionsToRemove) {
    List<JsonNode> kept = new ArrayList<>();
    boolean removedAny = false;
    for (JsonNode item : itemsNode) {
      if (shouldRemoveItem(item, deletedLayoutIds, existingLayoutIds, actionsToRemove)) {
        removedAny = true;
      } else {
        kept.add(item);
      }
    }
    if (!removedAny) {
      return false;
    }
    List<JsonNode> normalized = normalizeSeparators(kept);
    itemsNode.removeAll();
    for (JsonNode item : normalized) {
      itemsNode.add(item);
    }
    return true;
  }

  private static boolean shouldRemoveItem(
      JsonNode item,
      Set<String> deletedLayoutIds,
      Set<String> existingLayoutIds,
      Set<String> actionsToRemove) {
    if (item == null || !item.isObject()) {
      return false;
    }
    String kind = item.path("kind").asText("");
    if ("layout".equals(kind)) {
      String layoutId = item.path("layoutId").asText("");
      if (deletedLayoutIds != null && deletedLayoutIds.contains(layoutId)) {
        return true;
      }
      if (existingLayoutIds != null
          && (layoutId.isEmpty() || !existingLayoutIds.contains(layoutId))) {
        return true;
      }
      return false;
    }
    if ("builtin".equals(kind) && actionsToRemove != null && !actionsToRemove.isEmpty()) {
      String action = item.path("action").asText("");
      return actionsToRemove.contains(action);
    }
    return false;
  }

  private static ArrayNode materializeDefaultItemsWithout(Set<String> actionsToRemove) {
    List<JsonNode> kept = new ArrayList<>();
    for (DefaultMenuItemSpec spec : DEFAULT_WINDOWS_MENU_ITEMS) {
      if ("builtin".equals(spec.kind) && actionsToRemove.contains(spec.action)) {
        continue;
      }
      ObjectNode node = MAPPER.createObjectNode();
      node.put("id", spec.id);
      node.put("kind", spec.kind);
      if (spec.action != null) {
        node.put("action", spec.action);
      }
      node.put("visible", true);
      kept.add(node);
    }
    ArrayNode result = MAPPER.createArrayNode();
    for (JsonNode node : normalizeSeparators(kept)) {
      result.add(node);
    }
    return result;
  }

  private static List<JsonNode> normalizeSeparators(List<JsonNode> items) {
    List<JsonNode> result = new ArrayList<>();
    for (JsonNode item : items) {
      boolean isSeparator = "separator".equals(item.path("kind").asText(""));
      if (isSeparator) {
        if (result.isEmpty()
            || "separator".equals(result.get(result.size() - 1).path("kind").asText(""))) {
          continue;
        }
      }
      result.add(item);
    }
    while (!result.isEmpty()
        && "separator".equals(result.get(result.size() - 1).path("kind").asText(""))) {
      result.remove(result.size() - 1);
    }
    return result;
  }
}
