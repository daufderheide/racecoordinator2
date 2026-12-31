package com.antigravity.race;

import com.antigravity.converters.HeatConverter;
import com.antigravity.models.FuelOptions;
import com.antigravity.models.HeatScoring;
import com.antigravity.models.HeatScoring.FinishMethod;
import com.antigravity.models.PitOptions;
import com.antigravity.models.PitOptions.PitPenaltyType;
import com.antigravity.models.PitOptions.PitScope;
import com.antigravity.models.PitOptions.PitWindowBasis;
import com.antigravity.models.PitWindow;
import com.antigravity.proto.CarData;
import com.antigravity.proto.PitWindowStatus;
import com.antigravity.proto.RaceData;
import com.antigravity.proto.RaceFlag;
import com.antigravity.protocols.CarLocation;
import com.antigravity.race.states.HeatOver;
import com.antigravity.race.states.IRaceState;
import com.antigravity.race.states.NotStarted;
import com.antigravity.race.states.RaceOver;
import com.antigravity.race.states.Racing;
import com.antigravity.race.states.Starting;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Manages pit windows, fuel carryover restrictions, Compulsory Pit Stops (CPS), and pit penalties
 * across both analog and digital fuel races (and non-fuel CPS races).
 */
public class PitStopManager {

  private static final Logger logger = LoggerFactory.getLogger(PitStopManager.class);
  private static final double EPSILON = 1e-6;

  private Race race;
  private boolean[] inPit = new boolean[0];
  private boolean[] pitVisitCountedAsCps = new boolean[0];
  private double[] pitVisitDuration = new double[0];
  private double[] pitVisitStartFuel = new double[0];
  private boolean[] outsideWindowPenalizedThisVisit = new boolean[0];
  private boolean[] refuelStartedInsideWindow = new boolean[0];

  private double heatElapsedSeconds = 0.0;
  private double raceElapsedSeconds = 0.0;
  private PitWindowStatus currentWindowStatus = PitWindowStatus.PIT_WINDOW_DISABLED;
  private double windowRemainingSeconds = 0.0;
  private int windowRemainingLaps = 0;
  private int activeWindowIndex = 0;
  private double notificationRemainingSeconds = 0.0;
  private PitWindowStatus lastNotifiedEdgeStatus = PitWindowStatus.PIT_WINDOW_DISABLED;
  private int lastNotifiedWindowIndex = 0;
  private final java.util.Set<String> evaluatedHeatKeys = new java.util.HashSet<>();
  private boolean raceEndPenaltiesEvaluated = false;

  public PitStopManager(Race race) {
    this.race = race;
  }

  public void setRace(Race race) {
    this.race = race;
  }

  public PitOptions getPitOptions() {
    if (race == null
        || race.getRaceModel() == null
        || race.getRaceModel().getPitOptions() == null) {
      return new PitOptions();
    }
    return race.getRaceModel().getPitOptions();
  }

  public void initializeHeat(int laneCount) {
    int n = Math.max(0, laneCount);
    this.inPit = new boolean[n];
    this.pitVisitCountedAsCps = new boolean[n];
    this.pitVisitDuration = new double[n];
    this.pitVisitStartFuel = new double[n];
    this.outsideWindowPenalizedThisVisit = new boolean[n];
    this.refuelStartedInsideWindow = new boolean[n];
    this.heatElapsedSeconds = 0.0;
    this.notificationRemainingSeconds = 0.0;
    this.lastNotifiedEdgeStatus = PitWindowStatus.PIT_WINDOW_DISABLED;
    this.lastNotifiedWindowIndex = 0;
    syncDriverCpsTargets();
    evaluatePitWindow();
  }

  public void resetLane(int lane) {
    if (lane >= 0 && lane < inPit.length) {
      inPit[lane] = false;
      pitVisitCountedAsCps[lane] = false;
      pitVisitDuration[lane] = 0.0;
      pitVisitStartFuel[lane] = 0.0;
      outsideWindowPenalizedThisVisit[lane] = false;
      refuelStartedInsideWindow[lane] = false;
    }
  }

  public void resetForHeatRestart() {
    for (int i = 0; i < inPit.length; i++) {
      resetLane(i);
    }
    this.heatElapsedSeconds = 0.0;
    this.notificationRemainingSeconds = 0.0;
    this.lastNotifiedEdgeStatus = PitWindowStatus.PIT_WINDOW_DISABLED;
    this.lastNotifiedWindowIndex = 0;
    if (race != null && race.getCurrentHeat() != null) {
      evaluatedHeatKeys.remove(buildHeatEvalKey(race.getCurrentHeat()));
    }
    syncDriverCpsTargets();
    evaluatePitWindow();
  }

  public void clearTransientPitState() {
    for (int i = 0; i < inPit.length; i++) {
      inPit[i] = false;
      pitVisitCountedAsCps[i] = false;
      pitVisitDuration[i] = 0.0;
      outsideWindowPenalizedThisVisit[i] = false;
      refuelStartedInsideWindow[i] = false;
    }
  }

