import { CrashAndLearnOptions } from "@app/models/crash_and_learn_options";
import { AudioConfig } from "@app/models/driver";
import { GroupOptions } from "@app/models/group_options";
import {
  AllowFinish,
  FinishMethod,
  HeatRanking,
  HeatRankingTiebreaker,
  HeatScoring,
} from "@app/models/heat_scoring";
import {
  OverallRanking,
  OverallRankingTiebreaker,
  OverallScoring,
} from "@app/models/overall_scoring";
import {
  PitOptions,
  PitPenaltyType,
  PitScope,
  PitWindow,
  PitWindowBasis,
} from "@app/models/pit_options";
import { PointsScoring } from "@app/models/points_scoring";
import { DEFAULT_RACING_YELLOW_RESTART_TIME, Race } from "@app/models/race";
import {
  createDefaultRaceAudioSlots,
  createDefaultRaceSlots,
  DEFAULT_CUSTOM_UI_ID,
  RACE_SLOT_KEYS,
} from "@app/models/race-media";
import { TeamOptions } from "@app/models/team_options";
import { TechFlagOptions } from "@app/models/tech_flag_options";
import { Track } from "@app/models/track";
import { IRaceModel } from "@app/proto/antigravity";

import { AnalogFuelOptionsConverter } from "./analog_fuel_options.converter";
import { ConverterCache } from "./converter_cache";
import { DigitalFuelOptionsConverter } from "./digital_fuel_options.converter";
import { TrackConverter } from "./track.converter";

export class RaceConverter {
  private static cache = new ConverterCache<Race>();

  static clearCache() {
    this.cache.clear();
  }

  static fromProto(proto: IRaceModel): Race {
    if (!proto) {
      return new Race(
        "",
        "Unknown Race",
        new Track({
          entity_id: "",
          name: "Unknown Track",
          num_track_sections: 100,
          lanes: [],
          has_digital_fuel: false,
          arduino_configs: [],
        }),
        "RoundRobin",
        new HeatScoring(),
        new OverallScoring(),
      );
    }
    const p = proto as any;
    const objectId = proto.model?.entityId;
    const isReference = !proto.track;

    if (isReference) {
      const cached = this.cache.get(objectId || "");
      if (cached) return cached;
    }

    return this.cache.process(
      objectId,
      isReference,
      () => this.buildRaceFromProto(proto, p, objectId),
      () => {
        if (!proto.track && !isReference) {
          throw new Error(
            "RaceConverter: proto.track is missing for full Race",
          );
        }
      },
    );
  }

