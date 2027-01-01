export interface TTSDriverData {
  name: string;
  nickname: string;
}

import { mergeDriverAudioOverrides } from "@app/components/shared/driver-audio-config/driver-audio-overrides.helper";
import { CustomUI } from "@app/models/custom-ui";
import { AudioConfig } from "@app/models/driver";
import type { Race } from "@app/models/race";
import type {
  AudioAssociation,
  AudioPriority,
} from "@app/services/audio.service";
import { LoggerService } from "@app/services/logger.service";

import { DEFAULT_AUDIO_URLS } from "./audio-defaults";

export interface TTSLapData {
  lastLapTime?: number;
  bestLapTime?: number;
  averageLapTime?: number;
  medianLapTime?: number;
  lapCount?: number;
  totalLaps?: number;
  totalTime?: number;
  gapLeader?: number | string;
  gapPosition?: number | string;
  rank?: number;
  lane?: number;
}

export interface TTSRaceData {
  name?: string;
  trackName?: string;
  totalHeats?: number;
  getNumTrackSections?: number;
  getLaneCount?: number;
  laneCount?: number;
  track?: TTSTrackData;
}

export interface TTSTrackData {
  name?: string;
  getNumTrackSections?: number;
  getLaneCount?: number;
  laneCount?: number;
}

export interface TTSHeatData {
  heatNumber?: number;
  number?: number;
}

export interface TTSContext {
  driver: TTSDriverData &
    TTSLapData & { driver: { name: string; nickname: string } };
  race?: TTSRaceData;
  track?: TTSTrackData;
  heat?: TTSHeatData;
  [key: string]: any;
}

export interface LapAudioCalloutInfo {
  config: AudioConfig;
  isVoice: boolean;
  priority: AudioPriority;
}

/**
 * Checks whether an audio configuration is defined, not set to 'none',
 * and contains playable content (non-empty URL or non-empty TTS text).
 */
export function isAudioConfigured(
  config?: AudioConfig | null,
): config is AudioConfig {
  if (!config) return false;
  if (config.type === "none") return false;
  if (config.type === "tts") {
    return !!config.text && config.text.trim().length > 0;
  }
  return !!config.url && config.url.trim().length > 0;
}

const DRIVER_AUDIO_SLOT_KEYS = [
  "lapAudio",
  "bestLapAudio",
  "penaltyAudio",
  "falseStartAudio",
  "overallBestLapAudio",
  "overallLaneBestLapAudio",
  "raceBestLapAudio",
  "raceLaneBestLapAudio",
  "heatBestLapAudio",
  "newRaceLeaderAudio",
  "newHeatLeaderAudio",
  "pitInAudio",
  "fuelAudio",
  "driftLapAudio",
] as const;

function normalizeAssetPath(value: string): string {
  const apiIndex = value.indexOf("/api/assets/download/");
  if (apiIndex !== -1) {
    return value.substring(apiIndex);
  }
  const assetsIndex = value.indexOf("/assets/");
  if (assetsIndex !== -1) {
    return value.substring(assetsIndex);
  }
  return value;
}

const UUID_REGEX =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

function isManagedAssetReference(trimmed: string): boolean {
  return (
    trimmed.startsWith("default_") ||
    Boolean(DEFAULT_AUDIO_URLS[trimmed]) ||
    UUID_REGEX.test(trimmed) ||
    trimmed.includes("/assets/") ||
    trimmed.includes("/api/assets/download/") ||
    trimmed.startsWith("assets/") ||
    trimmed.startsWith("api/assets/")
  );
}

/**
 * Returns true if the given audio URL or preset/asset ID refers to an active asset
 * in `assets` (or is not a server-managed asset reference, such as an external URL).
 */
