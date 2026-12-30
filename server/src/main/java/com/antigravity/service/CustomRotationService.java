package com.antigravity.service;

import com.antigravity.context.DatabaseContext;
import com.antigravity.importer.CustomRotationExportImportHelper;
import com.antigravity.models.CustomRotation;
import com.antigravity.models.CustomRotationSet;
import com.antigravity.proto.AssetMessage;
import com.antigravity.repository.SqliteRepository;
import com.antigravity.util.GlobalIds;
import com.antigravity.util.NameNormalizer;
import java.nio.file.Paths;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Shared lookup, resolution, and migration helpers for first-class {@link CustomRotationSet}
 * records stored in the {@code custom_rotations} table (with fallback to legacy {@code
 * custom_rotation} rows in {@code assets} when an unmigrated DB or test fixture is queried).
 */
public final class CustomRotationService {
  private static final Logger logger = LoggerFactory.getLogger(CustomRotationService.class);
  public static final String TABLE_NAME = "custom_rotations";

  private CustomRotationService() {}

  public static SqliteRepository<CustomRotationSet> repository(DatabaseContext context) {
    return new SqliteRepository<>(context, TABLE_NAME, CustomRotationSet.class);
  }

  public static CustomRotationSet resolve(
      DatabaseContext context, AssetService fallbackAssetService, String idOrName, int numLanes) {
    if (context != null && context.getConnection() != null) {
      CustomRotationSet fromTable = findInTable(context, idOrName, numLanes);
      if (fromTable != null) {
        return fromTable;
      }
    }
    return findInLegacyAssets(context, fallbackAssetService, idOrName, numLanes);
  }

  public static CustomRotationSet findByIdOrName(
      DatabaseContext context, AssetService fallbackAssetService, String idOrName) {
    if (idOrName == null || idOrName.trim().isEmpty()) {
      return null;
    }
    String trimmed = idOrName.trim();
    if (context != null && context.getConnection() != null) {
      SqliteRepository<CustomRotationSet> repo = repository(context);
      CustomRotationSet byId = repo.findByEntityId(trimmed);
      if (byId != null) {
        return byId;
      }
      for (CustomRotationSet set : repo.findAll()) {
        if (set.getName() != null && trimmed.equalsIgnoreCase(set.getName().trim())) {
          return set;
        }
      }
    }
    AssetService assetService = resolveAssetService(context, fallbackAssetService);
    if (assetService == null) {
      return null;
    }
    AssetMessage asset = assetService.getAssetById(trimmed);
    if (asset == null) {
      asset = assetService.getAssetByNameAndType(trimmed, "custom_rotation");
    }
    if (asset == null) {
      asset = assetService.getAssetByName(trimmed);
    }
    if (asset != null && "custom_rotation".equalsIgnoreCase(asset.getType())) {
      return fromAssetMessage(asset);
    }
    return null;
  }

  public static CustomRotationSet findInTable(
      DatabaseContext context, String idOrName, int numLanes) {
    SqliteRepository<CustomRotationSet> repo = repository(context);
    List<CustomRotationSet> all = repo.findAll();
    if (all.isEmpty()) {
      return null;
    }
    if (idOrName != null && !idOrName.trim().isEmpty()) {
      String trimmed = idOrName.trim();
      for (CustomRotationSet set : all) {
        if (trimmed.equals(set.getEntityId())) {
          return set;
        }
      }
      for (CustomRotationSet set : all) {
        if (set.getName() != null && trimmed.equalsIgnoreCase(set.getName().trim())) {
          return set;
        }
      }
    }
    if (numLanes > 0) {
      for (CustomRotationSet set : all) {
        if (set.getNumLanes() == numLanes
            && set.getCustomRotations() != null
            && !set.getCustomRotations().isEmpty()) {
          return set;
        }
      }
    }
    for (CustomRotationSet set : all) {
      if (set.getCustomRotations() != null && !set.getCustomRotations().isEmpty()) {
        return set;
      }
    }
    return null;
  }

