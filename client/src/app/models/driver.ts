import { Model } from "./model";

/**
 * A driver created by the user.  This model is 100% readonly and reflects the
 * driver as it exists in the database.
 */
export interface AudioConfig {
  type: "preset" | "tts" | "none" | "audio_set";
  url?: string;
  text?: string;
}

export interface DriverAudioConfig {
  lapAudio?: AudioConfig;
  bestLapAudio?: AudioConfig;
  penaltyAudio?: AudioConfig;
  falseStartAudio?: AudioConfig;
  overallBestLapAudio?: AudioConfig;
  overallLaneBestLapAudio?: AudioConfig;
  raceBestLapAudio?: AudioConfig;
  raceLaneBestLapAudio?: AudioConfig;
  heatBestLapAudio?: AudioConfig;
  newRaceLeaderAudio?: AudioConfig;
  newHeatLeaderAudio?: AudioConfig;
  pitInAudio?: AudioConfig;
  fuelAudio?: AudioConfig;
  driftLapAudio?: AudioConfig;
}

export interface DriverInit extends DriverAudioConfig {
  entity_id: string;
  name: string;
  nickname?: string;
  avatarUrl?: string;
  labelIds?: string[];
}

export type DriverAudioConfigKey = keyof Omit<
  DriverAudioConfig,
  "falseStartAudio"
>;

export interface DriverAudioSlotDefault {
  type: "preset" | "tts" | "none" | "audio_set";
  url: string;
  text?: string;
}

export const DEFAULT_DRIFT_LAP_TTS_TEXT = "Drift lap for {driver.nickname}";

/** Canonical default audio configuration for every driver audio slot. */
export const DRIVER_AUDIO_DEFAULTS: Readonly<
  Record<DriverAudioConfigKey, DriverAudioSlotDefault>
> = {
  lapAudio: { type: "preset", url: "default_beep" },
  bestLapAudio: { type: "preset", url: "default_driveby" },
  penaltyAudio: { type: "preset", url: "default_penalty" },
  overallBestLapAudio: { type: "preset", url: "default_record_lap" },
  overallLaneBestLapAudio: {
    type: "preset",
    url: "default_record_lane_lap",
  },
  raceBestLapAudio: { type: "preset", url: "default_best_race_lap" },
  raceLaneBestLapAudio: {
    type: "preset",
    url: "default_best_race_lane_lap",
  },
  heatBestLapAudio: { type: "preset", url: "default_best_heat_lap" },
  newRaceLeaderAudio: { type: "preset", url: "default_new_race_leader" },
  newHeatLeaderAudio: { type: "preset", url: "default_new_heat_leader" },
  pitInAudio: { type: "preset", url: "default_pit_in" },
  fuelAudio: { type: "audio_set", url: "default_fuel_level" },
  driftLapAudio: {
    type: "tts",
    url: "default_beep",
    text: DEFAULT_DRIFT_LAP_TTS_TEXT,
  },
};

/**
 * Returns a fresh default AudioConfig for a driver audio slot key,
 * shared by the driver editor, race overrides, and layout overrides.
 */
export function getDefaultDriverAudioConfig(
  key: string,
  fallbackMode: "single" | "set" = "single",
): AudioConfig {
  const normalizedKey = key === "falseStartAudio" ? "penaltyAudio" : key;
  const def = (DRIVER_AUDIO_DEFAULTS as Record<string, DriverAudioSlotDefault>)[
    normalizedKey
  ];
  if (def) {
    return {
      type: def.type,
      url: def.url,
      text: def.text ?? "",
    };
  }
  return {
    type: fallbackMode === "set" ? "audio_set" : "preset",
    url: "",
    text: "",
  };
}

/**
 * Returns a copy of `config` updated to `type`, pre-filling missing TTS text
 * or preset/audio_set URL from `defaults` when available.
 */
export function applyAudioTypeDefaults(
  config: AudioConfig,
  type: AudioConfig["type"],
  defaults?: AudioConfig,
): AudioConfig {
  const next: AudioConfig = { ...config, type };
  if (!defaults) {
    return next;
  }
  if (type === "tts" && !next.text?.trim() && defaults.text) {
    next.text = defaults.text;
  } else if (
    (type === "preset" || type === "audio_set") &&
    !next.url?.trim() &&
    defaults.url
  ) {
    next.url = defaults.url;
  }
  return next;
}

export const EMPTY_DRIVER_ID = "EMPTY_LANE";
export const STEP_UP_DRIVER_ID_PREFIX = "STEP_UP_";