export function isAudioAssetAvailable(
  urlOrId: string | undefined,
  assets: any[] | undefined | null,
): boolean {
  if (!urlOrId || !urlOrId.trim()) return false;
  const trimmed = urlOrId.trim();

  if (!isManagedAssetReference(trimmed)) {
    return true;
  }

  if (!Array.isArray(assets)) {
    return false;
  }

  const normalized = normalizeAssetPath(trimmed);
  let candidateId = normalized;
  if (normalized.startsWith("/api/assets/download/")) {
    candidateId = normalized.substring("/api/assets/download/".length);
  } else if (normalized.startsWith("/assets/")) {
    candidateId = normalized.substring("/assets/".length);
  }

  const mappedDefaultUrl = DEFAULT_AUDIO_URLS[candidateId];

  return assets.some((a) => {
    if (!a) return false;
    const id = a.model?.entityId || a.entity_id || a._id || a.id;
    if (
      id &&
      (id === trimmed ||
        id === candidateId ||
        (normalized.startsWith("/assets/") &&
          (candidateId === id || candidateId.startsWith(`${id}_`))))
    ) {
      return true;
    }
    if (a.name && (a.name === trimmed || a.name === candidateId)) {
      return true;
    }
    if (a.url) {
      const normalizedAssetUrl = normalizeAssetPath(a.url);
      if (
        a.url === trimmed ||
        normalizedAssetUrl === normalized ||
        (mappedDefaultUrl && normalizedAssetUrl === mappedDefaultUrl)
      ) {
        return true;
      }
    }
    return false;
  });
}

/**
 * Returns a copy of `driver` where any preset/audio_set slot whose asset is not
 * present in `assets` is treated as `{ type: "none" }`. No-op unless `assetsLoaded` is true.
 */
export function filterDeletedDriverAudio(
  driver: any,
  assets: any[] | undefined | null,
  assetsLoaded?: boolean,
): any {
  if (!driver || !assetsLoaded) {
    return driver;
  }
  let cloned: any = null;
  for (const key of DRIVER_AUDIO_SLOT_KEYS) {
    const config = driver[key];
    if (
      config &&
      (config.type === "preset" || config.type === "audio_set") &&
      config.url &&
      !isAudioAssetAvailable(config.url, assets)
    ) {
      if (!cloned) {
        cloned = { ...driver };
      }
      cloned[key] = { type: "none" };
    }
  }
  return cloned || driver;
}

function extractDriverAudioOverrides(
  overrideSource?: CustomUI | Race | Record<string, AudioConfig> | null,
): Record<string, AudioConfig> | undefined {
  if (!overrideSource || typeof overrideSource !== "object") {
    return undefined;
  }
  const direct =
    (overrideSource as CustomUI | Race).driver_audio_overrides ??
    (overrideSource as CustomUI | Race).driverAudioOverrides;
  if (direct && typeof direct === "object") {
    return direct;
  }
  if (
    !("entity_id" in (overrideSource as any)) &&
    !("name" in (overrideSource as any))
  ) {
    return overrideSource as Record<string, AudioConfig>;
  }
  return undefined;
}

/**
 * Returns an effective driver with race and layout driver audio overrides applied.
 * Precedence is driver defaults < race overrides < layout overrides per key.
 */
export function getEffectiveDriver(
  driver: any,
  overrideSource?: CustomUI | Record<string, AudioConfig> | null,
  raceOverrideSource?: Race | Record<string, AudioConfig> | null,
): any {
  if (!driver) return driver;
  const overrides = mergeDriverAudioOverrides(
    extractDriverAudioOverrides(raceOverrideSource),
    extractDriverAudioOverrides(overrideSource),
  );
  if (Object.keys(overrides).length === 0) {
    return driver;
  }
  const effective: any = { ...driver };
  for (const [key, config] of Object.entries(overrides)) {
    if (config !== undefined && config !== null) {
      effective[key] = config;
    }
  }
  return effective;
}

/**
 * Resolves which audio configuration, voice status, and priority should be played for a lap
 * based on record tiers, leader status, and personal best status.
 *
 * All candidate milestone events are evaluated in descending priority order:
 * 0. Drift Lap - urgent
 * 1. Overall Best (Tier 6) - high
 * 2. Overall Lane Best (Tier 5 or 6) - high
 * 3. New Race Leader - high
 * 4. New Heat Leader - normal
 * 5. Race Best (Tier 4 or 6) - high
 * 6. Race Lane Best (Tier 3, 4, 5, or 6) - normal
 * 7. Heat Best (Tier 2, 4, or 6) - normal
 * 8. Personal Best (Tier 1..6 or isBestLap) - normal/high (SFX if preset, Voice if TTS)
 *
 * If the highest priority sound is configured as 'none' (or unconfigured), the system
 * cascades to the next highest priority sound triggered by that lap, and so on.
 */