  private static buildRaceFromProto(
    proto: IRaceModel,
    p: any,
    objectId?: string | null,
  ): Race {
    const heatScoring = this.parseHeatScoring(p.heatScoring);
    const overallScoring = this.parseOverallScoring(p.overallScoring);
    const fuelOptions = AnalogFuelOptionsConverter.fromProto(proto.fuelOptions);
    const digitalFuelOptions = DigitalFuelOptionsConverter.fromProto(
      proto.digitalFuelOptions,
    );
    const teamOptions = this.parseTeamOptions(p.teamOptions);
    const groupOptions = this.parseGroupOptions(
      p.groupOptions || p.group_options,
    );
    const crashAndLearnOptions = this.parseCrashAndLearnOptions(
      p.crashAndLearnOptions || p.crash_and_learn_options,
    );
    const customRotationAssetName = this.getCustomRotationAssetName(p);

    const race = new Race(
      objectId || "",
      proto.name || "",
      TrackConverter.fromProto(proto.track!),
      this.parseHeatRotationType(proto.heatRotationType),
      heatScoring,
      overallScoring,
      fuelOptions,
      digitalFuelOptions,
      teamOptions,
      proto.autoAdvanceTime || 0,
      proto.autoStartTime || 0,
      proto.autoAdvanceWarmupTime || 0,
      proto.autoStartWarmupTime || 0,
      this.firstNumber(p.driftTime, p.drift_time),
      this.firstNumber(p.minLapTime, p.min_lap_time),
      this.firstNumber(p.start_time, p.startTime),
      this.firstNumber(p.restart_time, p.restartTime),
      p.startRandomizer ||
        p.start_randomizer ||
        p.startDelay ||
        p.start_delay ||
        0.0,
      p.restartRandomizer ||
        p.restart_randomizer ||
        p.restartDelay ||
        p.restart_delay ||
        0.0,
      proto.soloLaneIndex || 0,
      p.customRotationSequence || p.custom_rotation_sequence || [],
      p.customRotationAssetId ||
        p.custom_rotation_asset_id ||
        customRotationAssetName,
      p.customRotations || p.custom_rotations || [],
      RaceConverter.parseHeatTimesThrough(p),
      p.reverseHeats || p.reverse_heats || false,
      p.hotStart || p.hot_start || false,
      p.restartOnFalseStart || p.restart_on_false_start || false,
      p.startBehindSensor ?? p.start_behind_sensor ?? true,
      p.startAtCurrent ?? p.start_at_current ?? false,
      p.falseStartLapPenalty || p.false_start_lap_penalty || 0,
      p.falseStartTimePenalty || p.false_start_time_penalty || 0,
      groupOptions,
      crashAndLearnOptions,
      p.practice || false,
      p.adjustDriftLaps ?? p.adjust_drift_laps ?? false,
      p.layoutId || p.layout_id || DEFAULT_CUSTOM_UI_ID,
      p.seasonScoring || p.season_scoring || undefined,
      p.startTimeMillis || p.start_time_millis || undefined,
      customRotationAssetName || undefined,
      p.stepUp ?? p.step_up ?? (proto as any).stepUp ?? 0,
      this.parsePointsScoring(p.pointsScoring || p.points_scoring),
      undefined,
      p.carsStayInLanes ?? p.cars_stay_in_lanes ?? false,
      this.laneSelectionOf(p),
      p.racingYellowEnabled ?? p.racing_yellow_enabled ?? false,
      p.racingYellowRestartTime ??
        p.racing_yellow_restart_time ??
        DEFAULT_RACING_YELLOW_RESTART_TIME,
      p.excludeFromRankings ?? p.exclude_from_rankings ?? false,
      this.parseSlots(p.slots),
      this.parseAudioSlots(p.audioSlots || p.audio_slots),
      this.parseDriverAudioOverrides(
        p.driverAudioOverrides || p.driver_audio_overrides,
      ),
      RaceConverter.parseInfiniteTimesThrough(p),
    );
    return Object.assign(race, {
      tech_flag_options: this.parseTechFlagOptions(
        p.techFlagOptions ?? p.tech_flag_options,
      ),
      pit_options: this.parsePitOptions(p.pitOptions ?? p.pit_options),
      allow_warmup_lap_counting:
        p.allowWarmupLapCounting ?? p.allow_warmup_lap_counting ?? true,
      auto_yellow_on_min_lap_time: Boolean(
        p.autoYellowOnMinLapTime ?? p.auto_yellow_on_min_lap_time ?? false,
      ),
    });
  }

  private static parseSlots(rawSlots: any): Record<string, string> {
    const slots = createDefaultRaceSlots();
    if (rawSlots && typeof rawSlots === "object") {
      for (const [k, v] of Object.entries(rawSlots)) {
        if (typeof v === "string" && v.trim()) {
          slots[k] = v;
        }
      }
      const rawCooldown = rawSlots[RACE_SLOT_KEYS.FLAG_COOLDOWN];
      if (typeof rawCooldown !== "string" || !rawCooldown.trim()) {
        const warmup = slots[RACE_SLOT_KEYS.FLAG_WARMUP];
        if (warmup) {
          slots[RACE_SLOT_KEYS.FLAG_COOLDOWN] = warmup;
        }
      }
    }
    return slots;
  }

  private static parseAudioSlots(
    rawAudioSlots: any,
  ): Record<string, AudioConfig> {
    return this.parseAudioConfigMap(
      rawAudioSlots,
      createDefaultRaceAudioSlots(),
    );
  }

  private static parseDriverAudioOverrides(
    rawOverrides: any,
  ): Record<string, AudioConfig> {
    return this.parseAudioConfigMap(rawOverrides, {});
  }

  private static parseAudioConfigMap(
    rawMap: any,
    initial: Record<string, AudioConfig>,
  ): Record<string, AudioConfig> {
    const result: Record<string, AudioConfig> = { ...initial };
    if (rawMap && typeof rawMap === "object") {
      for (const [k, v] of Object.entries(rawMap)) {
        if (v && typeof v === "object") {
          const cfg = v as any;
          result[k] = {
            type: cfg.type || "none",
            url: cfg.url || undefined,
            text: cfg.text || undefined,
          };
        }
      }
    }
    return result;
  }

  private static laneSelectionOf(p: any): boolean {
    return this.parseDriverLaneSelection(
      p.driverLaneSelection ?? p.driver_lane_selection,
    );
  }

