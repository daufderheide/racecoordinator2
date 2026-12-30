package com.antigravity.handlers;

import com.antigravity.auth.Role;
import com.antigravity.context.DatabaseContext;
import com.antigravity.models.CustomRotationSet;
import com.antigravity.repository.SqliteRepository;
import com.antigravity.util.GlobalIds;
import com.antigravity.util.NameNormalizer;
import io.javalin.Javalin;
import io.javalin.http.Context;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/** REST endpoints for managing first-class {@link CustomRotationSet} records. */
public class CustomRotationTaskHandler {
  private static final Logger logger = LoggerFactory.getLogger(CustomRotationTaskHandler.class);

  private final DatabaseContext databaseContext;
  private final SqliteRepository<CustomRotationSet> repository;

  public CustomRotationTaskHandler(DatabaseContext databaseContext, Javalin app) {
    this.databaseContext = databaseContext;
    this.repository =
        new SqliteRepository<>(databaseContext, "custom_rotations", CustomRotationSet.class);

    app.get("/api/custom-rotations", this::listCustomRotations, Role.VIEWER);
    app.get("/api/custom-rotations/{id}", this::getCustomRotation, Role.VIEWER);
    app.post("/api/custom-rotations", this::createCustomRotation, Role.DIRECTOR);
    app.put("/api/custom-rotations/{id}", this::updateCustomRotation, Role.DIRECTOR);
    app.delete("/api/custom-rotations/{id}", this::deleteCustomRotation, Role.DIRECTOR);
    app.post("/api/custom-rotations/{id}/duplicate", this::duplicateCustomRotation, Role.DIRECTOR);
  }

  void listCustomRotations(Context ctx) {
    try {
      databaseContext.ensureTable("custom_rotations");
      ctx.json(repository.findAll());
    } catch (Exception e) {
      logger.error("Error listing custom rotations", e);
      ctx.status(500).result("Error listing custom rotations: " + e.getMessage());
    }
  }

  void getCustomRotation(Context ctx) {
    try {
      String id = ctx.pathParam("id");
      CustomRotationSet set = repository.findByEntityId(id);
      if (set == null) {
        ctx.status(404).result("Custom rotation set not found");
        return;
      }
      ctx.json(set);
    } catch (Exception e) {
      logger.error("Error retrieving custom rotation set", e);
      ctx.status(500).result("Error retrieving custom rotation set: " + e.getMessage());
    }
  }

  void createCustomRotation(Context ctx) {
    try {
      CustomRotationSet incoming =
          DatabaseHandlerUtils.bodyAsClassWithId(ctx.body(), CustomRotationSet.class);
      String name = NameNormalizer.trim(incoming.getName());
      if (name == null || name.isEmpty()) {
        ctx.status(400).result("Custom rotation set name must not be empty");
        return;
      }
      if (hasNameCollision(name, null)) {
        ctx.status(409).result("Custom rotation set name already exists");
        return;
      }
      String entityId = incoming.getEntityId();
      if (entityId == null || entityId.trim().isEmpty() || "new".equals(entityId)) {
        entityId = GlobalIds.newUid();
      }
      CustomRotationSet created =
          CustomRotationSet.Builder.from(incoming)
              .withName(name)
              .withNumLanes(incoming.getNumLanes() > 0 ? incoming.getNumLanes() : 4)
              .withEntityId(entityId)
              .withId(null)
              .build();
      repository.insert(created);
      ctx.status(201).json(created);
    } catch (Exception e) {
      logger.error("Error creating custom rotation set", e);
      ctx.status(500).result("Error creating custom rotation set: " + e.getMessage());
    }
  }

  void updateCustomRotation(Context ctx) {
    try {
      String id = ctx.pathParam("id");
      CustomRotationSet incoming =
          DatabaseHandlerUtils.bodyAsClassWithId(ctx.body(), CustomRotationSet.class);
      String name = NameNormalizer.trim(incoming.getName());
      if (name == null || name.isEmpty()) {
        ctx.status(400).result("Custom rotation set name must not be empty");
        return;
      }
      if (hasNameCollision(name, id)) {
        ctx.status(409).result("Custom rotation set name already exists");
        return;
      }
      CustomRotationSet current = repository.findByEntityId(id);
      if (current == null) {
        ctx.status(404).result("Custom rotation set not found");
        return;
      }
      CustomRotationSet updated =
          CustomRotationSet.Builder.from(incoming)
              .withName(name)
              .withNumLanes(
                  incoming.getNumLanes() > 0 ? incoming.getNumLanes() : current.getNumLanes())
              .withEntityId(id)
              .withId(null)
              .build();
      repository.replace(id, updated);
      ctx.json(updated);
    } catch (Exception e) {
      logger.error("Error updating custom rotation set", e);
      ctx.status(500).result("Error updating custom rotation set: " + e.getMessage());
    }
  }

  void deleteCustomRotation(Context ctx) {
    try {
      String id = ctx.pathParam("id");
      CustomRotationSet existing = repository.findByEntityId(id);
      if (existing == null) {
        ctx.status(404).result("Custom rotation set not found");
        return;
      }
      repository.delete(id);
      ctx.status(204);
    } catch (Exception e) {
      logger.error("Error deleting custom rotation set", e);
      ctx.status(500).result("Error deleting custom rotation set: " + e.getMessage());
    }
  }

  void duplicateCustomRotation(Context ctx) {
    try {
      String id = ctx.pathParam("id");
      CustomRotationSet source = repository.findByEntityId(id);
      if (source == null) {
        ctx.status(404).result("Custom rotation set not found");
        return;
      }
      String requestedName = NameNormalizer.trim(ctx.queryParam("name"));
      String copyName =
          (requestedName != null && !requestedName.isEmpty())
              ? generateUniqueName(requestedName)
              : generateUniqueCopyName(source.getName());
      CustomRotationSet copy =
          CustomRotationSet.Builder.from(source)
              .withName(copyName)
              .withEntityId(GlobalIds.newUid())
              .withId(null)
              .build();
      repository.insert(copy);
      ctx.status(201).json(copy);
    } catch (Exception e) {
      logger.error("Error duplicating custom rotation set", e);
      ctx.status(500).result("Error duplicating custom rotation set: " + e.getMessage());
    }
  }

  private boolean hasNameCollision(String name, String excludeId) {
    List<CustomRotationSet> existing = repository.findAll();
    return existing.stream()
        .anyMatch(
            set ->
                (excludeId == null || !excludeId.equals(set.getEntityId()))
                    && set.getName() != null
                    && set.getName().trim().equalsIgnoreCase(name));
  }

  private String generateUniqueCopyName(String sourceName) {
    String trimmed = NameNormalizer.trimToEmpty(sourceName);
    String base = (trimmed.isEmpty() ? "Custom Rotation Set" : trimmed) + " (Copy)";
    return generateUniqueName(base);
  }

  private String generateUniqueName(String baseName) {
    String candidate = baseName;
    int suffix = 2;
    while (hasNameCollision(candidate, null)) {
      if (baseName.endsWith(" (Copy)")) {
        String prefix = baseName.substring(0, baseName.length() - " (Copy)".length());
        candidate = prefix + " (Copy " + suffix + ")";
      } else {
        candidate = baseName + " " + suffix;
      }
      suffix++;
    }
    return candidate;
  }
}
