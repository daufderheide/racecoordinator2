import { GuideStepTestHelper } from "@app/testing/guide-step-test.helper";

import enJson from "../../../assets/i18n/en.json";
import {
  AssetManagerHelpHelper,
  getAssetManagerHelpSteps,
} from "./asset-manager-help";

describe("AssetManagerHelpHelper", () => {
  let mockTranslationService: any;

  beforeEach(() => {
    mockTranslationService = {
      translate: (key: string) => `translated_${key}`,
    };
  });

  it("should return all 10 expected help steps in order with targets and selectors", () => {
    const steps = AssetManagerHelpHelper.getHelpSteps(mockTranslationService);
    expect(steps.length).toBe(10);

    // Step 0: Overview (General info)
    expect(steps[0].title).toBe("translated_AM_HELP_WELCOME_TITLE");
    expect(steps[0].content).toBe("translated_AM_HELP_WELCOME_CONTENT");
    expect(steps[0].position).toBe("center");
    expect(steps[0].targetId).toBeUndefined();

    // Step 1: Toolbar
    expect(steps[1].targetId).toBe("toolbar-container");
    expect(steps[1].selector).toBe(".toolbar-container");
    expect(steps[1].highlightTargetId).toBe("toolbar-container");
    expect(steps[1].highlightSelector).toBe(".toolbar-container");
    expect(steps[1].title).toBe("translated_TOOLBAR_HELP_TITLE");
    expect(steps[1].position).toBe("bottom");

    // Step 2: Database Statistics
    expect(steps[2].targetId).toBe("asset-stats-panel");
    expect(steps[2].selector).toBe("#asset-stats-panel");
    expect(steps[2].title).toBe("translated_AM_HELP_STATS_TITLE");
    expect(steps[2].position).toBe("right");

    // Step 3: Upload Assets (LHS)
    expect(steps[3].targetId).toBe("asset-creation-actions");
    expect(steps[3].selector).toBe("#asset-creation-actions");
    expect(steps[3].title).toBe("translated_AM_HELP_ADD_ASSETS_TITLE");
    expect(steps[3].position).toBe("right");

    // Step 4: Asset Sets (Toolbar)
    expect(steps[4].targetId).toBe("asset-new-set-zone");
    expect(steps[4].selector).toBe("#asset-new-set-zone");
    expect(steps[4].title).toBe("translated_AM_HELP_NEW_SET_BUTTONS_TITLE");
    expect(steps[4].position).toBe("bottom");

    // Step 5: Asset Library
    expect(steps[5].targetId).toBe("asset-library-panel");
    expect(steps[5].selector).toBe("#asset-library-panel");
    expect(steps[5].title).toBe("translated_AM_HELP_LIBRARY_TITLE");
    expect(steps[5].position).toBe("left");

    // Step 6: Folder Tree in the left column
    expect(steps[6].targetId).toBe("asset-folder-tree");
    expect(steps[6].selector).toBe("#asset-folder-tree");
    expect(steps[6].title).toBe("translated_AM_HELP_FOLDERS_TITLE");
    expect(steps[6].position).toBe("right");

    // Step 7: Filter by Asset Type
    expect(steps[7].targetId).toBe("asset-type-filter");
    expect(steps[7].selector).toBe("#asset-type-filter");
    expect(steps[7].title).toBe("translated_AM_HELP_FILTER_TABS_TITLE");
    expect(steps[7].position).toBe("bottom");

    // Step 8: View Layout Options
    expect(steps[8].targetId).toBe("asset-layout-switcher");
    expect(steps[8].selector).toBe("#asset-layout-switcher");
    expect(steps[8].title).toBe("translated_AM_HELP_LAYOUT_TITLE");
    expect(steps[8].position).toBe("bottom");

    // Step 9: Filter by Name
    expect(steps[9].targetId).toBe("asset-filter-input");
    expect(steps[9].selector).toBe("#asset-filter-input");
    expect(steps[9].title).toBe("translated_AM_HELP_FILTER_NAME_TITLE");
    expect(steps[9].position).toBe("bottom");
  });

  it("should support getAssetManagerHelpSteps helper function and invoke onEnter hooks", () => {
    const onEnterStats = jasmine.createSpy("onEnterStats");
    const onEnterFolders = jasmine.createSpy("onEnterFolders");
    const steps = getAssetManagerHelpSteps(mockTranslationService, {
      onEnterStats,
      onEnterFolders,
    });
    expect(steps.length).toBe(10);
    expect(steps[0].title).toBe("translated_AM_HELP_WELCOME_TITLE");
    expect(steps[1].targetId).toBe("toolbar-container");
    expect(steps[9].targetId).toBe("asset-filter-input");

    steps[2].onEnter?.();
    expect(onEnterStats).toHaveBeenCalledTimes(1);

    steps[6].onEnter?.();
    expect(onEnterFolders).toHaveBeenCalledTimes(1);

    const stepsWithoutOptions = getAssetManagerHelpSteps(
      mockTranslationService,
    );
    expect(() => stepsWithoutOptions[2].onEnter?.()).not.toThrow();
    expect(() => stepsWithoutOptions[6].onEnter?.()).not.toThrow();
  });

  it("should verify that all help links in en.json for asset manager steps are well-formed", () => {
    const realTranslationService = {
      translate: (key: string) =>
        (enJson as Record<string, string>)[key] || key,
    } as any;

    const steps = AssetManagerHelpHelper.getHelpSteps(realTranslationService);
    expect(steps.length).toBe(10);

    for (const step of steps) {
      expect(step.title).not.toBe("");
      expect(step.content).not.toBe("");

      if (step.content.includes("help-link")) {
        GuideStepTestHelper.verifyHelpLinksInContent(
          step.content,
          `Step: ${step.title}`,
        );
      }
    }

    // Step-specific link destination checks
    expect(steps[0].content).toContain("help-article-asset-manager");
    expect(steps[1].content).toContain("help-article-toolbar");
    expect(steps[3].content).toContain("help-article-asset-manager");
    expect(steps[3].content).toContain("help-section-adding-assets");
    expect(steps[5].content).toContain("help-article-asset-manager");
    expect(steps[5].content).toContain("help-section-asset-library");
    expect(steps[7].content).toContain("help-article-asset-manager");
    expect(steps[7].content).toContain("help-section-filter-tabs");
  });
});
