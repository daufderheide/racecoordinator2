export interface TtsVariableSpec {
  token: string;
  descriptionKey: string;
}

export interface TtsVariableGroup {
  groupKey: string;
  variables: readonly TtsVariableSpec[];
}

export const TTS_VARIABLE_GROUPS: readonly TtsVariableGroup[] = [
  {
    groupKey: "AS_TTS_GROUP_DRIVER",
    variables: [
      {
        token: "{driver.nickname}",
        descriptionKey: "AS_TTS_VAR_DRIVER_NICKNAME",
      },
      { token: "{driver.name}", descriptionKey: "AS_TTS_VAR_DRIVER_NAME" },
      {
        token: "{driver.lastLapTime}",
        descriptionKey: "AS_TTS_VAR_LAST_LAP_TIME",
      },
      {
        token: "{driver.bestLapTime}",
        descriptionKey: "AS_TTS_VAR_BEST_LAP_TIME",
      },
      {
        token: "{driver.averageLapTime}",
        descriptionKey: "AS_TTS_VAR_AVG_LAP_TIME",
      },
      {
        token: "{driver.medianLapTime}",
        descriptionKey: "AS_TTS_VAR_MEDIAN_LAP_TIME",
      },
      { token: "{driver.totalLaps}", descriptionKey: "AS_TTS_VAR_TOTAL_LAPS" },
      { token: "{driver.totalTime}", descriptionKey: "AS_TTS_VAR_TOTAL_TIME" },
      { token: "{driver.gapLeader}", descriptionKey: "AS_TTS_VAR_GAP_LEADER" },
      {
        token: "{driver.gapPosition}",
        descriptionKey: "AS_TTS_VAR_GAP_POSITION",
      },
    ],
  },
  {
    groupKey: "AS_TTS_GROUP_RACE",
    variables: [
      { token: "{race.name}", descriptionKey: "AS_TTS_VAR_RACE_NAME" },
      { token: "{track.name}", descriptionKey: "AS_TTS_VAR_TRACK_NAME" },
      { token: "{heat.number}", descriptionKey: "AS_TTS_VAR_HEAT_NUMBER" },
    ],
  },
];

export interface TtsPopoverPosition {
  top?: string;
  bottom?: string;
  left: string;
}

/**
 * Computes a viewport-clamped fixed position for the TTS variable picker
 * popover anchored to the TTS input wrapper. Flips upward near the bottom edge.
 */
export function computeTtsPopoverPosition(
  anchorRect: Pick<DOMRect, "top" | "bottom" | "left">,
  viewportWidth: number,
  viewportHeight: number,
): TtsPopoverPosition {
  const margin = 12;
  const maxWidth = Math.min(360, Math.max(220, viewportWidth - margin * 2));
  const estimatedHeight = 290;
  const maxLeft = Math.max(margin, viewportWidth - maxWidth - margin);
  const clampedLeft = Math.min(Math.max(margin, anchorRect.left), maxLeft);

  const spaceBelow = viewportHeight - anchorRect.bottom - margin;
  const openUpward =
    spaceBelow < estimatedHeight && anchorRect.top - margin > spaceBelow;

  if (openUpward) {
    return {
      bottom: `${Math.round(viewportHeight - anchorRect.top + 6)}px`,
      left: `${Math.round(clampedLeft)}px`,
    };
  }
  return {
    top: `${Math.round(anchorRect.bottom + 6)}px`,
    left: `${Math.round(clampedLeft)}px`,
  };
}

/**
 * Inserts a TTS variable token into `currentText` at the active selection range,
 * or appends cleanly with spacing when no selection range is available.
 */
export function insertVariableAtCursor(
  currentText: string | undefined,
  token: string,
  selectionStart: number | null,
  selectionEnd: number | null,
): { text: string; cursorPos: number } {
  const base = currentText ?? "";
  if (
    selectionStart !== null &&
    selectionEnd !== null &&
    selectionStart >= 0 &&
    selectionEnd >= selectionStart &&
    selectionEnd <= base.length
  ) {
    const before = base.slice(0, selectionStart);
    const after = base.slice(selectionEnd);
    const text = `${before}${token}${after}`;
    return { text, cursorPos: selectionStart + token.length };
  }
  const needsSpace = base.length > 0 && !/\s$/.test(base);
  const text = needsSpace ? `${base} ${token}` : `${base}${token}`;
  return { text, cursorPos: text.length };
}