interface RecordTiers {
  isTier6: boolean;
  isTier5: boolean;
  isTier4: boolean;
  isTier3: boolean;
  isTier2: boolean;
  isTier1: boolean;
}

function parseRecordTiers(
  recordTier?: number | string | null,
  isBestLap?: boolean | null,
): RecordTiers {
  const tier =
    typeof recordTier === "string"
      ? parseInt(recordTier, 10)
      : (recordTier ?? 0);

  return {
    isTier6: tier === 6 || recordTier === "RECORD_TIER_OVERALL_BEST",
    isTier5: tier === 5 || recordTier === "RECORD_TIER_OVERALL_LANE_BEST",
    isTier4: tier === 4 || recordTier === "RECORD_TIER_RACE_BEST",
    isTier3: tier === 3 || recordTier === "RECORD_TIER_RACE_LANE_BEST",
    isTier2: tier === 2 || recordTier === "RECORD_TIER_HEAT_BEST",
    isTier1:
      tier === 1 || recordTier === "RECORD_TIER_PERSONAL_BEST" || !!isBestLap,
  };
}

function resolveOverallRecordAudio(
  driver: any,
  tiers: RecordTiers,
): LapAudioCalloutInfo | undefined {
  if (tiers.isTier6 && isAudioConfigured(driver.overallBestLapAudio)) {
    return {
      config: driver.overallBestLapAudio,
      isVoice: true,
      priority: "high",
    };
  }
  if (
    (tiers.isTier5 || tiers.isTier6) &&
    isAudioConfigured(driver.overallLaneBestLapAudio)
  ) {
    return {
      config: driver.overallLaneBestLapAudio,
      isVoice: true,
      priority: "high",
    };
  }
  return undefined;
}

function resolveLeaderAudio(
  driver: any,
  isNewRaceLeader?: boolean | null,
  isNewHeatLeader?: boolean | null,
): LapAudioCalloutInfo | undefined {
  if (isNewRaceLeader && isAudioConfigured(driver.newRaceLeaderAudio)) {
    return {
      config: driver.newRaceLeaderAudio,
      isVoice: true,
      priority: "high",
    };
  }
  if (isNewHeatLeader && isAudioConfigured(driver.newHeatLeaderAudio)) {
    return {
      config: driver.newHeatLeaderAudio,
      isVoice: true,
      priority: "normal",
    };
  }
  return undefined;
}

function resolveSubRecordAudio(
  driver: any,
  tiers: RecordTiers,
): LapAudioCalloutInfo | undefined {
  const { isTier6, isTier5, isTier4, isTier3, isTier2, isTier1 } = tiers;

  if ((isTier4 || isTier6) && isAudioConfigured(driver.raceBestLapAudio)) {
    return {
      config: driver.raceBestLapAudio,
      isVoice: true,
      priority: "high",
    };
  }
  if (
    (isTier3 || isTier4 || isTier5 || isTier6) &&
    isAudioConfigured(driver.raceLaneBestLapAudio)
  ) {
    return {
      config: driver.raceLaneBestLapAudio,
      isVoice: true,
      priority: "normal",
    };
  }
  if (
    (isTier2 || isTier4 || isTier6) &&
    isAudioConfigured(driver.heatBestLapAudio)
  ) {
    return {
      config: driver.heatBestLapAudio,
      isVoice: true,
      priority: "normal",
    };
  }
  if (
    (isTier1 || isTier2 || isTier3 || isTier4 || isTier5 || isTier6) &&
    isAudioConfigured(driver.bestLapAudio)
  ) {
    const config = driver.bestLapAudio;
    const isVoice = config.type === "tts";
    const priority = isTier6 || isTier5 || isTier4 ? "high" : "normal";
    return { config, isVoice, priority };
  }
  return undefined;
}

