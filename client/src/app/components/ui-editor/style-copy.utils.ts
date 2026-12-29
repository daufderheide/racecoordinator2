/**
 * Copy and paste a widget's style in the Layout Editor (phase 5a).
 *
 * "Style" is every key of a widget's Text folder (text parts: font, size,
 * colour, alignment, weight, spacing, case, plus any other text field) and
 * its Colours & frame folder (background, opacity, border, corners,
 * shadow), read from the widget's own panel schema. Content, columns,
 * behaviour and layout are never copied.
 *
 * - Copy stores what the widget looks like: a stored value, or the default
 *   when nothing is stored, so pasting can also put a target back.
 * - Paste on the same widget type: an exact copy.
 * - Paste on another type: the frame keys, any text key both widgets have,
 *   and the source's main text style (its first text part) on every other
 *   text part of the target ("map by part").
 */
import {
  allFields,
  defaultFor,
  fieldKeys,
  fieldSource,
  InspectorField,
  InspectorSchema,
  registryDefaults,
  TextPartField,
  writeFieldKey,
} from "./inspector-kit/inspector-schema";

export type PartRole = keyof TextPartField["keys"];

export interface StyleCopy {
  widgetType: string;
  /** Every style key of the source with the value it shows. */
  values: Record<string, any>;
  /** The source's first text part, by role (font, size, colour...). */
  main: Partial<Record<PartRole, any>>;
}

interface StyleEntry {
  field: InspectorField;
  key: string;
  folder: "text" | "frame";
  /** For text parts: which part of the text style this key is. */
  role?: PartRole;
}

const STYLE_FOLDERS = ["text", "frame"] as const;

/** Every style key of a schema, in panel order. */
export function styleEntries(schema: InspectorSchema | null): StyleEntry[] {
  if (!schema) return [];
  const out: StyleEntry[] = [];
  for (const folder of schema.folders) {
    if (!STYLE_FOLDERS.includes(folder.id as any)) continue;
    for (const field of folder.groups.flatMap((g) => g.fields)) {
      if (field.type === "textPart" || field.type === "alignment") {
        for (const role of Object.keys(field.keys) as PartRole[]) {
          const key = (field.keys as Record<string, string | undefined>)[role];
          if (key) out.push({ field, key, folder: folder.id as any, role });
        }
      } else {
        for (const key of fieldKeys(field)) {
          out.push({ field, key, folder: folder.id as any });
        }
      }
    }
  }
  return out;
}

const clone = (v: any) =>
  v !== null && typeof v === "object" ? JSON.parse(JSON.stringify(v)) : v;

/** What the widget looks like, as a style to paste elsewhere. */
export function copyStyle(
  schema: InspectorSchema | null,
  widget: any,
): StyleCopy | null {
  const entries = styleEntries(schema);
  if (!schema || !widget || !entries.length) return null;
  const settings = widget.customSettings || {};
  const defaults = registryDefaults(schema.widgetType);
  const values: Record<string, any> = {};
  for (const e of entries) {
    if (e.key in values) continue;
    const stored = fieldSource(e.field, settings, widget)[e.key];
    values[e.key] = clone(
      stored === undefined ? defaultFor(e.field, e.key, defaults) : stored,
    );
  }
  const main: Partial<Record<PartRole, any>> = {};
  const textParts = allFields(schema).filter(
    (f): f is TextPartField =>
      f.type === "textPart" &&
      schema.folders.some(
        (fo) => fo.id === "text" && fo.groups.some((g) => g.fields.includes(f)),
      ),
  );
  const firstPart = textParts.find((f) => f.primary) ?? textParts[0];
  if (firstPart) {
    for (const role of Object.keys(firstPart.keys) as PartRole[]) {
      const key = firstPart.keys[role];
      if (key) main[role] = values[key];
    }
    if (main.bold !== undefined && main.weight === undefined) {
      main.weight = main.bold ? "bold" : "normal";
    } else if (main.weight !== undefined && main.bold === undefined) {
      main.bold =
        main.weight === "bold" ||
        main.weight === "bolder" ||
        Number(main.weight) >= 600;
    }
    if (main.italic !== undefined && main.fontStyle === undefined) {
      main.fontStyle = main.italic ? "italic" : "normal";
    } else if (main.fontStyle !== undefined && main.italic === undefined) {
      main.italic = main.fontStyle === "italic";
    }
    if (
      main.size === undefined &&
      typeof main.maxSize === "number" &&
      main.maxSize > 0
    ) {
      main.size = main.maxSize;
    }
  }
  return { widgetType: schema.widgetType, values, main };
}

