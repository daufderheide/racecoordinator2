package com.antigravity.service;

import com.antigravity.context.DatabaseContext;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public class AssetFolderService {
  public static final String FOLDERS_INFO_KEY = "asset_folders";
  public static final String DEFAULT_FOLDERS_INIT_KEY = "asset_default_folders_initialized";

  private static final Logger logger = LoggerFactory.getLogger(AssetFolderService.class);
  private static final ObjectMapper objectMapper = new ObjectMapper();

  private final AssetService assetService;
  private final DatabaseContext databaseContext;

  public AssetFolderService(AssetService assetService) {
    this.assetService = assetService;
    this.databaseContext = assetService.getDatabaseContext();
  }

  public static String normalizeFolderPath(String raw) {
    if (raw == null || raw.trim().isEmpty()) {
      return "";
    }
    String replaced = raw.trim().replace('\\', '/');
    String[] parts = replaced.split("/");
    List<String> cleanParts = new ArrayList<>();
    for (String part : parts) {
      String trimmed = part.trim();
      if (trimmed.isEmpty()) {
        continue;
      }
      if (".".equals(trimmed) || "..".equals(trimmed)) {
        throw new IllegalArgumentException("Invalid folder segment: " + trimmed);
      }
      cleanParts.add(trimmed);
    }
    return String.join("/", cleanParts);
  }

  public static String getParentFolder(String normalizedFolder) {
    if (normalizedFolder == null || normalizedFolder.isEmpty()) {
      return "";
    }
    int lastSlash = normalizedFolder.lastIndexOf('/');
    return lastSlash <= 0 ? "" : normalizedFolder.substring(0, lastSlash);
  }

  public static String getDefaultFolderForAssetId(String id) {
    if (id == null || !id.startsWith("default_")) {
      return "";
    }
    String lower = id.toLowerCase(Locale.ROOT);
    if ("default_fuel_gauge".equals(lower)
        || "default_fuel_gauge_dial".equals(lower)
        || "default_fuel_gauge_tank".equals(lower)
        || "default_fuel_gauge_ring".equals(lower)) {
      return "Defaults/Images/Fuel Gauges";
    }
    if ("default_fuel_empty".equals(lower)
        || "default_fuel_low".equals(lower)
        || "default_fuel_full".equals(lower)
        || "default_fuel_level".equals(lower)
        || "default_pit_in".equals(lower)) {
      return "Defaults/Audio/Pit & Fuel";
    }
    if (lower.startsWith("default_fuel_")) {
      return "Defaults/Images/Fuel Gauges/Parts";
    }
    if (lower.startsWith("default_start_")) {
      return "Defaults/Images/Start Lights";
    }
    if (lower.startsWith("default_flag_")) {
      return getDefaultFlagFolder(lower);
    }
    if ("default_beep".equals(lower)
        || "default_chimes".equals(lower)
        || "default_driveby".equals(lower)
        || "default_penalty".equals(lower)
        || "default_yellow_flag".equals(lower)
        || "default_heat_over".equals(lower)
        || "default_race_over".equals(lower)) {
      return "Defaults/Audio/Race Events";
    }
    if (lower.startsWith("default_countdown")) {
      return "Defaults/Audio/Countdown";
    }
    if (lower.startsWith("default_seconds_left")
        || "default_heat_half".equals(lower)
        || "default_laps_left".equals(lower)
        || "default_auto_start".equals(lower)
        || "default_auto_advance".equals(lower)) {
      return "Defaults/Audio/Timers & Laps";
    }
    if (lower.startsWith("default_record_")
        || lower.startsWith("default_best_")
        || lower.startsWith("default_new_")) {
      return "Defaults/Audio/Leaders & Records";
    }
    return "Defaults/Images/Helmets";
  }

  private static String getDefaultFlagFolder(String lowerId) {
    if (lowerId.contains("_moving_") || lowerId.startsWith("default_flag_waving_")) {
      return "Defaults/Images/Flags/Animated";
    }
    if (lowerId.startsWith("default_flag_neon_")) {
      return "Defaults/Images/Flags/Neon";
    }
    if (lowerId.startsWith("default_flag_crossed_")) {
      return "Defaults/Images/Flags/Crossed";
    }
    if (lowerId.startsWith("default_flag_panel_")) {
      return "Defaults/Images/Flags/Panel";
    }
    return "Defaults/Images/Flags/Classic";
  }

  public List<String> getAllFolders() {
    Map<String, String> canonicalByLower = new LinkedHashMap<>();
    for (String folder : readStoredFolders()) {
      addFolderWithAncestors(canonicalByLower, folder);
    }
    for (String assetFolder : readAssetFoldersFromDb()) {
      addFolderWithAncestors(canonicalByLower, assetFolder);
    }
    List<String> result = new ArrayList<>(canonicalByLower.values());
    result.sort(String::compareToIgnoreCase);
    return result;
  }

  public List<String> createFolder(String rawFolder) {
    String normalized = normalizeFolderPath(rawFolder);
    if (normalized.isEmpty()) {
      throw new IllegalArgumentException("Folder path must not be empty");
    }
    Map<String, String> folders = loadFolderMap();
    addFolderWithAncestors(folders, normalized);
    writeStoredFolders(new ArrayList<>(folders.values()));
    return getAllFolders();
  }

  public void ensureFolderRegistered(String rawFolder) {
    String normalized = normalizeFolderPath(rawFolder);
    if (normalized.isEmpty()) {
      return;
    }
    Map<String, String> folders = loadFolderMap();
    if (!folders.containsKey(normalized.toLowerCase(Locale.ROOT))) {
      addFolderWithAncestors(folders, normalized);
      writeStoredFolders(new ArrayList<>(folders.values()));
    }
  }

  public List<String> renameFolder(String rawOldFolder, String rawNewFolder) {
    String oldFolder = normalizeFolderPath(rawOldFolder);
    String newFolder = normalizeFolderPath(rawNewFolder);
    if (oldFolder.isEmpty() || newFolder.isEmpty()) {
      throw new IllegalArgumentException("Folder paths must not be empty");
    }
    if (oldFolder.equals(newFolder)) {
      return getAllFolders();
    }
    String oldLower = oldFolder.toLowerCase(Locale.ROOT);
    String newLower = newFolder.toLowerCase(Locale.ROOT);
    if (newLower.startsWith(oldLower + "/")) {
      throw new IllegalArgumentException("Cannot move a folder inside itself");
    }

    List<String> allExisting = getAllFolders();
    for (String existing : allExisting) {
      if (existing.equalsIgnoreCase(newFolder) && !existing.equalsIgnoreCase(oldFolder)) {
        throw new IllegalArgumentException("Target folder already exists: " + existing);
      }
    }

    Map<String, String> updatedFolders = new LinkedHashMap<>();
    for (String folder : allExisting) {
      String replaced = replaceFolderPrefix(folder, oldFolder, newFolder);
      addFolderWithAncestors(updatedFolders, replaced);
    }
    writeStoredFolders(new ArrayList<>(updatedFolders.values()));
    rewriteAssetFolders(oldFolder, newFolder);
    return getAllFolders();
  }

  public List<String> deleteFolder(String rawFolder, boolean deleteAssets) {
    String folder = normalizeFolderPath(rawFolder);
    if (folder.isEmpty()) {
      throw new IllegalArgumentException("Folder path must not be empty");
    }
    String parentFolder = getParentFolder(folder);

    Map<String, String> remainingFolders = new LinkedHashMap<>();
    for (String existing : readStoredFolders()) {
      if (!isSameOrDescendant(existing, folder)) {
        addFolderWithAncestors(remainingFolders, existing);
      }
    }
    writeStoredFolders(new ArrayList<>(remainingFolders.values()));

    List<String> idsToDelete = new ArrayList<>();
    Map<String, ObjectNode> nodesToMove = new HashMap<>();
    for (AssetRow row : readActiveAssetRows()) {
      if (isSameOrDescendant(row.folder, folder)) {
        if (deleteAssets) {
          idsToDelete.add(row.id);
        } else {
          row.node.put("folder", parentFolder);
          nodesToMove.put(row.id, row.node);
        }
      }
    }

    for (String id : idsToDelete) {
      assetService.deleteAsset(id);
    }
    for (Map.Entry<String, ObjectNode> entry : nodesToMove.entrySet()) {
      assetService.saveAssetNode(entry.getKey(), entry.getValue());
    }
    return getAllFolders();
  }

  public List<String> moveAssets(List<String> assetIds, String rawTargetFolder) {
    String targetFolder = normalizeFolderPath(rawTargetFolder);
    if (!targetFolder.isEmpty()) {
      ensureFolderRegistered(targetFolder);
    }
    if (assetIds == null || assetIds.isEmpty()) {
      return getAllFolders();
    }
    Map<String, ObjectNode> activeById = new HashMap<>();
    for (AssetRow row : readActiveAssetRows()) {
      activeById.put(row.id, row.node);
    }
    for (String id : assetIds) {
      if (id == null) {
        continue;
      }
      ObjectNode node = activeById.get(id.trim());
      if (node != null) {
        node.put("folder", targetFolder);
        assetService.saveAssetNode(id.trim(), node);
      }
    }
    return getAllFolders();
  }

  public void initializeDefaultFoldersIfNeeded() {
    if (areDefaultFoldersInitialized()) {
      return;
    }
    Map<String, String> folders = loadFolderMap();
    for (AssetRow row : readActiveAssetRows()) {
      if (!row.id.startsWith("default_")) {
        continue;
      }
      if (!row.folder.isEmpty()) {
        addFolderWithAncestors(folders, row.folder);
        continue;
      }
      String defaultFolder = getDefaultFolderForAssetId(row.id);
      if (!defaultFolder.isEmpty()) {
        row.node.put("folder", defaultFolder);
        assetService.saveAssetNode(row.id, row.node);
        addFolderWithAncestors(folders, defaultFolder);
      }
    }
    writeStoredFolders(new ArrayList<>(folders.values()));
    markDefaultFoldersInitialized(true);
  }

  public void clearFolderMetadata() {
    writeStoredFolders(Collections.emptyList());
    markDefaultFoldersInitialized(false);
  }

  public boolean areDefaultFoldersInitialized() {
    String json = databaseContext.getSystemInfo(DEFAULT_FOLDERS_INIT_KEY);
    if (json == null || json.trim().isEmpty()) {
      return false;
    }
    try {
      JsonNode node = objectMapper.readTree(json);
      return node.has("initialized") && node.get("initialized").asBoolean(false);
    } catch (Exception e) {
      return false;
    }
  }

  private void markDefaultFoldersInitialized(boolean initialized) {
    ObjectNode node = objectMapper.createObjectNode();
    node.put("initialized", initialized);
    try {
      databaseContext.setSystemInfo(
          DEFAULT_FOLDERS_INIT_KEY, objectMapper.writeValueAsString(node));
    } catch (Exception e) {
      logger.error("Error saving default folders initialization flag", e);
    }
  }

  private void rewriteAssetFolders(String oldFolder, String newFolder) {
    for (AssetRow row : readActiveAssetRows()) {
      if (isSameOrDescendant(row.folder, oldFolder)) {
        String updated = replaceFolderPrefix(row.folder, oldFolder, newFolder);
        row.node.put("folder", updated);
        assetService.saveAssetNode(row.id, row.node);
      }
    }
  }

  private static String replaceFolderPrefix(String folder, String oldPrefix, String newPrefix) {
    if (folder.equalsIgnoreCase(oldPrefix)) {
      return newPrefix;
    }
    if (folder.toLowerCase(Locale.ROOT).startsWith(oldPrefix.toLowerCase(Locale.ROOT) + "/")) {
      return newPrefix + folder.substring(oldPrefix.length());
    }
    return folder;
  }

  private static boolean isSameOrDescendant(String folder, String prefix) {
    if (folder == null || prefix == null || prefix.isEmpty()) {
      return false;
    }
    return folder.equalsIgnoreCase(prefix)
        || folder.toLowerCase(Locale.ROOT).startsWith(prefix.toLowerCase(Locale.ROOT) + "/");
  }

  private Map<String, String> loadFolderMap() {
    Map<String, String> folders = new LinkedHashMap<>();
    for (String folder : readStoredFolders()) {
      addFolderWithAncestors(folders, folder);
    }
    return folders;
  }

  private static void addFolderWithAncestors(Map<String, String> map, String folder) {
    String normalized = normalizeFolderPath(folder);
    if (normalized.isEmpty()) {
      return;
    }
    String[] parts = normalized.split("/");
    StringBuilder path = new StringBuilder();
    for (String part : parts) {
      if (path.length() > 0) {
        path.append('/');
      }
      path.append(part);
      String current = path.toString();
      String key = current.toLowerCase(Locale.ROOT);
      if (!map.containsKey(key)) {
        map.put(key, current);
      }
    }
  }

  private List<String> readStoredFolders() {
    String json = databaseContext.getSystemInfo(FOLDERS_INFO_KEY);
    if (json == null || json.trim().isEmpty()) {
      return Collections.emptyList();
    }
    List<String> folders = new ArrayList<>();
    try {
      JsonNode root = objectMapper.readTree(json);
      JsonNode listNode = root.has("folders") ? root.get("folders") : root;
      if (listNode != null && listNode.isArray()) {
        for (JsonNode item : listNode) {
          String normalized = normalizeFolderPath(item.asText(""));
          if (!normalized.isEmpty()) {
            folders.add(normalized);
          }
        }
      }
    } catch (Exception e) {
      logger.error("Error reading stored asset folders", e);
    }
    return folders;
  }

  private void writeStoredFolders(List<String> folders) {
    ObjectNode root = objectMapper.createObjectNode();
    ArrayNode array = objectMapper.createArrayNode();
    List<String> sorted = new ArrayList<>(folders);
    sorted.sort(String::compareToIgnoreCase);
    for (String folder : sorted) {
      String normalized = normalizeFolderPath(folder);
      if (!normalized.isEmpty()) {
        array.add(normalized);
      }
    }
    root.set("folders", array);
    try {
      databaseContext.setSystemInfo(FOLDERS_INFO_KEY, objectMapper.writeValueAsString(root));
    } catch (Exception e) {
      logger.error("Error writing stored asset folders", e);
    }
  }

  private List<String> readAssetFoldersFromDb() {
    List<String> folders = new ArrayList<>();
    for (AssetRow row : readActiveAssetRows()) {
      if (!row.folder.isEmpty()) {
        folders.add(row.folder);
      }
    }
    return folders;
  }

  private List<AssetRow> readActiveAssetRows() {
    databaseContext.ensureTable("assets");
    List<AssetRow> rows = new ArrayList<>();
    String sql = "SELECT entity_id, json_data FROM assets";
    try (PreparedStatement pstmt = databaseContext.getConnection().prepareStatement(sql);
        ResultSet rs = pstmt.executeQuery()) {
      while (rs.next()) {
        String id = rs.getString("entity_id");
        String json = rs.getString("json_data");
        if (json == null || json.trim().isEmpty()) {
          continue;
        }
        JsonNode parsed = objectMapper.readTree(json);
        if (!parsed.isObject()) {
          continue;
        }
        if (parsed.has("deleted") && parsed.get("deleted").asBoolean()) {
          continue;
        }
        ObjectNode obj = (ObjectNode) parsed;
        String folder = obj.has("folder") ? normalizeFolderPath(obj.get("folder").asText("")) : "";
        rows.add(new AssetRow(id, folder, obj));
      }
    } catch (Exception e) {
      logger.error("Error reading active asset rows for folder operations", e);
    }
    return rows;
  }

  private static final class AssetRow {
    final String id;
    final String folder;
    final ObjectNode node;

    AssetRow(String id, String folder, ObjectNode node) {
      this.id = id;
      this.folder = folder;
      this.node = node;
    }
  }
}