  public void changeLane(int from, int to) {
    if (from < 0 || to < 0 || from >= inPit.length || to >= inPit.length) {
      return;
    }
    boolean tmpInPit = inPit[from];
    inPit[from] = inPit[to];
    inPit[to] = tmpInPit;

    boolean tmpCounted = pitVisitCountedAsCps[from];
    pitVisitCountedAsCps[from] = pitVisitCountedAsCps[to];
    pitVisitCountedAsCps[to] = tmpCounted;

    double tmpDur = pitVisitDuration[from];
    pitVisitDuration[from] = pitVisitDuration[to];
    pitVisitDuration[to] = tmpDur;

    double tmpStartFuel = pitVisitStartFuel[from];
    pitVisitStartFuel[from] = pitVisitStartFuel[to];
    pitVisitStartFuel[to] = tmpStartFuel;

    boolean tmpPen = outsideWindowPenalizedThisVisit[from];
    outsideWindowPenalizedThisVisit[from] = outsideWindowPenalizedThisVisit[to];
    outsideWindowPenalizedThisVisit[to] = tmpPen;

    boolean tmpStartedIn = refuelStartedInsideWindow[from];
    refuelStartedInsideWindow[from] = refuelStartedInsideWindow[to];
    refuelStartedInsideWindow[to] = tmpStartedIn;
  }

  public void syncDriverCpsTargets() {
    if (race == null) {
      return;
    }
    PitOptions opts = getPitOptions();
    int effectiveRequired = opts.getEffectiveRequiredStops();
    int windowCount =
        opts.isPitWindowEnabled() && opts.getWindows() != null ? opts.getWindows().size() : 0;

    if (race.getDrivers() != null) {
      for (RaceParticipant p : race.getDrivers()) {
        if (p == null) {
          continue;
        }
        p.setCpsRequired(effectiveRequired);
        ensureWindowListSize(p.getCpsCompletedByWindow(), windowCount);
        p.setCpsSatisfied(isParticipantCpsSatisfied(p, opts));
      }
    }
    if (race.getCurrentHeat() != null && race.getCurrentHeat().getDrivers() != null) {
      for (DriverHeatData dhd : race.getCurrentHeat().getDrivers()) {
        if (dhd == null) {
          continue;
        }
        if (opts.getScope() == PitScope.ENTIRE_RACE && dhd.getDriver() != null) {
          syncHeatDataFromParticipant(dhd, dhd.getDriver());
        } else {
          dhd.setCpsRequired(effectiveRequired);
          ensureWindowListSize(dhd.getCpsCompletedByWindow(), windowCount);
          dhd.setCpsSatisfied(isHeatDriverCpsSatisfied(dhd, opts));
        }
      }
    }
  }

  private void syncHeatDataFromParticipant(DriverHeatData dhd, RaceParticipant p) {
    dhd.setCpsCompleted(p.getCpsCompleted());
    dhd.setCpsRequired(p.getCpsRequired());
    dhd.setCpsSatisfied(p.isCpsSatisfied());
    dhd.setPitPenaltyStatus(p.getPitPenaltyStatus());
    dhd.setCpsCompletedByWindow(p.getCpsCompletedByWindow());
  }

  public void tick(float delta) {
    if (race == null || race.getCurrentHeat() == null) {
      return;
    }
    if (!(race.getState() instanceof Racing)) {
      evaluatePitWindow();
      return;
    }
    heatElapsedSeconds += delta;
    raceElapsedSeconds += delta;
    if (notificationRemainingSeconds > 0) {
      notificationRemainingSeconds = Math.max(0.0, notificationRemainingSeconds - delta);
    }

    evaluatePitWindow();
    processPitPowerPenalties(delta);
    processCpsVisits(delta);
  }

  private void processPitPowerPenalties(float delta) {
    if (race.getCurrentHeat() == null || race.getCurrentHeat().getDrivers() == null) {
      return;
    }
    HeatExecutionManager em = race.getHeatExecutionManager();
    List<DriverHeatData> drivers = race.getCurrentHeat().getDrivers();
    for (int i = 0; i < drivers.size(); i++) {
      DriverHeatData dhd = drivers.get(i);
      if (dhd == null
          || dhd.isDisqualified()
          || (em != null && em.getFinishedLanes().contains(i))) {
        continue;
      }
      double rem = dhd.getRemainingPitPowerPenalty();
      if (rem > 0) {
        double next = Math.max(0.0, rem - delta);
        dhd.setRemainingPitPowerPenalty(next);
        if (next <= 0) {
          race.syncLanePowerWithState(race.isMainPower());
        } else {
          race.setLanePower(false, i);
        }
      }
    }
  }

