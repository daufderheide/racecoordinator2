package com.antigravity.models;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.Objects;

/**
 * Defines a single pit / Compulsory Pit Stop (CPS) window interval within a heat or race.
 *
 * <p>For {@code ELAPSED_TIME} and {@code COMPLETED_LAPS}, {@code openValue < closeValue}. For
 * {@code REMAINING_TIME} (countdown), {@code openValue > closeValue}.
 */
public class PitWindow {

  @JsonProperty("open_value")
  @JsonAlias("openValue")
  private final double openValue;

  @JsonProperty("close_value")
  @JsonAlias("closeValue")
  private final double closeValue;

  public PitWindow() {
    this(0.0, 0.0);
  }

  @JsonCreator
  public PitWindow(
      @JsonProperty("open_value") @JsonAlias("openValue") Double openValue,
      @JsonProperty("close_value") @JsonAlias("closeValue") Double closeValue) {
    this.openValue = openValue != null ? openValue : 0.0;
    this.closeValue = closeValue != null ? closeValue : 0.0;
  }

  public double getOpenValue() {
    return openValue;
  }

  public double getCloseValue() {
    return closeValue;
  }

  @Override
  public boolean equals(Object o) {
    if (this == o) return true;
    if (!(o instanceof PitWindow)) return false;
    PitWindow pitWindow = (PitWindow) o;
    return Double.compare(pitWindow.openValue, openValue) == 0
        && Double.compare(pitWindow.closeValue, closeValue) == 0;
  }

  @Override
  public int hashCode() {
    return Objects.hash(openValue, closeValue);
  }
}