export function resolveLapAudio(
  driver: any,
  recordTier?: number | string | null,
  isBestLap?: boolean | null,
  isNewRaceLeader?: boolean | null,
  isNewHeatLeader?: boolean | null,
  isDrift?: boolean | null,
  overrideSource?: CustomUI | Record<string, AudioConfig> | null,
  isPractice?: boolean | null,
): LapAudioCalloutInfo | undefined {
  if (!driver) return undefined;
  const resolvedDriver = overrideSource
    ? getEffectiveDriver(driver, overrideSource)
    : driver;

  // 0. Drift Lap (urgent)
  if (isDrift && isAudioConfigured(resolvedDriver.driftLapAudio)) {
    return {
      config: resolvedDriver.driftLapAudio,
      isVoice: true,
      priority: "urgent",
    };
  }

  // Practice sessions never track records or announce leader changes;
  // only personal bests (bestLapAudio) and regular laps are eligible.
  const effectiveRecordTier = isPractice
    ? isBestLap ||
      recordTier === 1 ||
      recordTier === "RECORD_TIER_PERSONAL_BEST"
      ? 1
      : 0
    : recordTier;
  const tiers = parseRecordTiers(effectiveRecordTier, isBestLap);

  // 1-2. Overall Record audio (Tier 6, 5)
  const overallAudio = resolveOverallRecordAudio(resolvedDriver, tiers);
  if (overallAudio) return overallAudio;

  // 3-4. Leader audio
  const leaderAudio = resolveLeaderAudio(
    resolvedDriver,
    isPractice ? false : isNewRaceLeader,
    isPractice ? false : isNewHeatLeader,
  );
  if (leaderAudio) return leaderAudio;

  // 5-8. Sub-record audio (Tier 4, 3, 2, 1)
  return resolveSubRecordAudio(resolvedDriver, tiers);
}

/**
 * Resolves which audio configuration should be played for a lap based on record tiers
 * and personal best status.
 */
export function getLapAudioConfig(
  driver: any,
  recordTier?: number | string | null,
  isBestLap?: boolean | null,
  isNewRaceLeader?: boolean | null,
  isNewHeatLeader?: boolean | null,
  isDrift?: boolean | null,
  overrideSource?: CustomUI | Record<string, AudioConfig> | null,
  isPractice?: boolean | null,
): AudioConfig | undefined {
  return resolveLapAudio(
    driver,
    recordTier,
    isBestLap,
    isNewRaceLeader,
    isNewHeatLeader,
    isDrift,
    overrideSource,
    isPractice,
  )?.config;
}

export interface AudioPlayer {
  playCallout(
    config: AudioConfig | undefined,
    priority: AudioPriority,
    context?: any,
    resolvedUrl?: string,
    association?: AudioAssociation,
  ): boolean;
  queueCallout?(
    config: AudioConfig | undefined,
    priority: AudioPriority,
    context?: any,
    resolvedUrl?: string,
    association?: AudioAssociation,
  ): boolean;
  playSfx(
    url: string | undefined,
    association?: AudioAssociation,
  ): HTMLAudioElement | void;
}

/**
 * Dispatches audio for a lap event according to priority and fallback rules:
 * 1. Resolves candidate milestone audio (Overall Best, Lane Best, Leader, Race Best, Heat Best).
 * 2. If milestone audio is configured and not 'none', attempts to play it via playCallout().
 * 3. If milestone audio wasn't played (due to priority drop, cooldown, set to 'none', or missing),
 *    falls back to personal best lap sound (if isBestLap) or normal lap sound.
 * 4. If fallback sound is set to 'none' or missing, no sound plays.
 * 5. Otherwise, if fallback is a preset SFX, it plays polyphonically via playSfx();
 *    if configured as TTS, it attempts playCallout().
 */