  public void onPitDetection(int lane, boolean laneInPit, double currentFuel) {
    if (lane < 0 || lane >= inPit.length) {
      return;
    }
    boolean wasInPit = inPit[lane];
    inPit[lane] = laneInPit;
    if (laneInPit && !wasInPit) {
      pitVisitDuration[lane] = 0.0;
      pitVisitCountedAsCps[lane] = false;
      pitVisitStartFuel[lane] = currentFuel;
      outsideWindowPenalizedThisVisit[lane] = false;
      refuelStartedInsideWindow[lane] = isPitWindowCurrentlyOpen();
    } else if (!laneInPit && wasInPit) {
      pitVisitDuration[lane] = 0.0;
      pitVisitCountedAsCps[lane] = false;
      outsideWindowPenalizedThisVisit[lane] = false;
      refuelStartedInsideWindow[lane] = false;
      DriverHeatData dhd = getDriverHeatData(lane);
      if (dhd != null) {
        dhd.setPitStopElapsed(0.0);
        dhd.setPitRefuelBlocked(false);
      }
    }
  }

  public void markRefuelStarted(int lane) {
    if (lane >= 0 && lane < refuelStartedInsideWindow.length) {
      refuelStartedInsideWindow[lane] = isPitWindowCurrentlyOpen();
    }
  }

  /**
   * Determines whether refueling is permitted right now for {@code lane} according to {@link
   * PitOptions}. When no pit restrictions are configured, this always returns {@code true} during
   * active racing, preserving existing RC2 behavior.
   */
  public boolean isRefuelAllowed(
      int lane, DriverHeatData dhd, boolean isCurrentlyRefueling, boolean hasActiveStopPending) {
    if (race == null || dhd == null) {
      return false;
    }
    if (!(race.getState() instanceof Racing)) {
      return true;
    }
    PitOptions opts = getPitOptions();
    if (opts.isStopRefuelOnRaceTimerZero() && isAllowFinishPhaseActive()) {
      return false;
    }
    if (opts.getMinLapsBeforeRefuel() > 0 && dhd.getLapCount() < opts.getMinLapsBeforeRefuel()) {
      return false;
    }
    if (opts.getMinElapsedTimeBeforeRefuel() > 0
        && heatElapsedSeconds + EPSILON < opts.getMinElapsedTimeBeforeRefuel()) {
      return false;
    }
    if (opts.isPitWindowEnabled() && opts.isEnforceWindowOnRefuel()) {
      if (isPitWindowCurrentlyOpen()) {
        return true;
      }
      boolean activeStop = isCurrentlyRefueling || hasActiveStopPending;
      return opts.isAllowActiveStopToFinish()
          && activeStop
          && lane >= 0
          && lane < refuelStartedInsideWindow.length
          && refuelStartedInsideWindow[lane];
    }
    return true;
  }

  public void onRefuelAttemptBlocked(int lane, DriverHeatData dhd) {
    if (dhd == null) {
      return;
    }
    dhd.setPitRefuelBlocked(true);
    PitOptions opts = getPitOptions();
    if (opts.getOutsideWindowPenaltyType() == PitPenaltyType.NONE) {
      return;
    }
    if (lane >= 0
        && lane < outsideWindowPenalizedThisVisit.length
        && !outsideWindowPenalizedThisVisit[lane]) {
      outsideWindowPenalizedThisVisit[lane] = true;
      applyPenalty(
          dhd,
          lane,
          opts.getOutsideWindowPenaltyType(),
          opts.getOutsideWindowPenaltyValue(),
          false);
    }
  }

  public void clearRefuelBlocked(DriverHeatData dhd) {
    if (dhd != null) {
      dhd.setPitRefuelBlocked(false);
    }
  }

  public void broadcastLaneFuelCarData(
      int lane,
      DriverHeatData driverData,
      double fuelLevel,
      boolean isRefueling,
      boolean canRefuel,
      boolean blocked) {
    if (race == null || driverData == null) {
      return;
    }
    CarLocation currentLoc = driverData.getCurrentLocation();
    CarData.Builder msg =
        CarData.newBuilder()
            .setLane(lane)
            .setFuelLevel(fuelLevel)
            .setIsRefueling(isRefueling)
            .setCanRefuel(canRefuel)
            .setPitRefuelBlocked(blocked)
            .setPitStopElapsed(driverData.getPitStopElapsed())
            .setCpsCompleted(driverData.getCpsCompleted())
            .setCpsSatisfied(driverData.isCpsSatisfied())
            .setFlag(race.getState().getLaneFlagType(race, lane));
    if (currentLoc != null) {
      msg.setLocation(currentLoc.getValue());
    }
    CarData built = msg.build();
    driverData.setFlag(built.getFlag());
    race.broadcast(RaceData.newBuilder().setCarData(built).build());
  }

  private boolean isAllowFinishPhaseActive() {
    if (race == null || race.getRaceModel() == null) {
      return false;
    }
    HeatScoring scoring = race.getRaceModel().getHeatScoring();
    if (scoring != null
        && scoring.getFinishMethod() == FinishMethod.Timed
        && scoring.getFinishValue() > 0
        && race.getRaceTime() <= 0) {
      return true;
    }
    HeatExecutionManager em = race.getHeatExecutionManager();
    return em != null && (em.isAllowFinishDnfActive() || em.hasAnyNonDqFinishedDriver());
  }

