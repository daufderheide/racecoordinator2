import { NO_ERRORS_SCHEMA } from "@angular/core";
import {
  ComponentFixture,
  fakeAsync,
  TestBed,
  tick,
} from "@angular/core/testing";
import { FormsModule } from "@angular/forms";
import { By } from "@angular/platform-browser";
import { ActivatedRoute, Router } from "@angular/router";
import { of, Subject } from "rxjs";
import { DataService } from "@app/data.service";
import { TranslatePipe } from "@app/pipes/translate.pipe";
import { ICustomHeat } from "@app/proto/antigravity";
import { HelpLinkService } from "@app/services/help-link.service";
import { LoggerService } from "@app/services/logger.service";
import { TranslationService } from "@app/services/translation.service";
import { MOCK_TRACK_INSTANCES } from "@app/testing/data/tracks_data";
import { provideMockAuthService } from "@app/testing/mock-auth.service";
import {
  mockDataService,
  mockLoggerService,
  mockRouter,
  mockTranslationService,
  resetMocks,
} from "@app/testing/unit-test-mocks";

import { CustomRotationEditorComponent } from "./custom-rotation-editor.component";
import { buildSingleRotationExportJson } from "./rotation-export.utils";

describe("CustomRotationEditorComponent", () => {
  let component: CustomRotationEditorComponent;
  let fixture: ComponentFixture<CustomRotationEditorComponent>;
  let mockHelpLinkService: jasmine.SpyObj<HelpLinkService>;

  beforeEach(async () => {
    localStorage.removeItem("custom_rotation_editor_cards");
    mockHelpLinkService = jasmine.createSpyObj("HelpLinkService", ["openHelp"]);

    TestBed.configureTestingModule({
      imports: [FormsModule, CustomRotationEditorComponent, TranslatePipe],
      providers: [
        provideMockAuthService(),
        { provide: DataService, useValue: mockDataService },
        { provide: LoggerService, useValue: mockLoggerService },
        { provide: TranslationService, useValue: mockTranslationService },
        { provide: Router, useValue: mockRouter },
        { provide: HelpLinkService, useValue: mockHelpLinkService },
        {
          provide: ActivatedRoute,
          useValue: {
            queryParams: of({ id: "new", isNew: "true" }),
            snapshot: {
              paramMap: { get: () => null },
              queryParamMap: {
                get: (k: string) =>
                  k === "id" ? "new" : k === "isNew" ? "true" : null,
              },
            },
          },
        },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(CustomRotationEditorComponent);
    component = fixture.componentInstance;

    // Set up default behavior for getTracks and custom rotations CRUD
    mockDataService.getTracks.and.returnValue(of(MOCK_TRACK_INSTANCES));
    mockDataService.getCustomRotations.and.returnValue(of([]));
    mockDataService.createCustomRotation.and.callFake((payload: any) =>
      of({
        entity_id: "created-set-1",
        name: payload.name,
        num_lanes: payload.num_lanes,
        custom_rotations: [],
      }),
    );
    mockDataService.updateCustomRotation.and.callFake(
      (id: string, payload: any) =>
        of({
          entity_id: id,
          name: payload.name,
          num_lanes: payload.num_lanes,
          custom_rotations: [],
        }),
    );
    mockDataService.deleteCustomRotation.and.returnValue(of({}));
  });

  afterEach(() => {
    localStorage.removeItem("custom_rotation_editor_cards");
    resetMocks();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("should use AM_ROTATION_EDITOR titleKey and bind itemName to internalAssetName", () => {
    fixture.detectChanges();

    const titleEl = fixture.debugElement.query(By.css("app-editor-title"));
    expect(titleEl).toBeTruthy();
    expect(titleEl.componentInstance.titleKey()).toBe("AM_ROTATION_EDITOR");
    expect(titleEl.componentInstance.itemName()).toBe(
      "New Custom Rotation Set",
    );
    expect(titleEl.componentInstance.showZoom()).toBeFalse();

    const headerEl = titleEl.nativeElement.querySelector(".header");
    expect(headerEl.classList.contains("has-zoom")).toBeFalse();

    component.internalAssetName = "Sprint Cup";
    fixture.detectChanges();
    expect(titleEl.componentInstance.itemName()).toBe("Sprint Cup");
  });

  it("should initialize with no rotations if none provided", () => {
    fixture.detectChanges();
    expect(component.internalRotations.length).toBe(0);
  });

  it("should display empty state with translation key when no rotations exist", () => {
    fixture.detectChanges();
    expect(component.internalRotations.length).toBe(0);

    const compiled = fixture.nativeElement as HTMLElement;
    const emptyStateText = compiled.querySelector(".empty-state-text");
    expect(emptyStateText).toBeTruthy();
    expect(emptyStateText?.textContent).toContain("AM_HELP_EMPTY_ROTATIONS");

    const learnMoreLink = compiled.querySelector(
      "#custom-rotation-learn-more-link",
    );
    expect(learnMoreLink).toBeTruthy();
    expect(learnMoreLink?.textContent).toContain(
      "AM_LEARN_MORE_CUSTOM_ROTATIONS",
    );
  });

  it("should render updated empty state message when AM_HELP_EMPTY_ROTATIONS is translated", () => {
    mockTranslationService.translate.and.callFake((key: string) => {
      if (key === "AM_HELP_EMPTY_ROTATIONS") {
        return "Import rotation files or create one or more custom rotations for your new set.";
      }
      return key;
    });
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const emptyStateText = compiled.querySelector(".empty-state-text");
    expect(emptyStateText?.textContent).toContain(
      "Import rotation files or create one or more custom rotations for your new set.",
    );
  });

  it("should call helpLinkService.openHelp with custom-rotations when openLearnMore is called", () => {
    component.openLearnMore();
    expect(mockHelpLinkService.openHelp).toHaveBeenCalledWith(
      "custom-rotations",
    );
  });

  it("should prevent default and stop propagation when openLearnMore is called with event", () => {
    const mockEvent = jasmine.createSpyObj("Event", [
      "preventDefault",
      "stopPropagation",
    ]);
    component.openLearnMore(mockEvent);
    expect(mockEvent.preventDefault).toHaveBeenCalled();
    expect(mockEvent.stopPropagation).toHaveBeenCalled();
    expect(mockHelpLinkService.openHelp).toHaveBeenCalledWith(
      "custom-rotations",
    );
  });

  it("should trigger openLearnMore when clicking the empty state learn more link", () => {
    spyOn(component, "openLearnMore");
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const learnMoreLink = compiled.querySelector(
      "#custom-rotation-learn-more-link",
    ) as HTMLAnchorElement;
    expect(learnMoreLink).toBeTruthy();
    learnMoreLink.click();

    expect(component.openLearnMore).toHaveBeenCalled();
  });

  it("should not call openLearnMore when help event is emitted from app-editor-title (lightbulb starts guided tour only)", () => {
    spyOn(component, "openLearnMore");
    fixture.detectChanges();

    const titleEl = fixture.debugElement.query(By.css("app-editor-title"));
    expect(titleEl).toBeTruthy();
    titleEl.triggerEventHandler("help", null);

    expect(component.openLearnMore).not.toHaveBeenCalled();
  });

  it("should load tracks and select the first one by default", fakeAsync(() => {
    fixture.detectChanges();
    tick();
    expect(mockDataService.getTracks).toHaveBeenCalled();
    expect(component.tracks.length).toBe(MOCK_TRACK_INSTANCES.length);
    expect(component.selectedTrackId).toBe(MOCK_TRACK_INSTANCES[0].entity_id);
  }));

  it("should pre-select track from trackId query param when starting a new rotation set", fakeAsync(() => {
    const activatedRoute = TestBed.inject(ActivatedRoute) as any;
    activatedRoute.snapshot.queryParamMap = {
      get: (k: string) =>
        k === "id"
          ? "new"
          : k === "isNew"
            ? "true"
            : k === "trackId"
              ? "t2"
              : null,
    };
    fixture.detectChanges();
    tick();

    expect(component.selectedTrackId).toBe("t2");
    expect(component.internalNumLanes).toBe(4);
  }));

  it("should update internalNumLanes when track changes", fakeAsync(() => {
    fixture.detectChanges();
    tick();

    // Add a rotation so it exists
    component.addRotation();

    // Change track to t2 (which has 4 lanes, t1 has 2)
    component.selectedTrackId = "t2";
    component.onTrackChange();

    expect(component.internalNumLanes).toBe(4);
    expect(component.internalRotations[0].heats![0].driverIndices?.length).toBe(
      4,
    );
  }));

  it("should open track pulldown and select a different track from the UI", fakeAsync(() => {
    fixture.detectChanges();
    tick();

    expect(component.selectedTrackId).toBe("t1");
    expect(component.internalNumLanes).toBe(2);

    const trackSelectEl: HTMLElement = fixture.nativeElement.querySelector(
      "#custom-rotation-track-select",
    );
    expect(trackSelectEl).toBeTruthy();
    expect(trackSelectEl.getAttribute("aria-label")).toBe("RM_COL_TRACK");
    expect(
      fixture.nativeElement.querySelector(
        "[data-testid='rotation-track-field'] label",
      ),
    ).toBeNull();

    const trigger: HTMLElement | null = trackSelectEl.querySelector(
      ".custom-select-trigger",
    );
    expect(trigger).toBeTruthy();
    trigger!.click();
    fixture.detectChanges();
    tick();

    expect(trackSelectEl.classList.contains("open")).toBeTrue();
    const dropdown = trackSelectEl.querySelector(".custom-select-dropdown");
    expect(dropdown).toBeTruthy();

    const optionT2: HTMLElement | null = trackSelectEl.querySelector(
      ".custom-select-option[data-value='t2']",
    );
    expect(optionT2).toBeTruthy();
    optionT2!.click();
    fixture.detectChanges();
    tick();

    expect(trackSelectEl.classList.contains("open")).toBeFalse();
    expect(component.selectedTrackId).toBe("t2");
    expect(component.internalNumLanes).toBe(4);
  }));

  it("should add and remove rotations", () => {
    fixture.detectChanges();
    expect(component.internalRotations.length).toBe(0);

    component.addRotation();
    expect(component.internalRotations.length).toBe(1);
    expect(component.internalRotations[0].description).toBe("");

    component.removeRotation(0);
    expect(component.internalRotations.length).toBe(0);
  });

  it("should add and remove heats", () => {
    fixture.detectChanges();
    component.addRotation();
    const rotation = component.internalRotations[0];
    expect(rotation.heats?.length).toBe(1);

    component.addHeat(rotation);
    expect(rotation.heats?.length).toBe(2);

    component.removeHeat(rotation, 0);
    expect(rotation.heats?.length).toBe(1);
  });

  it("should call createCustomRotation and emit saved output on save", fakeAsync(() => {
    fixture.detectChanges();
    component.internalAssetName = "Test Rotation";
    component.addRotation(); // Ensure at least 1 rotation exists
    component.internalAssetId = undefined;
    component.allSets = [];
    mockDataService.createCustomRotation.calls.reset();

    const savedSpy = spyOn(component.saved, "emit");
    component.save();

    expect(mockDataService.createCustomRotation).toHaveBeenCalled();
    const payload =
      mockDataService.createCustomRotation.calls.mostRecent().args[0];
    expect(payload.name).toBe("Test Rotation");
    expect(payload.num_lanes).toBe(component.internalNumLanes);
    tick();
    expect(savedSpy).toHaveBeenCalled();
    expect(component.isSaving).toBeFalse();
  }));

  describe("View/Edit Mode, Add New Set, and Delete Set", () => {
    it("should show app-editor-empty when no sets exist and not creating new", fakeAsync(() => {
      const activatedRoute = TestBed.inject(ActivatedRoute);
      spyOn(activatedRoute.snapshot.queryParamMap, "get").and.returnValue(null);
      mockDataService.getCustomRotations.and.returnValue(of([]));

      component.ngOnInit();
      tick();
      fixture.detectChanges();

      expect(component.isEmpty).toBeTrue();
      expect(
        fixture.nativeElement.querySelector("app-editor-empty"),
      ).toBeTruthy();
    }));

    it("should open existing set in View mode by default and toggle Edit mode", fakeAsync(() => {
      const activatedRoute = TestBed.inject(ActivatedRoute);
      spyOn(activatedRoute.snapshot.queryParamMap, "get").and.callFake(
        (k: string) => (k === "id" ? "set-1" : null),
      );
      mockDataService.getCustomRotations.and.returnValue(
        of([
          {
            entity_id: "set-1",
            name: "Club 4-Lane",
            num_lanes: 4,
            custom_rotations: [
              { numDrivers: 4, heats: [{ driverIndices: [1, 2, 3, 4] }] },
            ],
          },
        ]),
      );

      component.ngOnInit();
      tick();
      fixture.detectChanges();

      expect(component.isEditMode).toBeFalse();
      component.onToggleEditMode();
      expect(component.isEditMode).toBeTrue();
      component.onToggleEditMode();
      expect(component.isEditMode).toBeFalse();
    }));

    it("should open in Edit mode when edit=true query param is present", fakeAsync(() => {
      const activatedRoute = TestBed.inject(ActivatedRoute);
      spyOn(activatedRoute.snapshot.queryParamMap, "get").and.callFake(
        (k: string) => (k === "id" ? "set-1" : k === "edit" ? "true" : null),
      );
      mockDataService.getCustomRotations.and.returnValue(
        of([
          {
            entity_id: "set-1",
            name: "Club 4-Lane",
            num_lanes: 4,
            custom_rotations: [
              { numDrivers: 4, heats: [{ driverIndices: [1, 2, 3, 4] }] },
            ],
          },
        ]),
      );

      component.ngOnInit();
      tick();
      expect(component.isEditMode).toBeTrue();
    }));

    it("should create a new rotation set on onAddNewSet", fakeAsync(() => {
      fixture.detectChanges();
      component.internalAssetId = "existing-1";
      component.internalAssetName = "Existing";
      component.allSets = [
        {
          entity_id: "existing-1",
          name: "Existing",
          num_lanes: 4,
          custom_rotations: [],
        },
      ];
      component.undoManager.resetTracking({
        assetName: component.internalAssetName,
        selectedTrackId: component.selectedTrackId,
        numLanes: component.internalNumLanes,
        rotations: component.internalRotations,
      });

      component.onAddNewSet();
      tick();

      expect(component.internalAssetId).toBeUndefined();
      expect(component.isNew).toBeTrue();
      expect(component.isEditMode).toBeTrue();
      expect(component.internalRotations.length).toBe(0);
      expect(component.hasChanges()).toBeTrue();
      expect(component.isNavigationApproved).toBeFalse();
    }));

    it("should prompt discard confirmation when leaving edit mode on an empty new rotation set", fakeAsync(() => {
      mockDataService.getCustomRotations.and.returnValue(
        of([
          {
            entity_id: "set-1",
            name: "Club 4-Lane",
            num_lanes: 4,
            custom_rotations: [
              { numDrivers: 4, heats: [{ driverIndices: [1, 2, 3, 4] }] },
            ],
          },
        ]),
      );

      component.ngOnInit();
      tick();
      fixture.detectChanges();

      component.onAddNewSet();
      tick();
      expect(component.isEditMode).toBeTrue();
      expect(component.isNew).toBeTrue();
      expect(component.internalRotations.length).toBe(0);

      // Rename without adding rotations, then click Done/Checkmark
      component.internalAssetName = "My Empty Rotation";
      component.onToggleEditMode();
      tick();

      expect(component.showDiscardConfirm).toBeTrue();
      expect(component.discardMessage).toContain(
        "DISCARD_REASON_ROTATION_EMPTY",
      );
      expect(component.isEditMode).toBeTrue();

      // Canceling keeps user in edit mode to add rotations
      component.onCancelDiscard();
      tick();
      expect(component.showDiscardConfirm).toBeFalse();
      expect(component.isEditMode).toBeTrue();
      expect(component.internalAssetName).toBe("My Empty Rotation");

      // Confirming discard reverts to saved set and exits edit mode without leaving dirty state for DirtyCheckGuard
      component.onToggleEditMode();
      tick();
      expect(component.showDiscardConfirm).toBeTrue();
      let dirtyDuringNavigate: boolean | undefined;
      mockRouter.navigate.and.callFake(() => {
        dirtyDuringNavigate = component.hasChanges();
        return Promise.resolve(true);
      });
      component.onConfirmDiscard();
      tick();

      expect(dirtyDuringNavigate).toBeFalse();
      expect(component.hasChanges()).toBeFalse();
      expect(component.showDiscardConfirm).toBeFalse();
      expect(component.isEditMode).toBeFalse();
      expect(component.isNew).toBeFalse();
      expect(component.internalAssetId).toBe("set-1");
      expect(component.internalAssetName).toBe("Club 4-Lane");
      expect(component.isNavigationApproved).toBeFalse();
    }));

    it("should prompt discard confirmation when leaving edit mode with no edits on an empty new rotation set", fakeAsync(() => {
      mockDataService.getCustomRotations.and.returnValue(of([]));

      component.ngOnInit();
      tick();
      component.onAddNewSet();
      tick();

      expect(component.showDiscardConfirm).toBeFalse();
      expect(component.isEditMode).toBeTrue();
      expect(component.isNew).toBeTrue();
      expect(component.hasChanges()).toBeTrue();

      component.onToggleEditMode();
      tick();

      expect(component.showDiscardConfirm).toBeTrue();
      expect(component.discardMessage).toContain(
        "DISCARD_REASON_ROTATION_EMPTY",
      );

      component.onConfirmDiscard();
      tick();
      expect(component.isEditMode).toBeFalse();
      expect(component.isNew).toBeFalse();
      expect(component.isEmpty).toBeTrue();
    }));

    it("should prompt discard confirmation and revert when leaving edit mode with duplicate rotation set name", fakeAsync(() => {
      mockDataService.getCustomRotations.and.returnValue(
        of([
          {
            entity_id: "set-1",
            name: "Club 4-Lane",
            num_lanes: 4,
            custom_rotations: [
              { numDrivers: 4, heats: [{ driverIndices: [1, 2, 3, 4] }] },
            ],
          },
          {
            entity_id: "set-2",
            name: "Speedway 4-Lane",
            num_lanes: 4,
            custom_rotations: [
              { numDrivers: 4, heats: [{ driverIndices: [1, 2, 3, 4] }] },
            ],
          },
        ]),
      );

      component.ngOnInit();
      tick();
      component.onToggleEditMode();
      expect(component.isEditMode).toBeTrue();

      component.internalAssetName = "Speedway 4-Lane";
      component.onToggleEditMode();
      tick();

      expect(component.showDiscardConfirm).toBeTrue();
      expect(component.discardMessage).toContain(
        "DISCARD_REASON_ROTATION_NAME_DUPLICATE",
      );
      expect(component.isEditMode).toBeTrue();

      component.onConfirmDiscard();
      tick();
      expect(component.isEditMode).toBeFalse();
      expect(component.internalAssetName).toBe("Club 4-Lane");
      expect(component.isNavigationApproved).toBeFalse();
    }));

    it("should delete current set via onDeleteSet and onConfirmDelete", fakeAsync(() => {
      fixture.detectChanges();
      component.allSets = [
        {
          entity_id: "set-1",
          name: "Set 1",
          num_lanes: 4,
          custom_rotations: [
            { numDrivers: 4, heats: [{ driverIndices: [1, 2, 3, 4] }] },
          ],
        },
        {
          entity_id: "set-2",
          name: "Set 2",
          num_lanes: 4,
          custom_rotations: [
            { numDrivers: 4, heats: [{ driverIndices: [1, 2, 3, 4] }] },
          ],
        },
      ];
      component.internalAssetId = "set-1";
      component.onDeleteSet();
      expect(component.showDeleteConfirm).toBeTrue();

      component.onConfirmDelete();
      tick();

      expect(mockDataService.deleteCustomRotation).toHaveBeenCalledWith(
        "set-1",
      );
      expect(component.allSets.length).toBe(1);
      expect(component.internalAssetId).toBe("set-2");
    }));

    it("should synchronously reset dirty state before router.navigate when deleting a set with async tracks and clear edit query param", fakeAsync(() => {
      fixture.detectChanges();
      tick();

      component.allSets = [
        {
          entity_id: "set-1",
          name: "Set 1",
          num_lanes: 4,
          custom_rotations: [
            { numDrivers: 4, heats: [{ driverIndices: [1, 2, 3, 4] }] },
          ],
        },
        {
          entity_id: "set-2",
          name: "Set 2",
          num_lanes: 4,
          custom_rotations: [
            { numDrivers: 4, heats: [{ driverIndices: [1, 2, 3, 4] }] },
          ],
        },
      ];
      component.internalAssetId = "set-1";
      component.internalAssetName = "Set 1";
      component.internalRotations = [
        { numDrivers: 4, heats: [{ driverIndices: [1, 2, 3, 4] }] },
      ];
      component.isEditMode = true;
      component.undoManager.initialize({
        assetName: "Set 1",
        selectedTrackId: component.selectedTrackId,
        numLanes: 4,
        rotations: component.internalRotations,
      });

      const activatedRoute = TestBed.inject(ActivatedRoute);
      spyOn(activatedRoute.snapshot.queryParamMap, "get").and.callFake(
        (key: string) => {
          if (key === "id") return "set-1";
          if (key === "edit") return "true";
          if (key === "from") return "race-editor";
          if (key === "returnUrl") return "/race-editor?id=r1";
          return null;
        },
      );

      // Simulate an in-flight / async getTracks() call that has NOT emitted yet when router.navigate fires.
      const tracksSubject = new Subject<any[]>();
      mockDataService.getTracks.and.returnValue(tracksSubject.asObservable());

      let dirtyDuringNavigate: boolean | undefined;
      mockRouter.navigate.and.callFake(() => {
        dirtyDuringNavigate = component.hasChanges();
        return Promise.resolve(true);
      });

      component.onDeleteSet();
      component.onConfirmDelete();
      tick();

      expect(mockRouter.navigate).toHaveBeenCalledWith(
        ["/custom-rotation-editor"],
        {
          queryParams: {
            id: "set-2",
            from: "race-editor",
            returnUrl: "/race-editor?id=r1",
          },
        },
      );
      expect(dirtyDuringNavigate).toBeFalse();
      expect(component.hasChanges()).toBeFalse();
      expect(component.isEditMode).toBeFalse();

      tracksSubject.next(MOCK_TRACK_INSTANCES);
      tracksSubject.complete();
      tick();
    }));
  });

  describe("Routing and Navigation", () => {
    it("should load rotation set data when id query param is provided", fakeAsync(() => {
      const mockSet = {
        entity_id: "route-id-123",
        name: "Route Loaded Set",
        num_lanes: 4,
        custom_rotations: [
          {
            numDrivers: 4,
            heats: [{ driverIndices: [1, 2, 3, 4] }],
          },
        ],
      };

      const activatedRoute = TestBed.inject(ActivatedRoute);
      spyOn(activatedRoute.snapshot.queryParamMap, "get").and.callFake(
        (key: string) => {
          if (key === "id") return "route-id-123";
          return null;
        },
      );

      mockDataService.getCustomRotations.and.returnValue(of([mockSet]));

      component.ngOnInit();
      tick();

      expect(component.internalAssetId).toBe("route-id-123");
      expect(component.internalAssetName).toBe("Route Loaded Set");
      expect(component.internalNumLanes).toBe(4);
      expect(component.internalRotations.length).toBe(1);
      expect(component.internalRotations[0].numDrivers).toBe(4);
      expect(component.activeRotationIdx).toBe(0);
      expect(component.internalRotations[0].isExpanded).toBeTrue();
    }));

    it("should open only the first rotation expander when opening a set with multiple rotations", fakeAsync(() => {
      const mockSet = {
        entity_id: "multi-rot-id",
        name: "Multi Rotation Set",
        num_lanes: 4,
        custom_rotations: [
          { numDrivers: 4, heats: [{ driverIndices: [1, 2, 3, 4] }] },
          { numDrivers: 6, heats: [{ driverIndices: [1, 2, 3, 4] }] },
        ],
      };

      const activatedRoute = TestBed.inject(ActivatedRoute);
      spyOn(activatedRoute.snapshot.queryParamMap, "get").and.callFake(
        (key: string) => (key === "id" ? "multi-rot-id" : null),
      );
      mockDataService.getCustomRotations.and.returnValue(of([mockSet]));

      component.ngOnInit();
      tick();
      fixture.detectChanges();

      expect(component.internalRotations.length).toBe(2);
      expect(component.activeRotationIdx).toBe(0);
      expect(component.activeRotation).toBe(component.internalRotations[0]);
      expect(component.internalRotations.map((r) => r.isExpanded)).toEqual([
        true,
        false,
      ]);
      expect(component.heatDropListIds).toEqual([
        "rot-0-heat-0-lane-0",
        "rot-0-heat-0-lane-1",
        "rot-0-heat-0-lane-2",
        "rot-0-heat-0-lane-3",
      ]);
      expect(
        fixture.nativeElement.querySelectorAll(".rotation-card").length,
      ).toBe(2);
      expect(fixture.nativeElement.querySelectorAll(".heat-card").length).toBe(
        1,
      );
    }));

    it("should open only the first rotation when initialized from input rotations", fakeAsync(() => {
      fixture.componentRef.setInput("rotations", [
        { numDrivers: 4, heats: [{ driverIndices: [1, 2, 3, 4] }] },
        { numDrivers: 5, heats: [{ driverIndices: [1, 2, 3, 4] }] },
      ]);
      fixture.detectChanges();
      tick();

      expect(component.internalRotations.length).toBe(2);
      expect(component.activeRotationIdx).toBe(0);
      expect(component.internalRotations.map((r) => r.isExpanded)).toEqual([
        true,
        false,
      ]);
    }));
  });

  describe("Validation", () => {
    beforeEach(() => {
      fixture.detectChanges();
      component.addRotation();
    });

    it("should identify heat with duplicate drivers as error", () => {
      fixture.detectChanges();
      const rotation = component.internalRotations[0];
      rotation.heats = [
        { driverIndices: [1, 2, 1, 3] }, // Driver 1 is in lane 1 and 3
      ];

      expect(component.heatHasError(rotation, 0)).toBeTrue();
      expect(component.hasValidationErrors()).toBeTrue();
    });

    it("should identify heat with unique drivers as valid", () => {
      fixture.detectChanges();
      const rotation = component.internalRotations[0];
      rotation.heats = [{ driverIndices: [1, 2, 3, 4] }];

      expect(component.heatHasError(rotation, 0)).toBeFalse();
      expect(component.hasValidationErrors()).toBeFalse();
    });

    it("should ignore 0 (sit-out) for duplicate checks", () => {
      fixture.detectChanges();
      const rotation = component.internalRotations[0];
      rotation.heats = [
        { driverIndices: [0, 0, 1, 2] }, // Multiple sit-outs are fine
      ];

      expect(component.heatHasError(rotation, 0)).toBeFalse();
      expect(component.hasValidationErrors()).toBeFalse();
    });

    it("should prevent save if validation errors exist", fakeAsync(() => {
      fixture.detectChanges();
      component.internalAssetName = "Test Rotation";
      const rotation = component.internalRotations[0];
      rotation.heats = [
        { driverIndices: [1, 1, 2, 3] }, // Error
      ];
      mockDataService.createCustomRotation.calls.reset(); // Reset calls from autoSave in addRotation

      component.save();
      expect(mockDataService.createCustomRotation).not.toHaveBeenCalled();
    }));

    it("should identify driver assigned to multiple groups as a group conflict", () => {
      fixture.detectChanges();
      const rotation = component.internalRotations[0];
      rotation.heats = [
        { driverIndices: [1, 2, 3, 4], group: 0 },
        { driverIndices: [1, 5, 6, 7], group: 1 }, // Driver 1 is in group 0 and group 1
      ];

      expect(component.getDriverGroupConflicts(rotation).has(1)).toBeTrue();
      expect(component.driverHasGroupConflict(rotation, 1)).toBeTrue();
      expect(component.heatHasGroupConflict(rotation, 0)).toBeTrue();
      expect(component.heatHasGroupConflict(rotation, 1)).toBeTrue();
      expect(component.hasValidationErrors()).toBeTrue();
    });

    it("should identify driver in only one group as valid", () => {
      fixture.detectChanges();
      const rotation = component.internalRotations[0];
      rotation.heats = [
        { driverIndices: [1, 2, 3, 4], group: 0 },
        { driverIndices: [1, 2, 3, 4], group: 0 }, // Driver 1 is in group 0 only
      ];

      expect(component.getDriverGroupConflicts(rotation).has(1)).toBeFalse();
      expect(component.driverHasGroupConflict(rotation, 1)).toBeFalse();
      expect(component.heatHasGroupConflict(rotation, 0)).toBeFalse();
      expect(component.hasValidationErrors()).toBeFalse();
    });

    it("should identify error in any rotation if multiple exist", () => {
      fixture.detectChanges();
      component.addRotation(); // Now has 2 rotations

      // Valid rotation 1
      component.internalRotations[0].heats = [{ driverIndices: [1, 2, 3, 4] }];
      // Invalid rotation 2
      component.internalRotations[1].heats = [{ driverIndices: [1, 1, 2, 3] }];

      expect(component.hasValidationErrors()).toBeTrue();
    });

    it("marks an error when two rotations share the same driver count and prevents save until fixed", () => {
      fixture.detectChanges();
      component.internalAssetName = "Duplicate Driver Count";
      component.addRotation();

      component.internalRotations[0].numDrivers = 4;
      component.internalRotations[0].heats = [{ driverIndices: [1, 2, 3, 4] }];
      component.internalRotations[1].numDrivers = 4;
      component.internalRotations[1].heats = [{ driverIndices: [2, 3, 4, 1] }];
      component.internalRotations[1].isExpanded = true;
      (component as any).syncNavCardStates();
      fixture.detectChanges();

      expect(component.isRotationDriverCountDuplicate(0)).toBeTrue();
      expect(component.isRotationDriverCountDuplicate(1)).toBeTrue();
      expect(
        component.rotationHasError(component.internalRotations[0], 0),
      ).toBeTrue();
      expect(component.hasValidationErrors()).toBeTrue();
      expect(component.isConfigValid()).toBeFalse();

      expect(
        fixture.nativeElement.querySelectorAll(
          "[data-testid='rotation-error-badge']",
        ).length,
      ).toBe(2);
      expect(
        fixture.nativeElement.querySelector(
          "[data-testid='duplicate-drivers-error-0']",
        ),
      ).toBeTruthy();
      expect(
        fixture.nativeElement.querySelector(
          "[data-testid='duplicate-drivers-error-1']",
        ),
      ).toBeTruthy();
      expect(
        fixture.nativeElement
          .querySelector("#rotation-drivers-input-0")
          ?.classList.contains("invalid"),
      ).toBeTrue();

      mockDataService.createCustomRotation.calls.reset();
      component.save();
      expect(mockDataService.createCustomRotation).not.toHaveBeenCalled();

      // Resolving the duplicate clears the error
      component.internalRotations[1].numDrivers = 5;
      component.onNumDriversInputChange();
      fixture.detectChanges();

      expect(component.isRotationDriverCountDuplicate(0)).toBeFalse();
      expect(component.isRotationDriverCountDuplicate(1)).toBeFalse();
      expect(component.hasValidationErrors()).toBeFalse();
      expect(component.isConfigValid()).toBeTrue();
      expect(
        fixture.nativeElement.querySelector(
          "[data-testid='duplicate-drivers-error-0']",
        ),
      ).toBeNull();
    });
  });

  describe("Lane Equality Diagnostics", () => {
    beforeEach(() => {
      fixture.detectChanges();
      component.addRotation();
    });

    it("should identify a perfectly equal rotation as equal", () => {
      fixture.detectChanges();
      const rotation = component.internalRotations[0];
      rotation.numDrivers = 2;
      component.internalNumLanes = 2;
      rotation.heats = [{ driverIndices: [1, 2] }, { driverIndices: [2, 1] }];

      expect(component.isRotationEqual(rotation)).toBeTrue();
    });

    it("should identify inequality when a driver is missing a lane", () => {
      fixture.detectChanges();
      const rotation = component.internalRotations[0];
      rotation.numDrivers = 2;
      component.internalNumLanes = 2;
      rotation.heats = [
        { driverIndices: [1, 2] },
        { driverIndices: [1, 2] }, // Driver 1 is in lane 1 twice, Driver 2 is in lane 2 twice
      ];

      expect(component.isRotationEqual(rotation)).toBeFalse();
    });

    it("should handle empty rotations", () => {
      fixture.detectChanges();
      const rotation = component.internalRotations[0];
      rotation.heats = [];

      expect(component.isRotationEqual(rotation)).toBeFalse();
    });

    it("should allow individual sit-out (empty) lanes without reporting invalid driver", () => {
      fixture.detectChanges();
      const rotation = component.internalRotations[0];
      rotation.numDrivers = 2;
      component.internalNumLanes = 3;
      rotation.heats = [
        { driverIndices: [1, 2, 0] }, // Lane 3 is an empty lane (0)
        { driverIndices: [2, 1, 0] }, // Lane 3 is an empty lane (0)
      ];

      expect(component.isRotationEqual(rotation)).toBeTrue();
    });

    it("should mark completely empty heats as unequal", () => {
      fixture.detectChanges();
      const rotation = component.internalRotations[0];
      rotation.numDrivers = 2;
      component.internalNumLanes = 2;
      rotation.heats = [
        { driverIndices: [0, 0] }, // Heat 1 is completely empty
        { driverIndices: [1, 2] },
      ];

      expect(component.isRotationEqual(rotation)).toBeFalse();
    });

    it("should mark invalid driver indices as unequal", () => {
      fixture.detectChanges();
      const rotation = component.internalRotations[0];
      rotation.numDrivers = 2;
      component.internalNumLanes = 2;
      rotation.heats = [
        { driverIndices: [1, 3] }, // Driver 3 is invalid (max is 2)
      ];

      expect(component.isRotationEqual(rotation)).toBeFalse();
    });

    it("should dynamically re-evaluate lane equality when heats are mutated via signature caching", () => {
      fixture.detectChanges();
      const rotation = component.internalRotations[0];
      rotation.numDrivers = 2;
      component.internalNumLanes = 2;
      rotation.heats = [{ driverIndices: [1, 2] }, { driverIndices: [2, 1] }];

      // Initial check (cache it as equal)
      expect(component.isRotationEqual(rotation)).toBeTrue();

      // Mutate the heats directly in-place (causing inequality)
      rotation.heats = [{ driverIndices: [1, 2] }, { driverIndices: [1, 2] }];

      // It should detect the change via signature-based cache miss and return false
      expect(component.isRotationEqual(rotation)).toBeFalse();
    });

    it("should recalculate cache when track lane count changes", () => {
      fixture.detectChanges();
      const rotation = component.internalRotations[0];
      rotation.numDrivers = 2;
      component.internalNumLanes = 2;
      rotation.heats = [{ driverIndices: [1, 2] }, { driverIndices: [2, 1] }];

      // Initial equal check
      expect(component.isRotationEqual(rotation)).toBeTrue();

      // A re-check writes rotation.isEqual; clear it to see whether one runs
      rotation.isEqual = undefined;
      component.isRotationEqual(rotation);
      expect(rotation.isEqual).toBeUndefined(); // cache hit, no re-check

      // Mutate track lanes
      component.internalNumLanes = 3;

      // Cache signature includes internalNumLanes, so it should re-evaluate
      component.isRotationEqual(rotation);
      expect(rotation.isEqual).toBeDefined();
    });

    it("should call validateAllRotationsLaneEquality on track selection / loading tracks", fakeAsync(() => {
      spyOn(component, "validateAllRotationsLaneEquality").and.callThrough();
      component.ngOnInit();
      tick();
      fixture.detectChanges();
      expect(component.validateAllRotationsLaneEquality).toHaveBeenCalled();
    }));

    it("should call validateAllRotationsLaneEquality on autoSave / undo-redo events", () => {
      fixture.detectChanges();
      spyOn(component, "validateAllRotationsLaneEquality").and.callThrough();
      component.autoSave("push");
      expect(component.validateAllRotationsLaneEquality).toHaveBeenCalled();
    });

    it("should call validateAllRotationsLaneEquality when saving the asset configuration", fakeAsync(() => {
      fixture.detectChanges();
      component.internalAssetName = "Test Rotation Asset";
      spyOn(component, "validateAllRotationsLaneEquality").and.callThrough();
      component.save();
      tick();
      expect(component.validateAllRotationsLaneEquality).toHaveBeenCalled();
    }));
  });

  describe("Import Rotation", () => {
    const validJson = JSON.stringify({
      Version: "1.0",
      NumDrivers: 5,
      NumLanes: 4,
      Heats: [
        { Drivers: [1, 2, 3, 4] },
        { Drivers: [2, 3, 4, 5] },
        { Drivers: [3, 4, 5, 1] },
        { Drivers: [4, 5, 1, 2] },
        { Drivers: [5, 1, 2, 3] },
      ],
    });

    const lenientJson = `{
      Version: "1.0",
      NumDrivers: 6,
      'NumLanes': 4,
      Heats: [
        { 'Drivers': [1, 2, 3, 4] }
      ]
    }`;

    const createMockFile = (content: string, name: string) => {
      const file = new File([content], name, { type: "application/json" });
      return file;
    };

    const createImportEvent = (files: File[]) => {
      return {
        target: {
          files: files,
          value: "",
        },
      } as any as Event;
    };

    it("should successfully import a valid JSON rotation", async () => {
      fixture.detectChanges();
      component.internalNumLanes = 4;
      component.internalRotations = [];

      const file = createMockFile(validJson, "rotation5.json");
      const event = createImportEvent([file]);

      await component.onImportFiles(event);

      expect(component.internalRotations.length).toBe(1);
      expect(component.internalRotations[0].numDrivers).toBe(5);
      expect(component.internalRotations[0].description).toBe("rotation5");
      expect(component.internalRotations[0].heats?.length).toBe(5);
      expect(component.importSummary?.[0].success).toBeTrue();
      expect(component.importSummary?.[0].key).toBe("AM_IMPORT_SUCCESS");
    });

    it("should handle lenient JSON with single quotes and unquoted keys", async () => {
      fixture.detectChanges();
      component.internalNumLanes = 4;
      component.internalRotations = [];

      const file = createMockFile(lenientJson, "lenient.json");
      const event = createImportEvent([file]);

      await component.onImportFiles(event);

      expect(component.internalRotations.length).toBe(1);
      expect(component.internalRotations[0].numDrivers).toBe(6);
      expect(component.importSummary?.[0].success).toBeTrue();
    });

    it("should assume RC1 import and convert 0-indexed drivers/groups if there is no version field", async () => {
      fixture.detectChanges();
      component.internalNumLanes = 4;
      const rc1Json = JSON.stringify({
        NumDrivers: 4,
        NumLanes: 4,
        Heats: [{ Drivers: [3, 0, 1, 2], Group: 1 }], // 0-based drivers and groups
      });

      const file = createMockFile(rc1Json, "rc1.json");
      const event = createImportEvent([file]);

      // Remove default rotation to avoid duplicate error
      component.internalRotations = [];

      await component.onImportFiles(event);

      expect(component.internalRotations[0].heats?.[0].driverIndices).toEqual([
        4, 1, 2, 3,
      ]);
      expect(component.internalRotations[0].heats?.[0].group).toBe(1);
      expect(component.internalRotations[0].description).toBe("rc1");
    });

    it("should treat -1 and negative driver indices as empty lanes (0) when importing RC1 rotation without version", async () => {
      fixture.detectChanges();
      component.internalNumLanes = 4;
      const rc1Json = JSON.stringify({
        NumDrivers: 4,
        NumLanes: 4,
        Heats: [{ Drivers: [-1, 0, 1, 2], Group: 0 }],
      });

      const file = createMockFile(rc1Json, "rc1_empty.json");
      const event = createImportEvent([file]);

      component.internalRotations = [];

      await component.onImportFiles(event);

      expect(component.internalRotations[0].heats?.[0].driverIndices).toEqual([
        0, 1, 2, 3,
      ]);
      expect(
        component.internalRotations[0].heats?.[0].isStepUpBoundary,
      ).toBeFalse();
      expect(component.internalRotations[0].heats?.[0].step).toBe(1);
    });

    it("should treat negative driver indices as empty lanes (0) when importing RC1 rotation with version < 1", async () => {
      fixture.detectChanges();
      component.internalNumLanes = 4;
      const rc1Json = JSON.stringify({
        Version: "0.9",
        NumDrivers: 4,
        NumLanes: 4,
        Heats: [{ Drivers: [-2, -1, 0, 1], Group: 1 }],
      });

      const file = createMockFile(rc1Json, "rc1_v09.json");
      const event = createImportEvent([file]);

      component.internalRotations = [];

      await component.onImportFiles(event);

      expect(component.internalRotations[0].heats?.[0].driverIndices).toEqual([
        0, 0, 1, 2,
      ]);
      expect(
        component.internalRotations[0].heats?.[0].isStepUpBoundary,
      ).toBeFalse();
      expect(component.internalRotations[0].heats?.[0].step).toBe(1);
    });

    it("should assume standard import and NOT convert 0-indexed drivers if there is a version field", async () => {
      fixture.detectChanges();
      component.internalNumLanes = 4;
      const standardWithVersionJson = JSON.stringify({
        Version: "1.0",
        NumDrivers: 4,
        NumLanes: 4,
        Heats: [{ Drivers: [3, 0, 1, 2], Group: 1 }],
      });

      const file = createMockFile(
        standardWithVersionJson,
        "standard_versioned.json",
      );
      const event = createImportEvent([file]);

      component.internalRotations = [];

      await component.onImportFiles(event);

      // Drivers should remain 0-indexed values unmodified (3 becomes 3, 0 becomes 0, etc.)
      expect(component.internalRotations[0].heats?.[0].driverIndices).toEqual([
        3, 0, 1, 2,
      ]);
      // Group should be converted 1 -> 0 (standard 1-based to internal 0-based)
      expect(component.internalRotations[0].heats?.[0].group).toBe(0);
      expect(component.internalRotations[0].description).toBe(
        "standard_versioned",
      );
    });

    it("should retain explicit description when importing a file that includes Description", async () => {
      fixture.detectChanges();
      component.internalNumLanes = 4;
      const jsonWithDesc = JSON.stringify({
        Version: "1.0",
        NumDrivers: 8,
        NumLanes: 4,
        Description: "EURO D18 G3-666 X>1",
        Heats: [{ Drivers: [1, 2, 3, 4], Group: 1 }],
      });

      const file = createMockFile(jsonWithDesc, "custom_import_file.json");
      const event = createImportEvent([file]);

      component.internalRotations = [];
      await component.onImportFiles(event);

      expect(component.internalRotations[0].description).toBe(
        "EURO D18 G3-666 X>1",
      );
    });

    it("should correctly import the user's exact RC1 rotation file with 0-based drivers and groups", async () => {
      fixture.detectChanges();
      component.internalNumLanes = 4;

      const rc1Json = JSON.stringify({
        NumDrivers: 32,
        NumLanes: 4,
        Heats: [
          { Group: 0, Drivers: [3, 0, 1, 2] },
          { Group: 7, Drivers: [28, 30, 31, 29] },
        ],
      });

      const file = createMockFile(rc1Json, "user_rc1.json");
      const event = createImportEvent([file]);

      // Remove default rotation to avoid duplicate error
      component.internalRotations = [];

      await component.onImportFiles(event);

      expect(component.internalRotations.length).toBe(1);
      const rot = component.internalRotations[0];
      expect(rot.numDrivers).toBe(32);
      expect(rot.heats?.length).toBe(2);

      // First heat: Drivers [3, 0, 1, 2] should map to [4, 1, 2, 3], Group 0 should map to 0
      expect(rot.heats?.[0].driverIndices).toEqual([4, 1, 2, 3]);
      expect(rot.heats?.[0].group).toBe(0);

      // Last heat: Drivers [28, 30, 31, 29] should map to [29, 31, 32, 30], Group 7 should map to 7
      expect(rot.heats?.[1].driverIndices).toEqual([29, 31, 32, 30]);
      expect(rot.heats?.[1].group).toBe(7);
    });

    it("should import 1-based drivers and groups correctly for standard import", async () => {
      fixture.detectChanges();
      component.internalNumLanes = 4;
      const standardJson = JSON.stringify({
        Version: "1.0",
        NumDrivers: 4,
        NumLanes: 4,
        Heats: [{ Drivers: [4, 1, 2, 3], Group: 2 }], // 1-based drivers and groups
      });

      const file = createMockFile(standardJson, "standard.json");
      const event = createImportEvent([file]);

      // Remove default rotation to avoid duplicate error
      component.internalRotations = [];

      await component.onImportFiles(event);

      expect(component.internalRotations[0].heats?.[0].driverIndices).toEqual([
        4, 1, 2, 3,
      ]);
      expect(component.internalRotations[0].heats?.[0].group).toBe(1);
      expect(component.internalRotations[0].description).toBe("standard"); // 2 - 1 = 1 internal 0-based group
    });

    it("should report error for invalid JSON", async () => {
      fixture.detectChanges();
      const file = createMockFile("invalid{json", "bad.json");
      const event = createImportEvent([file]);

      await component.onImportFiles(event);

      expect(component.importSummary?.[0].success).toBeFalse();
      expect(component.importSummary?.[0].key).toBe(
        "AM_IMPORT_ERR_INVALID_JSON",
      );
    });

    it("should report error for missing required fields", async () => {
      fixture.detectChanges();
      const missingFieldsJson = JSON.stringify({
        Version: "1.0",
        NumDrivers: 4,
        // Missing NumLanes and Heats
      });
      const file = createMockFile(missingFieldsJson, "missing.json");
      const event = createImportEvent([file]);

      await component.onImportFiles(event);

      expect(component.importSummary?.[0].success).toBeFalse();
      expect(component.importSummary?.[0].key).toBe(
        "AM_IMPORT_ERR_MISSING_FIELDS",
      );
    });

    it("should report error if lane count mismatch", async () => {
      fixture.detectChanges();
      component.internalNumLanes = 4;
      const wrongLanesJson = JSON.stringify({
        Version: "1.0",
        NumDrivers: 4,
        NumLanes: 6, // Mismatch
        Heats: [],
      });
      const file = createMockFile(wrongLanesJson, "wrong_lanes.json");
      const event = createImportEvent([file]);

      await component.onImportFiles(event);

      expect(component.importSummary?.[0].success).toBeFalse();
      expect(component.importSummary?.[0].key).toBe("AM_IMPORT_ERR_LANES");
      expect(component.importSummary?.[0].params.expected).toBe(4);
      expect(component.importSummary?.[0].params.found).toBe(6);
    });

    it("should report error if driver count already exists", async () => {
      fixture.detectChanges();
      component.internalNumLanes = 4;
      component.internalRotations = [{ numDrivers: 4, heats: [] }];
      const duplicateDriversJson = JSON.stringify({
        Version: "1.0",
        NumDrivers: 4, // Duplicate
        NumLanes: 4,
        Heats: [],
      });
      const file = createMockFile(duplicateDriversJson, "dupe.json");
      const event = createImportEvent([file]);

      await component.onImportFiles(event);

      expect(component.importSummary?.[0].success).toBeFalse();
      expect(component.importSummary?.[0].key).toBe("AM_IMPORT_ERR_DUPLICATE");
    });

    it("should process multiple files and show summary for all", async () => {
      fixture.detectChanges();
      component.internalNumLanes = 4;
      component.internalRotations = [];

      const file1 = createMockFile(validJson, "file1.json");
      const file2 = createMockFile("invalid", "file2.json");
      const event = createImportEvent([file1, file2]);

      await component.onImportFiles(event);

      expect(component.importSummary?.length).toBe(2);
      expect(component.importSummary?.[0].success).toBeTrue();
      expect(component.importSummary?.[1].success).toBeFalse();
    });

    it("should clear import summary when closeImportSummary is called", () => {
      component.importSummary = [{ success: true, key: "test" }];
      component.closeImportSummary();
      expect(component.importSummary).toBeNull();
    });

    it("should successfully import combined asset JSON file", async () => {
      fixture.detectChanges();
      component.internalNumLanes = 4;
      component.internalRotations = [];
      const combinedAssetJson = JSON.stringify({
        Version: "1.0",
        IsAsset: true,
        AssetName: "ImportCombined",
        NumLanes: 4,
        Rotations: [
          { NumDrivers: 4, Heats: [{ Drivers: [1, 2, 3, 4], Group: 2 }] },
          {
            NumDrivers: 5,
            Description: "5-Driver Heat Set",
            Heats: [{ Drivers: [1, 2, 3, 4, 0], Group: 1 }],
          },
        ],
      });
      const file = createMockFile(combinedAssetJson, "combined.json");
      const event = createImportEvent([file]);

      await component.onImportFiles(event);

      expect(component.importSummary?.[0].success).toBeTrue();
      expect(component.internalRotations.length).toBe(2);
      expect(component.internalRotations[0].numDrivers).toBe(4);
      expect(component.internalRotations[0].heats?.[0].group).toBe(1);
      expect(component.internalRotations[0].description).toBe("combined");
      expect(component.internalRotations[1].numDrivers).toBe(5);
      expect(component.internalRotations[1].description).toBe(
        "5-Driver Heat Set",
      );
    });

    it("should report error if combined asset JSON has lane count mismatch", async () => {
      fixture.detectChanges();
      component.internalNumLanes = 4;
      const wrongLanesCombinedJson = JSON.stringify({
        Version: "1.0",
        IsAsset: true,
        AssetName: "WrongLanesCombined",
        NumLanes: 6,
        Rotations: [],
      });
      const file = createMockFile(wrongLanesCombinedJson, "wrong_lanes.json");
      const event = createImportEvent([file]);

      await component.onImportFiles(event);

      expect(component.importSummary?.[0].success).toBeFalse();
      expect(component.importSummary?.[0].key).toBe("AM_IMPORT_ERR_LANES");
    });

    it("should export and import step-up rotation files with full fidelity", async () => {
      fixture.detectChanges();
      component.internalNumLanes = 4;
      component.internalAssetName = "Championship Step Up";
      component.internalRotations = [
        {
          numDrivers: 6,
          description: "Championship Step Up",
          heats: [
            {
              driverIndices: [1, 2, 3, 4],
              group: 0,
              isStepUpBoundary: true,
              step: 1,
            },
            {
              driverIndices: [-1, -2, 5, 6],
              group: 0,
              isStepUpBoundary: false,
              step: 2,
            },
          ],
        },
      ];

      // Export single rotation
      const { fileName, jsonContent } = buildSingleRotationExportJson(
        component.internalAssetName,
        component.internalNumLanes,
        component.internalRotations[0],
      );
      const parsedExport = JSON.parse(jsonContent);
      expect(parsedExport.Version).toBe("1.0");
      expect(parsedExport.Heats[0].IsStepUpBoundary).toBeTrue();
      expect(parsedExport.Heats[0].Step).toBe(1);
      expect(parsedExport.Heats[1].Drivers).toEqual([-1, -2, 5, 6]);

      // Re-import
      component.internalRotations = [];
      const file = createMockFile(jsonContent, fileName);
      const event = createImportEvent([file]);
      await component.onImportFiles(event);

      expect(component.internalRotations.length).toBe(1);
      const imported = component.internalRotations[0];
      expect(imported.numDrivers).toBe(6);
      expect(imported.heats?.length).toBe(2);
      expect(imported.heats?.[0].isStepUpBoundary).toBeTrue();
      expect(imported.heats?.[0].step).toBe(1);
      expect(imported.heats?.[1].driverIndices).toEqual([-1, -2, 5, 6]);
      expect(imported.heats?.[1].step).toBe(2);
      expect(component.numStepUpDrivers).toBeGreaterThanOrEqual(2);
    });
  });

  describe("Export Rotations", () => {
    let originalShowSaveFilePicker: any;
    let mockWritable: any;
    let mockHandle: any;

    beforeEach(() => {
      originalShowSaveFilePicker = (window as any).showSaveFilePicker;
      mockWritable = {
        write: jasmine.createSpy("write").and.returnValue(Promise.resolve()),
        close: jasmine.createSpy("close").and.returnValue(Promise.resolve()),
      };
      mockHandle = {
        createWritable: jasmine
          .createSpy("createWritable")
          .and.returnValue(Promise.resolve(mockWritable)),
      };
      (window as any).showSaveFilePicker = jasmine
        .createSpy("showSaveFilePicker")
        .and.returnValue(Promise.resolve(mockHandle));
    });

    afterEach(() => {
      (window as any).showSaveFilePicker = originalShowSaveFilePicker;
    });

    it("should trigger download for combined asset JSON file when exportRotations is called", async () => {
      fixture.detectChanges();
      component.internalAssetName = "TestRotation";
      component.internalNumLanes = 4;
      component.internalRotations = [
        { numDrivers: 4, heats: [{ driverIndices: [1, 2, 3, 4] }] },
        { numDrivers: 5, heats: [{ driverIndices: [1, 2, 3, 4] }] },
      ];

      await component.exportRotations();

      expect((window as any).showSaveFilePicker).toHaveBeenCalledWith({
        suggestedName: "TestRotation_L4_Asset.json",
        types: [
          {
            description: "JSON Files",
            accept: { "application/json": [".json"] },
          },
        ],
      });
      expect(mockWritable.write).toHaveBeenCalled();
      expect(mockWritable.close).toHaveBeenCalled();
    });

    it("should trigger download for individual rotation JSON file when exportSingleRotation is called", async () => {
      fixture.detectChanges();
      component.internalAssetName = "TestRotation";
      component.internalNumLanes = 4;
      const rot = { numDrivers: 4, heats: [{ driverIndices: [1, 2, 3, 4] }] };

      await component.exportSingleRotation(rot);

      expect((window as any).showSaveFilePicker).toHaveBeenCalledWith({
        suggestedName: "TestRotation_L4_D4.json",
        types: [
          {
            description: "JSON Files",
            accept: { "application/json": [".json"] },
          },
        ],
      });
      expect(mockWritable.write).toHaveBeenCalled();
      expect(mockWritable.close).toHaveBeenCalled();
    });

    it("should keep card Export and toolbar Export buttons enabled and interactive in View mode without Lane Equality button", () => {
      fixture.detectChanges();
      component.allSets = [
        {
          entityId: "set-1",
          name: "TestRotation",
          trackId: "t1",
          rotations: [],
        } as any,
      ];
      component.internalAssetName = "TestRotation";
      component.internalNumLanes = 2;
      component.internalRotations = [
        {
          numDrivers: 2,
          heats: [{ driverIndices: [1, 2] }, { driverIndices: [2, 1] }],
          isExpanded: true,
        },
      ];
      component.isEditMode = false;
      component.nav.setOpen(component.cards.cardId(0), true);
      component.nav.setOpen(component.cards.generalId(0), true);
      (component as any).cdr.markForCheck();
      fixture.detectChanges();

      const previewPanel = fixture.nativeElement.querySelector(
        ".preview-panel",
      ) as HTMLElement;
      expect(previewPanel.classList.contains("read-only")).toBeTrue();

      const exportCardBtn = fixture.nativeElement.querySelector(
        "#export-rotation-btn",
      ) as HTMLButtonElement;
      const toolbarExportBtn = fixture.nativeElement.querySelector(
        "#export-btn",
      ) as HTMLButtonElement;

      expect(exportCardBtn).toBeTruthy();
      expect(toolbarExportBtn).toBeTruthy();
      expect(
        fixture.nativeElement.querySelector("#equality-report-btn"),
      ).toBeNull();
      expect(exportCardBtn.disabled).toBeFalse();
      expect(toolbarExportBtn.disabled).toBeFalse();
      expect(exportCardBtn.textContent).toContain("RE_ROT_EXPORT");
      expect(exportCardBtn.title).toBe("RE_ROT_EXPORT_TIP");
      expect(toolbarExportBtn.title).toBe("AM_BTN_EXPORT_ROTATION");
      expect(getComputedStyle(exportCardBtn).pointerEvents).toBe("auto");
      expect(getComputedStyle(exportCardBtn).opacity).toBe("1");

      const exportSpy = spyOn(
        component,
        "exportSingleRotation",
      ).and.returnValue(Promise.resolve());
      exportCardBtn.click();
      expect(exportSpy).toHaveBeenCalledWith(component.internalRotations[0]);
    });

    it("should include rotation description in filename when exportSingleRotation is called with a named rotation", async () => {
      fixture.detectChanges();
      component.internalAssetName = "Reversed";
      component.internalNumLanes = 4;
      const rot = {
        numDrivers: 8,
        description: "my 8 drivers",
        heats: [{ driverIndices: [1, 2, 3, 4] }],
      };

      await component.exportSingleRotation(rot);

      expect((window as any).showSaveFilePicker).toHaveBeenCalledWith({
        suggestedName: "Reversed_my 8 drivers_L4_D8.json",
        types: [
          {
            description: "JSON Files",
            accept: { "application/json": [".json"] },
          },
        ],
      });
      expect(mockWritable.write).toHaveBeenCalled();
      expect(mockWritable.close).toHaveBeenCalled();
    });

    it("should format combined exported JSON with correct property names, Version, and 1-based group indices", async () => {
      fixture.detectChanges();
      component.internalAssetName = "FormatTest";
      component.internalNumLanes = 2;
      component.internalRotations = [
        { numDrivers: 2, heats: [{ driverIndices: [1, 2], group: 1 }] },
      ];

      const stringifySpy = spyOn(JSON, "stringify").and.callThrough();

      await component.exportRotations();

      expect(mockWritable.write).toHaveBeenCalled();
      const writtenJson = JSON.parse(
        mockWritable.write.calls.mostRecent().args[0],
      );
      expect(writtenJson.Version).toBe("1.0");
      expect(writtenJson.IsAsset).toBeTrue();
      expect(writtenJson.AssetName).toBe("FormatTest");
      expect(writtenJson.NumLanes).toBe(2);
      expect(writtenJson.Rotations[0].NumDrivers).toBe(2);
      expect(writtenJson.Rotations[0].Description).toBe("");
      expect(writtenJson.Rotations[0].Heats[0].Drivers).toEqual([1, 2]);
      expect(writtenJson.Rotations[0].Heats[0].Group).toBe(2);

      expect(stringifySpy).toHaveBeenCalledWith(
        jasmine.objectContaining({
          Version: "1.0",
          IsAsset: true,
          AssetName: "FormatTest",
          NumLanes: 2,
          Rotations: [
            {
              NumDrivers: 2,
              Description: "",
              Heats: [
                {
                  Drivers: [1, 2],
                  Group: 2,
                  IsStepUpBoundary: false,
                  Step: 1,
                },
              ],
            },
          ],
        }),
        null,
        2,
      );
    });

    it("should format single exported JSON with Version", async () => {
      fixture.detectChanges();
      component.internalAssetName = "FormatTest";
      component.internalNumLanes = 2;
      const rot = {
        numDrivers: 2,
        heats: [{ driverIndices: [1, 2], group: 1 }],
      };

      const stringifySpy = spyOn(JSON, "stringify").and.callThrough();

      await component.exportSingleRotation(rot);

      expect(mockWritable.write).toHaveBeenCalled();
      const writtenJson = JSON.parse(
        mockWritable.write.calls.mostRecent().args[0],
      );
      expect(writtenJson.Version).toBe("1.0");
      expect(writtenJson.NumDrivers).toBe(2);
      expect(writtenJson.NumLanes).toBe(2);
      expect(writtenJson.Description).toBe("");
      expect(writtenJson.Heats[0].Drivers).toEqual([1, 2]);
      expect(writtenJson.Heats[0].Group).toBe(2);

      expect(stringifySpy).toHaveBeenCalledWith(
        jasmine.objectContaining({
          Version: "1.0",
          NumDrivers: 2,
          NumLanes: 2,
          Description: "",
          Heats: [
            {
              Drivers: [1, 2],
              Group: 2,
              IsStepUpBoundary: false,
              Step: 1,
            },
          ],
        }),
        null,
        2,
      );
    });

    it("should fallback to anchor download when showSaveFilePicker is not available", async () => {
      delete (window as any).showSaveFilePicker;
      const clickSpy = spyOn(HTMLAnchorElement.prototype, "click");
      component.internalAssetName = "FallbackTest";
      component.internalNumLanes = 2;
      const rot = { numDrivers: 2, heats: [{ driverIndices: [1, 2] }] };

      await component.exportSingleRotation(rot);

      expect(clickSpy).toHaveBeenCalled();
    });
  });

  describe("Heat Groups", () => {
    beforeEach(() => {
      fixture.detectChanges();
      component.addRotation();
    });

    it("should initialize new heats with a default group index of 0", () => {
      fixture.detectChanges();
      const rotation = component.internalRotations[0];
      component.addHeat(rotation);

      const newHeat = rotation.heats![rotation.heats!.length - 1];
      expect(newHeat.group).toBe(0);
    });

    it("should allow setting and updating a heat's group index", () => {
      fixture.detectChanges();
      const rotation = component.internalRotations[0];
      const heat = rotation.heats![0];

      heat.group = 1; // Group 2 (0-indexed)
      expect(heat.group).toBe(1);
    });
  });

  describe("Drag and Drop Interactions", () => {
    beforeEach(() => {
      fixture.detectChanges();
      component.addRotation();
    });

    it("should handle drop from driver-pool to a heat lane", () => {
      fixture.detectChanges();
      const rotation = component.internalRotations[0];
      rotation.heats = [{ driverIndices: [0, 0, 0, 0], group: 0 }];

      const event = {
        previousContainer: { id: "driver-pool" },
        container: { id: "rot-0-heat-0-lane-1" },
        item: { data: { id: 5 } },
        previousIndex: 0,
        currentIndex: 1,
      } as any;

      component.onDrop(event);

      expect(rotation.heats[0].driverIndices![1]).toBe(5);
    });

    it("should swap drivers when dropped from one lane to another in the same rotation", () => {
      fixture.detectChanges();
      const rotation = component.internalRotations[0];
      rotation.heats = [
        { driverIndices: [1, 2, 3, 4], group: 0 },
        { driverIndices: [5, 6, 7, 8], group: 0 },
      ];

      const event = {
        previousContainer: { id: "rot-0-heat-0-lane-1" },
        container: { id: "rot-0-heat-1-lane-2" },
        previousIndex: 1,
        currentIndex: 2,
      } as any;

      component.onDrop(event);

      // Driver 2 from rot-0-heat-0-lane-1 and Driver 7 from rot-0-heat-1-lane-2 should swap
      expect(rotation.heats[0].driverIndices![1]).toBe(7);
      expect(rotation.heats[1].driverIndices![2]).toBe(2);
    });

    it("should clear the driver to 0 when dropped back into driver-pool", () => {
      fixture.detectChanges();
      const rotation = component.internalRotations[0];
      rotation.heats = [{ driverIndices: [1, 2, 3, 4], group: 0 }];

      const event = {
        previousContainer: { id: "rot-0-heat-0-lane-2" },
        container: { id: "driver-pool" },
        previousIndex: 2,
        currentIndex: 0,
      } as any;

      component.onDrop(event);

      expect(rotation.heats[0].driverIndices![2]).toBe(0);
    });

    it("should reorder heats when dropHeat is called with different previous and current indices", () => {
      fixture.detectChanges();
      const rotation = component.internalRotations[0];
      const heat1: ICustomHeat = { driverIndices: [1, 2, 3, 4], group: 0 };
      const heat2: ICustomHeat = { driverIndices: [5, 6, 7, 8], group: 1 };
      const heat3: ICustomHeat = { driverIndices: [9, 10, 11, 12], group: 2 };
      rotation.heats = [heat1, heat2, heat3];

      const captureSpy = spyOn(component, "captureState").and.callThrough();
      const connSpy = spyOn(
        component,
        "updateDropListConnections",
      ).and.callThrough();

      const event = {
        previousIndex: 0,
        currentIndex: 2,
      } as any;

      component.dropHeat(rotation, event);

      expect(rotation.heats[0]).toBe(heat2);
      expect(rotation.heats[1]).toBe(heat3);
      expect(rotation.heats[2]).toBe(heat1);
      expect(captureSpy).toHaveBeenCalled();
      expect(connSpy).toHaveBeenCalled();
    });

    it("should not reorder heats or capture state when dropHeat is called with identical indices", () => {
      fixture.detectChanges();
      const rotation = component.internalRotations[0];
      const heat1: ICustomHeat = { driverIndices: [1, 2, 3, 4], group: 0 };
      const heat2: ICustomHeat = { driverIndices: [5, 6, 7, 8], group: 1 };
      rotation.heats = [heat1, heat2];

      const captureSpy = spyOn(component, "captureState").and.callThrough();

      const event = {
        previousIndex: 1,
        currentIndex: 1,
      } as any;

      component.dropHeat(rotation, event);

      expect(rotation.heats[0]).toBe(heat1);
      expect(rotation.heats[1]).toBe(heat2);
      expect(captureSpy).not.toHaveBeenCalled();
    });

    it("should render heat cards with cdkDrag and drag-handle-icon with cdkDragHandle", () => {
      const rotation = component.internalRotations[0];
      rotation.heats = [
        { driverIndices: [1, 2, 3, 4], group: 0 },
        { driverIndices: [5, 6, 7, 8], group: 1 },
      ];
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const heatsGrid = compiled.querySelector(".heats-grid");
      expect(heatsGrid).toBeTruthy();
      expect(heatsGrid?.hasAttribute("cdkdroplist")).toBeTrue();
      expect(heatsGrid?.hasAttribute("cdkdroplistsortingdisabled")).toBeFalse();

      const heatCards = compiled.querySelectorAll(".heat-card");
      expect(heatCards.length).toBe(2);
      expect(heatCards[0].hasAttribute("cdkdrag")).toBeTrue();
      expect(heatCards[1].hasAttribute("cdkdrag")).toBeTrue();

      const dragHandles = compiled.querySelectorAll(
        ".heat-card .drag-handle-icon",
      );
      expect(dragHandles.length).toBe(2);
      expect(dragHandles[0].hasAttribute("cdkdraghandle")).toBeTrue();
      expect(dragHandles[1].hasAttribute("cdkdraghandle")).toBeTrue();
    });
  });

  describe("Auto-save & Undo/Redo & KeyEvents", () => {
    it("should trigger undoManager.captureState and autoSave on change handlers", fakeAsync(() => {
      fixture.detectChanges();
      component.addRotation();
      component.internalAssetName = "Saved Rotation";

      const captureSpy = spyOn(
        component.undoManager,
        "captureState",
      ).and.callThrough();
      mockDataService.updateCustomRotation.calls.reset();

      // Asset Name Change
      component.onInputFocus();
      component.internalAssetName = "Saved Rotation 2";
      component.onInputChange();
      component.onNameBlur();
      expect(captureSpy).toHaveBeenCalled();
      expect(mockDataService.updateCustomRotation).toHaveBeenCalled();

      // Track Change
      captureSpy.calls.reset();
      mockDataService.updateCustomRotation.calls.reset();
      component.selectedTrackId = "t2";
      component.onTrackChange();
      expect(captureSpy).toHaveBeenCalled();
      expect(mockDataService.updateCustomRotation).toHaveBeenCalled();

      // Drivers Count Change
      captureSpy.calls.reset();
      mockDataService.updateCustomRotation.calls.reset();
      component.internalRotations[0].numDrivers = 99;
      component.onNumDriversChange();
      expect(captureSpy).toHaveBeenCalled();
      expect(mockDataService.updateCustomRotation).toHaveBeenCalled();

      // Rotation Description Change
      captureSpy.calls.reset();
      mockDataService.updateCustomRotation.calls.reset();
      component.internalRotations[0].description = "New Desc";
      component.onInputChange();
      component.onInputBlur();
      expect(captureSpy).toHaveBeenCalled();
      expect(mockDataService.updateCustomRotation).toHaveBeenCalled();

      // Heat Group Change
      captureSpy.calls.reset();
      mockDataService.updateCustomRotation.calls.reset();
      const rotation = component.internalRotations[0];
      const heat = rotation.heats![0];
      component.onHeatGroupChange(rotation, heat, 3);
      expect(captureSpy).toHaveBeenCalled();
      expect(mockDataService.updateCustomRotation).toHaveBeenCalled();
    }));

    it("should debounce auto-saving during rapid name changes", fakeAsync(() => {
      fixture.detectChanges();
      component.addRotation();
      mockDataService.updateCustomRotation.calls.reset();

      component.onInputFocus();

      component.internalAssetName = "N";
      component.onInputChange();
      tick(30);

      component.internalAssetName = "Ne";
      component.onInputChange();
      tick(30);

      component.internalAssetName = "New Name";
      component.onInputChange();

      expect(mockDataService.updateCustomRotation).not.toHaveBeenCalled();

      tick(100);

      expect(mockDataService.updateCustomRotation).toHaveBeenCalledTimes(1);
    }));

    it("should revert state if auto-save fails", fakeAsync(() => {
      fixture.detectChanges();
      component.addRotation(); // Ensure at least 1 rotation exists
      component.internalAssetName = "Broken Rotation";

      const { throwError } = require("rxjs");
      mockDataService.updateCustomRotation.and.returnValue(
        throwError(() => new Error("Save error")),
      );
      const undoSpy = spyOn(component.undoManager, "undo").and.callThrough();
      const clearRedoSpy = spyOn(
        component.undoManager,
        "clearRedo",
      ).and.callThrough();

      component.captureState();
      tick();

      expect(undoSpy).toHaveBeenCalled();
      expect(clearRedoSpy).toHaveBeenCalled();
    }));

    it("should trigger undo and redo on keyboard shortcuts", () => {
      fixture.detectChanges();

      const undoSpy = spyOn(component.undoManager, "undo");
      const redoSpy = spyOn(component.undoManager, "redo");

      // Ctrl + Z (Undo)
      const ctrlZ = new KeyboardEvent("keydown", { key: "z", ctrlKey: true });
      component.handleKeyboardEvent(ctrlZ);
      expect(undoSpy).toHaveBeenCalled();

      // Ctrl + Shift + Z (Redo)
      const ctrlShiftZ = new KeyboardEvent("keydown", {
        key: "z",
        ctrlKey: true,
        shiftKey: true,
      });
      component.handleKeyboardEvent(ctrlShiftZ);
      expect(redoSpy).toHaveBeenCalled();

      // Ctrl + Y (Redo)
      const ctrlY = new KeyboardEvent("keydown", { key: "y", ctrlKey: true });
      component.handleKeyboardEvent(ctrlY);
      expect(redoSpy).toHaveBeenCalledTimes(2);
    });

    it("preserves rotation cards in place and clears cellPicker without jumping scroll on undo/redo", () => {
      fixture.detectChanges();
      component.addRotation();
      component.addHeat(component.internalRotations[0]);
      fixture.detectChanges();

      const rotCardBefore =
        fixture.nativeElement.querySelector("#rotation-card-0");
      const heatRowBefore = fixture.nativeElement.querySelector(
        "[data-testid='heat-row-0']",
      );
      expect(rotCardBefore).toBeTruthy();
      expect(heatRowBefore).toBeTruthy();

      // Edit a lane via picker
      component.onCellClick(0, 0, 0);
      component.assignDriverFromPicker(1);
      component.onCellClick(0, 0, 1);
      fixture.detectChanges();
      expect(component.cellPicker).toBeTruthy();
      expect(component.internalRotations[0].heats![0].driverIndices![0]).toBe(
        1,
      );

      component.undoManager.undo();
      fixture.detectChanges();

      const rotCardAfter =
        fixture.nativeElement.querySelector("#rotation-card-0");
      const heatRowAfter = fixture.nativeElement.querySelector(
        "[data-testid='heat-row-0']",
      );
      expect(rotCardAfter).toBe(rotCardBefore);
      expect(heatRowAfter).toBe(heatRowBefore);
      expect(component.cellPicker).toBeNull();
      expect(component.internalRotations[0].heats![0].driverIndices![0]).toBe(
        0,
      );
    });
  });

  describe("Layout Scale and Resize", () => {
    it("should update scale on window resize", () => {
      // Simulate window resize
      spyOnProperty(window, "innerWidth", "get").and.returnValue(800);
      spyOnProperty(window, "innerHeight", "get").and.returnValue(450);
      component.onResize();
      expect(component.scale).toBe(0.5); // min(800/1600, 450/900)
    });
  });

  describe("Virtual Drivers", () => {
    it("should default virtual driver count to 10 when no rotations or low driver counts exist", () => {
      fixture.detectChanges();
      expect(component.numVirtualDrivers).toBe(10);
      expect(component.virtualDrivers.length).toBe(10);
    });

    it("should initialize virtual driver count from maximum driver index in heats", () => {
      fixture.componentRef.setInput("rotations", [
        {
          numDrivers: 4,
          heats: [{ driverIndices: [1, 40, 3, 4] }], // max driver ID is 40
        },
      ]);

      fixture.detectChanges();
      expect(component.numVirtualDrivers).toBe(40);
      expect(component.virtualDrivers.length).toBe(40);
    });

    it("should handle onNumVirtualDriversChange validation", () => {
      fixture.detectChanges();

      // Invalid input (null or < 1) should reset to 1
      component.numVirtualDrivers = 0;
      component.onNumVirtualDriversChange();
      expect(component.numVirtualDrivers).toBe(1);

      // Valid change should update the list
      component.numVirtualDrivers = 15;
      component.onNumVirtualDriversChange();
      expect(component.virtualDrivers.length).toBe(15);
      expect(component.virtualDrivers[14].name).toBe("Driver 15");
    });
  });

  describe("Custom Rotation Validation & Save & Auto-Save & Name Generation", () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it("should generate a sequential unique default name correctly", () => {
      component.allSets = [
        {
          entity_id: "1",
          name: "New Custom Rotation Set",
          num_lanes: 4,
          custom_rotations: [],
        },
        {
          entity_id: "2",
          name: "New Custom Rotation Set_1",
          num_lanes: 4,
          custom_rotations: [],
        },
      ];
      component.internalAssetId = "new";

      const uniqueName = component.generateUniqueName();
      expect(uniqueName).toBe("New Custom Rotation Set_2");

      component.allSets.push({
        entity_id: "4",
        name: "New Custom Rotation Set_2",
        num_lanes: 4,
        custom_rotations: [],
      });
      const nextUniqueName = component.generateUniqueName();
      expect(nextUniqueName).toBe("New Custom Rotation Set_3");
    });

    it("should evaluate isConfigValid correctly based on name, rotations, and validation errors", () => {
      // Empty/whitespace name is invalid
      component.internalAssetName = "   ";
      expect(component.isConfigValid()).toBeFalse();

      // Duplicate name is invalid
      component.internalAssetName = "Dupe";
      component.allSets = [
        { entity_id: "1", name: "Dupe", num_lanes: 4, custom_rotations: [] },
      ];
      component.internalAssetId = "2";
      expect(component.isConfigValid()).toBeFalse();

      // Valid name, but zero rotations is invalid
      component.internalAssetName = "Valid Name";
      component.internalRotations = [];
      expect(component.isConfigValid()).toBeFalse();

      // Valid name and 1 valid rotation is valid
      component.addRotation();
      expect(component.isConfigValid()).toBeTrue();

      // Heat lane conflicts make config invalid
      component.internalRotations[0].heats = [{ driverIndices: [1, 1, 2, 3] }];
      expect(component.isConfigValid()).toBeFalse();
    });

    it("should abort save and auto-save if isConfigValid is false", () => {
      mockDataService.createCustomRotation.calls.reset();

      // Invalid configuration (zero rotations)
      component.internalAssetName = "Test";
      component.internalRotations = [];
      expect(component.isConfigValid()).toBeFalse();

      component.save();
      expect(mockDataService.createCustomRotation).not.toHaveBeenCalled();

      component.autoSave();
      expect(mockDataService.createCustomRotation).not.toHaveBeenCalled();
    });

    it("should reset tracking on successful save or autoSave", fakeAsync(() => {
      component.internalAssetName = "Tracked Name";
      component.addRotation();
      mockDataService.createCustomRotation.calls.reset();

      const resetTrackingSpy = spyOn(
        component.undoManager,
        "resetTracking",
      ).and.callThrough();

      component.save();
      tick();

      expect(resetTrackingSpy).toHaveBeenCalled();
    }));
  });

  describe("Save Serialization Queue", () => {
    let saveSubjects: any[] = [];

    beforeEach(() => {
      fixture.detectChanges();
      component.internalAssetName = "Serialization Test";
      // Clear out default rotations and add one so it's a valid config
      component.internalRotations = [];
      component.addRotation();
      component.internalAssetId = undefined;
      component.allSets = [];
      mockDataService.createCustomRotation.calls.reset();
      mockDataService.updateCustomRotation.calls.reset();

      // Return a new observable that we can manually trigger/complete on each call
      const { Subject } = require("rxjs");
      saveSubjects = [];
      mockDataService.createCustomRotation.and.callFake(() => {
        const sub = new Subject();
        saveSubjects.push(sub);
        return sub;
      });
      mockDataService.updateCustomRotation.and.callFake(() => {
        const sub = new Subject();
        saveSubjects.push(sub);
        return sub;
      });
    });

    it("should queue subsequent auto-save calls if one is already in-flight, and execute it upon completion", fakeAsync(() => {
      // Trigger first autoSave
      component.autoSave();
      expect(component.isSaving).toBeTrue();
      expect(mockDataService.createCustomRotation).toHaveBeenCalledTimes(1);

      // Trigger second autoSave while first is in-flight
      component.autoSave();
      expect(mockDataService.createCustomRotation).toHaveBeenCalledTimes(1);

      // Complete the first save
      const mockSet = {
        entity_id: "asset-123",
        name: "Serialization Test",
        num_lanes: 4,
        custom_rotations: [],
      };
      saveSubjects[0].next(mockSet);
      saveSubjects[0].complete();

      tick();

      // Now the second (queued) save updates the newly created entity_id
      expect(mockDataService.updateCustomRotation).toHaveBeenCalledTimes(1);
      expect(component.internalAssetId).toBe("asset-123");
    }));

    it("should queue save() call and emit saved after in-flight save completes", fakeAsync(() => {
      // Trigger manual save() while first is in-flight
      spyOn(component.saved, "emit");
      component.autoSave();
      expect(component.isSaving).toBeTrue();
      expect(mockDataService.createCustomRotation).toHaveBeenCalledTimes(1);

      // Trigger manual save() while first is in-flight
      component.save();
      expect(mockDataService.createCustomRotation).toHaveBeenCalledTimes(1);

      // Complete the first save
      const mockSet = {
        entity_id: "asset-123",
        name: "Serialization Test",
        num_lanes: 4,
        custom_rotations: [],
      };
      saveSubjects[0].next(mockSet);
      saveSubjects[0].complete();

      tick();

      // The queued update should have been triggered
      expect(mockDataService.updateCustomRotation).toHaveBeenCalledTimes(1);
    }));

    it("should only trigger a single autoSave call when addRotation is invoked", () => {
      const autoSaveSpy = spyOn(component, "autoSave").and.callThrough();

      mockDataService.createCustomRotation.and.returnValue(
        of({ entity_id: "s1", name: "x", num_lanes: 4, custom_rotations: [] }),
      );

      component.addRotation();

      expect(autoSaveSpy).toHaveBeenCalledTimes(1);
    });
  });

  it("should provide unsaved reasons when changes cannot be saved", () => {
    // Empty name
    component.internalAssetName = "";
    expect(component.getUnsavedReasons()).toContain(
      "DISCARD_REASON_ROTATION_NAME_EMPTY",
    );

    // Duplicate name
    component.internalAssetName = "Existing Rotation";
    component.allSets = [
      {
        entity_id: "other-id",
        name: "Existing Rotation",
        num_lanes: 4,
        custom_rotations: [],
      },
    ];
    expect(component.getUnsavedReasons()).toContain(
      "DISCARD_REASON_ROTATION_NAME_DUPLICATE",
    );

    // Empty rotations
    component.internalAssetName = "Unique Name";
    component.internalRotations = [];
    expect(component.getUnsavedReasons()).toContain(
      "DISCARD_REASON_ROTATION_EMPTY",
    );

    // Rotation validation errors
    component.internalRotations = [
      { heat: 1, driverId: "d1", lane: 1, stage: 1 } as any,
    ];
    spyOn(component, "hasValidationErrors").and.returnValue(true);
    expect(component.getUnsavedReasons()).toContain(
      "DISCARD_REASON_ROTATION_ERRORS",
    );

    // Saving in progress
    (component.hasValidationErrors as jasmine.Spy).and.returnValue(false);
    (component as any).savingCount = 1;
    expect(component.getUnsavedReasons()).toContain("DISCARD_REASON_SAVING");
    (component as any).savingCount = 0;

    // Exited too quickly (dirty, valid, not saving)
    spyOn(component, "isDirtyState").and.returnValue(true);
    expect(component.getUnsavedReasons()).toContain(
      "DISCARD_REASON_EXIT_TOO_QUICKLY",
    );

    // discardMessage contains bullet points
    expect(component.discardMessage).toContain("•");
  });
  describe("Default Name Auto-Select & Duplication", () => {
    it("should set defaultRotationName and focus input when isNew queryParam is true", fakeAsync(() => {
      spyOn(component, "focusNameInput").and.callThrough();
      const activatedRoute = TestBed.inject(ActivatedRoute);
      spyOn(activatedRoute.snapshot.queryParamMap, "get").and.callFake(
        (key: string) => {
          if (key === "isNew") return "true";
          if (key === "id") return "new";
          return null;
        },
      );

      component.loadRotationSets();
      tick();

      expect(component.defaultRotationName).toBe(component.internalAssetName);
      expect(component.isNew).toBeTrue();
      expect(component.focusNameInput).toHaveBeenCalled();
    }));

    it("should duplicate rotation via saveAsNew with _1 suffix and focus input", fakeAsync(() => {
      spyOn(component, "focusNameInput").and.callThrough();
      spyOn(component, "save").and.stub();
      component.internalAssetId = "cr1";
      component.internalAssetName = "Custom Rotation Set";
      component.allSets = [
        {
          entity_id: "cr1",
          name: "Custom Rotation Set",
          num_lanes: 4,
          custom_rotations: [],
        },
      ];

      component.saveAsNew();
      tick();

      expect(component.internalAssetName).toBe("Custom Rotation Set_1");
      expect(component.defaultRotationName).toBe("Custom Rotation Set_1");
      expect(component.isNew).toBeTrue();
      expect(component.internalAssetId).toBeUndefined();
      expect(component.save).toHaveBeenCalled();
      expect(component.focusNameInput).toHaveBeenCalled();
    }));

    it("should increment to _2 on second duplication without duplicate-name error and sync URL for previous navigation", fakeAsync(() => {
      const queryParamsSubject = new Subject<any>();
      const activatedRoute = TestBed.inject(ActivatedRoute) as any;
      activatedRoute.queryParamMap = queryParamsSubject.asObservable();
      const paramState: Record<string, string | null> = { id: "cr1" };
      spyOn(activatedRoute.snapshot.queryParamMap, "get").and.callFake(
        (key: string) => paramState[key] ?? null,
      );

      let nextCreatedId = 2;
      mockDataService.getCustomRotations.and.returnValue(
        of([
          {
            entity_id: "cr1",
            name: "Club Set",
            num_lanes: 4,
            custom_rotations: [
              { numDrivers: 4, heats: [{ driverIndices: [1, 2, 3, 4] }] },
            ],
          },
        ]),
      );
      mockDataService.createCustomRotation.and.callFake((payload: any) =>
        of({
          entity_id: `cr${nextCreatedId++}`,
          name: payload.name,
          num_lanes: payload.num_lanes,
          custom_rotations: payload.custom_rotations,
        }),
      );
      mockRouter.navigate.and.callFake((_commands: any[], extras: any) => {
        const nextId = extras?.queryParams?.id ?? null;
        paramState["id"] = nextId;
        queryParamsSubject.next({
          get: (k: string) => paramState[k] ?? null,
        });
        return Promise.resolve(true);
      });

      component.ngOnInit();
      queryParamsSubject.next({ get: (k: string) => paramState[k] ?? null });
      tick();

      // First duplicate: Club Set -> Club Set_1 (cr2)
      component.saveAsNew();
      tick();

      expect(component.internalAssetId).toBe("cr2");
      expect(component.internalAssetName).toBe("Club Set_1");
      expect(component.isNameInvalid).toBeFalse();
      expect(component.isEditMode).toBeTrue();
      expect(paramState["id"]).toBe("cr2");
      expect(mockRouter.navigate).toHaveBeenCalledWith(
        ["/custom-rotation-editor"],
        {
          queryParams: {
            id: "cr2",
            from: null,
            returnUrl: null,
          },
          replaceUrl: true,
        },
      );

      // Second duplicate: Club Set_1 -> Club Set_2 (cr3)
      component.saveAsNew();
      tick();

      expect(component.internalAssetId).toBe("cr3");
      expect(component.internalAssetName).toBe("Club Set_2");
      expect(component.isNameInvalid).toBeFalse();
      expect(component.isEditMode).toBeTrue();
      expect(paramState["id"]).toBe("cr3");
      expect(component.cards.savedItems.map((i) => i.name)).toEqual([
        "Club Set",
        "Club Set_1",
        "Club Set_2",
      ]);

      // Exit edit mode and navigate to previous item (cr2)
      component.onToggleEditMode();
      expect(component.isEditMode).toBeFalse();

      mockRouter.navigate.calls.reset();
      component.onSelectSetById("cr2");
      expect(mockRouter.navigate).toHaveBeenCalledWith(
        ["/custom-rotation-editor"],
        {
          queryParams: {
            id: "cr2",
            from: null,
            returnUrl: null,
          },
        },
      );
    }));

    it("should bind appAutoSelectDefault to asset name input in template", () => {
      component.defaultRotationName = "New Custom Rotation Set";
      fixture.detectChanges();

      const inputEl = fixture.nativeElement.querySelector(
        "#custom-rotation-name-input",
      );
      expect(inputEl).toBeTruthy();
    });
  });

  describe("Step-Up Support", () => {
    it("should initialize step-up pool to 2 by default and keep it when changing tracks", () => {
      fixture.detectChanges();
      expect(component.numStepUpDrivers).toBe(2);
      expect(component.stepUpDrivers.length).toBe(2);
      expect(component.stepUpDrivers[0].id).toBe(-1);
      expect(component.stepUpDrivers[0].name).toBe("Step-Up 1");
      expect(component.stepUpDrivers[1].id).toBe(-2);
      expect(component.stepUpDrivers[1].name).toBe("Step-Up 2");

      // Changing to a 4-lane track keeps the default of 2
      component.selectedTrackId = "t2";
      component.onTrackChange();
      expect(component.internalNumLanes).toBe(4);
      expect(component.numStepUpDrivers).toBe(2);
      expect(component.stepUpDrivers.length).toBe(2);
    });

    it("should default step-up pool count to the max step-up in an existing rotation set", fakeAsync(() => {
      const activatedRoute = TestBed.inject(ActivatedRoute);
      spyOn(activatedRoute.snapshot.queryParamMap, "get").and.callFake(
        (key: string) => (key === "id" ? "su-asset-1" : null),
      );

      mockDataService.getCustomRotations.and.returnValue(
        of([
          {
            entity_id: "su-asset-1",
            name: "Single Step-Up Asset",
            num_lanes: 4,
            custom_rotations: [
              {
                numDrivers: 4,
                heats: [{ driverIndices: [1, 2, -1, 0], step: 2 }],
              },
            ],
          } as any,
        ]),
      );

      component.ngOnInit();
      tick();
      expect(component.numStepUpDrivers).toBe(1);
      expect(component.stepUpDrivers.length).toBe(1);

      mockDataService.getCustomRotations.and.returnValue(
        of([
          {
            entity_id: "su-asset-1",
            name: "Four Step-Up Asset",
            num_lanes: 4,
            custom_rotations: [
              {
                numDrivers: 6,
                heats: [{ driverIndices: [-4, -1, 1, 2], step: 2 }],
              },
            ],
          } as any,
        ]),
      );

      component.ngOnInit();
      tick();
      expect(component.numStepUpDrivers).toBe(4);
      expect(component.stepUpDrivers.length).toBe(4);
    }));

    it("should update stepUpDrivers when onNumStepUpDriversChange is called", () => {
      fixture.detectChanges();
      component.numStepUpDrivers = 1;
      component.onNumStepUpDriversChange();
      expect(component.numStepUpDrivers).toBe(1);
      expect(component.stepUpDrivers.length).toBe(1);
      expect(component.stepUpDrivers[0].id).toBe(-1);

      component.numStepUpDrivers = 5;
      component.onNumStepUpDriversChange();
      expect(component.numStepUpDrivers).toBe(5);
      expect(component.stepUpDrivers.length).toBe(5);
      expect(component.stepUpDrivers[4].id).toBe(-5);
      expect(component.stepUpDrivers[4].name).toBe("Step-Up 5");
    });

    it("should allow dropping step-up driver onto heat lane", () => {
      fixture.detectChanges();
      component.addRotation();
      const rot = component.internalRotations[0];
      const event = {
        previousContainer: { id: "step-up-pool" },
        container: { id: "rot-0-heat-0-lane-0" },
        item: { data: { id: -1 } },
      } as any;

      component.onDrop(event);
      expect(rot.heats?.[0]?.driverIndices?.[0]).toBe(-1);
      expect(component.isDirtyState()).toBeTrue();
    });

    it("should toggle step-up boundary on heat and recalculate step numbers", () => {
      fixture.detectChanges();
      component.addRotation();
      const rot = component.internalRotations[0];
      component.addHeat(rot);
      expect(rot.heats?.length).toBe(2);

      expect(rot.heats?.[0]?.isStepUpBoundary).toBeFalse();
      expect(rot.heats?.[0]?.step).toBe(1);
      expect(rot.heats?.[1]?.step).toBe(1);

      mockDataService.updateCustomRotation.calls.reset();
      component.toggleStepUpBoundary(rot, rot.heats![0]);
      expect(rot.heats?.[0]?.isStepUpBoundary).toBeTrue();
      expect(rot.heats?.[0]?.step).toBe(1);
      expect(rot.heats?.[1]?.step).toBe(2);
      expect(mockDataService.updateCustomRotation).toHaveBeenCalled();

      // Toggle back off
      component.toggleStepUpBoundary(rot, rot.heats![0]);
      expect(rot.heats?.[0]?.isStepUpBoundary).toBeFalse();
      expect(rot.heats?.[0]?.step).toBe(1);
      expect(rot.heats?.[1]?.step).toBe(1);
    });

    it("should display a step-up driver in its lane cell", () => {
      fixture.detectChanges();
      component.addRotation();
      // The grid shows the open rotation, which is the one just added
      const rot = component.activeRotation!;
      rot.heats![0].driverIndices![0] = -1;
      fixture.detectChanges();

      const stepUpCell = fixture.nativeElement.querySelector(
        "[data-testid='cell-0-0']",
      ) as HTMLElement;
      expect(stepUpCell).toBeTruthy();
      expect(stepUpCell.classList.contains("su")).toBeTrue();
      expect(stepUpCell.querySelector(".cell-arrow")).toBeTruthy();
      expect(stepUpCell.textContent).toContain("1");
      expect(stepUpCell.getAttribute("title")).toContain("RD_STEP_UP_N");
    });

    it("should automatically expand rotation numDrivers to maximum driver index in heats on save", fakeAsync(() => {
      fixture.detectChanges();
      component.internalAssetName = "Step-Up";
      component.addRotation();
      component.internalAssetId = undefined;
      component.allSets = [];
      const rot = component.internalRotations[0];
      rot.numDrivers = 4;
      rot.heats![0].driverIndices = [10, 9, 8, 0];
      mockDataService.createCustomRotation.calls.reset();

      component.save();
      tick();

      expect(rot.numDrivers).toBe(10);
      expect(mockDataService.createCustomRotation).toHaveBeenCalled();
      const payload =
        mockDataService.createCustomRotation.calls.mostRecent().args[0];
      expect(payload.name).toBe("Step-Up");
      expect(payload.custom_rotations[0].num_drivers).toBe(10);
    }));
  });

  describe("Sorting & Smart Insertion", () => {
    it("should sort rotations ascending by driver count on initial load", fakeAsync(() => {
      const mockSet = {
        entity_id: "unsorted-id",
        name: "Unsorted Asset",
        num_lanes: 4,
        custom_rotations: [
          { numDrivers: 8, heats: [{ driverIndices: [1, 2, 3, 4] }] },
          { numDrivers: 4, heats: [{ driverIndices: [1, 2, 3, 4] }] },
          { numDrivers: 6, heats: [{ driverIndices: [1, 2, 3, 4] }] },
        ],
      };

      const activatedRoute = TestBed.inject(ActivatedRoute);
      spyOn(activatedRoute.snapshot.queryParamMap, "get").and.callFake(
        (key: string) => (key === "id" ? "unsorted-id" : null),
      );

      mockDataService.getCustomRotations.and.returnValue(of([mockSet]));

      component.ngOnInit();
      tick();

      expect(component.internalRotations.map((r) => r.numDrivers)).toEqual([
        4, 6, 8,
      ]);
      expect(component.isRotationsSorted()).toBeTrue();
    }));

    it("should append rotations to the bottom and increment from the previous rotation skipping used counts", () => {
      fixture.detectChanges();
      component.selectedTrackId = "t2";
      component.onTrackChange();
      expect(component.internalRotations.length).toBe(0);

      // First rotation defaults to internalNumLanes (4)
      component.addRotation();
      expect(component.internalRotations[0].numDrivers).toBe(4);

      // Second rotation appends at the bottom with 4 + 1 = 5
      component.addRotation();
      expect(component.internalRotations.map((r) => r.numDrivers)).toEqual([
        4, 5,
      ]);

      // Manually adjust the last rotation to 7 drivers -> next appends at bottom with 8
      component.internalRotations[1].numDrivers = 7;
      component.addRotation();
      expect(component.internalRotations.map((r) => r.numDrivers)).toEqual([
        4, 7, 8,
      ]);

      // Adding a 6-driver rotation at the end -> next skips already-used 7 and 8 and picks 9
      component.internalRotations.push({ numDrivers: 6, heats: [] });
      component.addRotation();
      expect(component.internalRotations.map((r) => r.numDrivers)).toEqual([
        4, 7, 8, 6, 9,
      ]);
      expect(component.activeRotationIdx).toBe(4);
    });

    it("should expand numVirtualDrivers when adding a rotation with driver count exceeding current pool", () => {
      fixture.detectChanges();
      component.selectedTrackId = "t2";
      component.onTrackChange();
      component.numVirtualDrivers = 5;
      component.updateVirtualDriversList();
      component.internalRotations = [
        { numDrivers: 4, heats: [], isExpanded: true },
        { numDrivers: 5, heats: [], isExpanded: true },
      ];

      component.addRotation(); // candidate = 6 (exceeds 5)
      expect(component.numVirtualDrivers).toBe(6);
      expect(component.virtualDrivers.length).toBe(6);
    });

    it("should manually sort rotations and register undo state when sortRotations is called", () => {
      fixture.detectChanges();
      component.internalRotations = [
        { numDrivers: 8, heats: [], isExpanded: true },
        { numDrivers: 4, heats: [], isExpanded: true },
        { numDrivers: 6, heats: [], isExpanded: true },
      ];

      expect(component.isRotationsSorted()).toBeFalse();

      spyOn(component, "captureState").and.callThrough();
      component.sortRotations();

      expect(component.internalRotations.map((r) => r.numDrivers)).toEqual([
        4, 6, 8,
      ]);
      expect(component.isRotationsSorted()).toBeTrue();
      expect(component.captureState).toHaveBeenCalled();
    });

    it("should do nothing in sortRotations when 1 or fewer rotations exist", () => {
      fixture.detectChanges();
      component.internalRotations = [{ numDrivers: 4 }];
      spyOn(component, "captureState");

      component.sortRotations();
      expect(component.captureState).not.toHaveBeenCalled();
    });

    it("should render the sort button in title-actions and trigger sortRotations on click", () => {
      fixture.detectChanges();
      component.internalRotations = [
        { numDrivers: 6, heats: [], isExpanded: true },
        { numDrivers: 4, heats: [], isExpanded: true },
      ];
      fixture.detectChanges();

      const sortBtn = fixture.nativeElement.querySelector(
        "#sort-rotations-btn",
      ) as HTMLButtonElement;
      expect(sortBtn).toBeTruthy();
      expect(
        sortBtn.querySelector(".material-icons")?.textContent?.trim(),
      ).toBe("swap_vert");
      expect(sortBtn.disabled).toBeFalse();
      expect(sortBtn.classList.contains("needs-sort")).toBeTrue();

      spyOn(component, "sortRotations").and.callThrough();
      sortBtn.click();
      fixture.detectChanges();

      expect(component.sortRotations).toHaveBeenCalled();
      expect(component.internalRotations.map((r) => r.numDrivers)).toEqual([
        4, 6,
      ]);
    });

    it("should disable sort button when saving or internalRotations length <= 1", () => {
      fixture.detectChanges();
      component.internalRotations = [{ numDrivers: 4 }];
      fixture.detectChanges();

      const sortBtn = fixture.nativeElement.querySelector(
        "#sort-rotations-btn",
      ) as HTMLButtonElement;
      expect(sortBtn.disabled).toBeTrue();

      component.internalRotations.push({ numDrivers: 5 });
      component.savingCount = 1;
      fixture.detectChanges();
      expect(sortBtn.disabled).toBeTrue();
    });

    it("should sort rotations before saving in save()", () => {
      fixture.detectChanges();
      component.internalAssetName = "Test Asset";
      component.internalRotations = [
        {
          numDrivers: 6,
          heats: [{ driverIndices: [1, 2, 3, 4], group: 0 }],
          isExpanded: true,
        },
        {
          numDrivers: 4,
          heats: [{ driverIndices: [1, 2, 3, 4], group: 0 }],
          isExpanded: true,
        },
      ];

      component.save();

      expect(component.internalRotations.map((r) => r.numDrivers)).toEqual([
        4, 6,
      ]);
      expect(mockDataService.createCustomRotation).toHaveBeenCalled();
      const payload =
        mockDataService.createCustomRotation.calls.mostRecent().args[0];
      expect(payload.name).toBe("Test Asset");
      expect(payload.custom_rotations.map((r: any) => r.num_drivers)).toEqual([
        4, 6,
      ]);
    });
  });

  describe("Driver Highlighting in Custom Rotation Editor", () => {
    beforeEach(() => {
      fixture.detectChanges();
      component.internalAssetName = "Highlight Test";
      component.internalNumLanes = 4;
      component.internalRotations = [
        {
          numDrivers: 4,
          isExpanded: true,
          heats: [
            { driverIndices: [1, 2, 0, 0], group: 0 },
            { driverIndices: [3, 4, -1, 0], group: 0 },
          ],
        },
      ];
      component.updateDropListConnections();
      fixture.detectChanges();
    });

    it("should toggle a driver's highlight when its lane pill is clicked in Edit and View mode without opening the picker", () => {
      expect(component.isDriverHighlighted(1)).toBeFalse();
      expect(component.getDriverHighlightColor(1)).toBeNull();

      const pill = fixture.nativeElement.querySelector(
        "[data-testid='cell-driver-0-0']",
      ) as HTMLElement;
      expect(pill).toBeTruthy();

      // Click Driver 1 pill in Edit mode
      pill.click();
      fixture.detectChanges();

      expect(component.isDriverHighlighted(1)).toBeTrue();
      expect(component.getDriverHighlightColor(1)).toBeTruthy();
      expect(component.cellPicker).toBeNull();
      expect(
        fixture.nativeElement
          .querySelector("[data-testid='cell-driver-0-0']")
          ?.classList.contains("hl"),
      ).toBeTrue();

      const grid = fixture.nativeElement.querySelector(
        "#rotation-grid",
      ) as HTMLElement;
      expect(grid.classList.contains("has-driver-highlight")).toBeTrue();

      // Heat 1 has driver 1, Heat 2 does not
      const heatCards = fixture.debugElement.queryAll(By.css(".heat-card"));
      expect(
        heatCards[0].nativeElement.classList.contains("heat-has-highlight"),
      ).toBeTrue();
      expect(
        heatCards[1].nativeElement.classList.contains("heat-dimmed"),
      ).toBeTrue();

      // One pip in Heat 1
      expect(heatCards[0].queryAll(By.css(".heat-pip")).length).toBe(1);

      // Lane 1 of Heat 1 (driver 1) is highlighted
      const laneCell = fixture.nativeElement.querySelector(
        "[data-testid='cell-0-0']",
      ) as HTMLElement;
      expect(laneCell.classList.contains("hl")).toBeTrue();

      // In View mode, clicking a driver pill still toggles highlight off/on
      component.isEditMode = false;
      fixture.detectChanges();
      pill.click();
      fixture.detectChanges();

      expect(component.isDriverHighlighted(1)).toBeFalse();
      expect(component.hasHighlightedDrivers()).toBeFalse();
      expect(
        heatCards[0].nativeElement.classList.contains("heat-has-highlight"),
      ).toBeFalse();
      expect(grid.classList.contains("has-driver-highlight")).toBeFalse();

      pill.click();
      fixture.detectChanges();
      expect(component.isDriverHighlighted(1)).toBeTrue();
    });

    it("should toggle step-up driver highlight when its lane pill is clicked", () => {
      const stepUpPill = fixture.nativeElement.querySelector(
        "[data-testid='cell-driver-1-2']",
      ) as HTMLElement;
      expect(stepUpPill).toBeTruthy();

      // Click Step-Up 1 (ID -1)
      stepUpPill.click();
      fixture.detectChanges();

      expect(component.isDriverHighlighted(-1)).toBeTrue();
      expect(component.getDriverHighlightColor(-1)).toBeTruthy();
      expect(stepUpPill.classList.contains("hl")).toBeTrue();

      const heatCards = fixture.debugElement.queryAll(By.css(".heat-card"));
      // Heat 2 contains step-up driver -1
      expect(
        heatCards[1].nativeElement.classList.contains("heat-has-highlight"),
      ).toBeTrue();
    });

    it("should toggle driver highlight from the lane balance panel", () => {
      const balanceDrivers = fixture.debugElement.queryAll(
        By.css("#lane-balance-panel .mx-driver"),
      );
      expect(balanceDrivers.length).toBe(4);

      balanceDrivers[0].nativeElement.click();
      fixture.detectChanges();
      expect(component.isDriverHighlighted(1)).toBeTrue();
      expect(
        balanceDrivers[0].nativeElement.classList.contains("hl"),
      ).toBeTrue();

      // Click again to toggle off
      balanceDrivers[0].nativeElement.click();
      fixture.detectChanges();
      expect(component.isDriverHighlighted(1)).toBeFalse();
    });

    it("should toggle highlight on a driver pill click without leaving keyboard selection or focus", () => {
      const driverPill = fixture.nativeElement.querySelector(
        "[data-testid='cell-driver-0-0']",
      ) as HTMLElement;
      expect(driverPill.getAttribute("tabindex")).toBeNull();

      driverPill.click();
      fixture.detectChanges();

      expect(component.isDriverHighlighted(1)).toBeTrue();
      expect(component.grid.selected).toBeNull();
      expect(fixture.nativeElement.querySelector(".grid-cell.sel")).toBeNull();

      const laneCell = fixture.nativeElement.querySelector(
        "[data-testid='cell-0-0']",
      ) as HTMLElement;
      laneCell.click();
      fixture.detectChanges();
      expect(component.grid.selected).toBeNull();
    });

    it("should allow multiple drivers to be highlighted with distinct colors", () => {
      component.toggleDriverHighlight(1);
      component.toggleDriverHighlight(2);
      fixture.detectChanges();

      expect(component.isDriverHighlighted(1)).toBeTrue();
      expect(component.isDriverHighlighted(2)).toBeTrue();

      const color1 = component.getDriverHighlightColor(1);
      const color2 = component.getDriverHighlightColor(2);
      expect(color1).not.toBe(color2);

      const heatCards = fixture.debugElement.queryAll(By.css(".heat-card"));
      const pips = heatCards[0].queryAll(By.css(".heat-pip"));
      expect(pips.length).toBe(2);
    });

    it("should clear all highlights with clearDriverHighlights()", () => {
      component.toggleDriverHighlight(1);
      component.toggleDriverHighlight(3);
      expect(component.hasHighlightedDrivers()).toBeTrue();

      component.clearDriverHighlights();
      fixture.detectChanges();

      expect(component.hasHighlightedDrivers()).toBeFalse();
      expect(component.isDriverHighlighted(1)).toBeFalse();
      expect(component.isDriverHighlighted(3)).toBeFalse();
    });
  });

  describe("Lane Driver Removal via Double Click", () => {
    beforeEach(() => {
      fixture.detectChanges();
      component.internalAssetName = "Remove Driver Test";
      component.internalRotations = [
        {
          numDrivers: 4,
          isExpanded: true,
          heats: [{ driverIndices: [1, 2, 3, 4], group: 0 }],
        },
      ];
      component.updateDropListConnections();
      fixture.detectChanges();
    });

    it("should remove driver from lane and set driver index to 0", () => {
      const heat = component.internalRotations[0].heats![0];
      expect(heat.driverIndices![1]).toBe(2);

      component.removeFromHeat(component.internalRotations[0], heat, 1);
      fixture.detectChanges();

      expect(heat.driverIndices![1]).toBe(0);

      // Verify lane 2 in DOM renders as an empty cell
      const laneCell = fixture.nativeElement.querySelector(
        "[data-testid='cell-0-1']",
      ) as HTMLElement;
      expect(laneCell.classList.contains("empty")).toBeTrue();
      expect(laneCell.textContent).toContain("RD_EMPTY_LANE");
    });

    it("should empty a lane when its cell is double-clicked", () => {
      const heat = component.internalRotations[0].heats![0];
      spyOn(component, "captureState").and.callThrough();
      const laneCell = fixture.nativeElement.querySelector(
        "[data-testid='cell-0-0']",
      ) as HTMLElement;
      expect(laneCell.classList.contains("empty")).toBeFalse();

      laneCell.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
      fixture.detectChanges();

      expect(heat.driverIndices).toEqual([0, 2, 3, 4]);
      expect(laneCell.classList.contains("empty")).toBeTrue();
      expect(component.captureState).toHaveBeenCalled();
    });
  });

  describe("Custom Rotation Heat Filtering and Group Header Select", () => {
    beforeEach(() => {
      fixture.detectChanges();
      component.internalAssetName = "Filter Test";
      component.internalRotations = [
        {
          numDrivers: 4,
          isExpanded: true,
          heats: [
            { driverIndices: [1, 2, 3, 4], group: 0, step: 1 },
            { driverIndices: [1, 2, 3, 4], group: 1, step: 1 },
            {
              driverIndices: [-1, 2, 3, 4],
              group: 1,
              step: 2,
              isStepUpBoundary: true,
            },
          ],
        },
      ];
      component.updateDropListConnections();
      fixture.detectChanges();
    });

    it("should accurately report the group and step filters of a rotation", () => {
      const rot = component.internalRotations[0];
      expect(component.filters.hasGroupFilter(rot)).toBeTrue();
      expect(component.filters.hasStepFilter(rot)).toBeTrue();

      const noFilterRot = {
        numDrivers: 4,
        heats: [{ driverIndices: [1, 2, 3, 4], group: 0, step: 1 }],
      };
      expect(component.filters.hasGroupFilter(noFilterRot)).toBeFalse();
      expect(component.filters.hasStepFilter(noFilterRot)).toBeFalse();
    });

    it("should filter heats by selectedGroup and selectedStep", () => {
      const rot = component.internalRotations[0];
      expect(component.filters.heats(rot).length).toBe(3);

      component.filters.setGroup(rot, 1);
      expect(component.filters.heats(rot).length).toBe(2);
      expect(component.filters.visibleIndices(rot)).toEqual([1, 2]);

      component.filters.setStep(rot, 2);
      expect(component.filters.heats(rot).length).toBe(1);
      expect(component.filters.heats(rot)[0].step).toBe(2);
      expect(component.filters.visibleIndices(rot)).toEqual([2]);

      component.filters.clear(rot);
      expect(component.filters.heats(rot).length).toBe(3);
      expect(rot.selectedGroup).toBeNull();
      expect(rot.selectedStep).toBeNull();
    });

    it("should render only the filtered heats, keeping their true heat numbers", () => {
      const rot = component.internalRotations[0];
      component.filters.setGroup(rot, 1);
      fixture.detectChanges();

      const rows = Array.from(
        fixture.nativeElement.querySelectorAll(".heat-card"),
      ) as HTMLElement[];
      expect(rows.map((r) => r.getAttribute("data-testid"))).toEqual([
        "heat-row-1",
        "heat-row-2",
      ]);
      expect(rows[0].querySelector(".heat-title-text")?.textContent).toContain(
        "2",
      );
    });

    it("should apply a group picked in the filter bar and clear the cell selection", () => {
      const rot = component.internalRotations[0];
      component.grid.select(0, 0);
      const filterBar = fixture.debugElement.query(
        By.css("app-heats-filter-bar"),
      );
      filterBar.triggerEventHandler("groupChange", 1);
      fixture.detectChanges();

      expect(rot.selectedGroup).toBe(1);
      expect(component.grid.selected).toBeNull();
      expect(fixture.nativeElement.querySelectorAll(".heat-card").length).toBe(
        2,
      );

      filterBar.triggerEventHandler("clearFilters", undefined);
      fixture.detectChanges();
      expect(rot.selectedGroup).toBeNull();
      expect(fixture.nativeElement.querySelectorAll(".heat-card").length).toBe(
        3,
      );
    });

    it("should return the true heat index even when filtered", () => {
      const rot = component.internalRotations[0];
      const heat3 = rot.heats![2];

      component.filters.setStep(rot, 2);
      const filtered = component.filters.heats(rot);
      expect(filtered.length).toBe(1);
      expect(component.getHeatIndex(rot, filtered[0])).toBe(2);
      expect(component.getHeatIndex(rot, heat3)).toBe(2);
    });

    it("should update heat group via onHeatGroupChange from the 1-based group number", () => {
      const rot = component.internalRotations[0];
      const heat = rot.heats![0];
      expect(heat.group).toBe(0);

      component.onHeatGroupChange(rot, heat, 3); // Group 3 is index 2
      expect(heat.group).toBe(2);

      // Below 1 or not a number falls back to group 1 (index 0)
      component.onHeatGroupChange(rot, heat, 0);
      expect(heat.group).toBe(0);
      component.onHeatGroupChange(rot, heat, NaN);
      expect(heat.group).toBe(0);
    });

    it("should render labeled group selector inside left heat-name column in edit mode and static text in view mode", () => {
      const rot = component.internalRotations[0];
      const heatRow = fixture.nativeElement.querySelector(
        "[data-testid='heat-row-0']",
      ) as HTMLElement;
      const heatName = heatRow.querySelector(".heat-name") as HTMLElement;
      const heatActs = heatRow.querySelector(".heat-acts") as HTMLElement;
      const input = heatName.querySelector(
        "[data-testid='heat-group-input-0']",
      ) as HTMLInputElement;
      const label = heatName.querySelector(".heat-group-label") as HTMLElement;

      expect(input).toBeTruthy();
      expect(label).toBeTruthy();
      expect(label.textContent?.trim()).toBe("RE_GROUPS_LABEL");
      expect(heatActs.querySelector(".heat-group-input")).toBeNull();
      expect(input.value).toBe("1");

      spyOn(component, "captureState").and.callThrough();
      input.value = "2";
      input.dispatchEvent(new Event("change"));

      expect(rot.heats![0].group).toBe(1);
      expect(component.captureState).toHaveBeenCalled();

      // View mode hides the numeric input and displays static localized group text
      component.isEditMode = false;
      fixture.detectChanges();
      expect(
        heatName.querySelector("[data-testid='heat-group-input-0']"),
      ).toBeNull();
      expect(heatName.querySelector(".heat-meta")?.textContent).toContain(
        "DR_LABEL_GROUP",
      );
    });

    it("should handle dropHeat correctly when filtered", () => {
      const rot = component.internalRotations[0];
      // Filter to group 1 (which has indices 1 and 2 in rot.heats)
      component.filters.setGroup(rot, 1);
      const filtered = component.filters.heats(rot);
      expect(filtered.length).toBe(2);

      const event = {
        previousIndex: 0, // was index 1 in full list
        currentIndex: 1, // was index 2 in full list
      } as any;

      component.dropHeat(rot, event);

      // Verify reordering in full heats list
      expect(rot.heats![1].isStepUpBoundary).toBeTrue();
      expect(!!rot.heats![2].isStepUpBoundary).toBeFalse();
    });

    it("should render the heats filter bar without the step-divider switch", () => {
      const filterBar = fixture.debugElement.query(
        By.css("app-heats-filter-bar"),
      );
      expect(filterBar).toBeTruthy();
      expect(filterBar.componentInstance.showStepDividerToggle()).toBeFalse();
      expect(filterBar.componentInstance.hasStepFilter()).toBeTrue();

      const barEl = filterBar.nativeElement as HTMLElement;
      expect(barEl.querySelector(".btn-toggle-group-dividers")).toBeTruthy();
      expect(barEl.querySelector(".btn-toggle-step-dividers")).toBeNull();
    });

    it("should show group dividers only, since the grid draws its own step rows", () => {
      const rot = component.internalRotations[0];
      component.filters.toggleGroupDividers(true);
      fixture.detectChanges();

      expect(component.filters.divider(rot, 0)).toBeNull();

      const div1 = component.filters.divider(rot, 1);
      expect(div1).not.toBeNull();
      expect(div1?.groupChanged).toBeTrue();
      expect(div1?.stepChanged).toBeFalse();

      // Heat 3 only changes step: no divider from the filter view
      expect(component.filters.divider(rot, 2)).toBeNull();
      expect(
        fixture.nativeElement.querySelectorAll("app-heats-grid-divider").length,
      ).toBe(1);
      // The step boundary is drawn as the grid's own cut line instead
      expect(
        fixture.nativeElement.querySelectorAll("[data-testid='step-cutline']")
          .length,
      ).toBe(1);

      component.filters.toggleGroupDividers(false);
      fixture.detectChanges();
      expect(component.filters.showGroupDividers()).toBeFalse();
      expect(component.filters.divider(rot, 1)).toBeNull();
      expect(
        fixture.nativeElement.querySelectorAll("app-heats-grid-divider").length,
      ).toBe(0);

      component.filters.toggleGroupDividers(true);
      expect(component.filters.showGroupDividers()).toBeTrue();
      expect(component.filters.divider(rot, 1)).not.toBeNull();
    });
  });

  describe("Heat Grid", () => {
    const keydown = (key: string, target: EventTarget = window): void => {
      target.dispatchEvent(
        new KeyboardEvent("keydown", { key, bubbles: true }),
      );
      fixture.detectChanges();
    };
    const cell = (heat: number, lane: number): HTMLElement =>
      fixture.nativeElement.querySelector(
        `[data-testid='cell-${heat}-${lane}']`,
      );

    beforeEach(() => {
      fixture.detectChanges();
      // Track t2 has 4 lanes
      component.selectedTrackId = "t2";
      component.onTrackChange();
      component.internalAssetName = "Grid Test";
      component.internalRotations = [
        {
          numDrivers: 4,
          heats: [
            { driverIndices: [1, 2, 3, 4], group: 0 },
            { driverIndices: [0, 0, 0, 0], group: 0 },
          ],
        },
        {
          numDrivers: 6,
          heats: [{ driverIndices: [1, 2, 3, 4], group: 0 }],
        },
      ];
      component.selectRotation(0);
      (component as any).syncNavCardStates();
      fixture.detectChanges();
    });

    it("should render expander cards and expand/collapse via nav and title toggle", () => {
      expect(component.internalNumLanes).toBe(4);
      expect(
        fixture.nativeElement.querySelectorAll(".rotation-card").length,
      ).toBe(2);
      expect(component.nav.isOpen("rotation-card-0")).toBeTrue();
      expect(component.nav.isOpen("rotation-card-1")).toBeFalse();
      expect(fixture.nativeElement.querySelectorAll(".heat-card").length).toBe(
        2,
      );
      expect(fixture.nativeElement.querySelector("#driver-pool")).toBeNull();
      expect(fixture.nativeElement.querySelector("#step-up-pool")).toBeNull();
      expect(
        fixture.nativeElement.querySelector("#step-up-count-input"),
      ).toBeTruthy();

      // + Heat button lives at the bottom of Heat List rather than General
      expect(
        fixture.nativeElement.querySelector(
          "#rotation-general-0 #add-heat-btn",
        ),
      ).toBeNull();
      const addHeatBtn = fixture.nativeElement.querySelector(
        "#rotation-heats-0 .heats-footer-actions #add-heat-btn",
      ) as HTMLButtonElement;
      expect(addHeatBtn).toBeTruthy();
      addHeatBtn.click();
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelectorAll(".heat-card").length).toBe(
        3,
      );

      component.onRotationCardToggle(1, true);
      fixture.detectChanges();

      expect(component.activeRotationIdx).toBe(1);
      expect(component.activeRotation).toBe(component.internalRotations[1]);
      expect(component.internalRotations[1].isExpanded).toBeTrue();
      expect(component.nav.isOpen("rotation-card-1")).toBeTrue();
      expect(fixture.nativeElement.querySelectorAll(".heat-card").length).toBe(
        4,
      );
    });

    it("should render field sizes as structured tables with column headers", () => {
      const panel = fixture.nativeElement.querySelector(
        "[data-testid='field-sizes-panel']",
      ) as HTMLElement;
      expect(panel).toBeTruthy();
      const tables = panel.querySelectorAll("table.field-sizes-table");
      expect(tables.length).toBe(1);
      const headers = Array.from(tables[0].querySelectorAll("thead th")).map(
        (th) => th.textContent!.trim(),
      );
      expect(headers).toEqual([
        "AM_LABEL_NUM_DRIVERS",
        "RE_GRP_ROTATION",
        "RE_ROT_FIELD_FIT",
      ]);
      const rows = Array.from(tables[0].querySelectorAll("tbody tr"));
      expect(rows.length).toBe(7); // drivers 2..8
      expect(rows[0].textContent).toContain("2");
      expect(rows[0].textContent).toContain("RE_ROT_FIELD_EMPTY");
    });

    it("breaks each rotation card into General, Heat List, and Summary sub-expanders", () => {
      const subCards = fixture.nativeElement.querySelectorAll(
        "#rotation-card-0 .rotation-sub-card",
      );
      expect(subCards.length).toBe(3);
      expect(
        fixture.nativeElement
          .querySelector("#rotation-general-0 .card-title")
          ?.textContent?.trim(),
      ).toBe("RE_GENERAL_HEADER");
      expect(
        fixture.nativeElement
          .querySelector("#rotation-heats-0 .card-title")
          ?.textContent?.trim(),
      ).toBe("RD_WIN_HEAT_LIST");
      expect(
        fixture.nativeElement
          .querySelector("#rotation-summary-0 .card-title")
          ?.textContent?.trim(),
      ).toBe("UE_INSPECTOR_HEAT_LIST_OPTION_SUMMARY");

      // Collapsing Heat List removes its grid from DOM and updates drop targets
      component.onSubCardToggle("rotation-heats-0", false);
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector("#rotation-grid")).toBeNull();
      expect(component.heatDropListIds).toEqual([]);

      // Clicking Summary in the outline opens both rotation 1 and its Summary sub-card
      component.onSubSectionNavClick({
        id: "rotation-summary-1",
        sectionId: "rotation-card-1",
        label: "Summary",
      });
      fixture.detectChanges();
      expect(component.internalRotations[1].isExpanded).toBeTrue();
      expect(component.nav.isOpen("rotation-card-1")).toBeTrue();
      expect(component.nav.isOpen("rotation-summary-1")).toBeTrue();
      expect(fixture.nativeElement.querySelector("#rest-panel-1")).toBeTruthy();

      // Scrolling updates both the active rotation and active sub-section in LHS outline
      component.nav.activeSectionId = "rotation-card-0";
      component.nav.activeOptionId = "rotation-heats-0";
      const scroller = fixture.nativeElement.querySelector(
        ".rotation-sections-wrapper",
      ) as HTMLElement;
      component.onSectionsScroll({ target: scroller } as unknown as Event);
      fixture.detectChanges();
      expect(component.nav.activeSectionId).toBeTruthy();
    });

    it("positions the Summary card to the right of General and Heat List with vertical checks", () => {
      const body = fixture.nativeElement.querySelector(
        "#rotation-card-0 .rotation-card-body",
      ) as HTMLElement;
      const main = body.querySelector(".rotation-card-main") as HTMLElement;
      const aside = body.querySelector(
        "app-editor-section.rotation-summary-aside",
      ) as HTMLElement;

      expect(main).toBeTruthy();
      expect(aside).toBeTruthy();
      expect(main.querySelector("#rotation-general-0")).toBeTruthy();
      expect(main.querySelector("#rotation-heats-0")).toBeTruthy();
      expect(aside.querySelector("#rotation-summary-0")).toBeTruthy();

      expect(getComputedStyle(body).display).toBe("grid");
      expect(getComputedStyle(aside).position).toBe("sticky");

      const mainRect = main.getBoundingClientRect();
      const asideRect = aside.getBoundingClientRect();
      expect(asideRect.left).toBeGreaterThanOrEqual(mainRect.right);
      expect(Math.abs(asideRect.top - mainRect.top)).toBeLessThanOrEqual(1);

      const balancePanel = aside.querySelector(
        "#lane-balance-panel",
      ) as HTMLElement;
      const restPanel = aside.querySelector("#rest-panel") as HTMLElement;
      expect(restPanel.getBoundingClientRect().top).toBeGreaterThanOrEqual(
        balancePanel.getBoundingClientRect().bottom,
      );
    });

    it("uses compact labels and fits 8 lanes without horizontal scroll at 1280px", () => {
      mockTranslationService.translate.and.callFake(
        (key: string, params?: Record<string, unknown>) => {
          if (key === "RE_ROT_DRIVER_SHORT") return `D${params?.["n"] ?? ""}`;
          if (key === "RE_ROT_LANE_SHORT") return `L${params?.["lane"] ?? ""}`;
          if (key === "RE_ROT_DRIVER_N") return `Driver ${params?.["n"] ?? ""}`;
          if (key === "DR_LABEL_LANE") return `Lane ${params?.["lane"] ?? ""}`;
          if (key === "RD_HEAT") return "Heat";
          if (key === "RE_GROUPS_LABEL") return "Group";
          return key;
        },
      );

      try {
        const pageContainer = fixture.nativeElement.querySelector(
          ".page-container",
        ) as HTMLElement;
        pageContainer.style.width = "1280px";

        component.selectedTrack = {
          entityId: "t-8",
          name: "8 Lane Track",
          lanes: Array.from({ length: 8 }, (_, i) => ({
            backgroundColor: "#3b82f6",
            foregroundColor: "#ffffff",
            length: 100,
            objectId: `l-${i}`,
          })),
        } as any;
        component.internalNumLanes = 8;
        component.internalRotations = [
          {
            numDrivers: 10,
            isExpanded: true,
            heats: [
              { driverIndices: [1, 2, 3, 4, 5, 6, 7, 0], group: 0 },
              { driverIndices: [8, 9, 10, 1, 2, 3, 4, 5], group: 0 },
            ],
          },
        ];
        component.syncNavCardStates();
        fixture.detectChanges();

        const gridWrap = fixture.nativeElement.querySelector(
          "#rotation-grid",
        ) as HTMLElement;
        expect(gridWrap.classList.contains("compact-lanes")).toBeTrue();

        const laneHeaders = Array.from(
          gridWrap.querySelectorAll(".gh-lane"),
        ) as HTMLElement[];
        expect(laneHeaders.map((h) => h.textContent?.trim())).toEqual([
          "L1",
          "L2",
          "L3",
          "L4",
          "L5",
          "L6",
          "L7",
          "L8",
        ]);

        expect(
          fixture.nativeElement
            .querySelector("[data-testid='cell-driver-0-0'] .cell-value")
            ?.textContent?.trim(),
        ).toBe("D1");
        expect(
          fixture.nativeElement
            .querySelector("[data-testid='cell-0-0']")
            ?.getAttribute("title"),
        ).toBe("Driver 1");
        expect(
          fixture.nativeElement
            .querySelector("[data-testid='cell-0-7'] .cell-value")
            ?.textContent?.trim(),
        ).toBe("-");

        const restGrid = fixture.nativeElement.querySelector(
          "#rest-panel .rest-grid",
        ) as HTMLElement;
        expect(restGrid.classList.contains("compact-summary")).toBeTrue();
        expect(restGrid.querySelector(".mx-driver")?.textContent?.trim()).toBe(
          "D1",
        );

        expect(gridWrap.scrollWidth).toBeLessThanOrEqual(gridWrap.clientWidth);

        const cellValues = Array.from(
          gridWrap.querySelectorAll(".cell-value"),
        ) as HTMLElement[];
        expect(cellValues.length).toBeGreaterThan(0);
        for (const cv of cellValues) {
          expect(cv.scrollWidth).toBeLessThanOrEqual(cv.clientWidth);
        }
      } finally {
        mockTranslationService.translate.and.callFake((key: string) => key);
      }
    });

    it("keeps cellPicker open on zero-delta scroll jitter and closes on real scroll", () => {
      const scroller = fixture.nativeElement.querySelector(
        ".rotation-sections-wrapper",
      ) as HTMLElement;
      Object.defineProperty(scroller, "scrollTop", {
        value: 100,
        writable: true,
        configurable: true,
      });

      cell(1, 0).click();
      expect(component.cellPicker).not.toBeNull();

      // Zero or <=4px scroll jitter preserves the newly opened popover
      scroller.scrollTop = 102;
      component.onSectionsScroll({ target: scroller } as unknown as Event);
      expect(component.cellPicker).not.toBeNull();

      // Real scroll (>4px) closes the popover
      scroller.scrollTop = 120;
      component.onSectionsScroll({ target: scroller } as unknown as Event);
      expect(component.cellPicker).toBeNull();
    });

    it("opens anchored cell driver picker popover to assign or swap drivers in any heat", () => {
      const rot = component.internalRotations[0];
      expect(
        fixture.nativeElement.querySelector(
          "[data-testid='cell-picker-popover']",
        ),
      ).toBeNull();

      cell(1, 0).click();
      fixture.detectChanges();

      const popover = fixture.nativeElement.querySelector(
        "[data-testid='cell-picker-popover']",
      ) as HTMLElement;
      expect(popover).toBeTruthy();
      expect(component.isCellPickerOpen(0, 1, 0)).toBeTrue();

      const d2Btn = popover.querySelector(
        "[data-testid='picker-driver-2']",
      ) as HTMLButtonElement;
      expect(d2Btn).toBeTruthy();
      d2Btn.click();
      fixture.detectChanges();

      expect(rot.heats![1].driverIndices).toEqual([2, 0, 0, 0]);
      expect(
        fixture.nativeElement.querySelector(
          "[data-testid='cell-picker-popover']",
        ),
      ).toBeNull();

      // Clicking cell driver pill highlights Driver 1 without opening picker or setting keyboard selection
      const driverPill = cell(0, 0).querySelector(
        "[data-testid='cell-driver-0-0']",
      ) as HTMLElement;
      driverPill.click();
      fixture.detectChanges();
      expect(component.isDriverHighlighted(1)).toBeTrue();
      expect(component.cellPicker).toBeNull();
      expect(component.grid.selected).toBeNull();
      expect(fixture.nativeElement.querySelector(".grid-cell.sel")).toBeNull();

      // Clicking the cell picker button lists only available drivers (not drivers already in the heat) and closes cleanly
      const pickerBtn = cell(0, 0).querySelector(
        "[data-testid='cell-picker-btn-0-0']",
      ) as HTMLButtonElement;
      expect(pickerBtn).toBeTruthy();
      pickerBtn.click();
      fixture.detectChanges();
      const opts = component.getCellPickerOptions();
      expect(opts.available).toEqual([]);
      expect(
        fixture.nativeElement.querySelector(
          "[data-testid='cell-picker-popover'] [data-testid='picker-driver-2']",
        ),
      ).toBeNull();
      const closeBtn = fixture.nativeElement.querySelector(
        "[data-testid='cell-picker-close-btn']",
      ) as HTMLButtonElement;
      closeBtn.click();
      fixture.detectChanges();
      expect(component.cellPicker).toBeNull();

      // Opens upward when near the bottom of the viewport
      const targetCell = cell(1, 0);
      spyOn(targetCell, "getBoundingClientRect").and.returnValue({
        top: window.innerHeight - 60,
        bottom: window.innerHeight - 20,
        left: 200,
        right: 320,
        width: 120,
        height: 40,
        x: 200,
        y: window.innerHeight - 60,
        toJSON: () => ({}),
      } as DOMRect);
      component.onCellClick(0, 1, 0, {
        currentTarget: targetCell,
      } as unknown as MouseEvent);
      fixture.detectChanges();
      expect(component.cellPicker?.openUpward).toBeTrue();
    });

    it("should connect open rotation lanes as drop targets", () => {
      expect(component.heatDropListIds).toContain("rot-0-heat-1-lane-3");
      expect(component.heatDropListIds).not.toContain("rot-1-heat-0-lane-0");

      component.onRotationCardToggle(1, true);
      expect(component.heatDropListIds).toContain("rot-1-heat-0-lane-0");
    });

    it("should clear the cell selection and clamp the index when switching active rotation", () => {
      component.grid.select(0, 1);
      component.selectRotation(1);
      expect(component.grid.selected).toBeNull();

      component.selectRotation(5);
      expect(component.activeRotationIdx).toBe(1);
      component.selectRotation(-3);
      expect(component.activeRotationIdx).toBe(0);
    });

    it("should keep a valid rotation active after removing a rotation", () => {
      component.selectRotation(1);
      component.removeRotation(1);
      expect(component.internalRotations.length).toBe(1);
      expect(component.activeRotationIdx).toBe(0);
      expect(component.activeRotation).toBe(component.internalRotations[0]);
    });

    it("should append and open the new rotation card at the bottom when Add Rotation is clicked", () => {
      expect(
        fixture.nativeElement.querySelector(
          "#rotation-setup-section #add-rotation-btn",
        ),
      ).toBeNull();
      const addFooterBtn = fixture.nativeElement.querySelector(
        "#add-rotation-footer-btn",
      ) as HTMLButtonElement;
      expect(addFooterBtn).toBeTruthy();
      addFooterBtn.click();
      fixture.detectChanges();

      expect(component.internalRotations.map((r) => r.numDrivers)).toEqual([
        4, 6, 7,
      ]);
      expect(component.activeRotation?.numDrivers).toBe(7);
      expect(component.activeRotationIdx).toBe(2);
      expect(component.nav.isOpen("rotation-card-2")).toBeTrue();
    });

    it("should fill the open rotation using selected default rotation from server preview", () => {
      const rot = component.internalRotations[0];
      spyOn(component, "captureState").and.callThrough();
      component.grid.select(1, 1);

      mockDataService.previewHeats.and.returnValue(
        of({
          heats: [
            {
              group: 0,
              step: 1,
              isStepUpBoundary: false,
              lanes: [
                { driverNumber: 1 },
                { driverNumber: 2 },
                { driverNumber: 3 },
                { driverNumber: 4 },
              ],
            },
            {
              group: 0,
              step: 1,
              isStepUpBoundary: false,
              lanes: [
                { driverNumber: 4 },
                { driverNumber: 1 },
                { driverNumber: 2 },
                { driverNumber: 3 },
              ],
            },
            {
              group: 0,
              step: 1,
              isStepUpBoundary: false,
              lanes: [
                { driverNumber: 3 },
                { driverNumber: 4 },
                { driverNumber: 1 },
                { driverNumber: 2 },
              ],
            },
            {
              group: 0,
              step: 1,
              isStepUpBoundary: false,
              lanes: [
                { driverNumber: 2 },
                { driverNumber: 3 },
                { driverNumber: 4 },
                { driverNumber: 1 },
              ],
            },
          ],
        }),
      );

      const fillBtn = fixture.nativeElement.querySelector(
        "#fill-round-robin-btn",
      ) as HTMLButtonElement;
      expect(fillBtn).toBeTruthy();
      fillBtn.click();
      fixture.detectChanges();

      expect(mockDataService.previewHeats).toHaveBeenCalledWith(
        component.selectedTrackId,
        "RoundRobin",
        rot.numDrivers,
        0,
        [],
        "",
        [],
        1,
        false,
        null,
        0,
        false,
        false,
        false,
        component.internalNumLanes,
      );
      expect(rot.heats!.map((h) => h.driverIndices)).toEqual([
        [1, 2, 3, 4],
        [4, 1, 2, 3],
        [3, 4, 1, 2],
        [2, 3, 4, 1],
      ]);
      expect(component.isRotationEqual(rot)).toBeTrue();
      expect(component.hasValidationErrors()).toBeFalse();
      expect(component.grid.selected).toBeNull();
      expect(component.captureState).toHaveBeenCalled();
      expect(fixture.nativeElement.querySelectorAll(".heat-card").length).toBe(
        4,
      );
      expect(component.heatDropListIds).toContain("rot-0-heat-3-lane-3");
    });

    it("should support filling with any built-in default rotation type and handle server errors", () => {
      const rot = component.internalRotations[0];
      expect(component.getFillRotationType(0)).toBe("RoundRobin");
      expect(component.longestFillRotationLabel().length).toBeGreaterThan(0);

      for (const rotationType of [
        "FriendlyRoundRobin",
        "EuropeanRoundRobin",
        "SingleHeat",
        "SingleHeatSolo",
        "SingleHeatSoloAllLanes",
      ]) {
        component.setFillRotationType(0, rotationType);
        expect(component.getFillRotationType(0)).toBe(rotationType);

        mockDataService.previewHeats.calls.reset();
        mockDataService.previewHeats.and.returnValue(
          of({
            heats: [
              {
                group: 0,
                step: 1,
                isStepUpBoundary: false,
                lanes: [
                  { driverNumber: 1 },
                  { driverNumber: 0 },
                  { driverNumber: 2 },
                  { driverNumber: 0 },
                ],
              },
            ],
          }),
        );

        component.fillRotation(rot, 0);
        expect(mockDataService.previewHeats).toHaveBeenCalledWith(
          component.selectedTrackId,
          rotationType,
          rot.numDrivers,
          0,
          [],
          "",
          [],
          1,
          false,
          null,
          0,
          false,
          false,
          false,
          component.internalNumLanes,
        );
        expect(rot.heats!.map((h) => h.driverIndices)).toEqual([[1, 0, 2, 0]]);
        expect(component.isFillingRotation).toBeFalse();
      }

      // Server error clears busy flag without overwriting existing heats
      const { throwError } = require("rxjs");
      mockDataService.previewHeats.and.returnValue(
        throwError(() => new Error("Preview failed")),
      );
      component.fillRotation(rot, 0);
      expect(component.isFillingRotation).toBeFalse();
      expect(rot.heats!.length).toBe(1);
      expect(mockLoggerService.error).toHaveBeenCalled();
    });

    it("should ignore keyboard navigation, digit typing, and Delete in the rotation grid", () => {
      const rot = component.internalRotations[0];

      cell(1, 2).click();
      fixture.detectChanges();
      expect(component.grid.selected).toBeNull();
      expect(fixture.nativeElement.querySelector(".grid-cell.sel")).toBeNull();

      // Escape closes the open picker cleanly
      expect(component.cellPicker).not.toBeNull();
      keydown("Escape");
      fixture.detectChanges();
      expect(component.cellPicker).toBeNull();

      keydown("3");
      keydown("ArrowRight");
      keydown("ArrowDown");
      keydown("Delete");
      expect(rot.heats![1].driverIndices).toEqual([0, 0, 0, 0]);
      expect(rot.heats![0].driverIndices).toEqual([1, 2, 3, 4]);
      expect(component.grid.selected).toBeNull();
    });

    it("should display driver lane assignments as 'Driver X' using RE_ROT_DRIVER_N", () => {
      mockTranslationService.translate.and.callFake(
        (key: string, params?: Record<string, unknown>) => {
          if (key === "RE_ROT_DRIVER_N") {
            return `Driver ${params?.["n"]}`;
          }
          return key;
        },
      );
      fixture.detectChanges();

      expect(cell(0, 0).querySelector(".cell-value")?.textContent?.trim()).toBe(
        "Driver 1",
      );
      expect(cell(0, 0).getAttribute("title")).toBe("Driver 1");
      expect(cell(0, 3).querySelector(".cell-value")?.textContent?.trim()).toBe(
        "Driver 4",
      );
      expect(cell(1, 0).querySelector(".cell-value")?.textContent?.trim()).toBe(
        "RD_EMPTY_LANE",
      );
      expect(cell(0, 0).querySelector(".cell-picker-caret")).toBeTruthy();

      component.isEditMode = false;
      fixture.detectChanges();
      expect(cell(0, 0).querySelector(".cell-picker-caret")).toBeNull();
    });

    it("should swap two populated lane cells via drag and drop even with selectable driver pills", () => {
      const rot = component.internalRotations[0];
      const dragEvent = () => ({
        preventDefault: jasmine.createSpy("preventDefault"),
        dataTransfer: null,
      });
      const sourceCell = fixture.debugElement.query(
        By.css("[data-testid='cell-0-0']"),
      );
      const targetCell = fixture.debugElement.query(
        By.css("[data-testid='cell-0-2']"),
      );

      expect(sourceCell.attributes["draggable"]).toBe("true");
      expect(
        sourceCell.query(By.css("[data-testid='cell-driver-0-0']")),
      ).toBeTruthy();

      sourceCell.triggerEventHandler("dragstart", dragEvent());
      const drop = dragEvent();
      targetCell.triggerEventHandler("drop", drop);
      fixture.detectChanges();

      expect(rot.heats![0].driverIndices).toEqual([3, 2, 1, 4]);
      expect(drop.preventDefault).toHaveBeenCalled();
      expect(component.grid.drag).toBeNull();
      expect(component.grid.selected).toBeNull();
    });

    it("should list the drivers who sit out each heat below the heat row as Driver X", () => {
      mockTranslationService.translate.and.callFake(
        (key: string, params?: Record<string, unknown>) => {
          if (key === "RE_ROT_DRIVER_N") {
            return `Driver ${params?.["n"]}`;
          }
          return key;
        },
      );
      fixture.detectChanges();

      const sitsOutRow = (row: number): HTMLElement | null =>
        fixture.nativeElement.querySelector(
          `[data-testid='heat-row-${row}'] [data-testid='sits-out-${row}']`,
        );
      const sitsOut = (row: number): string[] =>
        Array.from(
          fixture.nativeElement.querySelectorAll(
            `[data-testid='heat-row-${row}'] [data-testid='sits-out-${row}'] .sits-out-chip`,
          ),
        ).map((s) => (s as HTMLElement).textContent!.trim());

      expect(sitsOutRow(0)).toBeNull();
      expect(sitsOut(1)).toEqual([
        "Driver 1",
        "Driver 2",
        "Driver 3",
        "Driver 4",
      ]);

      component.onRotationCardToggle(0, false);
      component.onRotationCardToggle(1, true);
      component.selectRotation(1);
      fixture.detectChanges();
      expect(sitsOut(0)).toEqual(["Driver 5", "Driver 6"]);

      // Clicking a sit-out chip highlights that driver
      const firstChip = sitsOutRow(0)!.querySelector(
        ".sits-out-chip",
      ) as HTMLElement;
      firstChip.click();
      fixture.detectChanges();
      expect(component.isDriverHighlighted(5)).toBeTrue();
      expect(firstChip.classList.contains("hl")).toBeTrue();
    });

    it("should collapse and expand all sit-out sections via the global toggle and per-heat toggle", () => {
      component.onRotationCardToggle(0, false);
      component.onRotationCardToggle(1, true);
      component.selectRotation(1);
      component.addHeat(component.internalRotations[1]);
      fixture.detectChanges();

      const toggleAllBtn = fixture.nativeElement.querySelector(
        "app-heats-filter-bar #toggle-all-sitouts-btn",
      ) as HTMLButtonElement;
      expect(toggleAllBtn).toBeTruthy();
      expect(toggleAllBtn.getAttribute("aria-label")).toBe(
        "RD_COLLAPSE_ALL_SIT_OUTS",
      );
      expect(toggleAllBtn.getAttribute("aria-expanded")).toBe("true");
      expect(toggleAllBtn.textContent).toContain("unfold_less");
      expect(toggleAllBtn.textContent).toContain("RD_COLLAPSE_ALL_SIT_OUTS");
      expect(fixture.nativeElement.querySelectorAll(".sits-out").length).toBe(
        2,
      );

      toggleAllBtn.click();
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelectorAll(".sits-out").length).toBe(
        0,
      );
      expect(
        fixture.nativeElement.querySelectorAll(".sits-out-row.is-collapsed")
          .length,
      ).toBe(2);
      expect(toggleAllBtn.getAttribute("aria-label")).toBe(
        "RD_EXPAND_ALL_SIT_OUTS",
      );
      expect(toggleAllBtn.getAttribute("aria-expanded")).toBe("false");
      expect(toggleAllBtn.textContent).toContain("unfold_more");

      // Expand one heat individually
      const firstToggle = fixture.nativeElement.querySelector(
        ".sits-out-toggle",
      ) as HTMLButtonElement;
      firstToggle.click();
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelectorAll(".sits-out").length).toBe(
        1,
      );
      expect(toggleAllBtn.getAttribute("aria-label")).toBe(
        "RD_COLLAPSE_ALL_SIT_OUTS",
      );
      expect(toggleAllBtn.getAttribute("aria-expanded")).toBe("true");

      // Collapse all again, then expand all
      toggleAllBtn.click();
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelectorAll(".sits-out").length).toBe(
        0,
      );
      toggleAllBtn.click();
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelectorAll(".sits-out").length).toBe(
        2,
      );
    });

    it("should place a sit-out driver dragged into the heat grid as if from the drivers list", () => {
      const rot = component.internalRotations[1];
      component.onRotationCardToggle(0, false);
      component.onRotationCardToggle(1, true);
      component.selectRotation(1);
      fixture.detectChanges();

      const dragEvent = () => ({
        preventDefault: jasmine.createSpy("preventDefault"),
        dataTransfer: null,
      });
      const sitOutChip = fixture.debugElement.query(
        By.css("[data-testid='sits-out-driver-5']"),
      );
      expect(sitOutChip).toBeTruthy();
      expect(sitOutChip.attributes["draggable"]).toBe("true");

      const target = fixture.debugElement.query(
        By.css("[data-testid='cell-0-2']"),
      );

      sitOutChip.triggerEventHandler("dragstart", dragEvent());
      const drop = dragEvent();
      target.triggerEventHandler("drop", drop);
      fixture.detectChanges();

      expect(rot.heats![0].driverIndices).toEqual([1, 2, 5, 4]);
      expect(drop.preventDefault).toHaveBeenCalled();
      expect(component.grid.drag).toBeNull();
      expect(component.grid.selected).toBeNull();
    });

    it("should end a step at a heat with the boundary button and remove it again", () => {
      const rot = component.internalRotations[0];
      const badges = fixture.nativeElement.querySelectorAll(".boundary-badge");
      // No boundary button below the last heat
      expect(badges.length).toBe(1);
      expect(
        fixture.nativeElement.querySelector("[data-testid='step-cutline']"),
      ).toBeNull();

      mockDataService.createCustomRotation.calls.reset();
      (badges[0] as HTMLButtonElement).click();
      fixture.detectChanges();

      expect(rot.heats![0].isStepUpBoundary).toBeTrue();
      expect(rot.heats![0].step).toBe(1);
      expect(rot.heats![1].step).toBe(2);
      // The edit is recorded and auto-saved
      expect(mockDataService.createCustomRotation).toHaveBeenCalled();

      const cutline = fixture.nativeElement.querySelector(
        "[data-testid='step-cutline']",
      ) as HTMLElement;
      expect(cutline).toBeTruthy();
      expect(cutline.textContent).toContain("RE_ROT_STEP_ENDS");
      expect(fixture.nativeElement.querySelector(".boundary-badge")).toBeNull();
      expect(
        fixture.nativeElement.querySelector(".heat-meta")?.textContent,
      ).toContain("RD_STEP_LADDER_STEP");

      (cutline.querySelector(".cutline-remove") as HTMLButtonElement).click();
      fixture.detectChanges();

      expect(rot.heats![0].isStepUpBoundary).toBeFalse();
      expect(rot.heats![1].step).toBe(1);
      expect(
        fixture.nativeElement.querySelector("[data-testid='step-cutline']"),
      ).toBeNull();
    });

    it("provides section-level guided tour steps for Custom Rotation Editor", () => {
      const steps = component.getHelpSteps();
      expect(steps.length).toBe(8);
      expect(steps[0].title).toBe("CRE_HELP_WELCOME_TITLE");
      expect(steps[0].content).toBe("CRE_HELP_WELCOME_CONTENT");
      expect(steps[0].position).toBe("center");
      expect(steps[1].selector).toBe("#editor-object-nav");
      expect(steps[2].selector).toBe("#edit-track-btn");
      expect(steps[3].selector).toBe("#custom-rotation-config-panel");
      expect(steps[4].selector).toBe("#rotation-setup-section");
      expect(steps[5].selector).toBe("#rotation-general-0");
      expect(steps[6].selector).toBe("#rotation-heats-0");
      expect(steps[7].selector).toBe("#rotation-summary-0");

      // Verify onEnter expands the corresponding sub-section card
      component.internalRotations[0].isExpanded = false;
      component.nav.setOpen("rotation-card-0", false);
      steps[6].onEnter?.();
      expect(component.internalRotations[0].isExpanded).toBeTrue();
      expect(component.nav.isOpen("rotation-card-0")).toBeTrue();
      expect(component.nav.isOpen("rotation-heats-0")).toBeTrue();

      steps[7].onEnter?.();
      expect(component.nav.isOpen("rotation-summary-0")).toBeTrue();

      // When no rotations exist in the set, omits rotation card sub-steps
      component.internalRotations = [];
      const noRotationSteps = component.getHelpSteps();
      expect(noRotationSteps.length).toBe(5);
      expect(noRotationSteps[4].selector).toBe("#rotation-setup-section");
    });

    it("trims rotation asset name on blur", () => {
      component.onInputFocus();
      component.internalAssetName = "  Club Rotation  ";
      component.onNameBlur();
      expect(component.internalAssetName).toBe("Club Rotation");
    });
  });
});