  /** The first value that is set, as a number; undefined when neither is. */
  private static firstNumber(a: any, b: any): number | undefined {
    if (a != null) return Number(a);
    return b != null ? Number(b) : undefined;
  }

  private static getCustomRotationAssetName(p: any): string | undefined {
    return (
      p.customRotationAssetName ||
      p.custom_rotation_asset_name ||
      p.customRotationName ||
      p.custom_rotation_name
    );
  }

  private static parseDriverLaneSelection(val: any): boolean {
    if (typeof val === "boolean") return val;
    if (typeof val === "number") return val !== 0;
    if (typeof val === "string") {
      const s = val.trim().toUpperCase();
      return (
        s !== "NONE" &&
        s !== "DLS_NONE" &&
        s !== "FALSE" &&
        s !== "0" &&
        s !== ""
      );
    }
    return false;
  }

  private static parseHeatTimesThrough(p: any): number {
    const value = p.heatTimesThrough ?? p.heat_times_through;
    return value && value >= 1 ? value : 1;
  }

  private static parseInfiniteTimesThrough(p: any): boolean {
    const explicit = p.infiniteTimesThrough ?? p.infinite_times_through;
    if (explicit !== undefined && explicit !== null) {
      return Boolean(explicit);
    }
    const times = p.heatTimesThrough ?? p.heat_times_through;
    return times === 0;
  }

  private static parseHeatScoring(rawScoring: any): HeatScoring {
    if (!rawScoring) return new HeatScoring();

    let heatRanking = rawScoring.heatRanking;
    if (typeof heatRanking === "number") {
      const methods = [
        HeatRanking.HR_LAP_COUNT,
        HeatRanking.HR_FASTEST_LAP,
        HeatRanking.HR_TOTAL_TIME,
      ];
      heatRanking = methods[heatRanking] || HeatRanking.HR_LAP_COUNT;
    }

    let heatRankingTiebreaker = rawScoring.heatRankingTiebreaker;
    if (typeof heatRankingTiebreaker === "number") {
      const tiebreakers = [
        HeatRankingTiebreaker.HRT_FASTEST_LAP_TIME,
        HeatRankingTiebreaker.HRT_MEDIAN_LAP_TIME,
        HeatRankingTiebreaker.HRT_AVERAGE_LAP_TIME,
        HeatRankingTiebreaker.HRT_FIRST_TO_SET_TIME,
        HeatRankingTiebreaker.HRT_SECOND_BEST_LAP_TIME,
      ];
      heatRankingTiebreaker =
        tiebreakers[heatRankingTiebreaker] ||
        HeatRankingTiebreaker.HRT_FIRST_TO_SET_TIME;
    }

    let allowFinish = rawScoring.allowFinish;
    if (typeof allowFinish === "number") {
      const allowFinishes = [
        AllowFinish.AF_NONE,
        AllowFinish.AF_ALLOW,
        AllowFinish.AF_SINGLE_LAP,
        AllowFinish.AF_NONE_AUTO_SEGMENTS,
        AllowFinish.AF_SINGLE_LAP_AUTO_SEGMENTS,
      ];
      allowFinish = allowFinishes[allowFinish] || AllowFinish.AF_NONE;
    }

    return new HeatScoring(
      rawScoring.finishMethod === 1 ? FinishMethod.Timed : FinishMethod.Lap,
      rawScoring.finishValue != null ? Number(rawScoring.finishValue) : 0,
      heatRanking as unknown as HeatRanking,
      heatRankingTiebreaker as unknown as HeatRankingTiebreaker,
      allowFinish as unknown as AllowFinish,
      Number(
        rawScoring.allowFinishDnfTime ?? rawScoring.allow_finish_dnf_time ?? 0,
      ) || 0,
    );
  }