export function dispatchLapAudio(
  audioPlayer: AudioPlayer,
  driver: any,
  recordTier?: number | string | null,
  isBestLap?: boolean | null,
  isNewRaceLeader?: boolean | null,
  isNewHeatLeader?: boolean | null,
  ttsContext?: any,
  association?: AudioAssociation,
  isDrift?: boolean | null,
  overrideSource?: CustomUI | Record<string, AudioConfig> | null,
  isPractice?: boolean | null,
): void {
  if (!driver) return;
  const resolvedDriver = overrideSource
    ? getEffectiveDriver(driver, overrideSource)
    : driver;

  let played = false;
  const specialAudio = resolveLapAudio(
    resolvedDriver,
    recordTier,
    isBestLap,
    isNewRaceLeader,
    isNewHeatLeader,
    isDrift,
    undefined,
    isPractice,
  );

  if (specialAudio && isAudioConfigured(specialAudio.config)) {
    const config = specialAudio.config;
    const resolvedAssociation = isDrift
      ? { ...association, eventType: "drift_lap" }
      : association;
    if (specialAudio.isVoice) {
      const result = resolvedAssociation
        ? audioPlayer.playCallout(
            config,
            specialAudio.priority,
            ttsContext,
            undefined,
            resolvedAssociation,
          )
        : audioPlayer.playCallout(config, specialAudio.priority, ttsContext);
      played = result !== false;
    } else {
      if (resolvedAssociation) {
        audioPlayer.playSfx(config.url, resolvedAssociation);
      } else {
        audioPlayer.playSfx(config.url);
      }
      played = true;
    }
  }

  // Drift laps at heat end must not trigger normal or personal best lap sound fallbacks
  if (isDrift) {
    return;
  }

  // If the sound for that lap wasn't played (either because of priority, set to none, or missing),
  // fallback to personal best lap sound (if isBestLap and configured) or normal lap sound.
  let fallbackAudio: AudioConfig | undefined;
  if (
    isBestLap &&
    isAudioConfigured(resolvedDriver.bestLapAudio) &&
    (!specialAudio || specialAudio.config !== resolvedDriver.bestLapAudio)
  ) {
    fallbackAudio = resolvedDriver.bestLapAudio;
  } else {
    fallbackAudio = resolvedDriver.lapAudio;
  }

  // Make sure we don't try to fallback to the exact same audio that just got dropped
  if (!played && (!specialAudio || specialAudio.config !== fallbackAudio)) {
    if (isAudioConfigured(fallbackAudio)) {
      if (fallbackAudio.type === "tts") {
        const calloutFn = audioPlayer.queueCallout
          ? audioPlayer.queueCallout.bind(audioPlayer)
          : audioPlayer.playCallout.bind(audioPlayer);
        if (association) {
          calloutFn(
            fallbackAudio,
            isBestLap ? "normal" : "low",
            ttsContext,
            undefined,
            association,
          );
        } else {
          calloutFn(fallbackAudio, isBestLap ? "normal" : "low", ttsContext);
        }
      } else {
        if (association) {
          audioPlayer.playSfx(fallbackAudio.url, association);
        } else {
          audioPlayer.playSfx(fallbackAudio.url);
        }
      }
    }
  }
}

import {
  DEFAULT_AUDIO_NAMES,
  getDefaultAudioName,
  resolveAudioUrl,
} from "./audio-defaults";

export {
  DEFAULT_AUDIO_NAMES,
  DEFAULT_AUDIO_URLS,
  getDefaultAudioName,
  resolveAudioUrl,
};

export interface PlaySoundOptions {
  masterVolume?: number;
  ttsVoice?: string;
  ttsRate?: number;
  ttsPitch?: number;
  ttsVolume?: number;
}

function getSavedAudioSettings(): PlaySoundOptions {
  try {
    if (typeof localStorage !== "undefined") {
      const stored = localStorage.getItem("racecoordinator_settings");
      if (stored) {
        const parsed = JSON.parse(stored);
        return {
          masterVolume: parsed.masterVolume,
          ttsVoice: parsed.ttsVoice,
          ttsRate: parsed.ttsRate,
          ttsPitch: parsed.ttsPitch,
          ttsVolume: parsed.ttsVolume,
        };
      }
    }
  } catch {
    // LocalStorage unavailable or invalid JSON
  }
  return {};
}

import {
  ensureAudioAwake,
  getGlobalAudioContext,
  globalAudioBufferCache,
  initGlobalAudioUnlocker,
  isGlobalAudioUnlocked,
  isMobileDevice,
  playCachedWebAudioSfx,
  playWebAudioBufferSource,
  playWebAudioSfx,
  preloadWebAudioBuffer,
  releaseUtterance,
  resetGlobalAudioUnlockerForTesting,
  retainUtterance,
  scheduleCachedWebAudioSfx,
  ScheduledWebAudioHandle,
  setMobileDeviceForTesting,
  startWebAudioVoiceCallout,
  unlockGlobalAudio,
  WebAudioPlaybackHandle,
} from "./audio-unlocker";

