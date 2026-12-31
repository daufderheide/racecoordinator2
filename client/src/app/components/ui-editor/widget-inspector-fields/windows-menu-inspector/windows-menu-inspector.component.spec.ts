import { ComponentFixture, TestBed } from "@angular/core/testing";
import { DEFAULT_WINDOWS_MENU_ITEMS } from "@app/models/settings";
import { TranslatePipe } from "@app/pipes/translate.pipe";
import { CustomUiService } from "@app/services/custom-ui.service";
import { TranslationService } from "@app/services/translation.service";

import { WindowsMenuInspectorComponent } from "./windows-menu-inspector.component";

describe("WindowsMenuInspectorComponent", () => {
  let component: WindowsMenuInspectorComponent;
  let fixture: ComponentFixture<WindowsMenuInspectorComponent>;
  let mockCustomUiService: any;
  let mockTranslationService: any;

  beforeEach(async () => {
    mockCustomUiService = {
      getCustomUIs: jasmine.createSpy("getCustomUIs").and.returnValue([
        {
          entity_id: "default_ui_layout_rc2",
          name: "Race Day (RC2)",
          is_default: true,
        },
        {
          entity_id: "driver_station_ui_layout_rc2",
          name: "Driver Station (RC2)",
          is_default: true,
        },
        {
          entity_id: "heat_results_ui_layout_rc2",
          name: "Heat Results (RC2)",
          is_default: true,
        },
        {
          entity_id: "race_results_ui_layout_rc2",
          name: "Race Results (RC2)",
          is_default: true,
        },
        {
          entity_id: "season_results_ui_layout_rc2",
          name: "Season Results (RC2)",
          is_default: true,
        },
        {
          entity_id: "prediction_results_ui_layout_rc2",
          name: "Prediction Results (RC2)",
          is_default: true,
        },
        {
          entity_id: "elo_rankings_ui_layout_rc2",
          name: "ELO Rankings (RC2)",
          is_default: true,
        },
        {
          entity_id: "driver_results_ui_layout_rc2",
          name: "Driver Results (RC2)",
          is_default: true,
        },
        {
          entity_id: "custom_pit_wall_layout",
          name: "Pit Wall Board",
          is_default: false,
        },
      ]),
    };
    mockTranslationService = {
      translate: jasmine.createSpy("translate").and.callFake((k: string) => k),
    };

    await TestBed.configureTestingModule({
      imports: [WindowsMenuInspectorComponent, TranslatePipe],
      providers: [
        { provide: CustomUiService, useValue: mockCustomUiService },
        { provide: TranslationService, useValue: mockTranslationService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(WindowsMenuInspectorComponent);
    component = fixture.componentInstance;
  });

  it("should default to DEFAULT_WINDOWS_MENU_ITEMS (including separators) when unconfigured and render no visibility toggle", () => {
    fixture.componentRef.setInput("settings", {});
    fixture.detectChanges();
    expect(component.items.length).toBe(DEFAULT_WINDOWS_MENU_ITEMS.length);
    const icons = Array.from(
      fixture.nativeElement.querySelectorAll(".material-icons"),
    ).map((el: any) => el.textContent.trim());
    expect(icons).not.toContain("visibility");
    expect(icons).not.toContain("visibility_off");
    expect(
      fixture.nativeElement.querySelectorAll(".windows-menu-separator-preview")
        .length,
    ).toBe(2);
  });

  it("should add, rename, reorder, remove any builtin/layout/separator item, and reset window items", () => {
    const settings: Record<string, any> = {};
    const widget: any = {
      id: "menu",
      widgetType: "menu-bar",
      customSettings: settings,
    };
    const notifySpy = jasmine.createSpy("notify");

    fixture.componentRef.setInput("settings", settings);
    fixture.componentRef.setInput("widget", widget);
    fixture.componentRef.setInput("notify", notifySpy);
    fixture.detectChanges();

    component.selectedItemToAdd = "layout:custom_pit_wall_layout";
    component.addItem();
    expect(settings["windowsMenuItems"].length).toBe(
      DEFAULT_WINDOWS_MENU_ITEMS.length + 1,
    );
    const layoutIdx = settings["windowsMenuItems"].length - 1;
    expect(settings["windowsMenuItems"][layoutIdx].kind).toBe("layout");
    expect(settings["windowsMenuItems"][layoutIdx].layoutId).toBe(
      "custom_pit_wall_layout",
    );
    expect(
      component.getDefaultLabelKey(settings["windowsMenuItems"][layoutIdx]),
    ).toBe("Pit Wall Board");

    component.selectedItemToAdd = "builtin:RACE_RESULTS";
    component.addItem();
    const builtinIdx = settings["windowsMenuItems"].length - 1;
    expect(settings["windowsMenuItems"][builtinIdx].kind).toBe("builtin");
    expect(settings["windowsMenuItems"][builtinIdx].action).toBe(
      "RACE_RESULTS",
    );

    component.selectedItemToAdd = "separator";
    component.addItem();
    const sepIdx = settings["windowsMenuItems"].length - 1;
    expect(settings["windowsMenuItems"][sepIdx].kind).toBe("separator");

    component.updateLabel(layoutIdx, "Live Pit Board");
    expect(settings["windowsMenuItems"][layoutIdx].label).toBe(
      "Live Pit Board",
    );
    // Separators do not store labels
    component.updateLabel(sepIdx, "Ignored");
    expect(settings["windowsMenuItems"][sepIdx].label).toBeUndefined();

    component.moveItem(sepIdx, -1);
    expect(settings["windowsMenuItems"][sepIdx - 1].kind).toBe("separator");

    // Any item type (separator, builtin, theme) can be removed
    const beforeRemoveCount = settings["windowsMenuItems"].length;
    component.removeItem(0); // built-in HEAT_RESULTS
    expect(settings["windowsMenuItems"].length).toBe(beforeRemoveCount - 1);
    expect(settings["windowsMenuItems"][0].action).toBe("RACE_RESULTS");

    // Removing every remaining item preserves an explicit empty list instead of reverting to defaults
    while (component.items.length > 0) {
      component.removeItem(0);
    }
    expect(settings["windowsMenuItems"]).toEqual([]);
    expect(component.items).toEqual([]);

    component.resetToDefaults();
    expect(settings["windowsMenuItems"]).toBeUndefined();
    expect(component.items.length).toBe(DEFAULT_WINDOWS_MENU_ITEMS.length);
    expect(notifySpy).toHaveBeenCalled();
  });

  it("should exclude built-in secondary window factory layouts from availableLayouts and omit Layout prefix", () => {
    fixture.componentRef.setInput("settings", {});
    fixture.detectChanges();

    expect(component.availableLayouts.map((ui) => ui.entity_id)).toEqual([
      "custom_pit_wall_layout",
      "default_ui_layout_rc2",
    ]);

    const optionsText = Array.from(
      fixture.nativeElement.querySelectorAll("app-custom-option"),
    ).map((el: any) => el.textContent.trim());
    expect(optionsText).toContain("Pit Wall Board");
    expect(optionsText).toContain("UE_LABEL_DEFAULT_RACEDAY_UI");
    expect(
      optionsText.some((text: string) =>
        text.includes("UE_INSPECTOR_WINDOWS_MENU_LAYOUT_OPTION"),
      ),
    ).toBeFalse();
  });

  it("should automatically add layout, builtin, and separator options when selected from the dropdown without a separate add button", () => {
    const settings: Record<string, any> = {};
    const widget: any = {
      id: "menu",
      widgetType: "menu-bar",
      customSettings: settings,
    };
    const notifySpy = jasmine.createSpy("notify");

    fixture.componentRef.setInput("settings", settings);
    fixture.componentRef.setInput("widget", widget);
    fixture.componentRef.setInput("notify", notifySpy);
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector(".windows-menu-add-row button"),
    ).toBeNull();

    const trigger = fixture.nativeElement.querySelector(
      ".windows-menu-item-select .custom-select-trigger",
    ) as HTMLElement;
    const customSelectEl = fixture.nativeElement.querySelector(
      ".windows-menu-item-select app-custom-select",
    ) as HTMLElement;

    const pickOption = (value: string) => {
      trigger.click();
      fixture.detectChanges();
      const option = fixture.nativeElement.querySelector(
        `.windows-menu-item-select .custom-select-option[data-value="${value}"]`,
      ) as HTMLElement;
      expect(option).not.toBeNull();
      option.click();
      fixture.detectChanges();
    };

    pickOption("layout:custom_pit_wall_layout");
    expect(settings["windowsMenuItems"].length).toBe(
      DEFAULT_WINDOWS_MENU_ITEMS.length + 1,
    );
    const addedLayout =
      settings["windowsMenuItems"][settings["windowsMenuItems"].length - 1];
    expect(addedLayout.kind).toBe("layout");
    expect(addedLayout.layoutId).toBe("custom_pit_wall_layout");
    expect(notifySpy).toHaveBeenCalledTimes(1);
    expect(customSelectEl.getAttribute("data-value")).toBe("");
    expect(trigger.querySelector(".selected-text")?.textContent?.trim()).toBe(
      "UE_INSPECTOR_WINDOWS_MENU_SELECT_ITEM",
    );

    pickOption("builtin:RACE_RESULTS");
    const addedBuiltin =
      settings["windowsMenuItems"][settings["windowsMenuItems"].length - 1];
    expect(addedBuiltin.kind).toBe("builtin");
    expect(addedBuiltin.action).toBe("RACE_RESULTS");
    expect(notifySpy).toHaveBeenCalledTimes(2);

    pickOption("separator");
    pickOption("separator");
    const len = settings["windowsMenuItems"].length;
    expect(settings["windowsMenuItems"][len - 2].kind).toBe("separator");
    expect(settings["windowsMenuItems"][len - 1].kind).toBe("separator");
    expect(notifySpy).toHaveBeenCalledTimes(4);
    expect(customSelectEl.getAttribute("data-value")).toBe("");

    component.onItemSelected("");
    expect(notifySpy).toHaveBeenCalledTimes(4);
  });

  it("should render drag handles alongside arrow buttons and reorder layouts and separators on drag-and-drop while keeping names editable", () => {
    const settings: Record<string, any> = {
      windowsMenuItems: [
        {
          id: "builtin_heat",
          kind: "builtin",
          action: "HEAT_RESULTS",
          visible: true,
        },
        {
          id: "sep_1",
          kind: "separator",
          visible: true,
        },
        {
          id: "layout_pit",
          kind: "layout",
          layoutId: "custom_pit_wall_layout",
          label: "Pit Wall",
          visible: true,
        },
      ],
    };
    const widget: any = {
      id: "menu",
      widgetType: "menu-bar",
      customSettings: settings,
    };
    const notifySpy = jasmine.createSpy("notify");

    fixture.componentRef.setInput("settings", settings);
    fixture.componentRef.setInput("widget", widget);
    fixture.componentRef.setInput("notify", notifySpy);
    fixture.detectChanges();

    const rows = fixture.nativeElement.querySelectorAll(".windows-menu-row");
    expect(rows.length).toBe(3);
    rows.forEach((row: HTMLElement) => {
      const handle = row.querySelector(".windows-menu-drag-handle");
      expect(handle).not.toBeNull();
      expect(handle?.textContent?.trim()).toBe("drag_indicator");
      expect(row.querySelector(".windows-menu-actions")).not.toBeNull();
    });

    // No-op drop does not notify
    component.dropItem({ previousIndex: 1, currentIndex: 1 } as any);
    expect(notifySpy).not.toHaveBeenCalled();

    // Drag the added layout from index 2 to index 0
    component.dropItem({ previousIndex: 2, currentIndex: 0 } as any);
    expect(settings["windowsMenuItems"].map((i: any) => i.id)).toEqual([
      "layout_pit",
      "builtin_heat",
      "sep_1",
    ]);
    expect(widget.customSettings["windowsMenuItems"][0].id).toBe("layout_pit");
    expect(notifySpy).toHaveBeenCalledTimes(1);

    // Drag separator from index 2 to index 1
    component.dropItem({ previousIndex: 2, currentIndex: 1 } as any);
    expect(settings["windowsMenuItems"].map((i: any) => i.id)).toEqual([
      "layout_pit",
      "sep_1",
      "builtin_heat",
    ]);
    expect(notifySpy).toHaveBeenCalledTimes(2);

    // Arrow buttons and editable names continue to work
    fixture.detectChanges();
    const firstInput = fixture.nativeElement.querySelector(
      ".windows-menu-label-input",
    ) as HTMLInputElement;
    expect(firstInput).not.toBeNull();
    firstInput.value = "Pit Wall Renamed";
    firstInput.dispatchEvent(new Event("input"));
    fixture.detectChanges();
    expect(settings["windowsMenuItems"][0].label).toBe("Pit Wall Renamed");

    component.moveItem(0, 1);
    expect(settings["windowsMenuItems"].map((i: any) => i.id)).toEqual([
      "sep_1",
      "layout_pit",
      "builtin_heat",
    ]);
  });

  it("should auto-scroll the scrollable ancestor up and down when dragging near or past the edges", () => {
    const scrollWrapper = document.createElement("div");
    scrollWrapper.style.overflowY = "auto";
    scrollWrapper.style.height = "200px";
    scrollWrapper.style.position = "relative";
    const spacer = document.createElement("div");
    spacer.style.height = "800px";
    scrollWrapper.appendChild(fixture.nativeElement);
    scrollWrapper.appendChild(spacer);
    document.body.appendChild(scrollWrapper);

    try {
      fixture.componentRef.setInput("settings", {});
      fixture.detectChanges();

      let nextId = 1;
      let pendingFrame: FrameRequestCallback | null = null;
      const rafSpy = spyOn(window, "requestAnimationFrame").and.callFake(
        (cb: FrameRequestCallback) => {
          pendingFrame = cb;
          return nextId++;
        },
      );
      const cafSpy = spyOn(window, "cancelAnimationFrame").and.callFake(() => {
        pendingFrame = null;
      });

      const rect = scrollWrapper.getBoundingClientRect();

      // Drag near the bottom edge -> scrolls down
      scrollWrapper.scrollTop = 100;
      component.onDragMoved({
        pointerPosition: { x: rect.left + 20, y: rect.bottom - 5 },
      } as any);
      expect(rafSpy).toHaveBeenCalled();
      expect(pendingFrame).not.toBeNull();
      pendingFrame!(0);
      expect(scrollWrapper.scrollTop).toBeGreaterThan(100);

      // Move back into the middle -> stops scrolling
      component.onDragMoved({
        pointerPosition: { x: rect.left + 20, y: rect.top + rect.height / 2 },
      } as any);
      expect(cafSpy).toHaveBeenCalled();
      expect(pendingFrame).toBeNull();

      // Drag past the top edge -> scrolls up until top = 0
      scrollWrapper.scrollTop = 15;
      component.onDragMoved({
        pointerPosition: { x: rect.left + 20, y: rect.top - 20 },
      } as any);
      expect(pendingFrame).not.toBeNull();
      pendingFrame!(0);
      expect(scrollWrapper.scrollTop).toBeLessThan(15);

      // Keep stepping until scrollTop hits 0 and loop stops itself
      while (pendingFrame) {
        const frame: FrameRequestCallback = pendingFrame;
        pendingFrame = null;
        frame(0);
      }
      expect(scrollWrapper.scrollTop).toBe(0);

      // dropItem stops any active auto-scroll loop
      scrollWrapper.scrollTop = 50;
      component.onDragMoved({
        pointerPosition: { x: rect.left + 20, y: rect.bottom + 10 },
      } as any);
      expect(pendingFrame).not.toBeNull();
      component.dropItem({ previousIndex: 0, currentIndex: 0 } as any);
      expect(pendingFrame).toBeNull();
    } finally {
      scrollWrapper.remove();
    }
  });

  it("excludes deleted builtin layouts from defaults and builtinWindowOptions by entity_id while keeping same-name custom layouts", () => {
    const existingWithoutHeatResults = mockCustomUiService
      .getCustomUIs()
      .filter((u: any) => u.entity_id !== "heat_results_ui_layout_rc2");
    existingWithoutHeatResults.push({
      entity_id: "user_heat_results_uuid",
      name: "Heat Results (RC2)",
      is_default: false,
    });
    mockCustomUiService.getCustomUIs.and.returnValue(
      existingWithoutHeatResults,
    );

    const settings: Record<string, any> = {};
    const widget: any = {
      id: "menu",
      widgetType: "menu-bar",
      customSettings: settings,
    };
    const notifySpy = jasmine.createSpy("notify");

    fixture.componentRef.setInput("settings", settings);
    fixture.componentRef.setInput("widget", widget);
    fixture.componentRef.setInput("notify", notifySpy);
    fixture.detectChanges();

    expect(
      component.builtinWindowOptions.some(
        (o) => o.value === "builtin:HEAT_RESULTS",
      ),
    ).toBeFalse();
    expect(
      component.availableLayouts.some(
        (u) => u.entity_id === "user_heat_results_uuid",
      ),
    ).toBeTrue();
    expect(
      component.items.some((i) => i.action === "HEAT_RESULTS"),
    ).toBeFalse();

    // Resetting to defaults preserves the filtered list without re-adding HEAT_RESULTS
    settings["windowsMenuItems"] = [];
    component.resetToDefaults();
    expect(
      settings["windowsMenuItems"].some(
        (i: any) => i.action === "HEAT_RESULTS",
      ),
    ).toBeFalse();
    expect(
      settings["windowsMenuItems"].some(
        (i: any) => i.action === "RACE_RESULTS",
      ),
    ).toBeTrue();
    expect(notifySpy).toHaveBeenCalled();
  });
});
