import { Component, input } from "@angular/core";
import { RacedayLayoutUtils } from "@app/components/raceday/utils/raceday-layout.utils";
import {
  InspectorContext,
  InspectorField,
  InspectorFolder,
  InspectorSchema,
} from "@app/components/ui-editor/inspector-kit/inspector-schema";
import { LaneColumnInspectorComponent } from "@app/components/ui-editor/widget-inspector-fields/lane-column-inspector/lane-column-inspector.component";
import { LaneViewColumnGroupHelper } from "@app/components/ui-editor/widget-inspector-fields/lane-view-inspector/lane-view-column-group.helper";
import type { TranslationService } from "@app/services/translation.service";
import {
  BADGE_INDICATOR_SPECS,
  resolveBadgeIndicatorSpec,
} from "@app/utils/badge-indicator.utils";
import { resolveLocalizedSettingText } from "@app/utils/localized-text.utils";

import { frameFolder, HIGHLIGHT_LAP_STYLES, layoutFolder } from "./common";

/**
 * The Lane Column inspector's structural/content/grid/inset view, shown inside
 * the Content folder while styling (Header, Value, Inset typography and
 * Colours & frame) lives in the schema's Text and Frame folders so Copy/Paste
 * Style, search, change indicators and resets work identically to every other
 * widget.
 */
@Component({
  standalone: true,
  selector: "app-lane-column-part",
  imports: [LaneColumnInspectorComponent],
  template: `
    <app-lane-column-inspector
      class="kit-lane-column"
      [settings]="settings()"
      [widget]="widget()"
      [availableColumns]="context()?.availableColumns || []"
      [totalLanes]="context()?.totalLanes || 4"
      [selectedAnchor]="context()?.selectedAnchor ?? null"
      [selectionToken]="context()?.selectionToken ?? 0"
      [activeTab]="context()?.activeTab ?? null"
      [styleExcluded]="true"
      (change)="notify()()"
      (tabChange)="context()?.actions?.tabChange?.($event)"
      (anchorChange)="context()?.actions?.anchorChange?.($event)"
      (requestReplicate)="context()?.actions?.requestReplicate?.()"
      (replicate)="context()?.actions?.replicate?.($event)"
      (editGrid)="context()?.actions?.editGrid?.($event)"
      (detachGrid)="context()?.actions?.detachGrid?.($event)"
      (deleteGrid)="context()?.actions?.deleteGrid?.($event)"
      (reMirrorGrid)="context()?.actions?.reMirrorGrid?.($event)"
      (bringGridToFront)="context()?.actions?.bringGridToFront?.($event)"
    ></app-lane-column-inspector>
  `,
})
export class LaneColumnPartComponent {
  settings = input<Record<string, any>>({});
  widget = input<any>(null);
  context = input<InspectorContext | null>(null);
  notify = input<() => void>(() => undefined);
}

const ALIGN_START_END = ["start", "center", "end"] as const;

function hasHeaderControls(s: Record<string, any>): boolean {
  return Boolean(
    s["isHeaderWidget"] ||
    (s["gridId"] && s["cellLayout"] !== "template"
      ? (s["headerPlacement"] || "individual") !== "none"
      : s["showHeader"] !== false),
  );
}

function isNonDriverColumn(s: Record<string, any>): boolean {
  return RacedayLayoutUtils.isNonDriverColumnWidget(s as any);
}

function isImageColumn(s: Record<string, any>, widgetType?: string): boolean {
  const key = s["columnKey"] || "";
  if (resolveBadgeIndicatorSpec(key, widgetType)) {
    return (s["displayMode"] || "text") === "image";
  }
  return RacedayLayoutUtils.isImageProperty(key);
}

function isTextColumn(s: Record<string, any>, widgetType?: string): boolean {
  const key = s["columnKey"] || "";
  return (
    !isImageColumn(s, widgetType) &&
    !RacedayLayoutUtils.isPacingProperty(key) &&
    !LaneViewColumnGroupHelper.isFuelGaugeColumn(key)
  );
}

function hasAnyInsets(s: Record<string, any>): boolean {
  const insets = s["insets"];
  return Boolean(insets && Object.values(insets).some(Boolean));
}