  private void processCpsVisits(float delta) {
    PitOptions opts = getPitOptions();
    if (race == null
        || !(race.getState() instanceof Racing)
        || race.getCurrentHeat() == null
        || race.getCurrentHeat().getDrivers() == null) {
      return;
    }
    List<DriverHeatData> drivers = race.getCurrentHeat().getDrivers();
    HeatExecutionManager em = race.getHeatExecutionManager();
    for (int i = 0; i < drivers.size() && i < inPit.length; i++) {
      DriverHeatData dhd = drivers.get(i);
      if (dhd == null
          || dhd.isEmptyParticipant()
          || dhd.isDisqualified()
          || (em != null && em.getFinishedLanes().contains(i))) {
        continue;
      }
      if (!inPit[i]) {
        continue;
      }
      pitVisitDuration[i] += delta;
      dhd.setPitStopElapsed(pitVisitDuration[i]);

      if (!opts.isCpsEnabled() || pitVisitCountedAsCps[i]) {
        continue;
      }
      if (opts.isPitWindowEnabled() && opts.isCpsRequireWindow() && !isPitWindowCurrentlyOpen()) {
        continue;
      }
      if (pitVisitDuration[i] + EPSILON < opts.getCpsMinStationarySeconds()) {
        continue;
      }
      if (!hasAddedEnoughFuelForCps(dhd, i, opts)) {
        continue;
      }
      recordCpsCompletion(dhd, i, opts);
    }
  }

  private boolean hasAddedEnoughFuelForCps(DriverHeatData dhd, int lane, PitOptions opts) {
    double minFuel = opts.getCpsMinFuelAdded();
    if (minFuel <= 0) {
      return true;
    }
    FuelOptions fuelOptions = race != null ? race.getFuelOptions() : null;
    if (fuelOptions == null || !fuelOptions.isEnabled()) {
      return false;
    }
    double capacity = fuelOptions.getCapacity();
    double requiredDelta = opts.isCpsMinFuelAddedIsPct() ? (capacity * minFuel) / 100.0 : minFuel;
    double currentFuel = dhd.getDriver() != null ? dhd.getDriver().getFuelLevel() : 0.0;
    return (currentFuel - pitVisitStartFuel[lane]) + EPSILON >= requiredDelta;
  }

  private void recordCpsCompletion(DriverHeatData dhd, int lane, PitOptions opts) {
    pitVisitCountedAsCps[lane] = true;
    int windowIdx =
        isPitWindowCurrentlyOpen() && activeWindowIndex > 0 ? activeWindowIndex - 1 : -1;
    int windowCount =
        opts.isPitWindowEnabled() && opts.getWindows() != null ? opts.getWindows().size() : 0;

    if (opts.getScope() == PitScope.ENTIRE_RACE && dhd.getDriver() != null) {
      RaceParticipant p = dhd.getDriver();
      p.setCpsCompleted(p.getCpsCompleted() + 1);
      incrementWindowCount(p.getCpsCompletedByWindow(), windowIdx, windowCount);
      p.setCpsSatisfied(isParticipantCpsSatisfied(p, opts));
      syncHeatDataFromParticipant(dhd, p);
    } else {
      dhd.setCpsCompleted(dhd.getCpsCompleted() + 1);
      incrementWindowCount(dhd.getCpsCompletedByWindow(), windowIdx, windowCount);
      dhd.setCpsSatisfied(isHeatDriverCpsSatisfied(dhd, opts));
    }
    logger.info("Lane {} completed CPS ({}/{})", lane, dhd.getCpsCompleted(), dhd.getCpsRequired());
    race.broadcast(HeatConverter.toProto(race.getCurrentHeat(), new HashSet<>()));
  }

  private void incrementWindowCount(List<Integer> counts, int windowIdx, int windowCount) {
    if (windowCount <= 0 || windowIdx < 0) {
      return;
    }
    ensureWindowListSize(counts, windowCount);
    if (windowIdx < counts.size()) {
      counts.set(windowIdx, counts.get(windowIdx) + 1);
    }
  }

  private void ensureWindowListSize(List<Integer> counts, int size) {
    if (counts == null) {
      return;
    }
    while (counts.size() < size) {
      counts.add(0);
    }
  }