  private static parseOverallScoring(rawScoring: any): OverallScoring {
    if (!rawScoring) return new OverallScoring();

    let rankingMethod = rawScoring.rankingMethod;
    if (typeof rankingMethod === "number") {
      const methods = [
        OverallRanking.OR_LAP_COUNT,
        OverallRanking.OR_FASTEST_LAP,
        OverallRanking.OR_TOTAL_TIME,
        OverallRanking.OR_AVERAGE_LAP,
        OverallRanking.OR_POINTS,
      ];
      rankingMethod = methods[rankingMethod] || OverallRanking.OR_LAP_COUNT;
    }

    let tiebreaker = rawScoring.tiebreaker;
    if (typeof tiebreaker === "number") {
      const tiebreakers = [
        OverallRankingTiebreaker.ORT_FASTEST_LAP_TIME,
        OverallRankingTiebreaker.ORT_MEDIAN_LAP_TIME,
        OverallRankingTiebreaker.ORT_AVERAGE_LAP_TIME,
        OverallRankingTiebreaker.ORT_TOTAL_TIME,
        OverallRankingTiebreaker.ORT_LAP_COUNT,
      ];
      tiebreaker =
        tiebreakers[tiebreaker] ||
        OverallRankingTiebreaker.ORT_FASTEST_LAP_TIME;
    }

    return new OverallScoring(
      rawScoring.droppedHeats || 0,
      rankingMethod as unknown as OverallRanking,
      tiebreaker as unknown as OverallRankingTiebreaker,
    );
  }

  private static parsePointsScoring(
    rawScoring: any,
  ): PointsScoring | undefined {
    if (!rawScoring) return undefined;
    return {
      position_points:
        rawScoring.positionPoints || rawScoring.position_points || [],
      heat_position_points:
        rawScoring.heatPositionPoints || rawScoring.heat_position_points || [],
      heat_carry_over_pct:
        rawScoring.heatCarryOverPct ?? rawScoring.heat_carry_over_pct ?? 0,
      heat_bonus_fastest_lap:
        rawScoring.heatBonusFastestLap ??
        rawScoring.heat_bonus_fastest_lap ??
        0,
      heat_bonus_led_lap:
        rawScoring.heatBonusLedLap ?? rawScoring.heat_bonus_led_lap ?? 0,
      heat_bonus_most_laps_led:
        rawScoring.heatBonusMostLapsLed ??
        rawScoring.heat_bonus_most_laps_led ??
        0,
      heat_one_bonus_per_driver:
        rawScoring.heatOneBonusPerDriver ??
        rawScoring.heat_one_bonus_per_driver ??
        false,
      overall_bonus_fastest_lap:
        rawScoring.overallBonusFastestLap ??
        rawScoring.overall_bonus_fastest_lap ??
        0,
      overall_bonus_fastest_lap_per_lane:
        rawScoring.overallBonusFastestLapPerLane ??
        rawScoring.overall_bonus_fastest_lap_per_lane ??
        0,
      overall_bonus_led_lap:
        rawScoring.overallBonusLedLap ?? rawScoring.overall_bonus_led_lap ?? 0,
      overall_bonus_most_laps_led:
        rawScoring.overallBonusMostLapsLed ??
        rawScoring.overall_bonus_most_laps_led ??
        0,
      overall_one_bonus_per_driver:
        rawScoring.overallOneBonusPerDriver ??
        rawScoring.overall_one_bonus_per_driver ??
        false,
    };
  }

  private static parseTeamOptions(rawOptions: any): TeamOptions {
    if (!rawOptions) return new TeamOptions();
    return new TeamOptions(
      rawOptions.heatLapLimit || rawOptions.heat_lap_limit || 0,
      rawOptions.heatTimeLimit || rawOptions.heat_time_limit || 0,
      rawOptions.overallLapLimit || rawOptions.overall_lap_limit || 0,
      rawOptions.overallTimeLimit || rawOptions.overall_time_limit || 0,
      rawOptions.requirePitStopChangeDriver ??
        rawOptions.require_pit_stop_change_driver ??
        false,
    );
  }

  private static parseHeatRotationType(heatRotationType: any): string {
    const rotationMap = [
      "RoundRobin",
      "FriendlyRoundRobin",
      "EuropeanRoundRobin",
      "SingleHeat",
      "SingleHeatSolo",
      "CustomRoundRobin",
      "Custom",
      "SingleHeatSoloAllLanes",
      "SingleHeatSoloAllLanesAccumulate",
    ];
    return typeof heatRotationType === "number"
      ? rotationMap[heatRotationType] || "RoundRobin"
      : heatRotationType || "RoundRobin";
  }

  private static parseGroupOptions(rawGroup: any): GroupOptions {
    if (!rawGroup) return new GroupOptions();
    return new GroupOptions(
      Boolean(rawGroup.enabled),
      rawGroup.maxGroups || rawGroup.max_groups || 1,
      Boolean(rawGroup.balance ?? false),
      Boolean(rawGroup.allowEmptyLanes ?? rawGroup.allow_empty_lanes ?? true),
      Boolean(
        rawGroup.forceMultipleOfMax ?? rawGroup.force_multiple_of_max ?? false,
      ),
      Boolean(rawGroup.rotateGroupHeats ?? rawGroup.rotate_group_heats ?? true),
      rawGroup.minAdvancing || rawGroup.min_advancing || 0,
      rawGroup.names || [],
    );
  }

