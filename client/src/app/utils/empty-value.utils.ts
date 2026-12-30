/**
 * What a widget shows where it has no value (phase 3c): its own placeholder
 * ("--", "---", "Empty Lane"...), nothing, or a text of your own.
 *
 * - `emptyValueMode`: "" (the widget's own, as before) | "blank" | "text",
 *   with `emptyValueText`.
 * - `emptyLaneMode` / `emptyLaneText`: the same for the "Empty Lane" label.
 *
 * Blank is a no-break space, so rows keep their height.
 */
import { TranslationService } from "@app/services/translation.service";
import { resolveLocalizedSettingText } from "@app/utils/localized-text.utils";

export const BLANK = "\u00a0";

function pick(
  settings: Record<string, any> | null | undefined,
  modeKey: string,
  textKey: string,
  fallback: string,
  translationService?: Pick<
    TranslationService,
    "translate" | "getCurrentLanguageValue"
  > | null,
): string {
  const mode = settings?.[modeKey];
  if (mode === "blank") return BLANK;
  if (mode === "text") {
    const text = resolveLocalizedSettingText(
      settings,
      textKey,
      translationService,
    );
    return text.trim() ? text : BLANK;
  }
  return fallback;
}

export function emptyValue(
  settings: Record<string, any> | null | undefined,
  fallback: string,
  translationService?: Pick<
    TranslationService,
    "translate" | "getCurrentLanguageValue"
  > | null,
): string {
  return pick(
    settings,
    "emptyValueMode",
    "emptyValueText",
    fallback,
    translationService,
  );
}

export function emptyLaneLabel(
  settings: Record<string, any> | null | undefined,
  fallback: string,
  translationService?: Pick<
    TranslationService,
    "translate" | "getCurrentLanguageValue"
  > | null,
): string {
  return pick(
    settings,
    "emptyLaneMode",
    "emptyLaneText",
    fallback,
    translationService,
  );
}