function usesOwnValueColors(s: Record<string, any>): boolean {
  return !s["useLaneColors"] || (!s["gridId"] && isNonDriverColumn(s));
}

function syncColorResetMarker(
  s: Record<string, any>,
  key: string,
  val: any,
): void {
  if (!val) {
    delete s[key];
    s["_reset_" + key] = true;
  } else {
    delete s["_reset_" + key];
  }
}

function withGridSync(
  field: InspectorField,
  syncAction: "header" | "value" | "border",
): InspectorField {
  const baseWrite = field.write;
  const key = "key" in field ? field.key : "";
  return {
    ...field,
    write: (s, v, c) => {
      if (baseWrite) {
        baseWrite(s, v, c);
      } else if (key) {
        s[key] = v;
      }
      if (key === "backgroundColor") {
        syncColorResetMarker(s, "backgroundColor", v);
      }
      if (s["gridId"]) {
        s["_syncAction"] = syncAction;
      }
    },
    onReset: (s) => {
      if (key === "backgroundColor" && !s[key]) {
        s["_reset_backgroundColor"] = true;
      }
      if (s["gridId"]) {
        s["_syncAction"] = syncAction;
      }
    },
  };
}

function gridApplyButton(
  id: string,
  labelKey: string,
  syncAction: "header" | "value" | "border",
  visibleWhen: (s: Record<string, any>, c?: InspectorContext) => boolean,
): InspectorField {
  return {
    id,
    type: "buttons",
    labelKey: "UE_SCOPE_TAB_GRID",
    searchTerms: "apply all columns grid sync style",
    visibleWhen: (s, c) => !!s["gridId"] && visibleWhen(s, c),
    buttons: [
      {
        id,
        icon: "format_paint",
        labelKey,
        run: (c) => c.actions?.applyGridStyle?.(c.widget, syncAction),
      },
    ],
  };
}

const COLUMN_VALUE_SAMPLES: Record<string, string> = {
  "driver.name": "Mario",
  name: "Mario",
  column_name: "Mario",
  "driver.nickname": "Mario",
  "participant.team.name": "Team A",
  "car.name": "GT3",
  lapCount: "12",
  physicalLapCount: "12",
  overallLapCount: "12",
  lapsLed: "12",
  overallLapsLed: "12",
  heatsRaced: "3",
  heatsRemaining: "2",
  trackCalls: "2",
  overallTrackCalls: "2",
  crashes: "2",
  crashPenalty: "2",
  laneNumber: "1",
  rankHeat: "1",
  rankOverall: "1",
  rankGroup: "1",
  seed: "1",
  projectedRank: "1",
  points: "25",
  overallPoints: "25",
  overallScore: "25",
  averageScore: "12.5",
  winProbability: "42%",
  fuelPercentage: "75%",
  "participant.fuelLevel": "64.0",
  fuelCapacity: "64.0",
  projectedLaps: "18.4",
  mph: "18.4",
  kph: "18.4",
  fph: "18.4",
  gap: "+0.245",
  gapLeader: "+0.245",
  gapPosition: "+0.245",
  gapLeaderF1: "+0.245",
  gapPositionF1: "+0.245",
  overallGap: "+0.245",
  overallGapLeader: "+0.245",
  overallGapPosition: "+0.245",
  overallGapLeaderF1: "+0.245",
  overallGapPositionF1: "+0.245",
  lastLaps: "2.14  2.18",
  overallLaneScores: "1: 12  2: 11",
  stepUpStatus: "ADV",
  "step-up-status": "ADV",
  driftIndicator: "!",
  minLapTimeIndicator: "!",
  falseStartIndicator: "!",
  lastLapTimeIndicator: "!",
  "last-lap-time-indicator": "!",
  overallLastLapTimeIndicator: "!",
  "overall-last-lap-time-indicator": "!",
};