  /** Proto objects use camelCase, saved JSON snake_case; a missing value keeps its default. */
  static parseTechFlagOptions(raw: any): TechFlagOptions {
    const defaults = new TechFlagOptions();
    if (!raw) return defaults;
    const pick = <T>(camel: string, snake: keyof TechFlagOptions): T =>
      (raw[camel] ?? raw[snake] ?? defaults[snake]) as T;
    return new TechFlagOptions({
      enabled: Boolean(pick("enabled", "enabled")),
      lap_ahead_enabled: Boolean(pick("lapAheadEnabled", "lap_ahead_enabled")),
      lap_ahead_percent: Number(pick("lapAheadPercent", "lap_ahead_percent")),
      best_lap_enabled: Boolean(pick("bestLapEnabled", "best_lap_enabled")),
      best_lap_margin: Number(pick("bestLapMargin", "best_lap_margin")),
      best_lap_margin_in_seconds: Boolean(
        pick("bestLapMarginInSeconds", "best_lap_margin_in_seconds"),
      ),
      top_group_enabled: Boolean(pick("topGroupEnabled", "top_group_enabled")),
      top_group_size: Number(pick("topGroupSize", "top_group_size")),
      top_group_percent: Number(pick("topGroupPercent", "top_group_percent")),
      big_gap_enabled: Boolean(pick("bigGapEnabled", "big_gap_enabled")),
      big_gap_percent: Number(pick("bigGapPercent", "big_gap_percent")),
      min_field_size: Number(pick("minFieldSize", "min_field_size")),
      pace_history_enabled: Boolean(
        pick("paceHistoryEnabled", "pace_history_enabled"),
      ),
      pace_history_percent: Number(
        pick("paceHistoryPercent", "pace_history_percent"),
      ),
      pace_history_min_races: Number(
        pick("paceHistoryMinRaces", "pace_history_min_races"),
      ),
      show_after_each_heat: Boolean(
        pick("showAfterEachHeat", "show_after_each_heat"),
      ),
    });
  }

  private static parsePitEnum<T extends string>(
    val: any,
    arr: T[],
    prefix: string,
    fallback: T,
  ): T {
    if (typeof val === "number") return arr[val] ?? fallback;
    if (typeof val === "string") {
      const stripped = val.startsWith(prefix)
        ? val.substring(prefix.length)
        : val;
      if (arr.includes(stripped as T)) return stripped as T;
    }
    return fallback;
  }

  private static parsePitWindows(rawWindows: any): PitWindow[] {
    if (!Array.isArray(rawWindows)) return [];
    return rawWindows.map((w: any) => ({
      open_value: Number(w?.openValue ?? w?.open_value ?? 0),
      close_value: Number(w?.closeValue ?? w?.close_value ?? 0),
    }));
  }

  private static readonly PIT_SCOPE_MAP: PitScope[] = [
    "PER_HEAT",
    "ENTIRE_RACE",
  ];
  private static readonly PIT_BASIS_MAP: PitWindowBasis[] = [
    "ELAPSED_TIME",
    "REMAINING_TIME",
    "COMPLETED_LAPS",
  ];
  private static readonly PIT_PENALTY_MAP: PitPenaltyType[] = [
    "NONE",
    "WARNING",
    "TIME",
    "LAP",
    "LANE_POWER",
    "DISQUALIFY",
  ];

  private static parsePitWindowSettings(raw: any, defaults: PitOptions) {
    return {
      pit_window_enabled: Boolean(
        raw.pitWindowEnabled ?? raw.pit_window_enabled ?? false,
      ),
      window_basis: this.parsePitEnum(
        raw.windowBasis ?? raw.window_basis,
        this.PIT_BASIS_MAP,
        "PIT_WINDOW_",
        defaults.window_basis,
      ),
      windows: this.parsePitWindows(raw.windows),
      enforce_window_on_refuel: Boolean(
        raw.enforceWindowOnRefuel ?? raw.enforce_window_on_refuel ?? false,
      ),
      allow_active_stop_to_finish: Boolean(
        raw.allowActiveStopToFinish ?? raw.allow_active_stop_to_finish ?? true,
      ),
      window_advance_warning_seconds: Number(
        raw.windowAdvanceWarningSeconds ??
          raw.window_advance_warning_seconds ??
          0,
      ),
      notification_duration_seconds: Number(
        raw.notificationDurationSeconds ??
          raw.notification_duration_seconds ??
          defaults.notification_duration_seconds,
      ),
      outside_window_penalty_type: this.parsePitEnum(
        raw.outsideWindowPenaltyType ?? raw.outside_window_penalty_type,
        this.PIT_PENALTY_MAP,
        "PIT_PENALTY_",
        defaults.outside_window_penalty_type,
      ),
      outside_window_penalty_value: Number(
        raw.outsideWindowPenaltyValue ?? raw.outside_window_penalty_value ?? 0,
      ),
    };
  }