export function sanitizeDriverAudio(
  audio?: AudioConfig,
  defaultUrl: string = "default_beep",
  defaultType: "preset" | "tts" | "none" | "audio_set" = "preset",
  defaultText?: string,
): AudioConfig {
  if (!audio || !audio.type) {
    if (defaultType === "tts") {
      return { type: defaultType, text: defaultText };
    }
    return { type: defaultType, url: defaultUrl };
  }
  let type = audio.type;
  if (defaultType === "audio_set" && type === "preset") {
    type = "audio_set";
  }
  const cleanUrl =
    audio.url && audio.url.trim() !== ""
      ? audio.url.trim()
      : type === "preset" || type === "audio_set"
        ? defaultUrl
        : audio.url;
  return {
    type,
    url: cleanUrl,
    text:
      audio.text !== undefined
        ? audio.text
        : type === "tts"
          ? defaultText
          : undefined,
  };
}

function resolveAudioConfig(
  audioOrLap?: DriverAudioConfig | AudioConfig,
  bestLapAudio?: AudioConfig,
  penaltyAudio?: AudioConfig,
  falseStartAudio?: AudioConfig,
  overallBestLapAudio?: AudioConfig,
  overallLaneBestLapAudio?: AudioConfig,
  raceBestLapAudio?: AudioConfig,
  raceLaneBestLapAudio?: AudioConfig,
  heatBestLapAudio?: AudioConfig,
  newRaceLeaderAudio?: AudioConfig,
  newHeatLeaderAudio?: AudioConfig,
  pitInAudio?: AudioConfig,
  fuelAudio?: AudioConfig,
  driftLapAudio?: AudioConfig,
): DriverAudioConfig {
  if (audioOrLap && typeof audioOrLap === "object" && !("type" in audioOrLap)) {
    return audioOrLap as DriverAudioConfig;
  }
  return {
    lapAudio: audioOrLap as AudioConfig | undefined,
    bestLapAudio,
    penaltyAudio,
    falseStartAudio,
    overallBestLapAudio,
    overallLaneBestLapAudio,
    raceBestLapAudio,
    raceLaneBestLapAudio,
    heatBestLapAudio,
    newRaceLeaderAudio,
    newHeatLeaderAudio,
    pitInAudio,
    fuelAudio,
    driftLapAudio,
  };
}

function initDriverAudioConfigs(
  driver: Driver,
  audioConfig?: DriverAudioConfig,
): void {
  for (const [key, def] of Object.entries(DRIVER_AUDIO_DEFAULTS) as Array<
    [DriverAudioConfigKey, DriverAudioSlotDefault]
  >) {
    const raw =
      key === "penaltyAudio"
        ? audioConfig?.falseStartAudio || audioConfig?.penaltyAudio
        : audioConfig?.[key];
    (driver as unknown as Record<string, AudioConfig>)[key] =
      sanitizeDriverAudio(raw, def.url, def.type, def.text);
  }
}

export class Driver implements Model {
  entity_id: string;
  name: string;
  nickname: string;
  avatarUrl?: string;
  lapAudio!: AudioConfig;
  bestLapAudio!: AudioConfig;
  penaltyAudio!: AudioConfig;
  overallBestLapAudio!: AudioConfig;
  overallLaneBestLapAudio!: AudioConfig;
  raceBestLapAudio!: AudioConfig;
  raceLaneBestLapAudio!: AudioConfig;
  heatBestLapAudio!: AudioConfig;
  newRaceLeaderAudio!: AudioConfig;
  newHeatLeaderAudio!: AudioConfig;
  pitInAudio!: AudioConfig;
  fuelAudio!: AudioConfig;
  driftLapAudio!: AudioConfig;
  labelIds: string[] = [];

