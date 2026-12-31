package com.antigravity.models;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Objects;

/**
 * Shared pit window, fuel carryover, Compulsory Pit Stop (CPS), and penalty configuration for a
 * race (shared across both analog and digital fuel).
 *
 * <p>All options default to disabled/zero so existing refueling behavior is preserved by default.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public class PitOptions {

  public enum PitScope {
    PER_HEAT,
    ENTIRE_RACE
  }

  public enum PitWindowBasis {
    ELAPSED_TIME,
    REMAINING_TIME,
    COMPLETED_LAPS
  }

  public enum PitPenaltyType {
    NONE,
    WARNING,
    TIME,
    LAP,
    LANE_POWER,
    DISQUALIFY
  }

  public static final double DEFAULT_NOTIFICATION_DURATION_SECONDS = 5.0;

  @JsonProperty("scope")
  @JsonAlias("pitScope")
  private final PitScope scope;

  @JsonProperty("pit_window_enabled")
  @JsonAlias("pitWindowEnabled")
  private final boolean pitWindowEnabled;

  @JsonProperty("window_basis")
  @JsonAlias("windowBasis")
  private final PitWindowBasis windowBasis;

  @JsonProperty("windows")
  private final List<PitWindow> windows;

  @JsonProperty("enforce_window_on_refuel")
  @JsonAlias("enforceWindowOnRefuel")
  private final boolean enforceWindowOnRefuel;

  @JsonProperty("allow_active_stop_to_finish")
  @JsonAlias("allowActiveStopToFinish")
  private final boolean allowActiveStopToFinish;

  @JsonProperty("stop_refuel_on_race_timer_zero")
  @JsonAlias("stopRefuelOnRaceTimerZero")
  private final boolean stopRefuelOnRaceTimerZero;

  @JsonProperty("window_advance_warning_seconds")
  @JsonAlias("windowAdvanceWarningSeconds")
  private final double windowAdvanceWarningSeconds;

  @JsonProperty("notification_duration_seconds")
  @JsonAlias("notificationDurationSeconds")
  private final double notificationDurationSeconds;

  @JsonProperty("min_laps_before_refuel")
  @JsonAlias("minLapsBeforeRefuel")
  private final int minLapsBeforeRefuel;

  @JsonProperty("min_elapsed_time_before_refuel")
  @JsonAlias("minElapsedTimeBeforeRefuel")
  private final double minElapsedTimeBeforeRefuel;

  @JsonProperty("recovery_fuel_pct")
  @JsonAlias("recoveryFuelPct")
  private final double recoveryFuelPct;

  @JsonProperty("cps_enabled")
  @JsonAlias("cpsEnabled")
  private final boolean cpsEnabled;

  @JsonProperty("required_stops")
  @JsonAlias("requiredStops")
  private final int requiredStops;

  @JsonProperty("cps_per_window")
  @JsonAlias("cpsPerWindow")
  private final boolean cpsPerWindow;

  @JsonProperty("cps_min_stationary_seconds")
  @JsonAlias("cpsMinStationarySeconds")
  private final double cpsMinStationarySeconds;

  @JsonProperty("cps_min_fuel_added")
  @JsonAlias("cpsMinFuelAdded")
  private final double cpsMinFuelAdded;

  @JsonProperty("cps_min_fuel_added_is_pct")
  @JsonAlias("cpsMinFuelAddedIsPct")
  private final boolean cpsMinFuelAddedIsPct;

  @JsonProperty("cps_require_window")
  @JsonAlias("cpsRequireWindow")
  private final boolean cpsRequireWindow;

  @JsonProperty("cps_penalty_type")
  @JsonAlias("cpsPenaltyType")
  private final PitPenaltyType cpsPenaltyType;

  @JsonProperty("cps_penalty_value")
  @JsonAlias("cpsPenaltyValue")
  private final double cpsPenaltyValue;

  @JsonProperty("outside_window_penalty_type")
  @JsonAlias("outsideWindowPenaltyType")
  private final PitPenaltyType outsideWindowPenaltyType;

  @JsonProperty("outside_window_penalty_value")
  @JsonAlias("outsideWindowPenaltyValue")
  private final double outsideWindowPenaltyValue;

  public PitOptions() {
    this(
        null, null, null, null, null, null, null, null, null, null, null, null, null, null, null,
        null, null, null, null, null, null, null, null);
  }

  @JsonCreator
  public PitOptions(
      @JsonProperty("scope") @JsonAlias("pitScope") PitScope scope,
      @JsonProperty("pit_window_enabled") @JsonAlias("pitWindowEnabled") Boolean pitWindowEnabled,
      @JsonProperty("window_basis") @JsonAlias("windowBasis") PitWindowBasis windowBasis,
      @JsonProperty("windows") List<PitWindow> windows,
      @JsonProperty("enforce_window_on_refuel") @JsonAlias("enforceWindowOnRefuel")
          Boolean enforceWindowOnRefuel,
      @JsonProperty("allow_active_stop_to_finish") @JsonAlias("allowActiveStopToFinish")
          Boolean allowActiveStopToFinish,
      @JsonProperty("stop_refuel_on_race_timer_zero") @JsonAlias("stopRefuelOnRaceTimerZero")
          Boolean stopRefuelOnRaceTimerZero,
      @JsonProperty("window_advance_warning_seconds") @JsonAlias("windowAdvanceWarningSeconds")
          Double windowAdvanceWarningSeconds,
      @JsonProperty("notification_duration_seconds") @JsonAlias("notificationDurationSeconds")
          Double notificationDurationSeconds,
      @JsonProperty("min_laps_before_refuel") @JsonAlias("minLapsBeforeRefuel")
          Integer minLapsBeforeRefuel,
      @JsonProperty("min_elapsed_time_before_refuel") @JsonAlias("minElapsedTimeBeforeRefuel")
          Double minElapsedTimeBeforeRefuel,
      @JsonProperty("recovery_fuel_pct") @JsonAlias("recoveryFuelPct") Double recoveryFuelPct,
      @JsonProperty("cps_enabled") @JsonAlias("cpsEnabled") Boolean cpsEnabled,
      @JsonProperty("required_stops") @JsonAlias("requiredStops") Integer requiredStops,
      @JsonProperty("cps_per_window") @JsonAlias("cpsPerWindow") Boolean cpsPerWindow,
      @JsonProperty("cps_min_stationary_seconds") @JsonAlias("cpsMinStationarySeconds")
          Double cpsMinStationarySeconds,
      @JsonProperty("cps_min_fuel_added") @JsonAlias("cpsMinFuelAdded") Double cpsMinFuelAdded,
      @JsonProperty("cps_min_fuel_added_is_pct") @JsonAlias("cpsMinFuelAddedIsPct")
          Boolean cpsMinFuelAddedIsPct,
      @JsonProperty("cps_require_window") @JsonAlias("cpsRequireWindow") Boolean cpsRequireWindow,
      @JsonProperty("cps_penalty_type") @JsonAlias("cpsPenaltyType") PitPenaltyType cpsPenaltyType,
      @JsonProperty("cps_penalty_value") @JsonAlias("cpsPenaltyValue") Double cpsPenaltyValue,
      @JsonProperty("outside_window_penalty_type") @JsonAlias("outsideWindowPenaltyType")
          PitPenaltyType outsideWindowPenaltyType,
      @JsonProperty("outside_window_penalty_value") @JsonAlias("outsideWindowPenaltyValue")
          Double outsideWindowPenaltyValue) {
    this.scope = scope != null ? scope : PitScope.PER_HEAT;
    this.pitWindowEnabled = Boolean.TRUE.equals(pitWindowEnabled);
    this.windowBasis = windowBasis != null ? windowBasis : PitWindowBasis.ELAPSED_TIME;
    this.windows =
        windows != null
            ? Collections.unmodifiableList(new ArrayList<>(windows))
            : Collections.emptyList();
    this.enforceWindowOnRefuel = Boolean.TRUE.equals(enforceWindowOnRefuel);
    this.allowActiveStopToFinish = allowActiveStopToFinish != null ? allowActiveStopToFinish : true;
    this.stopRefuelOnRaceTimerZero = Boolean.TRUE.equals(stopRefuelOnRaceTimerZero);
    this.windowAdvanceWarningSeconds =
        windowAdvanceWarningSeconds != null ? Math.max(0.0, windowAdvanceWarningSeconds) : 0.0;
    this.notificationDurationSeconds =
        notificationDurationSeconds != null
            ? Math.max(0.0, notificationDurationSeconds)
            : DEFAULT_NOTIFICATION_DURATION_SECONDS;
    this.minLapsBeforeRefuel = minLapsBeforeRefuel != null ? Math.max(0, minLapsBeforeRefuel) : 0;
    this.minElapsedTimeBeforeRefuel =
        minElapsedTimeBeforeRefuel != null ? Math.max(0.0, minElapsedTimeBeforeRefuel) : 0.0;
    this.recoveryFuelPct =
        recoveryFuelPct != null ? Math.max(0.0, Math.min(100.0, recoveryFuelPct)) : 0.0;
    this.cpsEnabled = Boolean.TRUE.equals(cpsEnabled);
    this.requiredStops = requiredStops != null ? Math.max(1, requiredStops) : 1;
    this.cpsPerWindow = Boolean.TRUE.equals(cpsPerWindow);
    this.cpsMinStationarySeconds =
        cpsMinStationarySeconds != null ? Math.max(0.0, cpsMinStationarySeconds) : 0.0;
    this.cpsMinFuelAdded = cpsMinFuelAdded != null ? Math.max(0.0, cpsMinFuelAdded) : 0.0;
    this.cpsMinFuelAddedIsPct = Boolean.TRUE.equals(cpsMinFuelAddedIsPct);
    this.cpsRequireWindow = cpsRequireWindow != null ? cpsRequireWindow : true;
    this.cpsPenaltyType = cpsPenaltyType != null ? cpsPenaltyType : PitPenaltyType.WARNING;
    this.cpsPenaltyValue = cpsPenaltyValue != null ? Math.max(0.0, cpsPenaltyValue) : 0.0;
    this.outsideWindowPenaltyType =
        outsideWindowPenaltyType != null ? outsideWindowPenaltyType : PitPenaltyType.NONE;
    this.outsideWindowPenaltyValue =
        outsideWindowPenaltyValue != null ? Math.max(0.0, outsideWindowPenaltyValue) : 0.0;
  }

  public PitScope getScope() {
    return scope;
  }

  public boolean isPitWindowEnabled() {
    return pitWindowEnabled;
  }

  public PitWindowBasis getWindowBasis() {
    return windowBasis;
  }

  public List<PitWindow> getWindows() {
    return windows;
  }

  public boolean isEnforceWindowOnRefuel() {
    return enforceWindowOnRefuel;
  }

  public boolean isAllowActiveStopToFinish() {
    return allowActiveStopToFinish;
  }

  public boolean isStopRefuelOnRaceTimerZero() {
    return stopRefuelOnRaceTimerZero;
  }

  public double getWindowAdvanceWarningSeconds() {
    return windowAdvanceWarningSeconds;
  }

  public double getNotificationDurationSeconds() {
    return notificationDurationSeconds;
  }

  public int getMinLapsBeforeRefuel() {
    return minLapsBeforeRefuel;
  }

  public double getMinElapsedTimeBeforeRefuel() {
    return minElapsedTimeBeforeRefuel;
  }

  public double getRecoveryFuelPct() {
    return recoveryFuelPct;
  }

  public boolean isCpsEnabled() {
    return cpsEnabled;
  }

  public int getRequiredStops() {
    return requiredStops;
  }

  public boolean isCpsPerWindow() {
    return cpsPerWindow;
  }

  public double getCpsMinStationarySeconds() {
    return cpsMinStationarySeconds;
  }

  public double getCpsMinFuelAdded() {
    return cpsMinFuelAdded;
  }

  public boolean isCpsMinFuelAddedIsPct() {
    return cpsMinFuelAddedIsPct;
  }

  public boolean isCpsRequireWindow() {
    return cpsRequireWindow;
  }

  public PitPenaltyType getCpsPenaltyType() {
    return cpsPenaltyType;
  }

  public double getCpsPenaltyValue() {
    return cpsPenaltyValue;
  }

  public PitPenaltyType getOutsideWindowPenaltyType() {
    return outsideWindowPenaltyType;
  }

  public double getOutsideWindowPenaltyValue() {
    return outsideWindowPenaltyValue;
  }

  @JsonIgnore
  public int getEffectiveRequiredStops() {
    if (!cpsEnabled) {
      return 0;
    }
    if (cpsPerWindow && pitWindowEnabled && windows != null && !windows.isEmpty()) {
      return requiredStops * windows.size();
    }
    return requiredStops;
  }

  public static class Builder {
    private PitScope scope = PitScope.PER_HEAT;
    private boolean pitWindowEnabled = false;
    private PitWindowBasis windowBasis = PitWindowBasis.ELAPSED_TIME;
    private List<PitWindow> windows = new ArrayList<>();
    private boolean enforceWindowOnRefuel = false;
    private boolean allowActiveStopToFinish = true;
    private boolean stopRefuelOnRaceTimerZero = false;
    private double windowAdvanceWarningSeconds = 0.0;
    private double notificationDurationSeconds = DEFAULT_NOTIFICATION_DURATION_SECONDS;
    private int minLapsBeforeRefuel = 0;
    private double minElapsedTimeBeforeRefuel = 0.0;
    private double recoveryFuelPct = 0.0;
    private boolean cpsEnabled = false;
    private int requiredStops = 1;
    private boolean cpsPerWindow = false;
    private double cpsMinStationarySeconds = 0.0;
    private double cpsMinFuelAdded = 0.0;
    private boolean cpsMinFuelAddedIsPct = false;
    private boolean cpsRequireWindow = true;
    private PitPenaltyType cpsPenaltyType = PitPenaltyType.WARNING;
    private double cpsPenaltyValue = 0.0;
    private PitPenaltyType outsideWindowPenaltyType = PitPenaltyType.NONE;
    private double outsideWindowPenaltyValue = 0.0;

    public Builder from(PitOptions other) {
      if (other == null) {
        return this;
      }
      this.scope = other.getScope();
      this.pitWindowEnabled = other.isPitWindowEnabled();
      this.windowBasis = other.getWindowBasis();
      this.windows =
          other.getWindows() != null ? new ArrayList<>(other.getWindows()) : new ArrayList<>();
      this.enforceWindowOnRefuel = other.isEnforceWindowOnRefuel();
      this.allowActiveStopToFinish = other.isAllowActiveStopToFinish();
      this.stopRefuelOnRaceTimerZero = other.isStopRefuelOnRaceTimerZero();
      this.windowAdvanceWarningSeconds = other.getWindowAdvanceWarningSeconds();
      this.notificationDurationSeconds = other.getNotificationDurationSeconds();
      this.minLapsBeforeRefuel = other.getMinLapsBeforeRefuel();
      this.minElapsedTimeBeforeRefuel = other.getMinElapsedTimeBeforeRefuel();
      this.recoveryFuelPct = other.getRecoveryFuelPct();
      this.cpsEnabled = other.isCpsEnabled();
      this.requiredStops = other.getRequiredStops();
      this.cpsPerWindow = other.isCpsPerWindow();
      this.cpsMinStationarySeconds = other.getCpsMinStationarySeconds();
      this.cpsMinFuelAdded = other.getCpsMinFuelAdded();
      this.cpsMinFuelAddedIsPct = other.isCpsMinFuelAddedIsPct();
      this.cpsRequireWindow = other.isCpsRequireWindow();
      this.cpsPenaltyType = other.getCpsPenaltyType();
      this.cpsPenaltyValue = other.getCpsPenaltyValue();
      this.outsideWindowPenaltyType = other.getOutsideWindowPenaltyType();
      this.outsideWindowPenaltyValue = other.getOutsideWindowPenaltyValue();
      return this;
    }

    public Builder withScope(PitScope scope) {
      this.scope = scope;
      return this;
    }

    public Builder withPitWindowEnabled(boolean pitWindowEnabled) {
      this.pitWindowEnabled = pitWindowEnabled;
      return this;
    }

    public Builder withWindowBasis(PitWindowBasis windowBasis) {
      this.windowBasis = windowBasis;
      return this;
    }

    public Builder withWindows(List<PitWindow> windows) {
      this.windows = windows != null ? new ArrayList<>(windows) : new ArrayList<>();
      return this;
    }

    public Builder withEnforceWindowOnRefuel(boolean enforceWindowOnRefuel) {
      this.enforceWindowOnRefuel = enforceWindowOnRefuel;
      return this;
    }

    public Builder withAllowActiveStopToFinish(boolean allowActiveStopToFinish) {
      this.allowActiveStopToFinish = allowActiveStopToFinish;
      return this;
    }

    public Builder withStopRefuelOnRaceTimerZero(boolean stopRefuelOnRaceTimerZero) {
      this.stopRefuelOnRaceTimerZero = stopRefuelOnRaceTimerZero;
      return this;
    }

    public Builder withWindowAdvanceWarningSeconds(double windowAdvanceWarningSeconds) {
      this.windowAdvanceWarningSeconds = windowAdvanceWarningSeconds;
      return this;
    }

    public Builder withNotificationDurationSeconds(double notificationDurationSeconds) {
      this.notificationDurationSeconds = notificationDurationSeconds;
      return this;
    }

    public Builder withMinLapsBeforeRefuel(int minLapsBeforeRefuel) {
      this.minLapsBeforeRefuel = minLapsBeforeRefuel;
      return this;
    }

    public Builder withMinElapsedTimeBeforeRefuel(double minElapsedTimeBeforeRefuel) {
      this.minElapsedTimeBeforeRefuel = minElapsedTimeBeforeRefuel;
      return this;
    }

    public Builder withRecoveryFuelPct(double recoveryFuelPct) {
      this.recoveryFuelPct = recoveryFuelPct;
      return this;
    }

    public Builder withCpsEnabled(boolean cpsEnabled) {
      this.cpsEnabled = cpsEnabled;
      return this;
    }

    public Builder withRequiredStops(int requiredStops) {
      this.requiredStops = requiredStops;
      return this;
    }

    public Builder withCpsPerWindow(boolean cpsPerWindow) {
      this.cpsPerWindow = cpsPerWindow;
      return this;
    }

    public Builder withCpsMinStationarySeconds(double cpsMinStationarySeconds) {
      this.cpsMinStationarySeconds = cpsMinStationarySeconds;
      return this;
    }

    public Builder withCpsMinFuelAdded(double cpsMinFuelAdded) {
      this.cpsMinFuelAdded = cpsMinFuelAdded;
      return this;
    }

    public Builder withCpsMinFuelAddedIsPct(boolean cpsMinFuelAddedIsPct) {
      this.cpsMinFuelAddedIsPct = cpsMinFuelAddedIsPct;
      return this;
    }

    public Builder withCpsRequireWindow(boolean cpsRequireWindow) {
      this.cpsRequireWindow = cpsRequireWindow;
      return this;
    }

    public Builder withCpsPenaltyType(PitPenaltyType cpsPenaltyType) {
      this.cpsPenaltyType = cpsPenaltyType;
      return this;
    }

    public Builder withCpsPenaltyValue(double cpsPenaltyValue) {
      this.cpsPenaltyValue = cpsPenaltyValue;
      return this;
    }

    public Builder withOutsideWindowPenaltyType(PitPenaltyType outsideWindowPenaltyType) {
      this.outsideWindowPenaltyType = outsideWindowPenaltyType;
      return this;
    }

    public Builder withOutsideWindowPenaltyValue(double outsideWindowPenaltyValue) {
      this.outsideWindowPenaltyValue = outsideWindowPenaltyValue;
      return this;
    }

    public PitOptions build() {
      return new PitOptions(
          scope,
          pitWindowEnabled,
          windowBasis,
          windows,
          enforceWindowOnRefuel,
          allowActiveStopToFinish,
          stopRefuelOnRaceTimerZero,
          windowAdvanceWarningSeconds,
          notificationDurationSeconds,
          minLapsBeforeRefuel,
          minElapsedTimeBeforeRefuel,
          recoveryFuelPct,
          cpsEnabled,
          requiredStops,
          cpsPerWindow,
          cpsMinStationarySeconds,
          cpsMinFuelAdded,
          cpsMinFuelAddedIsPct,
          cpsRequireWindow,
          cpsPenaltyType,
          cpsPenaltyValue,
          outsideWindowPenaltyType,
          outsideWindowPenaltyValue);
    }
  }

  @Override
  public boolean equals(Object o) {
    if (this == o) return true;
    if (!(o instanceof PitOptions)) return false;
    PitOptions that = (PitOptions) o;
    return pitWindowEnabled == that.pitWindowEnabled
        && enforceWindowOnRefuel == that.enforceWindowOnRefuel
        && allowActiveStopToFinish == that.allowActiveStopToFinish
        && stopRefuelOnRaceTimerZero == that.stopRefuelOnRaceTimerZero
        && Double.compare(that.windowAdvanceWarningSeconds, windowAdvanceWarningSeconds) == 0
        && Double.compare(that.notificationDurationSeconds, notificationDurationSeconds) == 0
        && minLapsBeforeRefuel == that.minLapsBeforeRefuel
        && Double.compare(that.minElapsedTimeBeforeRefuel, minElapsedTimeBeforeRefuel) == 0
        && Double.compare(that.recoveryFuelPct, recoveryFuelPct) == 0
        && cpsEnabled == that.cpsEnabled
        && requiredStops == that.requiredStops
        && cpsPerWindow == that.cpsPerWindow
        && Double.compare(that.cpsMinStationarySeconds, cpsMinStationarySeconds) == 0
        && Double.compare(that.cpsMinFuelAdded, cpsMinFuelAdded) == 0
        && cpsMinFuelAddedIsPct == that.cpsMinFuelAddedIsPct
        && cpsRequireWindow == that.cpsRequireWindow
        && Double.compare(that.cpsPenaltyValue, cpsPenaltyValue) == 0
        && Double.compare(that.outsideWindowPenaltyValue, outsideWindowPenaltyValue) == 0
        && scope == that.scope
        && windowBasis == that.windowBasis
        && Objects.equals(windows, that.windows)
        && cpsPenaltyType == that.cpsPenaltyType
        && outsideWindowPenaltyType == that.outsideWindowPenaltyType;
  }

  @Override
  public int hashCode() {
    return Objects.hash(
        scope,
        pitWindowEnabled,
        windowBasis,
        windows,
        enforceWindowOnRefuel,
        allowActiveStopToFinish,
        stopRefuelOnRaceTimerZero,
        windowAdvanceWarningSeconds,
        notificationDurationSeconds,
        minLapsBeforeRefuel,
        minElapsedTimeBeforeRefuel,
        recoveryFuelPct,
        cpsEnabled,
        requiredStops,
        cpsPerWindow,
        cpsMinStationarySeconds,
        cpsMinFuelAdded,
        cpsMinFuelAddedIsPct,
        cpsRequireWindow,
        cpsPenaltyType,
        cpsPenaltyValue,
        outsideWindowPenaltyType,
        outsideWindowPenaltyValue);
  }
}