function resolveColumnHeaderSample(
  s: Record<string, any>,
  context: InspectorContext | null | undefined,
  translation: Pick<
    TranslationService,
    "translate" | "getCurrentLanguageValue"
  >,
): string {
  const custom = resolveLocalizedSettingText(
    s,
    "customLabel",
    translation,
  ).trim();
  if (custom) return custom;

  const colKey = s["columnKey"];
  const col = context?.availableColumns?.find((c) => c.key === colKey);
  const raw =
    col?.label ||
    (colKey ? RacedayLayoutUtils.COLUMN_LABELS[colKey] : undefined) ||
    colKey ||
    "RD_COL_LAP_TIME";
  return translation.translate(raw);
}

function resolveColumnValueSample(columnKey?: string): string {
  if (!columnKey) return "2.145";
  return COLUMN_VALUE_SAMPLES[columnKey] ?? "2.145";
}

function headerTextPart(): InspectorField {
  return {
    id: "header",
    type: "textPart",
    labelKey: "UE_KIT_PART_HEADER",
    crossTypeMap: false,
    sampleFn: resolveColumnHeaderSample,
    sizeMin: 8,
    alignValues: ALIGN_START_END,
    visibleWhen: (s) => hasHeaderControls(s),
    searchTerms:
      "header title font size colour color align bold italic spacing case",
    keys: {
      font: "headerFontFamily",
      size: "headerFontSize",
      color: "headerTextColor",
      align: "headerAlignment",
      horizontalOffset: "headerHorizontalOffset",
      verticalAlign: "headerVerticalAlignment",
      verticalOffset: "headerVerticalOffset",
      bold: "headerFontBold",
      italic: "headerFontItalic",
      spacing: "headerLetterSpacing",
      case: "headerTextTransform",
    },
    keyDefaults: {
      font: "",
      size: 14,
      color: "",
      align: "center",
      horizontalOffset: 0,
      verticalAlign: "",
      verticalOffset: 0,
      bold: true,
      italic: false,
      spacing: 0,
      case: "",
    },
    onPartWrite: (s, key, val) => {
      if (key === "headerTextColor") {
        syncColorResetMarker(s, "headerTextColor", val);
      }
      if (s["gridId"]) s["_syncAction"] = "header";
    },
  };
}

function valueTextPart(widgetType: string): InspectorField {
  return {
    id: "value",
    type: "textPart",
    labelKey: "UE_KIT_PART_VALUE",
    primary: true,
    sampleFn: (s) => resolveColumnValueSample(s["columnKey"]),
    minSizeMin: 0,
    maxSizeMin: 0,
    alignValues: ALIGN_START_END,
    visibleWhen: (s) => !s["isHeaderWidget"] && isTextColumn(s, widgetType),
    colorVisibleWhen: (s) => usesOwnValueColors(s),
    searchTerms:
      "value data font min max size colour color align bold italic spacing case",
    keys: {
      font: "valueFontFamily",
      minSize: "minFontSize",
      maxSize: "maxFontSize",
      color: "textColor",
      align: "valueAlignment",
      horizontalOffset: "valueHorizontalOffset",
      verticalAlign: "valueVerticalAlignment",
      verticalOffset: "valueVerticalOffset",
      bold: "valueFontBold",
      italic: "valueFontItalic",
      spacing: "valueLetterSpacing",
      case: "valueTextTransform",
    },
    keyDefaults: {
      font: "",
      minSize: 0,
      maxSize: 60,
      color: "#ffffff",
      align: "center",
      horizontalOffset: 0,
      verticalAlign: "",
      verticalOffset: 0,
      bold: true,
      italic: false,
      spacing: 0,
      case: "",
    },
    onPartWrite: (s, key, val) => {
      if (key === "textColor") {
        s["valueTextColor"] = val;
      }
      if (s["gridId"]) s["_syncAction"] = "value";
    },
  };
}