  private static parsePitCpsSettings(raw: any, defaults: PitOptions) {
    return {
      cps_enabled: Boolean(raw.cpsEnabled ?? raw.cps_enabled ?? false),
      required_stops: Number(raw.requiredStops ?? raw.required_stops ?? 1),
      cps_per_window: Boolean(raw.cpsPerWindow ?? raw.cps_per_window ?? false),
      cps_min_stationary_seconds: Number(
        raw.cpsMinStationarySeconds ?? raw.cps_min_stationary_seconds ?? 0,
      ),
      cps_min_fuel_added: Number(
        raw.cpsMinFuelAdded ?? raw.cps_min_fuel_added ?? 0,
      ),
      cps_min_fuel_added_is_pct: Boolean(
        raw.cpsMinFuelAddedIsPct ?? raw.cps_min_fuel_added_is_pct ?? false,
      ),
      cps_require_window: Boolean(
        raw.cpsRequireWindow ?? raw.cps_require_window ?? true,
      ),
      cps_penalty_type: this.parsePitEnum(
        raw.cpsPenaltyType ?? raw.cps_penalty_type,
        this.PIT_PENALTY_MAP,
        "PIT_PENALTY_",
        defaults.cps_penalty_type,
      ),
      cps_penalty_value: Number(
        raw.cpsPenaltyValue ?? raw.cps_penalty_value ?? 0,
      ),
    };
  }

  static parsePitOptions(raw: any): PitOptions {
    const defaults = new PitOptions();
    if (!raw) return defaults;
    return new PitOptions({
      scope: this.parsePitEnum(
        raw.scope,
        this.PIT_SCOPE_MAP,
        "PIT_SCOPE_",
        defaults.scope,
      ),
      stop_refuel_on_race_timer_zero: Boolean(
        raw.stopRefuelOnRaceTimerZero ??
        raw.stop_refuel_on_race_timer_zero ??
        false,
      ),
      min_laps_before_refuel: Number(
        raw.minLapsBeforeRefuel ?? raw.min_laps_before_refuel ?? 0,
      ),
      min_elapsed_time_before_refuel: Number(
        raw.minElapsedTimeBeforeRefuel ??
          raw.min_elapsed_time_before_refuel ??
          0,
      ),
      recovery_fuel_pct: Number(
        raw.recoveryFuelPct ?? raw.recovery_fuel_pct ?? 0,
      ),
      ...this.parsePitWindowSettings(raw, defaults),
      ...this.parsePitCpsSettings(raw, defaults),
    });
  }

  private static parseCrashAndLearnOptions(rawCnl: any): CrashAndLearnOptions {
    if (!rawCnl) return new CrashAndLearnOptions();
    return new CrashAndLearnOptions(
      Boolean(rawCnl.enabled),
      rawCnl.automatedCrashTime ?? rawCnl.automated_crash_time ?? 0.0,
      rawCnl.maxCrashes ?? rawCnl.max_crashes ?? 3,
      rawCnl.pauseHeatOnCrash ?? rawCnl.pause_heat_on_crash ?? true,
      rawCnl.allowMultipleCrashesPerLap ??
        rawCnl.allow_multiple_crashes_per_lap ??
        true,
      rawCnl.resetCrashesEachHeat ?? rawCnl.reset_crashes_each_heat ?? true,
      rawCnl.resetDqEachHeat ?? rawCnl.reset_dq_each_heat ?? true,
      rawCnl.heatCrashLapPenalty ?? rawCnl.heat_crash_lap_penalty ?? 0.0,
      rawCnl.heatTimePenalty ?? rawCnl.heat_time_penalty ?? 0.0,
      rawCnl.dqHeatScorePercentage ?? rawCnl.dq_heat_score_percentage ?? 100.0,
    );
  }
}