export {
  ensureAudioAwake,
  getGlobalAudioContext,
  globalAudioBufferCache,
  initGlobalAudioUnlocker,
  isGlobalAudioUnlocked,
  isMobileDevice,
  playCachedWebAudioSfx,
  playWebAudioBufferSource,
  playWebAudioSfx,
  preloadWebAudioBuffer,
  releaseUtterance,
  resetGlobalAudioUnlockerForTesting,
  retainUtterance,
  scheduleCachedWebAudioSfx,
  setMobileDeviceForTesting,
  startWebAudioVoiceCallout,
  unlockGlobalAudio,
};
export type { ScheduledWebAudioHandle, WebAudioPlaybackHandle };

/** Resolves a matching TTS voice when a specific voiceName is configured; returns null to use the browser default when voiceName is empty. */
export function resolveBestTtsVoice(
  voices: SpeechSynthesisVoice[],
  voiceName?: string,
): SpeechSynthesisVoice | null {
  if (!voices || voices.length === 0 || !voiceName || !voiceName.trim()) {
    return null;
  }

  const trimmed = voiceName.trim().toLowerCase();
  return (
    voices.find(
      (v) =>
        v.name === voiceName ||
        v.voiceURI === voiceName ||
        (v.name && v.name.trim().toLowerCase() === trimmed) ||
        (v.voiceURI && v.voiceURI.trim().toLowerCase() === trimmed),
    ) || null
  );
}

/**
 * Sets up start watchdog and completion/keep-alive timers to prevent Chromium speech synthesis stalls.
 */
export function setupTtsWatchdogs(
  utterance: SpeechSynthesisUtterance,
  isEnded: () => boolean,
  onComplete?: () => void,
): { clear: () => void } {
  let started = false;
  let startWatchdog: any = null;

  utterance.onstart = () => {
    started = true;
    if (startWatchdog) {
      clearTimeout(startWatchdog);
      startWatchdog = null;
    }
  };

  startWatchdog = setTimeout(() => {
    if (!started && !isEnded()) {
      try {
        if (
          typeof window !== "undefined" &&
          window.speechSynthesis &&
          window.speechSynthesis.paused
        ) {
          window.speechSynthesis.resume();
        }
      } catch {
        // ignore
      }
    }
  }, 1000);

  const keepAliveTimer: any = setInterval(() => {
    if (isEnded()) {
      clearInterval(keepAliveTimer);
      return;
    }
    try {
      if (typeof window !== "undefined" && window.speechSynthesis) {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        } else if (
          started &&
          window.speechSynthesis.speaking === false &&
          window.speechSynthesis.pending === false
        ) {
          clearInterval(keepAliveTimer);
          onComplete?.();
        }
      }
    } catch {
      // ignore
    }
  }, 250);

  return {
    clear: () => {
      if (keepAliveTimer) clearInterval(keepAliveTimer);
      if (startWatchdog) clearTimeout(startWatchdog);
    },
  };
}

/**
 * Estimates the number of spoken words in a text string for TTS timing calculation.
 * Accurately accounts for decimal numbers (e.g. "4.356" is spoken as "four point three five six" = 5 words),
 * symbols (+/-), and multi-word phrases so that speech safety timeouts do not prematurely cut off speech.
 */
export function estimateSpokenWordCount(text: string): number {
  if (!text || !text.trim()) {
    return 0;
  }
  // Expand decimal numbers: e.g. "4.356" -> "4 point 3 5 6"
  let expanded = text.replace(/(\d+)\.(\d+)/g, (_match, whole, fraction) => {
    const fractionWords = fraction.split("").join(" ");
    return `${whole} point ${fractionWords}`;
  });
  // Replace symbols like + or - with words
  expanded = expanded.replace(/\+/g, " plus ").replace(/-/g, " minus ");
  const words = expanded
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0);
  return words.length;
}

/**
 * Calculates a generous failsafe safety timeout in milliseconds for TTS playback.
 * The timeout ensures that TTS utterances have ample time to complete naturally without
 * being cut off mid-speech (especially for decimal lap times), while still providing
 * a watchdog to recover if the browser speech synthesis engine hangs.
 */
export function calculateTtsSafetyTimeout(text: string): number {
  const wordCount = estimateSpokenWordCount(text);
  return Math.max(4000, Math.min(15000, wordCount * 600 + 3000));
}