  public void evaluatePitWindow() {
    PitOptions opts = getPitOptions();
    List<PitWindow> rawWindows = opts.getWindows();
    if (!opts.isPitWindowEnabled() || rawWindows == null || rawWindows.isEmpty()) {
      currentWindowStatus = PitWindowStatus.PIT_WINDOW_DISABLED;
      windowRemainingSeconds = 0.0;
      windowRemainingLaps = 0;
      activeWindowIndex = 0;
      return;
    }

    if (race != null && isAutoStartOrAutoAdvancePhase(race)) {
      boolean refuelAllowedInPhase = isWarmupRefuelAllowed();
      currentWindowStatus =
          refuelAllowedInPhase
              ? PitWindowStatus.PIT_WINDOW_OPEN
              : PitWindowStatus.PIT_WINDOW_CLOSED;
      windowRemainingSeconds = 0.0;
      windowRemainingLaps = 0;
      activeWindowIndex = 0;
      notificationRemainingSeconds = 0.0;
      lastNotifiedEdgeStatus = PitWindowStatus.PIT_WINDOW_DISABLED;
      lastNotifiedWindowIndex = 0;
      return;
    }

    List<PitWindow> sorted = sortWindows(rawWindows, opts.getWindowBasis());
    double progress = getWindowProgress(opts);
    int matchedIdx = findActiveWindowIndex(sorted, progress, opts.getWindowBasis());

    if (matchedIdx >= 0) {
      PitWindow w = sorted.get(matchedIdx);
      int oneBased = matchedIdx + 1;
      if (lastNotifiedEdgeStatus != PitWindowStatus.PIT_WINDOW_OPEN
          || lastNotifiedWindowIndex != oneBased) {
        notificationRemainingSeconds = opts.getNotificationDurationSeconds();
        lastNotifiedEdgeStatus = PitWindowStatus.PIT_WINDOW_OPEN;
        lastNotifiedWindowIndex = oneBased;
      }
      activeWindowIndex = oneBased;
      updateOpenWindowStatus(w, progress, opts);
      return;
    }

    int nextIdx = findNextWindowIndex(sorted, progress, opts.getWindowBasis());
    if (lastNotifiedEdgeStatus == PitWindowStatus.PIT_WINDOW_OPEN) {
      notificationRemainingSeconds = opts.getNotificationDurationSeconds();
      lastNotifiedEdgeStatus = PitWindowStatus.PIT_WINDOW_CLOSED;
    }

    if (nextIdx >= 0 && notificationRemainingSeconds <= 0) {
      PitWindow next = sorted.get(nextIdx);
      currentWindowStatus = PitWindowStatus.PIT_WINDOW_PENDING;
      activeWindowIndex = nextIdx + 1;
      updatePendingRemaining(next, progress, opts.getWindowBasis());
    } else {
      currentWindowStatus = PitWindowStatus.PIT_WINDOW_CLOSED;
      activeWindowIndex = nextIdx >= 0 ? nextIdx : sorted.size();
      windowRemainingSeconds = 0.0;
      windowRemainingLaps = 0;
    }
  }

  private void updateOpenWindowStatus(PitWindow w, double progress, PitOptions opts) {
    if (opts.getWindowBasis() == PitWindowBasis.COMPLETED_LAPS) {
      int remLaps = Math.max(0, (int) Math.ceil(w.getCloseValue() - progress));
      windowRemainingLaps = remLaps;
      windowRemainingSeconds = 0.0;
      currentWindowStatus =
          (opts.getWindowAdvanceWarningSeconds() > 0 && remLaps <= 1)
              ? PitWindowStatus.PIT_WINDOW_CLOSING_SOON
              : PitWindowStatus.PIT_WINDOW_OPEN;
    } else {
      double remSec =
          opts.getWindowBasis() == PitWindowBasis.REMAINING_TIME
              ? Math.max(0.0, progress - w.getCloseValue())
              : Math.max(0.0, w.getCloseValue() - progress);
      windowRemainingSeconds = remSec;
      windowRemainingLaps = 0;
      currentWindowStatus =
          (opts.getWindowAdvanceWarningSeconds() > 0
                  && remSec <= opts.getWindowAdvanceWarningSeconds())
              ? PitWindowStatus.PIT_WINDOW_CLOSING_SOON
              : PitWindowStatus.PIT_WINDOW_OPEN;
    }
  }

  private void updatePendingRemaining(PitWindow next, double progress, PitWindowBasis basis) {
    if (basis == PitWindowBasis.COMPLETED_LAPS) {
      windowRemainingLaps = Math.max(0, (int) Math.ceil(next.getOpenValue() - progress));
      windowRemainingSeconds = 0.0;
    } else if (basis == PitWindowBasis.REMAINING_TIME) {
      windowRemainingSeconds = Math.max(0.0, progress - next.getOpenValue());
      windowRemainingLaps = 0;
    } else {
      windowRemainingSeconds = Math.max(0.0, next.getOpenValue() - progress);
      windowRemainingLaps = 0;
    }
  }

  private List<PitWindow> sortWindows(List<PitWindow> windows, PitWindowBasis basis) {
    List<PitWindow> copy = new ArrayList<>(windows);
    if (basis == PitWindowBasis.REMAINING_TIME) {
      copy.sort(Comparator.comparingDouble(PitWindow::getOpenValue).reversed());
    } else {
      copy.sort(Comparator.comparingDouble(PitWindow::getOpenValue));
    }
    return copy;
  }

  private int findActiveWindowIndex(
      List<PitWindow> windows, double progress, PitWindowBasis basis) {
    for (int i = 0; i < windows.size(); i++) {
      PitWindow w = windows.get(i);
      if (basis == PitWindowBasis.REMAINING_TIME) {
        if (progress <= w.getOpenValue() + EPSILON && progress >= w.getCloseValue() - EPSILON) {
          return i;
        }
      } else {
        if (progress + EPSILON >= w.getOpenValue() && progress <= w.getCloseValue() + EPSILON) {
          return i;
        }
      }
    }
    return -1;
  }