  private static CustomRotationSet findInLegacyAssets(
      DatabaseContext context, AssetService fallbackAssetService, String idOrName, int numLanes) {
    AssetService assetService = resolveAssetService(context, fallbackAssetService);
    if (assetService == null) {
      return null;
    }
    AssetMessage asset = null;
    if (idOrName != null && !idOrName.trim().isEmpty()) {
      String trimmed = idOrName.trim();
      asset = assetService.getAssetById(trimmed);
      if (asset == null) {
        asset = assetService.getAssetByNameAndType(trimmed, "custom_rotation");
      }
      if (asset == null) {
        asset = assetService.getAssetByName(trimmed);
      }
      if (asset != null && !"custom_rotation".equalsIgnoreCase(asset.getType())) {
        asset = null;
      }
    }
    if (asset == null && numLanes > 0) {
      asset = assetService.getCustomRotationAssetForLanes(numLanes);
    }
    if (asset == null || asset.getCustomRotationsCount() == 0) {
      return null;
    }
    return fromAssetMessage(asset);
  }

  public static CustomRotationSet fromAssetMessage(AssetMessage asset) {
    if (asset == null) {
      return null;
    }
    List<CustomRotation> rotations =
        CustomRotationExportImportHelper.toModelRotations(asset.getCustomRotationsList());
    String entityId = asset.hasModel() ? asset.getModel().getEntityId() : "";
    return new CustomRotationSet.Builder()
        .withName(asset.getName())
        .withNumLanes(asset.getNumLanes() > 0 ? asset.getNumLanes() : 4)
        .withCustomRotations(rotations)
        .withEntityId(entityId)
        .build();
  }

  /**
   * Migrates legacy {@code custom_rotation} entries from {@code assets} into {@code
   * custom_rotations} while preserving {@code entity_id} so existing {@code Race} references keep
   * resolving, then deletes migrated entries from {@code assets}.
   */
  public static int migrateFromAssets(DatabaseContext context) {
    if (context == null || context.getConnection() == null || context.getDataRoot() == null) {
      return 0;
    }
    AssetService assetService =
        new AssetService(
            context,
            Paths.get(context.getDataRoot(), context.getCurrentDatabaseName(), "assets")
                .toString());
    List<AssetMessage> allAssets = assetService.getAllAssets();
    if (allAssets.isEmpty()) {
      return 0;
    }
    SqliteRepository<CustomRotationSet> repo = repository(context);
    int migratedCount = 0;
    for (AssetMessage asset : allAssets) {
      if (!"custom_rotation".equalsIgnoreCase(asset.getType())) {
        continue;
      }
      String entityId =
          asset.hasModel() && asset.getModel().getEntityId() != null
              ? asset.getModel().getEntityId().trim()
              : "";
      if (entityId.isEmpty()) {
        entityId = GlobalIds.newUid();
      }
      if (repo.findByEntityId(entityId) == null) {
        String name = NameNormalizer.trimToEmpty(asset.getName());
        if (name.isEmpty()) {
          name = "Custom Rotation Set";
        }
        CustomRotationSet set =
            new CustomRotationSet.Builder()
                .withName(name)
                .withNumLanes(asset.getNumLanes() > 0 ? asset.getNumLanes() : 4)
                .withCustomRotations(
                    CustomRotationExportImportHelper.toModelRotations(
                        asset.getCustomRotationsList()))
                .withEntityId(entityId)
                .build();
        repo.save(set);
        migratedCount++;
      }
      if (asset.hasModel() && asset.getModel().getEntityId() != null) {
        assetService.deleteAsset(asset.getModel().getEntityId());
      }
    }
    if (migratedCount > 0) {
      logger.info(
          "Migrated {} custom rotation set(s) from assets to {}", migratedCount, TABLE_NAME);
    }
    return migratedCount;
  }

  private static AssetService resolveAssetService(
      DatabaseContext context, AssetService fallbackAssetService) {
    if (fallbackAssetService != null) {
      return fallbackAssetService;
    }
    if (context == null || context.getDataRoot() == null) {
      return null;
    }
    String dbName =
        context.getCurrentDatabaseName() != null
                && !context.getCurrentDatabaseName().trim().isEmpty()
            ? context.getCurrentDatabaseName()
            : DatabaseContext.DEFAULT_DB_NAME;
    return new AssetService(context, Paths.get(context.getDataRoot(), dbName, "assets").toString());
  }
}
