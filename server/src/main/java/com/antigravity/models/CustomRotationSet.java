package com.antigravity.models;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * First-class custom rotation set persisted in the {@code custom_rotations} collection, holding a
 * named track lane count and per-driver-count heat rotation plans.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public class CustomRotationSet extends Model {

  @JsonProperty("name")
  private final String name;

  @JsonProperty("num_lanes")
  @JsonAlias("numLanes")
  private final int numLanes;

  @JsonProperty("custom_rotations")
  @JsonAlias({"customRotations", "rotations"})
  private final List<CustomRotation> customRotations;

  public CustomRotationSet() {
    super(null, null);
    this.name = "";
    this.numLanes = 4;
    this.customRotations = Collections.emptyList();
  }

  @JsonCreator
  public CustomRotationSet(
      @JsonProperty("name") String name,
      @JsonProperty("num_lanes") @JsonAlias("numLanes") Integer numLanes,
      @JsonProperty("custom_rotations") @JsonAlias({"customRotations", "rotations"})
          List<CustomRotation> customRotations,
      @JsonProperty("entity_id") @JsonAlias("entityId") String entityId,
      @JsonProperty("_id") String id) {
    super(id, entityId);
    this.name = name != null ? name : "";
    this.numLanes = numLanes != null ? numLanes : 4;
    this.customRotations =
        customRotations != null
            ? Collections.unmodifiableList(new ArrayList<>(customRotations))
            : Collections.emptyList();
  }

  public String getName() {
    return name;
  }

  public int getNumLanes() {
    return numLanes;
  }

  public List<CustomRotation> getCustomRotations() {
    return customRotations;
  }

  public static class Builder {
    private String name = "";
    private int numLanes = 4;
    private List<CustomRotation> customRotations = new ArrayList<>();
    private String entityId;
    private String id;

    public static Builder from(CustomRotationSet other) {
      Builder builder = new Builder();
      if (other != null) {
        builder.name = other.getName();
        builder.numLanes = other.getNumLanes();
        builder.customRotations =
            other.getCustomRotations() != null
                ? new ArrayList<>(other.getCustomRotations())
                : new ArrayList<>();
        builder.entityId = other.getEntityId();
        builder.id = other.getId();
      }
      return builder;
    }

    public Builder withName(String name) {
      this.name = name != null ? name : "";
      return this;
    }

    public Builder withNumLanes(int numLanes) {
      this.numLanes = numLanes;
      return this;
    }

    public Builder withCustomRotations(List<CustomRotation> customRotations) {
      this.customRotations =
          customRotations != null ? new ArrayList<>(customRotations) : new ArrayList<>();
      return this;
    }

    public Builder withEntityId(String entityId) {
      this.entityId = entityId;
      return this;
    }

    public Builder withId(String id) {
      this.id = id;
      return this;
    }

    public CustomRotationSet build() {
      return new CustomRotationSet(name, numLanes, customRotations, entityId, id);
    }
  }
}