  private int findNextWindowIndex(List<PitWindow> windows, double progress, PitWindowBasis basis) {
    for (int i = 0; i < windows.size(); i++) {
      PitWindow w = windows.get(i);
      if (basis == PitWindowBasis.REMAINING_TIME) {
        if (progress > w.getOpenValue() + EPSILON) {
          return i;
        }
      } else {
        if (progress + EPSILON < w.getOpenValue()) {
          return i;
        }
      }
    }
    return -1;
  }

  private double getWindowProgress(PitOptions opts) {
    PitWindowBasis basis = opts.getWindowBasis();
    if (basis == PitWindowBasis.COMPLETED_LAPS) {
      return getLeaderCompletedLaps(opts.getScope());
    }
    if (basis == PitWindowBasis.REMAINING_TIME) {
      if (opts.getScope() == PitScope.ENTIRE_RACE) {
        return getEntireRaceRemainingSeconds();
      }
      return Math.max(0.0, race != null ? race.getRaceTime() : 0.0);
    }
    return opts.getScope() == PitScope.ENTIRE_RACE ? raceElapsedSeconds : heatElapsedSeconds;
  }

  private double getEntireRaceRemainingSeconds() {
    if (race == null
        || race.getRaceModel() == null
        || race.getRaceModel().getHeatScoring() == null) {
      return 0.0;
    }
    HeatScoring scoring = race.getRaceModel().getHeatScoring();
    if (scoring.getFinishMethod() != FinishMethod.Timed || scoring.getFinishValue() <= 0) {
      return 0.0;
    }
    double currentRemaining = Math.max(0.0, race.getRaceTime());
    List<Heat> heats = race.getHeats();
    Heat current = race.getCurrentHeat();
    if (heats == null || current == null) {
      return currentRemaining;
    }
    int idx = heats.indexOf(current);
    int remainingHeats = 0;
    if (idx >= 0) {
      for (int i = idx + 1; i < heats.size(); i++) {
        if (heats.get(i) != null && heats.get(i).getActiveDriverCount() > 0) {
          remainingHeats++;
        }
      }
    }
    return currentRemaining + remainingHeats * (double) scoring.getFinishValue();
  }

  private double getLeaderCompletedLaps(PitScope scope) {
    double maxLaps = 0.0;
    if (race == null) {
      return 0.0;
    }
    if (scope == PitScope.ENTIRE_RACE && race.getDrivers() != null) {
      for (RaceParticipant p : race.getDrivers()) {
        if (p != null && !p.isEmptyParticipant() && !p.isDisqualified()) {
          maxLaps = Math.max(maxLaps, p.getPhysicalLapCount());
        }
      }
      return maxLaps;
    }
    if (race.getCurrentHeat() != null && race.getCurrentHeat().getDrivers() != null) {
      for (DriverHeatData dhd : race.getCurrentHeat().getDrivers()) {
        if (dhd != null && !dhd.isEmptyParticipant() && !dhd.isDisqualified()) {
          maxLaps = Math.max(maxLaps, dhd.getLapCount());
        }
      }
    }
    return maxLaps;
  }

  private boolean isAutoStartOrAutoAdvancePhase(Race r) {
    IRaceState state = r.getState();
    return state instanceof NotStarted
        || state instanceof HeatOver
        || state instanceof RaceOver
        || (state instanceof Starting && !r.hasRacedInCurrentHeat());
  }

  private boolean isWarmupRefuelAllowed() {
    if (race == null || !(race.getState() instanceof NotStarted)) {
      return false;
    }
    return race.isWarmupActive()
        && race.getHeatExecutionManager() != null
        && race.getHeatExecutionManager().isFuelEnabled();
  }

  public void evaluateHeatEndPenalties() {
    evaluatePitWindow();
    PitOptions opts = getPitOptions();
    if (!opts.isCpsEnabled() || opts.getScope() != PitScope.PER_HEAT) {
      return;
    }
    if (race == null
        || race.getCurrentHeat() == null
        || race.getCurrentHeat().getDrivers() == null) {
      return;
    }
    String heatKey = buildHeatEvalKey(race.getCurrentHeat());
    if (!evaluatedHeatKeys.add(heatKey)) {
      return;
    }
    List<DriverHeatData> drivers = race.getCurrentHeat().getDrivers();
    boolean anyPenalized = false;
    for (int i = 0; i < drivers.size(); i++) {
      DriverHeatData dhd = drivers.get(i);
      if (dhd == null || dhd.isEmptyParticipant() || dhd.isDisqualified()) {
        continue;
      }
      if ("OVERRIDDEN".equals(dhd.getPitPenaltyStatus())
          || "PENALIZED".equals(dhd.getPitPenaltyStatus())) {
        continue;
      }
      boolean satisfied = isHeatDriverCpsSatisfied(dhd, opts);
      dhd.setCpsSatisfied(satisfied);
      if (!satisfied) {
        applyPenalty(dhd, i, opts.getCpsPenaltyType(), opts.getCpsPenaltyValue(), true);
        anyPenalized = true;
      }
    }
    if (anyPenalized) {
      refreshStandingsAndBroadcast();
    }
  }

