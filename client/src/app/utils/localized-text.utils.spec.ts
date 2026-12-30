import {
  countLocalizedTranslations,
  formatPracticeLanePlaceholder,
  getBuiltInKeyProp,
  getTranslationsProp,
  isFieldLocalized,
  resolveLocalizedSettingText,
} from "./localized-text.utils";

describe("localized-text.utils", () => {
  const mockTranslationService = (
    lang: string,
    dict: Record<string, string> = {},
  ) => ({
    getCurrentLanguageValue: () => lang,
    translate: (key: string) => dict[key] ?? key,
  });

  describe("property naming helpers", () => {
    it("computes companion property names consistently", () => {
      expect(getTranslationsProp("customLabel")).toBe(
        "customLabelTranslations",
      );
      expect(getTranslationsProp("text")).toBe("textTranslations");
      expect(getBuiltInKeyProp("customLabel")).toBe("customLabelKey");
      expect(getBuiltInKeyProp("text", "textKey")).toBe("textKey");
    });
  });

  describe("resolveLocalizedSettingText", () => {
    it("returns fallback when settings are missing", () => {
      expect(
        resolveLocalizedSettingText(null, "customLabel", null, {
          fallback: "Default",
        }),
      ).toBe("Default");
      expect(resolveLocalizedSettingText(undefined, "customLabel")).toBe("");
    });

    it("prefers per-language override for current locale over plain text and key", () => {
      const settings = {
        customLabel: "Lane",
        customLabelKey: "RD_COL_LANE",
        customLabelTranslations: { fr: "Voie", de: "Spur" },
      };
      expect(
        resolveLocalizedSettingText(
          settings,
          "customLabel",
          mockTranslationService("fr", { RD_COL_LANE: "VOIE" }),
        ),
      ).toBe("Voie");
      expect(
        resolveLocalizedSettingText(
          settings,
          "customLabel",
          mockTranslationService("de-DE", { RD_COL_LANE: "BAHN" }),
        ),
      ).toBe("Spur");
    });

    it("falls back to plain text when current locale has no override", () => {
      const settings = {
        customLabel: "Pilot",
        customLabelKey: "RM_LABEL_DRIVER",
        customLabelTranslations: { fr: "Pilote" },
      };
      expect(
        resolveLocalizedSettingText(
          settings,
          "customLabel",
          mockTranslationService("es", { RM_LABEL_DRIVER: "Piloto" }),
        ),
      ).toBe("Pilot");
    });

    it("falls back to linked built-in key when plain text and locale override are empty", () => {
      const settings = {
        customLabel: "",
        customLabelKey: "RD_COL_LANE",
      };
      expect(
        resolveLocalizedSettingText(
          settings,
          "customLabel",
          mockTranslationService("fr", { RD_COL_LANE: "VOIE" }),
        ),
      ).toBe("VOIE");
    });

    it("falls back to English translation entry when plain text and key are absent", () => {
      const settings = {
        text: "",
        textTranslations: { en: "Custom Header", fr: "En-tête personnalisé" },
      };
      expect(
        resolveLocalizedSettingText(
          settings,
          "text",
          mockTranslationService("de"),
          { keyProp: "textKey" },
        ),
      ).toBe("Custom Header");
    });
  });

  describe("countLocalizedTranslations and isFieldLocalized", () => {
    it("counts non-empty locale overrides and detects built-in key links", () => {
      expect(countLocalizedTranslations({}, "customLabel")).toBe(0);
      expect(
        countLocalizedTranslations(
          {
            customLabelTranslations: {
              en: "Lane",
              fr: "Voie",
              de: "   ",
            },
          },
          "customLabel",
        ),
      ).toBe(2);

      expect(
        isFieldLocalized({ customLabel: "Lane" }, "customLabel"),
      ).toBeFalse();
      expect(
        isFieldLocalized({ customLabelKey: "RD_COL_LANE" }, "customLabel"),
      ).toBeTrue();
      expect(
        isFieldLocalized(
          { customLabelTranslations: { fr: "Voie" } },
          "customLabel",
        ),
      ).toBeTrue();
    });
  });

  describe("formatPracticeLanePlaceholder", () => {
    it("returns null for non-placeholder drivers", () => {
      expect(formatPracticeLanePlaceholder("driver-1", 0)).toBeNull();
      expect(formatPracticeLanePlaceholder(null, 0)).toBeNull();
    });

    it("translates practice lane placeholders with lane number", () => {
      const translate = (k: string, params?: Record<string, any>) =>
        k === "RD_PRACTICE_LANE_PLACEHOLDER" ? `Voie ${params?.["lane"]}` : k;
      expect(
        formatPracticeLanePlaceholder("practice_lane_2", 1, translate),
      ).toBe("Voie 2");
    });

    it("falls back to English 'Lane N' if translation returns raw key", () => {
      expect(
        formatPracticeLanePlaceholder("practice_lane_3", 2, (k) => k),
      ).toBe("Lane 3");
    });
  });
});