function playPresetAudio(
  url: string,
  serverUrl: string,
  masterVolume: number,
  logger?: LoggerService,
): HTMLAudioElement {
  const playableUrl = resolveAudioUrl(url, serverUrl);
  if (logger) logger.debug("Playing audio from URL:", playableUrl);
  const audio = new Audio(playableUrl);
  audio.volume = Math.max(0, Math.min(1, masterVolume / 100));
  audio.play().catch((err) => {
    if (logger) logger.error("Error playing sound", err);
  });
  return audio;
}

function playTtsAudio(
  text: string,
  data: any,
  options: {
    ttsVoice?: string;
    ttsRate?: number;
    ttsPitch?: number;
    ttsVolume?: number;
    masterVolume?: number;
  },
  logger?: LoggerService,
): void {
  let interpolatedText = text;
  if (data) {
    interpolatedText = interpolate(text, data);
  }

  if (!interpolatedText || !interpolatedText.trim()) {
    return;
  }

  if (!(window as any).SUPPRESS_AUDIO_LOGS && logger) {
    logger.debug("Playing TTS:", interpolatedText);
  }
  if (!window.speechSynthesis) {
    if (logger) logger.warn("Text-to-speech not supported in this browser.");
    return;
  }

  try {
    window.speechSynthesis.cancel();
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }
  } catch {
    // ignore
  }
  const utterance = new SpeechSynthesisUtterance(interpolatedText);
  retainUtterance(utterance);
  utterance.onend = () => releaseUtterance(utterance);
  utterance.onerror = () => releaseUtterance(utterance);
  if (
    options.ttsVoice &&
    typeof window.speechSynthesis.getVoices === "function"
  ) {
    try {
      const voices = window.speechSynthesis.getVoices() || [];
      const match = resolveBestTtsVoice(voices, options.ttsVoice);
      if (match) {
        utterance.voice = match;
      }
    } catch {
      // Ignored
    }
  }
  if (utterance.voice?.lang) {
    utterance.lang = utterance.voice.lang;
  } else if (!utterance.lang) {
    utterance.lang = "en-US";
  }
  if (options.ttsRate != null) {
    utterance.rate = Math.max(0.1, Math.min(10, options.ttsRate));
  }
  if (options.ttsPitch != null) {
    utterance.pitch = Math.max(0, Math.min(2, options.ttsPitch));
  }
  const effMaster =
    typeof options.masterVolume === "number" && !isNaN(options.masterVolume)
      ? options.masterVolume
      : 100;
  const effTts =
    typeof options.ttsVolume === "number" && !isNaN(options.ttsVolume)
      ? options.ttsVolume
      : 100;
  const masterVol = Math.max(0, Math.min(1, effMaster / 100));
  const ttsVol = Math.max(0, Math.min(1, effTts / 100));
  const finalVol = masterVol * ttsVol;
  utterance.volume = isNaN(finalVol) ? 1.0 : finalVol;

  if (window.speechSynthesis.paused) {
    window.speechSynthesis.resume();
  }
  window.speechSynthesis.speak(utterance);
}

/** Plays a sound based on the provided configuration. */
export function playSound(
  type: "preset" | "tts" | "none" | "audio_set" | undefined,
  url: string | undefined,
  text: string | undefined,
  serverUrl: string,
  data?: any,
  logger?: LoggerService,
  options?: PlaySoundOptions,
): HTMLAudioElement | void {
  if (type === "none") return;
  const saved = getSavedAudioSettings();
  const masterVolume =
    options?.masterVolume !== undefined
      ? options.masterVolume
      : (saved.masterVolume ?? 100);

  if (type === "preset" && url) {
    return playPresetAudio(url, serverUrl, masterVolume, logger);
  } else if (type === "tts" && text) {
    playTtsAudio(
      text,
      data,
      {
        ttsVoice: options?.ttsVoice ?? saved.ttsVoice,
        ttsRate: options?.ttsRate ?? saved.ttsRate ?? 1.0,
        ttsPitch: options?.ttsPitch ?? saved.ttsPitch ?? 1.0,
        ttsVolume: options?.ttsVolume ?? saved.ttsVolume ?? 100,
        masterVolume,
      },
      logger,
    );
  } else {
    if (logger) logger.debug("No sound to play (missing type, url, or text)");
  }
}