function insetTextPart(): InspectorField {
  return {
    id: "inset",
    type: "textPart",
    labelKey: "UE_KIT_PART_INSET",
    crossTypeMap: false,
    sampleFn: (s) => {
      const first = Object.values(s["insets"] || {}).find(
        (v): v is string => typeof v === "string" && v.length > 0,
      );
      return first ? resolveColumnValueSample(first) : "2.300";
    },
    sizeMin: 8,
    visibleWhen: (s) => !s["isHeaderWidget"] && hasAnyInsets(s),
    searchTerms:
      "inset font size colour color weight italic spacing case offset",
    keys: {
      font: "insetFontFamily",
      size: "insetFontSize",
      color: "insetTextColor",
      horizontalOffset: "insetHorizontalOffset",
      verticalOffset: "insetVerticalOffset",
      weight: "insetFontWeight",
      fontStyle: "insetFontStyle",
      spacing: "insetLetterSpacing",
      case: "insetTextTransform",
    },
    keyDefaults: {
      font: "",
      size: 18,
      color: "",
      horizontalOffset: 0,
      verticalOffset: 0,
      weight: "",
      fontStyle: "",
      spacing: 0,
      case: "",
    },
    onPartWrite: (s, key, val) => {
      if (key === "insetTextColor") {
        syncColorResetMarker(s, "insetTextColor", val);
      }
      if (s["gridId"]) s["_syncAction"] = "value";
    },
  };
}

function laneColumnTextFolder(widgetType: string): InspectorFolder {
  return {
    id: "text",
    groups: [
      {
        fields: [
          headerTextPart(),
          gridApplyButton(
            "applyHeaderStyleToAll",
            "UE_GRID_APPLY_HEADER_TO_ALL",
            "header",
            hasHeaderControls,
          ),
          valueTextPart(widgetType),
          gridApplyButton(
            "applyValueStyleToAll",
            "UE_GRID_APPLY_VALUE_TO_ALL",
            "value",
            (s) => !s["isHeaderWidget"] && isTextColumn(s, widgetType),
          ),
          insetTextPart(),
        ],
      },
    ],
  };
}

function headerBackgroundFields(): InspectorField[] {
  return [
    withGridSync(
      {
        id: "headerBackgroundColor",
        type: "color",
        key: "headerBackgroundColor",
        labelKey: "UE_INSPECTOR_HEADER_BACKGROUND_COLOR",
        placeholder: "#444444",
        allowTransparent: true,
        visibleWhen: hasHeaderControls,
        searchTerms: "header background colour color fill",
        write: (s, v) => {
          s["headerBackgroundColor"] = v;
          syncColorResetMarker(s, "headerBackgroundColor", v);
        },
      },
      "header",
    ),
    withGridSync(
      {
        id: "headerBackgroundOpacity",
        type: "stepper",
        key: "headerBackgroundOpacity",
        labelKey: "UE_KIT_BG_OPACITY",
        min: 0,
        max: 100,
        step: 5,
        unit: "%",
        default: 100,
        visibleWhen: (s) =>
          hasHeaderControls(s) &&
          !!s["headerBackgroundColor"] &&
          String(s["headerBackgroundColor"]).trim().toLowerCase() !==
            "transparent",
        searchTerms: "header opacity transparent background",
      },
      "header",
    ),
  ];
}

function highlightLapStyleField(): InspectorField {
  return {
    id: "highlightLapStyle",
    type: "select",
    key: "highlightLapStyle",
    labelKey: "UE_INSPECTOR_LANE_VIEW_HIGHLIGHT_LAP",
    touches: ["highlightRowOnLap"],
    visibleWhen: (s) => !s["isHeaderWidget"] && !isNonDriverColumn(s),
    searchTerms: "highlight lap flash glow shimmer animation",
    options: HIGHLIGHT_LAP_STYLES.map(([value, labelKey]) => ({
      value,
      labelKey,
    })),
    read: (s) =>
      s?.["highlightLapStyle"] !== undefined
        ? s["highlightLapStyle"]
        : s?.["highlightRowOnLap"] === false
          ? "none"
          : "classic",
    write: (s, v) => {
      s["highlightLapStyle"] = v;
      s["highlightRowOnLap"] = v !== "none";
    },
    onReset: (s) => {
      s["highlightRowOnLap"] = s["highlightLapStyle"] !== "none";
    },
  };
}

