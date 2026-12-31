import { InspectorSchema } from "@app/components/ui-editor/inspector-kit/inspector-schema";

import { frameFolder, layoutFolder, textPart } from "./common";

export const debugSchema: InspectorSchema = {
  widgetType: "debug",
  icon: "bug_report",
  folders: [
    {
      id: "content",
      groups: [
        {
          fields: [
            {
              id: "showDriverNames",
              type: "switch",
              key: "showDriverNames",
              labelKey: "UE_INSPECTOR_DEBUG_SHOW_DRIVER_NAMES",
              default: true,
              searchTerms: "driver name lane label show hide",
            },
            {
              id: "showDemoControls",
              type: "switch",
              key: "showDemoControls",
              labelKey: "UE_INSPECTOR_DEBUG_SHOW_DEMO_CONTROLS",
              default: true,
              searchTerms: "demo lap refuel controls power only",
            },
            {
              id: "hideInRealRaces",
              type: "switch",
              key: "hideInRealRaces",
              labelKey: "UE_INSPECTOR_DEBUG_HIDE_IN_REAL_RACES",
              default: false,
              searchTerms: "hide real race demo only unload disable",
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
              aligned: false,
              styled: true,
              sizeMin: 10,
              keyDefaults: { size: 13 },
              sampleKey: "RD_DEBUG_TITLE",
            }),
            textPart("label", "UE_KIT_PART_LABEL", "", {
              aligned: false,
              styled: true,
              sizeMin: 10,
              keyDefaults: { size: 13 },
              sampleKey: "RD_DEBUG_MASTER_POWER",
            }),
          ],
        },
      ],
    },
    frameFolder(),
    layoutFolder(),
  ],
};
