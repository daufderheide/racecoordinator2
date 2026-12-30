import { TranslationService } from "@app/services/translation.service";
import { TeammateUtils } from "@app/utils/teammate.utils";

export const SUPPORTED_UI_LOCALES = [
  "en",
  "de",
  "es",
  "fr",
  "it",
  "nl",
  "pt",
] as const;

export type SupportedUiLocale = (typeof SUPPORTED_UI_LOCALES)[number];

/** Curated built-in RC2 translation keys offered in the UI Editor phrase picker. */
export const BUILT_IN_PHRASE_KEYS: readonly string[] = [
  "RD_COL_LANE",
  "RD_COL_NICKNAME",
  "RD_COL_NAME",
  "RD_COL_LAP",
  "RD_COL_LAP_TIME",
  "RD_COL_BEST_LAP",
  "RD_COL_AVG_LAP",
  "RD_COL_MEDIAN_LAP",
  "RD_COL_LAST_LAPS",
  "RD_COL_GAP_LEADER",
  "RD_COL_GAP_POSITION",
  "RD_COL_RANK_HEAT",
  "RD_COL_RANK_OVERALL",
  "RD_COL_FUEL_LEVEL",
  "RD_COL_FUEL_PERCENTAGE",
  "RD_LABEL_HEAT",
  "RD_LABEL_RACE",
  "RD_LABEL_EVENT",
  "RD_LABEL_SEASON",
  "RD_LABEL_TRACK",
  "RD_WIN_NEXT_HEAT",
  "RD_WIN_ON_DECK",
  "RD_WIN_HEAT_RESULTS",
  "RD_WIN_RACE_RESULTS",
  "RD_WIN_SEASON_RESULTS",
  "RD_WIN_PREDICTION_RESULTS",
  "RD_WIN_ELO_RANKINGS",
  "RD_WIN_DRIVER_RESULTS",
  "RD_EMPTY_LANE",
  "RM_LABEL_DRIVER",
  "RM_LABEL_TEAM",
  "RD_AUTO_STARTING",
  "RD_AUTO_ADVANCING",
  "RD_WARMUP",
  "RD_COOLDOWN",
  "RD_ALLOW_FINISH",
];

export type TranslateFn = (
  key: string,
  params?: { [key: string]: any },
) => string;

export interface ResolveLocalizedTextOptions {
  /** Custom property name for the linked built-in key (defaults to `${fieldKey}Key`). */
  keyProp?: string;
  /** Optional explicit fallback if nothing is configured. */
  fallback?: string;
  /** Active language code when a TranslationService instance is not passed directly. */
  language?: string;
  /** Translate function when only a function is available. */
  translate?: TranslateFn;
}

/** Returns the companion property name storing per-locale translations for `fieldKey`. */
export function getTranslationsProp(fieldKey: string): string {
  return `${fieldKey}Translations`;
}

/** Returns the companion property name storing a linked built-in key for `fieldKey`. */
export function getBuiltInKeyProp(
  fieldKey: string,
  overrideKeyProp?: string,
): string {
  return overrideKeyProp || `${fieldKey}Key`;
}

function normalizeLanguageCode(lang: string | undefined | null): string {
  if (!lang || typeof lang !== "string") {
    return "en";
  }
  const base = lang.trim().split(/[-_]/)[0].toLowerCase();
  return base || "en";
}

function readNonEmptyString(value: unknown): string {
  return typeof value === "string" && value.trim() ? value : "";
}

/**
 * Resolves user-configurable widget text with per-locale override support:
 * 1. Explicit per-language override in `settings[`${fieldKey}Translations`][lang]`
 * 2. Plain default text in `settings[fieldKey]`
 * 3. Linked built-in key in `settings[keyProp]` via `translate`
 * 4. English entry in `settings[`${fieldKey}Translations`]["en"]` if no plain text/key is set
 * 5. `options.fallback` (or `""`)
 */
export function resolveLocalizedSettingText(
  settings: Record<string, any> | null | undefined,
  fieldKey: string,
  translationService?: Pick<
    TranslationService,
    "translate" | "getCurrentLanguageValue"
  > | null,
  options: ResolveLocalizedTextOptions = {},
): string {
  if (!settings || !fieldKey) {
    return options.fallback ?? "";
  }

  const lang = normalizeLanguageCode(
    options.language ?? translationService?.getCurrentLanguageValue?.(),
  );
  const translate: TranslateFn =
    options.translate ?? ((k, p) => translationService?.translate?.(k, p) ?? k);

  const translationsMap = settings[getTranslationsProp(fieldKey)];
  if (translationsMap && typeof translationsMap === "object") {
    const localized = readNonEmptyString(translationsMap[lang]);
    if (localized) {
      return localized;
    }
  }

  const plainText = readNonEmptyString(settings[fieldKey]);
  if (plainText) {
    return plainText;
  }

  const keyProp = getBuiltInKeyProp(fieldKey, options.keyProp);
  const builtInKey = readNonEmptyString(settings[keyProp]);
  if (builtInKey) {
    return translate(builtInKey.trim());
  }

  if (translationsMap && typeof translationsMap === "object") {
    const enFallback = readNonEmptyString(translationsMap["en"]);
    if (enFallback) {
      return enFallback;
    }
  }

  return options.fallback ?? "";
}

/** Returns the number of non-empty per-language overrides configured for `fieldKey`. */
export function countLocalizedTranslations(
  settings: Record<string, any> | null | undefined,
  fieldKey: string,
): number {
  const map = settings?.[getTranslationsProp(fieldKey)];
  if (!map || typeof map !== "object") {
    return 0;
  }
  let count = 0;
  for (const val of Object.values(map)) {
    if (typeof val === "string" && val.trim()) {
      count++;
    }
  }
  return count;
}

/** Returns true when `fieldKey` has either per-language overrides or a linked built-in key. */
export function isFieldLocalized(
  settings: Record<string, any> | null | undefined,
  fieldKey: string,
  overrideKeyProp?: string,
): boolean {
  if (countLocalizedTranslations(settings, fieldKey) > 0) {
    return true;
  }
  const keyVal = settings?.[getBuiltInKeyProp(fieldKey, overrideKeyProp)];
  return typeof keyVal === "string" && keyVal.trim().length > 0;
}

/**
 * Formats a practice lane placeholder driver (`practice_lane_1`, etc.) using the
 * localized `RD_PRACTICE_LANE_PLACEHOLDER` pattern (`Lane {{lane}}`).
 */
export function formatPracticeLanePlaceholder(
  entityId: string | undefined | null,
  laneIndex: number | undefined | null,
  translate?: TranslateFn,
): string | null {
  if (!TeammateUtils.isLanePlaceholderId(entityId)) {
    return null;
  }
  const suffix = entityId!.slice(
    TeammateUtils.LANE_PLACEHOLDER_ID_PREFIX.length,
  );
  const parsed = Number.parseInt(suffix, 10);
  const lane =
    Number.isFinite(parsed) && parsed > 0
      ? parsed
      : typeof laneIndex === "number" && laneIndex >= 0
        ? laneIndex + 1
        : 1;
  const translated = translate?.("RD_PRACTICE_LANE_PLACEHOLDER", { lane });
  if (translated && translated !== "RD_PRACTICE_LANE_PLACEHOLDER") {
    return translated;
  }
  return `Lane ${lane}`;
}