export function interpolate(text: string, data: any): string {
  if (!text || !data) {
    return text || "";
  }
  return text.replace(/\$?\{([^{}]+)\}/g, (match, path) => {
    const cleanPath = path.trim().replace(/\(\)$/, "");
    if (!cleanPath) {
      return match;
    }
    const parts = cleanPath.toLowerCase().split(".");
    let value: any = data;
    for (const part of parts) {
      if (value === undefined || value === null || typeof value !== "object") {
        value = undefined;
        break;
      }

      // Case-insensitive property lookup
      const keys = Object.keys(value);
      const key = keys.find((k) => k.toLowerCase() === part);
      value = key !== undefined ? value[key] : undefined;
    }

    if (value === undefined || value === null || typeof value === "object") {
      return match;
    }

    if (typeof value === "number") {
      // Format numbers to 3 decimal places if they have decimals
      return Number.isInteger(value) ? value.toString() : value.toFixed(3);
    }

    return value.toString();
  });
}

export function createTTSContext(
  driver?: TTSDriverData | null,
  driverData?: TTSLapData | null,
  race?: TTSRaceData | null,
  track?: TTSTrackData | null,
  heat?: TTSHeatData | null,
): TTSContext {
  const driverName = driver?.name ?? "";
  const driverNickname = driver?.nickname || driverName;
  const laps = driverData?.totalLaps ?? driverData?.lapCount ?? 0;
  return {
    name: driverName,
    nickname: driverNickname,
    driver: {
      name: driverName,
      nickname: driverNickname,
      driver: {
        name: driverName,
        nickname: driverNickname,
      },
      lastLapTime: driverData?.lastLapTime ?? 0,
      bestLapTime: driverData?.bestLapTime ?? 0,
      averageLapTime: driverData?.averageLapTime ?? 0,
      medianLapTime: driverData?.medianLapTime ?? 0,
      lapCount: laps,
      totalLaps: laps,
      totalTime: driverData?.totalTime ?? 0,
      gapLeader: driverData?.gapLeader ?? 0,
      gapPosition: driverData?.gapPosition ?? 0,
      rank: driverData?.rank ?? 0,
      lane: driverData?.lane ?? 0,
    },
    ...(race
      ? {
          race: {
            name: race.name || "",
            trackName: race.trackName || "",
            totalHeats: race.totalHeats || 0,
            getNumTrackSections: track?.getNumTrackSections ?? 0,
            getLaneCount: track?.getLaneCount ?? track?.laneCount ?? 0,
            laneCount: track?.laneCount ?? track?.getLaneCount ?? 0,
            track: {
              name: track?.name || race.trackName || "",
              getNumTrackSections: track?.getNumTrackSections ?? 0,
              getLaneCount: track?.getLaneCount ?? track?.laneCount ?? 0,
              laneCount: track?.laneCount ?? track?.getLaneCount ?? 0,
            },
          },
        }
      : {}),
    ...(track
      ? {
          track: {
            name: track.name || "",
            getNumTrackSections: track.getNumTrackSections ?? 0,
            getLaneCount: track.getLaneCount ?? track.laneCount ?? 0,
            laneCount: track.laneCount ?? track.getLaneCount ?? 0,
          },
        }
      : race?.trackName
        ? {
            track: {
              name: race.trackName,
              getNumTrackSections: 0,
              getLaneCount: 0,
              laneCount: 0,
            },
          }
        : {}),
    ...(heat
      ? {
          heat: {
            heatNumber: heat.heatNumber ?? heat.number ?? 0,
            number: heat.number ?? heat.heatNumber ?? 0,
          },
        }
      : {}),
  };
}

export function mockTTSContext(): TTSContext {
  return createTTSContext(
    { name: "Dave", nickname: "Dave" },
    {
      lastLapTime: 1.234,
      bestLapTime: 1.234,
      averageLapTime: 1.5,
      medianLapTime: 1.5,
      lapCount: 10,
      totalLaps: 10,
      totalTime: 15.0,
      gapLeader: "+0.500",
      gapPosition: "+0.200",
      rank: 1,
      lane: 1,
    },
    {
      name: "Grand Prix",
      trackName: "Speedway",
      totalHeats: 4,
    },
    {
      name: "Speedway",
    },
    {
      heatNumber: 1,
      number: 1,
    },
  );
}
