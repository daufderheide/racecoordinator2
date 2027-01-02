import { moveItemInArray } from "@angular/cdk/drag-drop";
import { Lane } from "@app/models/lane";
import { ArduinoConfig } from "@app/models/track";

export const DEFAULT_LANE_COLORS: readonly string[] = [
  "#ef4444", // Red
  "#ffffff", // White
  "#3b82f6", // Blue
  "#fbbf24", // Yellow / Amber
  "#22c55e", // Green
  "#f97316", // Orange
  "#a855f7", // Purple
  "#06b6d4", // Cyan
];

export const TRACK_SCALE_OPTIONS = [
  { label: "1/87", value: 1 / 87 },
  { label: "1/64", value: 1 / 64 },
  { label: "1/43", value: 1 / 43 },
  { label: "1/32", value: 1 / 32 },
  { label: "1/24", value: 1 / 24 },
  { label: "1/1", value: 1.0 },
];

export class TrackColorDebouncer {
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly delayMs: number,
    private readonly onFlush: () => void,
    private readonly onSchedule?: () => void,
  ) {}

  schedule(): void {
    this.clear();
    this.timer = setTimeout(() => {
      this.timer = null;
      this.onFlush();
    }, this.delayMs);
    this.onSchedule?.();
  }

  flush(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
      this.onFlush();
    }
  }

  clear(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}

export class TrackLaneHelper {
  static normalizeTrackScale(scale: number | undefined): number {
    if (
      scale === undefined ||
      scale === null ||
      isNaN(scale) ||
      scale <= 0 ||
      scale > 1.0
    ) {
      return 1.0;
    }
    const matched = TRACK_SCALE_OPTIONS.find(
      (opt) => Math.abs(opt.value - scale) < 0.0001,
    );
    return matched ? matched.value : scale;
  }

  /**
   * Returns the default background color for the next lane added to a track.
   * Uses the 4 factory default colors first, then 4 complementary constant colors
   * for lanes 5–8, avoiding colors already present when possible.
   */
  static getDefaultLaneColor(existingLanes: readonly Lane[] = []): string {
    const used = new Set(
      existingLanes
        .map((l) => l.background_color?.trim().toLowerCase())
        .filter(Boolean),
    );
    const indexedColor =
      DEFAULT_LANE_COLORS[existingLanes.length % DEFAULT_LANE_COLORS.length];
    if (!used.has(indexedColor)) {
      return indexedColor;
    }
    const unused = DEFAULT_LANE_COLORS.find((c) => !used.has(c));
    return unused ?? indexedColor;
  }

  /** Creates a new default lane whose color matches its position in the track. */
  static createNextDefaultLane(
    id: string,
    existingLanes: readonly Lane[] = [],
    length: number = 100,
  ): Lane {
    return TrackLaneHelper.createDefaultLane(
      id,
      "black",
      TrackLaneHelper.getDefaultLaneColor(existingLanes),
      length,
    );
  }

  static createDefaultLane(
    id: string,
    foregroundColor: string = "black",
    backgroundColor: string = "#ffffff",
    length: number = 100,
  ): Lane {
    return new Lane(id, foregroundColor, backgroundColor, length);
  }

  static updateLaneLength(lanes: Lane[], index: number, length: any): Lane[] {
    const val = typeof length === "number" ? length : parseFloat(length);
    const parsedVal = isNaN(val) ? 0 : val;
    const updated = [...lanes];
    const l = updated[index];
    if (l) {
      updated[index] = new Lane(
        l.entity_id,
        l.foreground_color,
        l.background_color,
        parsedVal,
      );
    }
    return updated;
  }

  static updateLaneBackgroundColor(
    lanes: Lane[],
    index: number,
    color: string,
    arduinoConfigs?: ArduinoConfig[],
  ): Lane[] {
    const updated = [...lanes];
    const l = updated[index];
    if (l) {
      updated[index] = new Lane(
        l.entity_id,
        l.foreground_color,
        color,
        l.length,
      );
    }

    arduinoConfigs?.forEach((config) => {
      config.ledStrings?.forEach((ls) => {
        if (
          ls.ledLaneColorOverrides &&
          ls.ledLaneColorOverrides.length > index
        ) {
          ls.ledLaneColorOverrides[index] = color;
        }
      });
    });

    return updated;
  }

  static updateLaneForegroundColor(
    lanes: Lane[],
    index: number,
    color: string,
  ): Lane[] {
    const updated = [...lanes];
    const l = updated[index];
    if (l) {
      updated[index] = new Lane(
        l.entity_id,
        color,
        l.background_color,
        l.length,
      );
    }
    return updated;
  }

  static handleLaneDropped(
    lanes: Lane[],
    previousIndex: number,
    currentIndex: number,
  ): { lanes: Lane[]; changed: boolean } {
    if (previousIndex !== currentIndex) {
      const updated = [...lanes];
      moveItemInArray(updated, previousIndex, currentIndex);
      return { lanes: updated, changed: true };
    }
    return { lanes, changed: false };
  }
}