  public void evaluateRaceEndPenalties() {
    PitOptions opts = getPitOptions();
    if (!opts.isCpsEnabled()
        || opts.getScope() != PitScope.ENTIRE_RACE
        || raceEndPenaltiesEvaluated) {
      return;
    }
    raceEndPenaltiesEvaluated = true;
    if (race == null || race.getDrivers() == null) {
      return;
    }
    boolean anyPenalized = false;
    for (RaceParticipant p : race.getDrivers()) {
      if (p == null || p.isEmptyParticipant() || p.isDisqualified()) {
        continue;
      }
      if ("OVERRIDDEN".equals(p.getPitPenaltyStatus())
          || "PENALIZED".equals(p.getPitPenaltyStatus())) {
        continue;
      }
      boolean satisfied = isParticipantCpsSatisfied(p, opts);
      p.setCpsSatisfied(satisfied);
      if (!satisfied) {
        DriverHeatData lastDhd = findLastHeatDataForParticipant(p);
        if (lastDhd != null) {
          applyPenalty(
              lastDhd,
              lastDhd.getLane(),
              opts.getCpsPenaltyType(),
              opts.getCpsPenaltyValue(),
              true);
          p.setPitPenaltyStatus(lastDhd.getPitPenaltyStatus());
        } else if (opts.getCpsPenaltyType() == PitPenaltyType.DISQUALIFY) {
          p.setDisqualified(true);
          p.setPitPenaltyStatus("PENALIZED");
        } else if (opts.getCpsPenaltyType() == PitPenaltyType.WARNING) {
          p.setPitPenaltyStatus("WARNING");
        }
        anyPenalized = true;
      }
    }
    if (anyPenalized) {
      refreshStandingsAndBroadcast();
    }
  }

  private DriverHeatData findLastHeatDataForParticipant(RaceParticipant p) {
    if (race == null || race.getHeats() == null || p == null) {
      return null;
    }
    DriverHeatData found = null;
    for (Heat h : race.getHeats()) {
      if (h == null || h.getDrivers() == null) {
        continue;
      }
      for (DriverHeatData dhd : h.getDrivers()) {
        if (dhd != null
            && dhd.getDriver() != null
            && p.getStableId().equals(dhd.getDriver().getStableId())) {
          found = dhd;
        }
      }
    }
    return found;
  }

  private void applyPenalty(
      DriverHeatData dhd, int lane, PitPenaltyType type, double value, boolean isCpsEndPenalty) {
    if (dhd == null || type == null || type == PitPenaltyType.NONE) {
      return;
    }
    switch (type) {
      case WARNING:
        dhd.setPitPenaltyStatus("WARNING");
        break;
      case TIME:
        dhd.setPenaltyTime(dhd.getPenaltyTime() + value);
        dhd.setPitPenaltyTimeApplied(dhd.getPitPenaltyTimeApplied() + value);
        dhd.setPitPenaltyStatus("PENALIZED");
        break;
      case LAP:
        dhd.setPenaltyLaps(dhd.getPenaltyLaps() + value);
        dhd.setPitPenaltyLapsApplied(dhd.getPitPenaltyLapsApplied() + value);
        dhd.setPitPenaltyStatus("PENALIZED");
        break;
      case LANE_POWER:
        dhd.setPitPenaltyStatus("PENALIZED");
        if (!isCpsEndPenalty && value > 0) {
          dhd.setRemainingPitPowerPenalty(dhd.getRemainingPitPowerPenalty() + value);
          if (race != null) {
            race.setLanePower(false, lane);
          }
        }
        break;
      case DISQUALIFY:
        dhd.setDisqualified(true);
        if (dhd.getDriver() != null) {
          dhd.getDriver().setDisqualified(true);
        }
        dhd.setPitPenaltyStatus("PENALIZED");
        if (race != null && race.getState() != null) {
          dhd.setFlag(RaceFlag.BLACK);
        }
        if (race != null) {
          race.setLanePower(false, lane);
        }
        break;
      default:
        break;
    }
  }