function laneColumnFillGroup(
  widgetType: string,
  fillGroup: InspectorFolder["groups"][number],
): InspectorFolder["groups"][number] {
  return {
    titleKey: fillGroup.titleKey,
    fields: [
      {
        id: "useLaneColors",
        type: "switch",
        key: "useLaneColors",
        labelKey: "UE_INSPECTOR_USE_LANE_COLORS",
        helpKey: "UE_INSPECTOR_USE_LANE_COLORS_DESC",
        visibleWhen: (s) =>
          !s["isHeaderWidget"] &&
          (Boolean(s["gridId"]) || !isNonDriverColumn(s)),
        searchTerms: "lane colors colours inherit background text",
        write: (s, v) => {
          s["useLaneColors"] = v;
          if (!v) {
            if (!s["backgroundColor"]) s["backgroundColor"] = "#000000";
            if (
              !s["textColor"] ||
              (s["textColor"] === "#000000" &&
                s["backgroundColor"] === "#000000")
            ) {
              s["textColor"] = "#ffffff";
            }
          }
          if (s["gridId"]) s["_syncAction"] = "value";
        },
      },
      ...fillGroup.fields.map((f) =>
        withGridSync(
          {
            ...f,
            visibleWhen: (s, c) =>
              !s["isHeaderWidget"] &&
              usesOwnValueColors(s) &&
              (!f.visibleWhen || f.visibleWhen(s, c)),
          },
          "value",
        ),
      ),
      {
        id: "textColor",
        type: "color",
        key: "textColor",
        labelKey: "UE_KIT_COLOR",
        placeholder: "#ffffff",
        visibleWhen: (s) =>
          !s["isHeaderWidget"] &&
          usesOwnValueColors(s) &&
          !isImageColumn(s, widgetType) &&
          !isTextColumn(s, widgetType),
        searchTerms: "text colour color value",
        write: (s, v) => {
          s["textColor"] = v;
          s["valueTextColor"] = v;
          if (s["gridId"]) s["_syncAction"] = "value";
        },
      },
      ...headerBackgroundFields(),
      highlightLapStyleField(),
    ],
  };
}

function laneColumnFrameFolder(widgetType: string): InspectorFolder {
  const baseFrame = frameFolder();
  const [fillGroup, borderGroup, ...otherGroups] = baseFrame.groups;
  return {
    id: "frame",
    groups: [
      laneColumnFillGroup(widgetType, fillGroup),
      {
        titleKey: borderGroup.titleKey,
        fields: [
          ...borderGroup.fields.map((f) => withGridSync(f, "border")),
          gridApplyButton(
            "applyBorderStyleToAll",
            "UE_GRID_APPLY_BORDER_TO_ALL",
            "border",
            () => true,
          ),
        ],
      },
      ...otherGroups.map((g) => ({
        ...g,
        fields: g.fields.map((f) => withGridSync(f, "border")),
      })),
    ],
  };
}

/** Lane Column, Average Score and Drift Indicator share the inspector. */
export function laneColumnSchema(
  widgetType: string,
  icon: string,
): InspectorSchema {
  return {
    widgetType,
    icon,
    onOpen: (settings) => {
      if (!settings["textColor"] && settings["valueTextColor"]) {
        settings["textColor"] = settings["valueTextColor"];
        return true;
      }
      return false;
    },
    folders: [
      {
        id: "content",
        groups: [
          {
            fields: [
              {
                id: "laneColumn",
                type: "embed",
                component: LaneColumnPartComponent,
                labelKey: "UE_INSPECTOR_LANE_COLUMN_SETTINGS",
                searchTerms:
                  "column grid widget inset header label lanes data expand",
              },
            ],
          },
        ],
      },
      laneColumnTextFolder(widgetType),
      laneColumnFrameFolder(widgetType),
      layoutFolder(),
    ],
  };
}

export const LANE_COLUMN_SCHEMAS: Record<string, InspectorSchema> = {
  "lane-column": laneColumnSchema("lane-column", "view_column"),
  "average-score": laneColumnSchema("average-score", "functions"),
  ...Object.fromEntries(
    BADGE_INDICATOR_SPECS.map((spec) => [
      spec.widgetType,
      laneColumnSchema(spec.widgetType, spec.schemaIcon),
    ]),
  ),
  "last-lap-time-indicator": laneColumnSchema(
    "last-lap-time-indicator",
    "swap_vert",
  ),
  "overall-last-lap-time-indicator": laneColumnSchema(
    "overall-last-lap-time-indicator",
    "swap_vert",
  ),
  "step-up-status": laneColumnSchema("step-up-status", "trending_up"),
};
