package com.antigravity.race;

import com.antigravity.models.FuelOptions;
import com.antigravity.models.HeatScoring;
import com.antigravity.models.HeatScoring.FinishMethod;
import com.antigravity.proto.DemoConfig;
import com.antigravity.proto.PowerState;
import com.antigravity.proto.RaceData;
import com.antigravity.proto.RaceFlag;
import com.antigravity.protocols.HardwareProtocolFactory;
import com.antigravity.protocols.IProtocol;
import com.antigravity.protocols.ProtocolDelegate;
import com.antigravity.protocols.demo.Demo;
import com.antigravity.race.states.HeatOver;
import com.antigravity.race.states.IRaceState;
import com.antigravity.race.states.NotStarted;
import com.antigravity.race.states.RaceOver;
import com.antigravity.race.states.Racing;
import com.antigravity.race.states.Starting;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public class RaceHardwareManager {

  private static final Logger logger = LoggerFactory.getLogger(RaceHardwareManager.class);

  private final Race race;
  private ProtocolDelegate protocols;
  private Boolean mainPower = null;
  private Boolean[] lanePower;

  public RaceHardwareManager(Race race) {
    this.race = race;
  }

  public ProtocolDelegate getProtocols() {
    return protocols;
  }

  public void setProtocols(ProtocolDelegate protocols) {
    this.protocols = protocols;
  }

  public void createProtocols(boolean isDemoMode, DemoConfig demoConfig) {
    List<IProtocol> protocols_list = new ArrayList<>();
    if (isDemoMode) {
      boolean isFuelRace =
          race.getRaceModel().getFuelOptions() != null
              && race.getRaceModel().getFuelOptions().isEnabled();
      boolean startBehindSensor = race.getRaceModel().isStartBehindSensor();
      Demo protocol =
          new Demo(race.getTrack().getLanes().size(), isFuelRace, demoConfig, startBehindSensor);
      protocol.setManualMode(race.isDemoManualMode());
      protocol.setInterfaceIndex(0);
      protocols_list.add(protocol);
    } else {
      protocols_list = HardwareProtocolFactory.createProtocolsForTrack(race.getTrack(), race);
      if (protocols_list.isEmpty()) {
        throw new IllegalArgumentException(
            "Race created in Real Mode, but no hardware configs found for track: "
                + race.getTrack().getName());
      }
    }
    this.protocols = new ProtocolDelegate(protocols_list);
    this.protocols.setListener(race);
  }

  public void initializeHardwareState() {
    if (this.protocols == null) {
      return;
    }

    String stateName =
        race.getState() != null ? race.getState().getClass().getSimpleName() : "null";
    RaceFlag currentFlag =
        race.getState() != null ? race.getState().getFlagType(race) : RaceFlag.UNKNOWN_FLAG;
    logger.info("initializeHardwareState: state={}, flag={}", stateName, currentFlag);

    this.protocols.initializeHardwareState();
    race.resetPowerCache();

    // 1. Race State and Flag
    this.protocols.setRaceState(
        race.getProtoState(race.getState()),
        race.getState().getFlagType(race),
        race.getAutoStartRemaining());

    // 2. Heat Standings / Heat Leader
    if (race.getCurrentHeat() != null && race.getCurrentHeat().getHeatStandings() != null) {
      List<String> standingsIds = race.getCurrentHeat().getStandings();
      List<DriverHeatData> heatDrivers = race.getCurrentHeat().getDrivers();
      List<Integer> rankings = new ArrayList<>();
      for (String id : standingsIds) {
        for (int i = 0; i < heatDrivers.size(); i++) {
          DriverHeatData dhd = heatDrivers.get(i);
          if (dhd.getObjectId().equals(id)) {
            // Only add if not an empty driver
            if (dhd.getActualDriver() != null && !dhd.getActualDriver().isEmpty()) {
              rankings.add(i);
            }
            break;
          }
        }
      }
      this.protocols.setHeatStandings(rankings);
    }

    // 3. Fuel Levels
    FuelOptions fuelOptions = race.getFuelOptions();
    boolean fuelEnabled = fuelOptions != null && fuelOptions.isEnabled();
    if (fuelEnabled
        && race.getCurrentHeat() != null
        && race.getCurrentHeat().getDrivers() != null) {
      double capacity = fuelOptions.getCapacity();
      List<DriverHeatData> heatDrivers = race.getCurrentHeat().getDrivers();
      for (int i = 0; i < heatDrivers.size(); i++) {
        DriverHeatData dhd = heatDrivers.get(i);
        double fuelLevel =
            (dhd != null && dhd.getDriver() != null) ? dhd.getDriver().getFuelLevel() : 0.0;
        this.protocols.setFuelLevel(i, fuelLevel, capacity);
        this.protocols.setRefueling(i, false);
      }
    }

    // 4. Heat Progress
    this.protocols.setHeatProgress(0);

    // 5. Power state
    updatePower();
  }

  private boolean calculateBasePower() {
    IRaceState state = race.getState();
    if (state instanceof NotStarted) {
      return ((NotStarted) state).isWarmupActive(race);
    }
    if (state instanceof HeatOver) {
      return ((HeatOver) state).isWarmupActive(race);
    }
    if (state instanceof RaceOver) {
      return ((RaceOver) state).isPowerOn(race);
    }
    if (state instanceof Starting) {
      return false;
    }
    if (state instanceof Racing) {
      Racing racing = (Racing) state;
      if (racing.isRacingYellow()) {
        return true;
      }
      if (isHeatFinishing(racing)) {
        return race.getHeatExecutionManager().isAllowFinishEnabled();
      }
      return true;
    }
    return false;
  }

  private boolean isHeatFinishing(Racing racing) {
    HeatScoring scoring = race.getRaceModel() != null ? race.getRaceModel().getHeatScoring() : null;
    if (scoring == null) {
      return false;
    }
    if (scoring.getFinishMethod() == FinishMethod.Timed
        && scoring.getFinishValue() > 0
        && race.getRaceTime() <= 0) {
      return true;
    }
    if (race.getCurrentHeat() != null && race.getCurrentHeat().getDrivers() != null) {
      List<DriverHeatData> heatDrivers = race.getCurrentHeat().getDrivers();
      for (int i = 0; i < heatDrivers.size(); i++) {
        DriverHeatData dhd = heatDrivers.get(i);
        if (dhd != null
            && !dhd.isEmptyParticipant()
            && !dhd.isDisqualified()
            && !AllowFinishDnfTracker.isEarlyOutOfFuelEndHeat(race, i, dhd)
            && racing.isDriverFinished(race, i, dhd)) {
          return true;
        }
      }
    }
    return false;
  }

  private boolean evaluateHotStartPower(boolean basePower, List<Integer> coldLanes) {
    boolean isStarting = race.getState() instanceof Starting;
    boolean isHot = race.getRaceModel() != null && race.getRaceModel().isHotStart();
    boolean hasRaced = race.hasRacedInCurrentHeat();

    if (!isStarting || !isHot || hasRaced) {
      return basePower;
    }

    logger.info(
        "evaluateHotStartPower: hot start active during Starting countdown (hasRacedInHeat=false)");
    boolean powerOn = true;

    if (race.getRaceModel().isStartAtCurrent() && race.getCurrentHeat() != null) {
      List<DriverHeatData> drivers = race.getCurrentHeat().getDrivers();
      for (int i = 0; i < drivers.size(); i++) {
        DriverHeatData dhd = drivers.get(i);
        if (dhd != null
            && dhd.getDriver() != null
            && dhd.getDriver().getStableId() != null
            && !race.isFirstHeatForDriver(dhd.getDriver().getStableId(), race.getCurrentHeat())) {
          coldLanes.add(i);
        }
      }

      boolean anyColdStartLanes = !coldLanes.isEmpty();
      logger.info(
          "evaluateHotStartPower: startAtCurrent=true, coldLanes={}, hasPerLaneRelays={}",
          coldLanes,
          hasPerLaneRelays());

      if (anyColdStartLanes && !hasPerLaneRelays()) {
        logger.warn(
            "evaluateHotStartPower: turning main power OFF because cold lanes exist {} and track lacks per-lane relays",
            coldLanes);
        powerOn = false;
      }
    }
    return powerOn;
  }

  public void updatePower() {
    boolean warmupActive = race.isPowerWarmupActive();
    boolean basePower = calculateBasePower();
    List<Integer> coldLanes = new ArrayList<>();
    boolean powerOn = evaluateHotStartPower(basePower, coldLanes);

    String stateName =
        race.getState() != null ? race.getState().getClass().getSimpleName() : "null";
    boolean isHot = race.getRaceModel() != null && race.getRaceModel().isHotStart();
    logger.info(
        "updatePower: state={}, isWarmup={}, isHotStart={}, hasRaced={}, powerOn={}, hasMainRelay={}, hasPerLaneRelays={}",
        stateName,
        warmupActive,
        isHot,
        race.hasRacedInCurrentHeat(),
        powerOn,
        hasMainRelay(),
        hasPerLaneRelays());

    race.setMainPower(powerOn);

    if (protocols == null) return;

    protocols.setWarmup(warmupActive);

    if (!coldLanes.isEmpty() && hasPerLaneRelays() && powerOn) {
      logger.info("updatePower: disabling power for cold lanes: {}", coldLanes);
      for (int lane : coldLanes) {
        race.setLanePower(false, lane);
      }
    }
  }

  public void forceMainPowerSync() {
    if (protocols != null) {
      logger.debug(
          "forceMainPowerSync: syncing mainPower={} and lanes with protocols", race.isMainPower());
      protocols.setMainPower(race.isMainPower());
      race.syncLanePowerWithState(race.isMainPower());
    }
  }

  public void close() {
    if (protocols != null) {
      protocols.close();
    }
  }

  public boolean open() {
    return protocols != null && protocols.open();
  }

  public boolean hasPerLaneRelays() {
    return protocols != null && protocols.hasPerLaneRelays();
  }

  public boolean hasMainRelay() {
    return protocols != null && protocols.hasMainRelay();
  }

  public boolean canManualStart() {
    return protocols == null || protocols.canManualStart();
  }

  public boolean canManualPause() {
    return protocols == null || protocols.canManualPause();
  }

  public boolean canManualRestart() {
    return protocols == null || protocols.canManualRestart();
  }

  public void initPowerCache(int numLanes) {
    this.lanePower = new Boolean[Math.max(0, numLanes)];
  }

  public void resetPowerCache() {
    this.mainPower = null;
    if (this.lanePower != null) {
      Arrays.fill(this.lanePower, null);
    }
  }

  public boolean isMainPower() {
    return mainPower != null && mainPower.booleanValue();
  }

  public boolean isLanePower(int lane) {
    if (lanePower != null && lane >= 0 && lane < lanePower.length && lanePower[lane] != null) {
      return lanePower[lane].booleanValue();
    }
    return false;
  }

  public PowerState buildPowerState() {
    PowerState.Builder builder = PowerState.newBuilder().setMainPower(isMainPower());
    int numLanes =
        (race.getTrack() != null && race.getTrack().getLanes() != null)
            ? race.getTrack().getLanes().size()
            : 0;
    for (int i = 0; i < numLanes; i++) {
      builder.addLanePower(isLanePower(i));
    }
    return builder.build();
  }

  public void broadcastPowerState() {
    race.broadcast(RaceData.newBuilder().setPowerState(buildPowerState()).build());
  }

  public void setMainPower(boolean on) {
    boolean mainPowerChanged = (this.mainPower == null || this.mainPower.booleanValue() != on);
    if (mainPowerChanged) {
      logger.info("Race.setMainPower called: on={}", on);
      this.mainPower = on;
      if (protocols != null) {
        protocols.setMainPower(on);
      }
    }
    boolean lanesChanged = syncLanePowerWithStateInternal(on);
    if (mainPowerChanged || lanesChanged) {
      broadcastPowerState();
    }
  }

  public void restoreTrackPower() {
    logger.info("Race.restoreTrackPower called");
    boolean mainChanged = (this.mainPower == null || !this.mainPower.booleanValue());
    this.mainPower = true;
    if (protocols != null) {
      protocols.setMainPower(true);
    }
    boolean lanesChanged = setLanePowerInternal(true, -1);
    if (mainChanged || lanesChanged) {
      broadcastPowerState();
    }
  }

  public void forceUserMainPower(boolean on) {
    logger.info("Race.forceUserMainPower (manual power toggle) called: on={}", on);
    if (race.getState() instanceof RaceOver) {
      ((RaceOver) race.getState()).onManualPowerToggle(on);
    }
    this.mainPower = on;
    if (protocols != null) {
      protocols.forceMainPower(on);
      if (!protocols.hasMainRelay() && protocols.hasPerLaneRelays()) {
        forceLanePowerInternal(on, -1);
      }
    }
    broadcastPowerState();
  }

  public void setLanePower(boolean on, int lane) {
    if (setLanePowerInternal(on, lane)) {
      broadcastPowerState();
    }
  }

  private boolean setLanePowerInternal(boolean on, int lane) {
    int numLanes =
        (race.getTrack() != null && race.getTrack().getLanes() != null)
            ? race.getTrack().getLanes().size()
            : 0;
    if (lane < 0) {
      boolean anyChanged = false;
      for (int i = 0; i < numLanes; i++) {
        if (lanePower != null && i < lanePower.length) {
          if (lanePower[i] == null || lanePower[i].booleanValue() != on) {
            lanePower[i] = on;
            anyChanged = true;
            if (protocols != null) {
              protocols.setLanePower(on, i);
            }
          }
        }
      }
      if (anyChanged) {
        logger.info("Race.setLanePower called: on={}, lane={}", on, lane);
      }
      return anyChanged;
    } else {
      if (lanePower != null && lane < lanePower.length) {
        if (lanePower[lane] != null && lanePower[lane].booleanValue() == on) {
          return false;
        }
        lanePower[lane] = on;
      }
      logger.info("Race.setLanePower called: on={}, lane={}", on, lane);
      if (protocols != null) {
        protocols.setLanePower(on, lane);
      }
      return true;
    }
  }

  public void forceLanePower(boolean on, int lane) {
    forceLanePowerInternal(on, lane);
    broadcastPowerState();
  }

  private void forceLanePowerInternal(boolean on, int lane) {
    int numLanes =
        (race.getTrack() != null && race.getTrack().getLanes() != null)
            ? race.getTrack().getLanes().size()
            : 0;
    if (lane < 0) {
      for (int i = 0; i < numLanes; i++) {
        if (lanePower != null && i < lanePower.length) {
          lanePower[i] = on;
        }
        if (protocols != null) {
          protocols.forceLanePower(on, i);
        }
      }
      logger.info("Race.forceLanePower called: on={}, lane={}", on, lane);
    } else {
      if (lanePower != null && lane < lanePower.length) {
        lanePower[lane] = on;
      }
      logger.info("Race.forceLanePower called: on={}, lane={}", on, lane);
      if (protocols != null) {
        protocols.forceLanePower(on, lane);
      }
    }
  }

  public void syncLanePowerWithState(boolean on) {
    if (syncLanePowerWithStateInternal(on)) {
      broadcastPowerState();
    }
  }

  private boolean syncLanePowerWithStateInternal(boolean on) {
    if (!on) {
      return setLanePowerInternal(false, -1);
    }
    if (race.isPowerWarmupActive()
        || (race.getState() instanceof RaceOver && ((RaceOver) race.getState()).isPowerOn(race))) {
      return setLanePowerInternal(true, -1);
    }
    boolean anyChanged = false;
    HeatExecutionManager executionManager = race.getHeatExecutionManager();
    Heat currentHeat = race.getCurrentHeat();
    Set<Integer> finishedLanes = executionManager.getFinishedLanes();
    int numLanes =
        (race.getTrack() != null && race.getTrack().getLanes() != null)
            ? race.getTrack().getLanes().size()
            : 0;
    for (int i = 0; i < numLanes; i++) {
      boolean hasPenalty =
          currentHeat != null
              && i < currentHeat.getDrivers().size()
              && (currentHeat.getDrivers().get(i).getRemainingFalseStartTimePenalty() > 0
                  || currentHeat.getDrivers().get(i).getRemainingPitPowerPenalty() > 0);
      boolean isDq =
          currentHeat != null
              && i < currentHeat.getDrivers().size()
              && currentHeat.getDrivers().get(i).isDisqualified();
      boolean isOutOfFuelEndHeat = executionManager.isLaneOutOfFuelEndHeat(i);
      if (setLanePowerInternal(
          !finishedLanes.contains(i) && !hasPenalty && !isDq && !isOutOfFuelEndHeat, i)) {
        anyChanged = true;
      }
    }
    return anyChanged;
  }

  public void applyDemoManualMode(boolean manualMode) {
    if (protocols == null) {
      return;
    }
    for (IProtocol protocol : protocols.getProtocols()) {
      if (protocol instanceof Demo) {
        ((Demo) protocol).setManualMode(manualMode);
      }
    }
  }

  public boolean simulateDemoLap(int laneIndex) {
    if (protocols == null) {
      return false;
    }
    boolean triggered = false;
    for (IProtocol protocol : protocols.getProtocols()) {
      if (protocol instanceof Demo) {
        ((Demo) protocol).simulateLap(laneIndex);
        triggered = true;
      }
    }
    return triggered;
  }

  public boolean simulateDemoRefueling(int laneIndex, boolean beginRefuel) {
    if (protocols == null) {
      return false;
    }
    boolean triggered = false;
    for (IProtocol protocol : protocols.getProtocols()) {
      if (protocol instanceof Demo) {
        ((Demo) protocol).simulateRefueling(laneIndex, beginRefuel);
        triggered = true;
      }
    }
    return triggered;
  }
}