  /** Allows the Race Director to manually adjust CPS counts or waive pit penalties. */
  public void applyDirectorOverride(
      DriverHeatData dhd, Integer cpsCompletedOverride, Boolean waivePenalty) {
    if (dhd == null) {
      return;
    }
    PitOptions opts = getPitOptions();
    if (cpsCompletedOverride != null) {
      int clamped = Math.max(0, cpsCompletedOverride);
      if (opts.getScope() == PitScope.ENTIRE_RACE && dhd.getDriver() != null) {
        dhd.getDriver().setCpsCompleted(clamped);
        dhd.getDriver().setCpsSatisfied(isParticipantCpsSatisfied(dhd.getDriver(), opts));
        syncHeatDataFromParticipant(dhd, dhd.getDriver());
      } else {
        dhd.setCpsCompleted(clamped);
        dhd.setCpsSatisfied(isHeatDriverCpsSatisfied(dhd, opts));
      }
    }
    if (Boolean.TRUE.equals(waivePenalty)) {
      if (dhd.getPitPenaltyLapsApplied() > 0) {
        dhd.setPenaltyLaps(Math.max(0.0, dhd.getPenaltyLaps() - dhd.getPitPenaltyLapsApplied()));
        dhd.setPitPenaltyLapsApplied(0.0);
      }
      if (dhd.getPitPenaltyTimeApplied() > 0) {
        dhd.setPenaltyTime(Math.max(0.0, dhd.getPenaltyTime() - dhd.getPitPenaltyTimeApplied()));
        dhd.setPitPenaltyTimeApplied(0.0);
      }
      dhd.setRemainingPitPowerPenalty(0.0);
      dhd.setPitPenaltyStatus("OVERRIDDEN");
      dhd.setCpsSatisfied(true);
      if (dhd.getDriver() != null) {
        dhd.getDriver().setPitPenaltyStatus("OVERRIDDEN");
        dhd.getDriver().setCpsSatisfied(true);
      }
      if (race != null) {
        race.syncLanePowerWithState(race.isMainPower());
      }
    }
  }

  private void refreshStandingsAndBroadcast() {
    if (race == null) {
      return;
    }
    if (race.getCurrentHeat() != null && race.getCurrentHeat().getHeatStandings() != null) {
      race.getCurrentHeat().getHeatStandings().updateStandings();
    }
    race.updateAndBroadcastOverallStandings();
    race.broadcast(race.createSnapshot());
  }

  public boolean isHeatDriverCpsSatisfied(DriverHeatData dhd, PitOptions opts) {
    if (!opts.isCpsEnabled() || dhd == null) {
      return true;
    }
    if ("OVERRIDDEN".equals(dhd.getPitPenaltyStatus())) {
      return true;
    }
    return isSatisfiedCounts(dhd.getCpsCompleted(), dhd.getCpsCompletedByWindow(), opts);
  }

  public boolean isParticipantCpsSatisfied(RaceParticipant p, PitOptions opts) {
    if (!opts.isCpsEnabled() || p == null) {
      return true;
    }
    if ("OVERRIDDEN".equals(p.getPitPenaltyStatus())) {
      return true;
    }
    return isSatisfiedCounts(p.getCpsCompleted(), p.getCpsCompletedByWindow(), opts);
  }

  private boolean isSatisfiedCounts(int totalCompleted, List<Integer> byWindow, PitOptions opts) {
    if (opts.isCpsPerWindow()
        && opts.isPitWindowEnabled()
        && opts.getWindows() != null
        && !opts.getWindows().isEmpty()) {
      for (int i = 0; i < opts.getWindows().size(); i++) {
        int count = (byWindow != null && i < byWindow.size()) ? byWindow.get(i) : 0;
        if (count < opts.getRequiredStops()) {
          return false;
        }
      }
      return true;
    }
    return totalCompleted >= opts.getRequiredStops();
  }

  public boolean isPitWindowCurrentlyOpen() {
    return currentWindowStatus == PitWindowStatus.PIT_WINDOW_OPEN
        || currentWindowStatus == PitWindowStatus.PIT_WINDOW_CLOSING_SOON;
  }

  public PitWindowStatus getCurrentWindowStatus() {
    return currentWindowStatus;
  }

  public double getWindowRemainingSeconds() {
    return windowRemainingSeconds;
  }

  public int getWindowRemainingLaps() {
    return windowRemainingLaps;
  }

  public int getActiveWindowIndex() {
    return activeWindowIndex;
  }

  public int getTotalPitWindows() {
    PitOptions opts = getPitOptions();
    if (!opts.isPitWindowEnabled() || opts.getWindows() == null) {
      return 0;
    }
    return opts.getWindows().size();
  }

  public double getNotificationRemainingSeconds() {
    return notificationRemainingSeconds;
  }

  public double getHeatElapsedSeconds() {
    return heatElapsedSeconds;
  }

  public double getRaceElapsedSeconds() {
    return raceElapsedSeconds;
  }

  private DriverHeatData getDriverHeatData(int lane) {
    if (race == null
        || race.getCurrentHeat() == null
        || race.getCurrentHeat().getDrivers() == null) {
      return null;
    }
    List<DriverHeatData> drivers = race.getCurrentHeat().getDrivers();
    return (lane >= 0 && lane < drivers.size()) ? drivers.get(lane) : null;
  }

  private String buildHeatEvalKey(Heat heat) {
    return heat.getObjectId() != null ? heat.getObjectId() : String.valueOf(heat.getHeatNumber());
  }

  public List<PitWindow> getSortedWindows() {
    PitOptions opts = getPitOptions();
    if (opts.getWindows() == null) {
      return Collections.emptyList();
    }
    return sortWindows(opts.getWindows(), opts.getWindowBasis());
  }
}
