import { InspectorSchema } from "@app/components/ui-editor/inspector-kit/inspector-schema";

import {
  emptyStateFolder,
  frameFolder,
  layoutFolder,
  textPart,
} from "./common";

export const recordsSchema: InspectorSchema = {
  widgetType: "records",
  icon: "emoji_events",
  folders: [
    {
      id: "content",
      groups: [
        {
          titleKey: "UE_INSPECTOR_RECORDS_DATA_POINTS",
          fields: [
            {
              id: "showRaceRecordLap",
              type: "switch",
              key: "showRaceRecordLap",
              labelKey: "RD_RECORD_RACE_LAP",
              searchTerms: "visible records best lap",
            },
            {
              id: "showRaceRecordScore",
              type: "switch",
              key: "showRaceRecordScore",
              labelKey: "RD_RECORD_RACE_SCORE",
              searchTerms: "visible records best score",
            },
            {
              id: "showCurrentRaceBest",
              type: "switch",
              key: "showCurrentRaceBest",
              labelKey: "RD_RECORD_CURRENT_RACE_BEST",
              searchTerms: "visible records race",
            },
            {
              id: "showHeatBest",
              type: "switch",
              key: "showHeatBest",
              labelKey: "RD_RECORD_HEAT_BEST",
              searchTerms: "visible records heat",
            },
          ],
        },
        {
          titleKey: "UE_KIT_NUMBERS",
          fields: [
            {
              id: "lapDecimalPlaces",
              type: "segment",
              key: "lapDecimalPlaces",
              labelKey: "UE_KIT_LAP_DECIMALS",
              default: 3,
              options: [0, 1, 2, 3].map((v) => ({
                value: v,
                label: String(v),
              })),
              searchTerms: "lap time decimals precision number format",
            },
            {
              id: "scoreDecimalPlaces",
              type: "segment",
              key: "scoreDecimalPlaces",
              labelKey: "UE_KIT_SCORE_DECIMALS",
              default: 3,
              options: [0, 1, 2, 3].map((v) => ({
                value: v,
                label: String(v),
              })),
              searchTerms: "score points decimals precision number format",
            },
          ],
        },
      ],
    },
    {
      id: "text",
      groups: [
        {
          fields: [
            textPart("header", "UE_KIT_PART_HEADER", "header", {
              aligned: true,
              verticalAligned: true,
              styled: true,
              sampleKey: "RD_RECORD_RACE_LAP",
            }),
            textPart("value", "UE_KIT_PART_VALUE", "value", {
              verticalAligned: true,
              styled: true,
              sample: "1.842",
            }),
          ],
        },
      ],
    },
    frameFolder(),
    layoutFolder(),
    emptyStateFolder(),
  ],
};
