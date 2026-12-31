package com.antigravity.service;

import com.antigravity.context.DatabaseContext;
import com.antigravity.models.Car;
import com.antigravity.models.CarField;
import com.antigravity.models.CustomRotationSet;
import com.antigravity.models.CustomUI;
import com.antigravity.models.Driver;
import com.antigravity.models.DriverLabel;
import com.antigravity.models.Event;
import com.antigravity.models.Model;
import com.antigravity.models.Race;
import com.antigravity.models.Season;
import com.antigravity.models.Team;
import com.antigravity.models.Track;
import com.antigravity.repository.SqliteRepository;
import com.antigravity.util.NameNormalizer;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;
import java.util.function.BiFunction;
import java.util.function.Function;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Normalizes leading and trailing whitespace on entity names (and driver nicknames) across existing
 * database tables, disambiguating any resulting duplicates with {@code _#} suffixes.
 */
public final class EntityNameNormalizerMigrator {

  private static final Logger logger = LoggerFactory.getLogger(EntityNameNormalizerMigrator.class);
  private static final ObjectMapper objectMapper = new ObjectMapper();

  private EntityNameNormalizerMigrator() {}

  public static void migrate(DatabaseContext context) {
    if (context == null || context.getConnection() == null) {
      return;
    }

    normalizeDrivers(context);
    normalizeSingleNameTable(
        context,
        "teams",
        Team.class,
        "Team",
        Team::getName,
        (t, n) -> Team.Builder.from(t).withName(n).build());
    normalizeSingleNameTable(
        context,
        "tracks",
        Track.class,
        "Track",
        Track::getName,
        (t, n) -> Track.Builder.from(t).name(n).build());
    normalizeSingleNameTable(
        context,
        "races",
        Race.class,
        "Race",
        Race::getName,
        (r, n) -> new Race.Builder().from(r).withName(n).build());
    normalizeSingleNameTable(
        context,
        "events",
        Event.class,
        "Event",
        Event::getName,
        (e, n) ->
            new Event(
                n,
                e.getDescription(),
                e.getAutoAdvanceTime(),
                e.getRaces(),
                e.getEntityId(),
                e.getId()));
    normalizeSingleNameTable(
        context,
        "seasons",
        Season.class,
        "Season",
        Season::getName,
        (s, n) -> new Season(n, s.getDrops(), s.getRaces(), s.getEntityId(), s.getId()));
    normalizeSingleNameTable(
        context,
        "cars",
        Car.class,
        "Car",
        Car::getName,
        (c, n) -> Car.Builder.from(c).withName(n).build());
    normalizeSingleNameTable(
        context,
        "driver_labels",
        DriverLabel.class,
        "Label",
        DriverLabel::getName,
        (l, n) -> DriverLabel.Builder.from(l).withName(n).build());
    normalizeCarFields(context);
    normalizeSingleNameTable(
        context,
        "custom_uis",
        CustomUI.class,
        "UI Layout",
        CustomUI::getName,
        (u, n) ->
            new CustomUI(
                n,
                u.isDefault(),
                u.getLayoutJson(),
                u.getColumnsJson(),
                u.getColumnLayoutsJson(),
                u.getColumnVisibilityJson(),
                u.getColumnWidthsJson(),
                u.getColumnAnchorsJson(),
                u.getDriverAudioOverrides(),
                u.getEntityId(),
                u.getId()));
    normalizeSingleNameTable(
        context,
        "custom_rotations",
        CustomRotationSet.class,
        "Custom Rotation Set",
        CustomRotationSet::getName,
        (r, n) -> CustomRotationSet.Builder.from(r).withName(n).build());
    normalizeAssetNames(context);
  }

  private static void normalizeDrivers(DatabaseContext context) {
    SqliteRepository<Driver> repo = new SqliteRepository<>(context, "drivers", Driver.class);
    List<Driver> drivers = repo.findAll();
    if (drivers.isEmpty()) {
      return;
    }

    Set<String> takenNames = new HashSet<>();
    Set<String> takenNicknames = new HashSet<>();
    List<String> resolvedNames = new ArrayList<>(drivers.size());
    List<String> resolvedNicknames = new ArrayList<>(drivers.size());

    // Pass 1: preserve already-clean non-empty names/nicknames so dirty duplicates yield to them.
    for (Driver d : drivers) {
      resolvedNames.add(claimIfClean(d.getName(), takenNames));
      resolvedNicknames.add(claimIfClean(d.getNickname(), takenNicknames));
    }

    // Pass 2: normalize dirty, empty, or colliding names/nicknames with _# suffixes.
    for (int i = 0; i < drivers.size(); i++) {
      Driver d = drivers.get(i);
      String finalName =
          resolvedNames.get(i) != null
              ? resolvedNames.get(i)
              : NameNormalizer.claimUniqueUnderscoreName(d.getName(), takenNames, "Driver");
      String finalNick =
          resolvedNicknames.get(i) != null
              ? resolvedNicknames.get(i)
              : NameNormalizer.claimUniqueUnderscoreName(
                  d.getNickname(), takenNicknames, finalName);

      if (!Objects.equals(finalName, d.getName()) || !Objects.equals(finalNick, d.getNickname())) {
        Driver updated = Driver.Builder.from(d).withName(finalName).withNickname(finalNick).build();
        repo.replace(d.getEntityId(), updated);
        logger.info(
            "Normalized driver {} name '{}' -> '{}', nickname '{}' -> '{}'",
            d.getEntityId(),
            d.getName(),
            finalName,
            d.getNickname(),
            finalNick);
      }
    }
  }

  private static void normalizeCarFields(DatabaseContext context) {
    normalizeSingleNameTable(
        context,
        "car_fields",
        CarField.class,
        "Field",
        CarField::getName,
        (f, n) -> CarField.Builder.from(f).withName(n).build());

    SqliteRepository<CarField> repo = new SqliteRepository<>(context, "car_fields", CarField.class);
    for (CarField field : repo.findAll()) {
      if (!CarField.TYPE_CHOICE.equals(field.getType()) || field.getOptions().isEmpty()) {
        continue;
      }
      List<String> cleaned = new ArrayList<>();
      Set<String> seen = new LinkedHashSet<>();
      boolean changed = false;
      for (String option : field.getOptions()) {
        String trimmed = NameNormalizer.trimToEmpty(option);
        if (!Objects.equals(trimmed, option)) {
          changed = true;
        }
        if (!trimmed.isEmpty() && seen.add(trimmed.toLowerCase(Locale.ROOT))) {
          cleaned.add(trimmed);
        } else {
          changed = true;
        }
      }
      if (changed) {
        repo.replace(
            field.getEntityId(), CarField.Builder.from(field).withOptions(cleaned).build());
      }
    }
  }

  private static <T extends Model> void normalizeSingleNameTable(
      DatabaseContext context,
      String tableName,
      Class<T> clazz,
      String fallbackBase,
      Function<T, String> nameGetter,
      BiFunction<T, String, T> nameUpdater) {
    SqliteRepository<T> repo = new SqliteRepository<>(context, tableName, clazz);
    List<T> items = repo.findAll();
    if (items.isEmpty()) {
      return;
    }

    Set<String> takenNames = new HashSet<>();
    List<String> resolved = new ArrayList<>(items.size());

    for (T item : items) {
      resolved.add(claimIfClean(nameGetter.apply(item), takenNames));
    }

    for (int i = 0; i < items.size(); i++) {
      T item = items.get(i);
      String current = nameGetter.apply(item);
      String finalName =
          resolved.get(i) != null
              ? resolved.get(i)
              : NameNormalizer.claimUniqueUnderscoreName(current, takenNames, fallbackBase);

      if (!Objects.equals(finalName, current)) {
        repo.replace(item.getEntityId(), nameUpdater.apply(item, finalName));
        logger.info(
            "Normalized {} {} name '{}' -> '{}'",
            tableName,
            item.getEntityId(),
            current,
            finalName);
      }
    }
  }

  private static String claimIfClean(String raw, Set<String> takenLowerCase) {
    if (raw == null) {
      return null;
    }
    String trimmed = raw.trim();
    if (trimmed.isEmpty() || !trimmed.equals(raw)) {
      return null;
    }
    String lower = trimmed.toLowerCase(Locale.ROOT);
    if (!takenLowerCase.add(lower)) {
      return null;
    }
    return trimmed;
  }

  private static void normalizeAssetNames(DatabaseContext context) {
    context.ensureTable("assets");
    List<String[]> updates = new ArrayList<>();
    try (Statement stmt = context.getConnection().createStatement();
        ResultSet rs = stmt.executeQuery("SELECT entity_id, json_data FROM assets")) {
      while (rs.next()) {
        String id = rs.getString("entity_id");
        String json = rs.getString("json_data");
        if (id == null || json == null || json.trim().isEmpty()) {
          continue;
        }
        JsonNode node = objectMapper.readTree(json);
        if (node instanceof ObjectNode && node.has("name") && node.get("name").isTextual()) {
          String rawName = node.get("name").asText();
          String trimmed = rawName.trim();
          if (!trimmed.isEmpty() && !trimmed.equals(rawName)) {
            ((ObjectNode) node).put("name", trimmed);
            updates.add(new String[] {id, objectMapper.writeValueAsString(node)});
          }
        }
      }
    } catch (Exception e) {
      logger.warn("Failed to scan assets for name normalization", e);
      return;
    }

    if (updates.isEmpty()) {
      return;
    }
    try (PreparedStatement pstmt =
        context
            .getConnection()
            .prepareStatement("UPDATE assets SET json_data = ? WHERE entity_id = ?")) {
      for (String[] entry : updates) {
        pstmt.setString(1, entry[1]);
        pstmt.setString(2, entry[0]);
        pstmt.addBatch();
      }
      pstmt.executeBatch();
    } catch (Exception e) {
      logger.warn("Failed to update normalized asset names", e);
    }
  }
}