  constructor(init: DriverInit);
  constructor(
    entity_id: string,
    name: string,
    nickname?: string,
    avatarUrl?: string,
    audio?: DriverAudioConfig,
  );
  constructor(
    entity_id: string,
    name: string,
    nickname: string,
    avatarUrl?: string,
    lapAudio?: AudioConfig,
    bestLapAudio?: AudioConfig,
    penaltyAudio?: AudioConfig,
    falseStartAudio?: AudioConfig,
    overallBestLapAudio?: AudioConfig,
    overallLaneBestLapAudio?: AudioConfig,
    raceBestLapAudio?: AudioConfig,
    raceLaneBestLapAudio?: AudioConfig,
    heatBestLapAudio?: AudioConfig,
    newRaceLeaderAudio?: AudioConfig,
    newHeatLeaderAudio?: AudioConfig,
    pitInAudio?: AudioConfig,
    fuelAudio?: AudioConfig,
    driftLapAudio?: AudioConfig,
  );
  constructor(
    entity_idOrInit: string | DriverInit,
    name?: string,
    nickname?: string,
    avatarUrl?: string,
    audioOrLap?: DriverAudioConfig | AudioConfig,
    bestLapAudio?: AudioConfig,
    penaltyAudio?: AudioConfig,
    falseStartAudio?: AudioConfig,
    overallBestLapAudio?: AudioConfig,
    overallLaneBestLapAudio?: AudioConfig,
    raceBestLapAudio?: AudioConfig,
    raceLaneBestLapAudio?: AudioConfig,
    heatBestLapAudio?: AudioConfig,
    newRaceLeaderAudio?: AudioConfig,
    newHeatLeaderAudio?: AudioConfig,
    pitInAudio?: AudioConfig,
    fuelAudio?: AudioConfig,
    driftLapAudio?: AudioConfig,
  ) {
    let audioConfig: DriverAudioConfig | undefined;

    if (typeof entity_idOrInit === "object" && entity_idOrInit !== null) {
      this.entity_id = entity_idOrInit.entity_id;
      this.name = entity_idOrInit.name;
      this.nickname = entity_idOrInit.nickname || "";
      this.avatarUrl = entity_idOrInit.avatarUrl;
      this.labelIds = Array.isArray(entity_idOrInit.labelIds)
        ? [...entity_idOrInit.labelIds]
        : [];
      audioConfig = entity_idOrInit;
    } else {
      this.entity_id = entity_idOrInit;
      this.name = name || "";
      this.nickname = nickname || "";
      this.avatarUrl = avatarUrl;
      this.labelIds = [];
      audioConfig = resolveAudioConfig(
        audioOrLap,
        bestLapAudio,
        penaltyAudio,
        falseStartAudio,
        overallBestLapAudio,
        overallLaneBestLapAudio,
        raceBestLapAudio,
        raceLaneBestLapAudio,
        heatBestLapAudio,
        newRaceLeaderAudio,
        newHeatLeaderAudio,
        pitInAudio,
        fuelAudio,
        driftLapAudio,
      );
    }

    initDriverAudioConfigs(this, audioConfig);
  }

  static createDefault(
    entity_id: string,
    name: string,
    nickname: string = "",
    avatarUrl?: string,
    labelIds: string[] = [],
  ): Driver {
    const driver = new Driver(entity_id, name, nickname, avatarUrl);
    driver.labelIds = Array.isArray(labelIds) ? [...labelIds] : [];
    return driver;
  }

  get falseStartAudio(): AudioConfig {
    return this.penaltyAudio;
  }

  set falseStartAudio(val: AudioConfig) {
    this.penaltyAudio = val;
  }

  isEmpty(): boolean {
    return Driver.isEmpty(this);
  }

  static isEmpty(driver: any): boolean {
    if (!driver) return true;
    const id =
      typeof driver === "string"
        ? driver
        : driver.entity_id ||
          driver.entityId ||
          driver.id ||
          driver.model?.entity_id ||
          driver.model?.entityId;
    if (
      id &&
      (id === EMPTY_DRIVER_ID ||
        id.toUpperCase() === "EMPTY_LANE" ||
        id.startsWith("EMPTY_") ||
        id.startsWith("empty_") ||
        id === "empty")
    ) {
      return true;
    }
    if (id) return false;
    const name = (driver.name || driver.model?.name || "").trim().toLowerCase();
    const nickname = (driver.nickname || "").trim().toLowerCase();
    if (name === "" && nickname === "") return true;
    if (
      name === "empty" ||
      name === "empty lane" ||
      name === "rd_empty_lane" ||
      name === "(empty)"
    ) {
      return true;
    }
    return false;
  }

  static isStepUpId(id?: string | null): boolean {
    return !!id && id.startsWith(STEP_UP_DRIVER_ID_PREFIX);
  }

  static isStepUp(
    driver?:
      | Driver
      | { entity_id?: string; model?: { entityId?: string } }
      | null,
  ): boolean {
    if (!driver) return false;
    const id = (driver as any).entity_id || (driver as any).model?.entityId;
    return Driver.isStepUpId(id);
  }
}