function normalizeAlignForTarget(
  rawAlign: any,
  targetField: InspectorField,
): any {
  if (targetField.type !== "textPart") return rawAlign;
  const values = targetField.alignValues;
  const usesStartEnd = values?.includes("start") || values?.includes("end");
  const val = String(rawAlign || "");
  if (!val) {
    return targetField.keyDefaults?.align === "" ? "" : "center";
  }
  if (usesStartEnd) {
    if (val === "left") return "start";
    if (val === "right") return "end";
  } else {
    if (val === "start") return "left";
    if (val === "end") return "right";
  }
  return val;
}

function resolveCrossTypeRoleValue(
  role: PartRole,
  copy: StyleCopy,
  targetField: InspectorField,
): { has: boolean; value: any } {
  if (targetField.type === "textPart" && targetField.crossTypeMap === false) {
    return { has: false, value: undefined };
  }
  if (role === "align" && "align" in copy.main) {
    return {
      has: true,
      value: normalizeAlignForTarget(copy.main.align, targetField),
    };
  }
  if (role === "maxSize") {
    const val = copy.main.maxSize ?? copy.main.size;
    return val !== undefined
      ? { has: true, value: val }
      : { has: false, value: undefined };
  }
  if (role === "minSize") {
    if ("minSize" in copy.main && copy.main.minSize !== undefined) {
      return { has: true, value: copy.main.minSize };
    }
    return { has: false, value: undefined };
  }
  if (role in copy.main) {
    return { has: true, value: copy.main[role] };
  }
  return { has: false, value: undefined };
}

/**
 * Write a copied style into a widget (changes `widget` and its
 * customSettings in place). Returns how many settings were written.
 */
export function pasteStyle(
  copy: StyleCopy | null,
  schema: InspectorSchema | null,
  widget: any,
): number {
  if (!copy || !schema || !widget) return 0;
  if (!widget.customSettings) widget.customSettings = {};
  const settings = widget.customSettings;
  const entries = styleEntries(schema);
  if (!entries.length) return 0;
  const sameType = copy.widgetType === schema.widgetType;
  let written = 0;
  const done = new Set<string>();
  const hasUseLaneColors = entries.some((e) => e.key === "useLaneColors");
  const copiedUseLaneColors = "useLaneColors" in copy.values;

  for (const e of entries) {
    if (done.has(e.key)) continue;
    let value: any;
    let has = false;
    if (e.key in copy.values) {
      value = copy.values[e.key];
      if (e.role === "align") {
        value = normalizeAlignForTarget(value, e.field);
      }
      has = true;
    } else if (!sameType && e.role) {
      // map by part: the source's main text style on this text part
      const resolved = resolveCrossTypeRoleValue(e.role, copy, e.field);
      has = resolved.has;
      value = resolved.value;
    }
    if (!has) continue;
    writeFieldKey(e.field, settings, widget, e.key, clone(value));
    if (e.field.type === "textPart" && e.field.onPartWrite) {
      e.field.onPartWrite(settings, e.key, clone(value), {
        widget,
        totalLanes: 4,
      });
    } else if (e.key === "highlightLapStyle") {
      settings["highlightRowOnLap"] = value !== "none";
    }
    done.add(e.key);
    written++;
  }

  // If pasting explicit colors from a non-lane-column widget onto a lane-column,
  // turn off useLaneColors so the pasted background/text colors take effect.
  if (
    hasUseLaneColors &&
    !copiedUseLaneColors &&
    settings["useLaneColors"] !== false &&
    (copy.values["backgroundColor"] || copy.main.color)
  ) {
    settings["useLaneColors"] = false;
    written++;
  }

  // Keep minFontSize <= maxFontSize after cross-type maxSize paste.
  if (
    typeof settings["maxFontSize"] === "number" &&
    typeof settings["minFontSize"] === "number" &&
    settings["minFontSize"] > settings["maxFontSize"]
  ) {
    settings["minFontSize"] = settings["maxFontSize"];
  }

  return written;
}
