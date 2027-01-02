import { CUSTOM_ELEMENTS_SCHEMA, Pipe, PipeTransform } from "@angular/core";
import {
  ComponentFixture,
  fakeAsync,
  TestBed,
  tick,
} from "@angular/core/testing";
import { FormsModule } from "@angular/forms";
import { By } from "@angular/platform-browser";
import { ActivatedRoute, Router } from "@angular/router";
import { BehaviorSubject, of } from "rxjs";
import { AnalyticsService } from "@app/analytics.service";
import { DataService } from "@app/data.service";
import {
  ConnectionMonitorService,
  ConnectionState,
} from "@app/services/connection-monitor.service";
import { HelpService } from "@app/services/help.service";
import { RaceConnectionService } from "@app/services/race-connection.service";
import { SettingsService } from "@app/services/settings.service";
import { TranslationService } from "@app/services/translation.service";
import { GuideStepTestHelper } from "@app/testing/guide-step-test.helper";
import {
  mockAnalyticsService,
  mockDataService,
  mockRouter,
  mockSettingsService,
  mockTranslationService,
  resetMocks,
} from "@app/testing/unit-test-mocks";

import {
  ASSET_MANAGER_FILTER_STORAGE_KEY,
  ASSET_MANAGER_LAYOUT_STORAGE_KEY,
  ASSET_MANAGER_STATS_COLLAPSED_STORAGE_KEY,
  AssetManagerComponent,
  AssetView,
} from "./asset-manager.component";

@Pipe({ name: "translate" })
class MockTranslatePipe implements PipeTransform {
  transform(value: string): string {
    return value;
  }
}

import { MOCK_ASSETS } from "@app/testing/data/assets_data";
import { deepCopy } from "@app/utils/clone.utils";

describe("AssetManagerComponent", () => {
  let component: AssetManagerComponent;
  let fixture: ComponentFixture<AssetManagerComponent>;
  let _dataService: any;
  let connectionStateSubject: BehaviorSubject<ConnectionState>;
  let mockConnectionMonitor: jasmine.SpyObj<ConnectionMonitorService>;
  let _mockHelpService: jasmine.SpyObj<HelpService>;
  let mockActivatedRoute: any;

  beforeEach(async () => {
    mockActivatedRoute = {
      snapshot: {
        queryParamMap: {
          get: jasmine.createSpy("get").and.returnValue(null),
        },
      },
      queryParams: of({ help: "false" }),
    };
    mockTranslationService.translate.and.callFake((key: string) => key);

    connectionStateSubject = new BehaviorSubject<ConnectionState>(
      ConnectionState.CONNECTED,
    );
    mockConnectionMonitor = jasmine.createSpyObj("ConnectionMonitorService", [
      "startMonitoring",
      "stopMonitoring",
      "checkConnection",
    ]);
    Object.defineProperty(mockConnectionMonitor, "connectionState$", {
      get: () => connectionStateSubject.asObservable(),
    });
    mockConnectionMonitor.checkConnection.and.returnValue(of(true));

    const mockRaceConnectionService = jasmine.createSpyObj(
      "RaceConnectionService",
      ["connect", "disconnect"],
    );

    await TestBed.configureTestingModule({
      imports: [FormsModule, AssetManagerComponent, MockTranslatePipe],
      providers: [
        { provide: DataService, useValue: mockDataService },
        { provide: TranslationService, useValue: mockTranslationService },
        { provide: Router, useValue: mockRouter },
        { provide: ConnectionMonitorService, useValue: mockConnectionMonitor },
        {
          provide: HelpService,
          useValue: jasmine.createSpyObj("HelpService", ["startGuide"], {
            isVisible$: of(false),
            currentStep$: of(null),
            hasNext$: of(false),
            hasPrevious$: of(false),
          }),
        },
        { provide: AnalyticsService, useValue: mockAnalyticsService },
        { provide: SettingsService, useValue: mockSettingsService },
        { provide: RaceConnectionService, useValue: mockRaceConnectionService },
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();
  });

  afterEach(() => {
    resetMocks();
    localStorage.removeItem(ASSET_MANAGER_FILTER_STORAGE_KEY);
    localStorage.removeItem("am_filter_type");
    localStorage.removeItem(ASSET_MANAGER_LAYOUT_STORAGE_KEY);
    localStorage.removeItem(ASSET_MANAGER_STATS_COLLAPSED_STORAGE_KEY);
    localStorage.removeItem("am_current_folder");
    localStorage.removeItem("am_flatten_folders");
  });

  beforeEach(() => {
    localStorage.removeItem(ASSET_MANAGER_FILTER_STORAGE_KEY);
    localStorage.removeItem("am_filter_type");
    localStorage.removeItem(ASSET_MANAGER_LAYOUT_STORAGE_KEY);
    localStorage.removeItem(ASSET_MANAGER_STATS_COLLAPSED_STORAGE_KEY);
    localStorage.removeItem("am_current_folder");
    localStorage.removeItem("am_flatten_folders");
    fixture = TestBed.createComponent(AssetManagerComponent);
    component = fixture.componentInstance;
    _dataService = TestBed.inject(DataService);

    // Default mock returns
    mockDataService.listAssets.and.returnValue(of(MOCK_ASSETS));
    mockDataService.deleteAsset.and.returnValue(of(true));
    mockDataService.renameAsset.and.returnValue(of(true));

    fixture.detectChanges();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("should configure manager header with asset set toolbar actions and without generic add", () => {
    const headerEl = fixture.debugElement.query(By.css("app-manager-header"));
    expect(headerEl).toBeTruthy();
    expect(headerEl.componentInstance.showAdd()).toBeFalse();
    expect(headerEl.componentInstance.showNewImageSet()).toBeTrue();
    expect(headerEl.componentInstance.showNewAudioSet()).toBeTrue();

    const imgBtn = fixture.nativeElement.querySelector(
      "#toolbar-container #btn-new-image-set",
    ) as HTMLButtonElement;
    const audioBtn = fixture.nativeElement.querySelector(
      "#toolbar-container #btn-new-audio-set",
    ) as HTMLButtonElement;
    expect(imgBtn).toBeTruthy();
    expect(audioBtn).toBeTruthy();
    expect(
      fixture.nativeElement.querySelector(
        "#asset-creation-actions #btn-new-image-set",
      ),
    ).toBeNull();
    expect(
      fixture.nativeElement.querySelector(
        "#asset-creation-actions #btn-new-audio-set",
      ),
    ).toBeNull();

    imgBtn.click();
    expect(component.showImageSetEditor).toBeTrue();

    audioBtn.click();
    expect(component.showAudioSetEditor).toBeTrue();
  });

  it("should filter assets by type", () => {
    component.assets = deepCopy(MOCK_ASSETS);

    component.setFilterType("image");
    expect(component.filterType).toBe("image");
    expect(component.filteredAssets.length).toBe(4);
    expect(component.filteredAssets[0].type).toBe("image");

    component.setFilterType("audio");
    expect(component.filterType).toBe("audio");
    expect(component.filteredAssets.length).toBe(1);
    expect(component.filteredAssets[0].type).toBe("audio");

    component.setFilterType("image_set");
    expect(component.filterType).toBe("image_set");
    expect(component.filteredAssets.length).toBe(1);

    component.setFilterType("audio_set");
    expect(component.filterType).toBe("audio_set");
    // Assuming MOCK_ASSETS has an audio_set or we add one
    expect(
      component.filteredAssets.every((a) => a.type === "audio_set"),
    ).toBeTrue();
  });

  it("should filter and play assets with type 'audio'", () => {
    component.assets = [
      {
        id: "a1",
        name: "Yellow Flag",
        type: "audio",
        size: "10 KB",
        url: "/assets/test.wav",
      },
    ];

    component.setFilterType("sound");
    expect(component.filteredAssets.length).toBe(1);
    expect(component.soundCount).toBe(1);

    spyOn<any>(component, "playUrl").and.returnValue(Promise.resolve());
    component.playAsset(component.assets[0]);
    expect(component.currentlyPlayingAsset).toBe(component.assets[0]);
  });

  it("should exclude image_sets when filtering by image", () => {
    component.assets = deepCopy(MOCK_ASSETS);

    component.setFilterType("image");
    expect(component.filteredAssets.length).toBe(4);
    expect(component.filteredAssets[0].type).toBe("image");
    expect(
      component.filteredAssets.some((a) => a.type === "image_set"),
    ).toBeFalse();
  });

  it("should filter assets by name", () => {
    component.assets = deepCopy(MOCK_ASSETS);

    component.filterName = "Red";
    expect(component.filteredAssets.length).toBe(2);
    expect(
      component.filteredAssets.some((a) => a.name === "RedCar"),
    ).toBeTrue();
    expect(
      component.filteredAssets.some((a) => a.name === "Start Lamp Red"),
    ).toBeTrue();
  });

  it("should open delete confirmation modal", () => {
    component.onDelete("a1");
    expect(component.assetsToDeleteIds).toEqual(["a1"]);
    expect(component.showDeleteConfirm).toBeTrue();
  });

  it("should delete asset on confirmation", () => {
    component.assetsToDeleteIds = ["a1"];
    component.showDeleteConfirm = true;
    mockDataService.deleteAsset.and.returnValue(of(true));

    component.onConfirmDelete();

    expect(mockDataService.deleteAsset).toHaveBeenCalledWith("a1");
    expect(mockDataService.listAssets).toHaveBeenCalled();
    expect(component.showDeleteConfirm).toBeFalse();
    expect(component.assetsToDeleteIds).toEqual([]);
  });

  it("should close modal on cancel", () => {
    component.assetsToDeleteIds = ["a1"];
    component.showDeleteConfirm = true;
    component.onCancelDelete();
    expect(component.showDeleteConfirm).toBeFalse();
    expect(component.assetsToDeleteIds).toEqual([]);
  });

  it("should rename an asset", () => {
    component.assets = deepCopy(MOCK_ASSETS);
    const asset = component.assets[0];

    // Start editing
    component.startEditing("a1");
    expect(asset.editMode).toBeTrue();

    // Save
    const newName = "NewName";
    component.saveName("a1", newName);

    expect(mockDataService.renameAsset).toHaveBeenCalledWith("a1", newName);
    expect(mockDataService.listAssets).toHaveBeenCalled();
  });

  it("should disable draggable on image card during edit mode to allow mouse text selection", () => {
    component.assets = [
      {
        id: "a1",
        name: "RedCar",
        type: "image",
        size: "150 KB",
        url: "assets/images/red_car.png",
        editMode: false,
        selected: false,
      },
    ];
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const a1Card = compiled.querySelector(".asset-card") as HTMLElement;
    expect(a1Card).toBeTruthy();

    // Initial state: image card a1 is draggable
    expect(a1Card.getAttribute("draggable")).toBe("true");

    // Enter edit mode
    component.startEditing("a1");
    fixture.detectChanges();

    // In edit mode: draggable must be false so mouse drag performs text selection instead of moving asset
    expect(a1Card.getAttribute("draggable")).toBe("false");
    const nameInput = a1Card.querySelector(".name-input") as HTMLInputElement;
    expect(nameInput).toBeTruthy();
    expect(nameInput.getAttribute("draggable")).toBe("false");
  });

  it("should close edit mode on other assets when editing a different asset", () => {
    component.assets = deepCopy(MOCK_ASSETS);
    component.startEditing("a1");
    expect(component.assets.find((a) => a.id === "a1")?.editMode).toBeTrue();

    component.startEditing("a2");
    expect(component.assets.find((a) => a.id === "a1")?.editMode).toBeFalse();
    expect(component.assets.find((a) => a.id === "a2")?.editMode).toBeTrue();
  });

  it("should prevent asset drag in edit mode and support folder drag for all asset types", () => {
    const mockDataTransfer = {
      setData: jasmine.createSpy("setData"),
    };
    const mockEvent = {
      dataTransfer: mockDataTransfer,
      preventDefault: jasmine.createSpy("preventDefault"),
    } as unknown as DragEvent;

    const imageAsset: AssetView = {
      id: "img1",
      name: "Image 1",
      type: "image",
      size: "100 KB",
      url: "assets/images/img1.png",
      editMode: false,
    };

    // When editMode is false: sets folder-drag ids and text/plain url for images
    component.onAssetDragStart(mockEvent, imageAsset);
    expect(mockDataTransfer.setData).toHaveBeenCalledWith(
      "application/x-rc-asset-ids",
      JSON.stringify(["img1"]),
    );
    expect(mockDataTransfer.setData).toHaveBeenCalledWith(
      "text/plain",
      "assets/images/img1.png",
    );
    expect(mockEvent.preventDefault).not.toHaveBeenCalled();

    // When editMode is true: drag is prevented and dataTransfer is not called
    mockDataTransfer.setData.calls.reset();
    (mockEvent.preventDefault as jasmine.Spy).calls.reset();
    imageAsset.editMode = true;

    component.onAssetDragStart(mockEvent, imageAsset);
    expect(mockDataTransfer.setData).not.toHaveBeenCalled();
    expect(mockEvent.preventDefault).toHaveBeenCalled();

    // When asset is sound: sets folder-drag ids, does not set text/plain image url
    mockDataTransfer.setData.calls.reset();
    (mockEvent.preventDefault as jasmine.Spy).calls.reset();
    const soundAsset: AssetView = {
      id: "snd1",
      name: "Sound 1",
      type: "sound",
      size: "50 KB",
      url: "assets/sounds/snd1.mp3",
      editMode: false,
    };
    component.onAssetDragStart(mockEvent, soundAsset);
    expect(mockDataTransfer.setData).toHaveBeenCalledWith(
      "application/x-rc-asset-ids",
      JSON.stringify(["snd1"]),
    );
    expect(mockDataTransfer.setData).not.toHaveBeenCalledWith(
      "text/plain",
      jasmine.any(String),
    );
    expect(mockEvent.preventDefault).not.toHaveBeenCalled();
  });

  it("should stop click event propagation in edit-mode container", () => {
    component.assets = deepCopy(MOCK_ASSETS);
    component.startEditing("a1");
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const editContainer = compiled.querySelector(".edit-mode") as HTMLElement;
    expect(editContainer).toBeTruthy();

    spyOn(component, "toggleSelection");
    const clickEvent = new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
    });
    spyOn(clickEvent, "stopPropagation").and.callThrough();

    editContainer.dispatchEvent(clickEvent);

    expect(clickEvent.stopPropagation).toHaveBeenCalled();
    expect(component.toggleSelection).not.toHaveBeenCalled();
  });

  it("should cancel editing on Escape key press in name input", () => {
    component.assets = deepCopy(MOCK_ASSETS);
    component.startEditing("a1");
    fixture.detectChanges();

    spyOn(component, "cancelEditing");
    const compiled = fixture.nativeElement as HTMLElement;
    const nameInput = compiled.querySelector(".name-input") as HTMLInputElement;

    const escapeEvent = new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
    });
    nameInput.dispatchEvent(escapeEvent);

    expect(component.cancelEditing).toHaveBeenCalledWith("a1");
  });

  it("should render csv-preview and not an img tag for CSV assets", () => {
    const csvAsset: AssetView = {
      id: "csv1",
      name: "01_basic_drivers.csv",
      type: "image",
      size: "468 B",
      url: "/assets/01_basic_drivers.csv",
      editMode: false,
      selected: false,
    };
    component.assets = [csvAsset];
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const csvPreview = compiled.querySelector(".csv-preview");
    expect(csvPreview).toBeTruthy();
    expect(csvPreview?.textContent).toContain("CSV");

    const imgTag = compiled.querySelector(".preview-img");
    expect(imgTag).toBeNull();
  });

  it("should correctly identify CSV assets with isCsvAsset", () => {
    expect(
      component.isCsvAsset({
        id: "1",
        name: "data.csv",
        type: "image",
        size: "1KB",
        url: "/data.csv",
      }),
    ).toBeTrue();

    expect(
      component.isCsvAsset({
        id: "3",
        name: "car.png",
        type: "image",
        size: "1KB",
        url: "/car.png",
      }),
    ).toBeFalse();
  });

  it("should handle onImageError by setting hasError and returning valid placeholder", () => {
    const asset: AssetView = {
      id: "img_err",
      name: "broken.png",
      type: "image",
      size: "10KB",
      url: "/broken.png",
      editMode: false,
    };

    expect(component.getAssetImageUrl(asset)).toBe("/broken.png");

    component.onImageError(asset);
    expect(asset.hasError).toBeTrue();
    expect(component.getAssetImageUrl(asset)).toBe(
      "assets/images/am_icon_image.svg",
    );
  });

  it("should only trigger detectChanges during preview cycling when multi-image sets exist", fakeAsync(() => {
    // Only single images / CSV assets - no image sets
    component.assets = [
      {
        id: "img1",
        name: "img.png",
        type: "image",
        size: "1KB",
        url: "/img.png",
      },
    ];

    const cdrSpy = spyOn((component as any).cdr, "detectChanges");
    (component as any).startPreviewCycling();

    tick(1100);
    expect(cdrSpy).not.toHaveBeenCalled();

    // Now add an image set with multiple images
    component.assets.push({
      id: "set1",
      name: "Set",
      type: "image_set",
      size: "2KB",
      url: "",
      images: [
        { url: "1.png", percentage: 100 },
        { url: "2.png", percentage: 50 },
      ],
      currentPreviewIndex: 0,
    });

    tick(1100);
    expect(cdrSpy).toHaveBeenCalled();
  }));

  it("should cycle preview index for image sets", fakeAsync(() => {
    component.assets = deepCopy(MOCK_ASSETS);
    const imageSet = component.assets.find((a) => a.type === "image_set");

    // Trigger preview cycling
    (component as any).startPreviewCycling();

    tick(1100);
    expect(imageSet!.currentPreviewIndex).toBe(1);

    tick(1100);
    expect(imageSet!.currentPreviewIndex).toBe(2);

    tick(1100);
    expect(imageSet!.currentPreviewIndex).toBe(0);
  }));

  it("should toggle asset selection with Ctrl key", () => {
    const asset: any = {
      id: "a1",
      name: "Img1",
      type: "image",
      selected: false,
    };
    const event = new MouseEvent("click", { ctrlKey: true });
    component.toggleSelection(asset, event);
    expect(asset.selected).toBeTrue();
    component.toggleSelection(asset, event);
    expect(asset.selected).toBeFalse();
  });

  it("should play sound asset and toggle currentlyPlayingAsset", async () => {
    const mockAudio = jasmine.createSpyObj("Audio", ["play", "pause"]);
    mockAudio.play.and.returnValue(Promise.resolve());
    const audioSpy = spyOn(window, "Audio").and.callFake(function (
      _url: string,
    ) {
      setTimeout(() => {
        if (mockAudio.onended) mockAudio.onended();
      }, 0);
      return mockAudio;
    } as any);

    const asset: any = {
      id: "s1",
      name: "Sound1",
      type: "sound",
      url: "sound.mp3",
    };

    component.playAsset(asset);
    expect(component.currentlyPlayingAsset).toBe(asset);

    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(component.currentlyPlayingAsset).toBeNull();
    expect(audioSpy).toHaveBeenCalled();
  });

  it("should stop sound asset playback on stopAsset", () => {
    const mockAudio = jasmine.createSpyObj("Audio", ["play", "pause"]);
    mockAudio.play.and.returnValue(new Promise(() => {}));
    spyOn(window, "Audio").and.returnValue(mockAudio);

    const asset: any = {
      id: "s1",
      name: "Sound1",
      type: "sound",
      url: "sound.mp3",
    };

    component.playAsset(asset);
    expect(component.currentlyPlayingAsset).toBe(asset);

    component.stopAsset();
    expect(component.currentlyPlayingAsset).toBeNull();
    expect(mockAudio.pause).toHaveBeenCalled();
  });

  it("should play audio set sequentially and stop on completion", async () => {
    const audioSet: any = {
      id: "as1",
      name: "AudioSet1",
      type: "audio_set",
      audioEntries: [
        { url: "1.mp3", type: "preset" },
        { url: "2.mp3", type: "preset" },
      ],
    };

    const mockAudio = jasmine.createSpyObj("Audio", ["play", "pause"]);
    mockAudio.play.and.returnValue(Promise.resolve());
    const audioSpy = spyOn(window, "Audio").and.callFake(function (
      _url: string,
    ) {
      setTimeout(() => {
        if (mockAudio.onended) mockAudio.onended();
      }, 0);
      return mockAudio;
    } as any);

    component.playAsset(audioSet);
    expect(component.currentlyPlayingAsset).toBe(audioSet);

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(component.currentlyPlayingAsset).toBeNull();
    expect(audioSpy).toHaveBeenCalledTimes(2);
  });

  it("should select range with Shift key", () => {
    component.assets = deepCopy(MOCK_ASSETS);
    const displayed = component.filteredAssets;

    // First click (single)
    const event1 = new MouseEvent("click");
    component.toggleSelection(displayed[0], event1);
    expect(displayed[0].selected).toBeTrue();
    expect(component.lastSelectedIndex).toBe(0);

    // Shift click on third item
    const event2 = new MouseEvent("click", { shiftKey: true });
    component.toggleSelection(displayed[2], event2);

    expect(displayed[0].selected).toBeTrue();
    expect(displayed[1].selected).toBeTrue();
    expect(displayed[2].selected).toBeTrue();
  });

  it("should clear selection on single click", () => {
    component.assets = [
      {
        id: "a1",
        name: "Img1",
        type: "image",
        size: "100 B",
        url: "",
        editMode: false,
        selected: true,
      },
      {
        id: "a2",
        name: "Img2",
        type: "image",
        size: "100 B",
        url: "",
        editMode: false,
        selected: true,
      },
    ];

    const event = new MouseEvent("click");
    component.toggleSelection(component.assets[0], event);

    expect(component.assets[0].selected).toBeTrue();
    expect(component.assets[1].selected).toBeFalse();
  });

  it("should return correct selectedAssets", () => {
    component.assets = deepCopy(MOCK_ASSETS);
    component.assets[0].selected = true;
    expect(component.selectedAssets.length).toBe(1);
    expect(component.selectedAssets[0].id).toBe("a1");
  });

  it("should open delete confirmation for multiple selected assets", () => {
    component.assets = [
      {
        id: "a1",
        name: "Img1",
        type: "image",
        size: "100 B",
        url: "",
        editMode: false,
        selected: true,
      },
      {
        id: "a2",
        name: "Snd1",
        type: "sound",
        size: "100 B",
        url: "",
        editMode: false,
        selected: true,
      },
    ];
    component.onDeleteSelected();
    expect(component.assetsToDeleteIds).toEqual(["a1", "a2"]);
    expect(component.showDeleteConfirm).toBeTrue();
  });

  it("should delete all selected assets on confirmation", () => {
    component.assetsToDeleteIds = ["a1", "a2"];
    component.showDeleteConfirm = true;
    mockDataService.deleteAsset.and.returnValue(of(true));

    component.onConfirmDelete();

    expect(mockDataService.deleteAsset).toHaveBeenCalledWith("a1");
    expect(mockDataService.deleteAsset).toHaveBeenCalledWith("a2");
    expect(mockDataService.listAssets).toHaveBeenCalled();
    expect(component.showDeleteConfirm).toBeFalse();
    expect(component.assetsToDeleteIds).toEqual([]);
  });

  it("should handle edit for single selected asset", () => {
    component.assets = [
      {
        id: "a1",
        name: "Img1",
        type: "image",
        size: "100 B",
        url: "",
        editMode: false,
        selected: true,
      },
    ];
    spyOn(component, "startEditing");
    component.onEditSelected();
    expect(component.startEditing).toHaveBeenCalledWith("a1");
  });

  it("should not handle edit for multiple selected assets", () => {
    component.assets = [
      {
        id: "a1",
        name: "Img1",
        type: "image",
        size: "100 B",
        url: "",
        editMode: false,
        selected: true,
      },
      {
        id: "a2",
        name: "Img2",
        type: "image",
        size: "100 B",
        url: "",
        editMode: false,
        selected: true,
      },
    ];
    spyOn(component, "startEditing");
    component.onEditSelected();
    expect(component.startEditing).not.toHaveBeenCalled();
  });

  describe("Asset Calculations", () => {
    beforeEach(() => {
      component.assets = [
        {
          id: "a1",
          name: "Img1",
          type: "image",
          size: "100 KB",
          url: "",
        },
        {
          id: "a2",
          name: "ImgSet1",
          type: "image_set",
          size: "200 KB",
          url: "",
          images: [{ url: "1.png" }, { url: "2.png" }],
        },
        {
          id: "a3",
          name: "Snd1",
          type: "sound",
          size: "50 KB",
          url: "",
        },
        {
          id: "a4",
          name: "AudioSet1",
          type: "audio_set",
          size: "150 KB",
          url: "",
          audioEntries: [{ url: "1.mp3" }, { url: "2.mp3" }],
        },
      ];
    });

    it("should calculate totalBytes correctly", () => {
      // 100 + 200 + 50 + 150 = 500 KB
      expect(component.totalBytes).toBe(500 * 1024);
    });

    it("should calculate bytes by type correctly", () => {
      expect(component.imageBytes).toBe(100 * 1024);
      expect(component.imageSetBytes).toBe(200 * 1024);
      expect(component.soundBytes).toBe(50 * 1024);
      expect(component.audioSetBytes).toBe(150 * 1024);
    });

    it("should calculate usage percentages correctly", () => {
      const total = 500;
      expect(component.imageUsagePercent).toBeCloseTo((100 / total) * 100, 2);
      expect(component.imageSetUsagePercent).toBeCloseTo(
        (200 / total) * 100,
        2,
      );
      expect(component.soundUsagePercent).toBeCloseTo((50 / total) * 100, 2);
      expect(component.audioSetUsagePercent).toBeCloseTo(
        (150 / total) * 100,
        2,
      );
    });

    it("should format tooltips correctly", () => {
      const bytes = 1024 * 1024; // 1 MB
      expect(component.formatAssetTooltip(bytes)).toBe(
        "1,048,576 bytes (1.00 MB)",
      );
    });

    it("should count only top-level assets", () => {
      expect(component.imageCount).toBe(1);
      expect(component.soundCount).toBe(1);
      expect(component.imageSetCount).toBe(1);
      expect(component.audioSetCount).toBe(1);
    });
  });

  describe("Asset Upload & Drag-and-Drop Validation", () => {
    it("should accept and upload files when all files are valid images or audio", fakeAsync(() => {
      mockDataService.uploadAsset.calls.reset();
      mockDataService.listAssets.calls.reset();

      spyOn(window as any, "FileReader").and.callFake(function () {
        const mockReader: any = {
          readAsArrayBuffer: jasmine
            .createSpy("readAsArrayBuffer")
            .and.callFake(function () {
              setTimeout(() => {
                if (mockReader.onload) {
                  mockReader.onload({ target: { result: new ArrayBuffer(0) } });
                }
              });
            }),
          onload: null,
        };
        return mockReader;
      });

      const files = [
        new File([""], "test.png", { type: "image/png" }),
        new File([""], "test.mp3", { type: "audio/mpeg" }),
      ];

      const fileList = {
        0: files[0],
        1: files[1],
        length: files.length,
        item: (index: number) => files[index],
      } as unknown as FileList;

      component.uploadFiles(fileList);

      // Wait for FileReader promises to resolve and dataService.uploadAsset calls to complete
      tick();
      fixture.detectChanges();

      expect(component.errorMessage).toBeNull();
      expect(mockDataService.uploadAsset).toHaveBeenCalledTimes(2);
      expect(mockDataService.uploadAsset.calls.argsFor(0)[0]).toBe("test.png");
      expect(mockDataService.uploadAsset.calls.argsFor(0)[1]).toBe("image");
      expect(mockDataService.uploadAsset.calls.argsFor(1)[0]).toBe("test.mp3");
      expect(mockDataService.uploadAsset.calls.argsFor(1)[1]).toBe("audio");
      expect(mockDataService.listAssets).toHaveBeenCalled();
      expect(component.isUploading).toBeFalse();
    }));

    it("should reject uploads, block uploadAsset, and show error when any file is invalid", fakeAsync(() => {
      mockDataService.uploadAsset.calls.reset();

      const files = [
        new File([""], "test.png", { type: "image/png" }),
        new File([""], "unsupported.pdf", { type: "application/pdf" }),
      ];

      const fileList = {
        0: files[0],
        1: files[1],
        length: files.length,
        item: (index: number) => files[index],
      } as unknown as FileList;

      component.uploadFiles(fileList);

      tick();
      fixture.detectChanges();

      expect(component.errorMessage).toBe("AM_ERR_ONLY_IMAGE_AUDIO_SUPPORTED");
      expect(mockDataService.uploadAsset).not.toHaveBeenCalled();
      expect(component.isUploading).toBeFalse();
    }));

    it("should auto-dismiss the error message after exactly 5 seconds", fakeAsync(() => {
      const files = [
        new File([""], "unsupported.zip", { type: "application/zip" }),
      ];

      const fileList = {
        0: files[0],
        length: files.length,
        item: (index: number) => files[index],
      } as unknown as FileList;

      component.uploadFiles(fileList);
      fixture.detectChanges();

      expect(component.errorMessage).toBe("AM_ERR_ONLY_IMAGE_AUDIO_SUPPORTED");

      // Tick 4.9 seconds - should still be visible
      tick(4900);
      fixture.detectChanges();
      expect(component.errorMessage).toBe("AM_ERR_ONLY_IMAGE_AUDIO_SUPPORTED");

      // Tick remaining 100ms - should be dismissed
      tick(100);
      fixture.detectChanges();
      expect(component.errorMessage).toBeNull();
    }));

    it("should clear the dismissal timeout when ngOnDestroy is triggered to prevent memory leaks", fakeAsync(() => {
      const files = [
        new File([""], "unsupported.zip", { type: "application/zip" }),
      ];

      const fileList = {
        0: files[0],
        length: files.length,
        item: (index: number) => files[index],
      } as unknown as FileList;

      component.uploadFiles(fileList);
      fixture.detectChanges();

      expect(component.errorMessage).toBe("AM_ERR_ONLY_IMAGE_AUDIO_SUPPORTED");

      // Call ngOnDestroy to clear the timeout
      component.ngOnDestroy();

      // Ticking 5 seconds should not throw an error and since it was cleared, the error message won't be cleared by the timer
      tick(5000);
      fixture.detectChanges();
    }));

    it("should automatically play the audio asset when a single audio file is uploaded", fakeAsync(() => {
      mockDataService.uploadAsset.calls.reset();
      mockDataService.listAssets.calls.reset();

      const uploadedAudio = {
        model: { entityId: "audio_123" },
        name: "bell.mp3",
        type: "audio",
        size: "15 KB",
        url: "/assets/audio_123_bell.mp3",
      };
      mockDataService.uploadAsset.and.returnValue(of(uploadedAudio));
      mockDataService.listAssets.and.returnValue(of([uploadedAudio]));

      spyOn(component, "playAsset");

      spyOn(window as any, "FileReader").and.callFake(function () {
        const mockReader: any = {
          readAsArrayBuffer: jasmine
            .createSpy("readAsArrayBuffer")
            .and.callFake(function () {
              setTimeout(() => {
                if (mockReader.onload) {
                  mockReader.onload({ target: { result: new ArrayBuffer(0) } });
                }
              });
            }),
          onload: null,
        };
        return mockReader;
      });

      const files = [new File([""], "bell.mp3", { type: "audio/mpeg" })];
      const fileList = {
        0: files[0],
        length: 1,
        item: (index: number) => files[index],
      } as unknown as FileList;

      component.uploadFiles(fileList);
      tick();
      fixture.detectChanges();

      expect(mockDataService.uploadAsset).toHaveBeenCalledTimes(1);
      expect(component.playAsset).toHaveBeenCalled();
      const played = (component.playAsset as jasmine.Spy).calls.mostRecent()
        .args[0];
      expect(played.id).toBe("audio_123");
      expect(played.name).toBe("bell.mp3");
    }));

    it("should NOT automatically play audio when multiple audio files are uploaded", fakeAsync(() => {
      mockDataService.uploadAsset.calls.reset();
      mockDataService.listAssets.calls.reset();
      spyOn(component, "playAsset");

      spyOn(window as any, "FileReader").and.callFake(function () {
        const mockReader: any = {
          readAsArrayBuffer: jasmine
            .createSpy("readAsArrayBuffer")
            .and.callFake(function () {
              setTimeout(() => {
                if (mockReader.onload) {
                  mockReader.onload({ target: { result: new ArrayBuffer(0) } });
                }
              });
            }),
          onload: null,
        };
        return mockReader;
      });

      const files = [
        new File([""], "bell1.mp3", { type: "audio/mpeg" }),
        new File([""], "bell2.mp3", { type: "audio/mpeg" }),
      ];
      const fileList = {
        0: files[0],
        1: files[1],
        length: 2,
        item: (index: number) => files[index],
      } as unknown as FileList;

      component.uploadFiles(fileList);
      tick();
      fixture.detectChanges();

      expect(mockDataService.uploadAsset).toHaveBeenCalledTimes(2);
      expect(component.playAsset).not.toHaveBeenCalled();
    }));

    it("should NOT play audio when a single image file is uploaded", fakeAsync(() => {
      mockDataService.uploadAsset.calls.reset();
      mockDataService.listAssets.calls.reset();
      spyOn(component, "playAsset");

      spyOn(window as any, "FileReader").and.callFake(function () {
        const mockReader: any = {
          readAsArrayBuffer: jasmine
            .createSpy("readAsArrayBuffer")
            .and.callFake(function () {
              setTimeout(() => {
                if (mockReader.onload) {
                  mockReader.onload({ target: { result: new ArrayBuffer(0) } });
                }
              });
            }),
          onload: null,
        };
        return mockReader;
      });

      const files = [new File([""], "avatar.png", { type: "image/png" })];
      const fileList = {
        0: files[0],
        length: 1,
        item: (index: number) => files[index],
      } as unknown as FileList;

      component.uploadFiles(fileList);
      tick();
      fixture.detectChanges();

      expect(mockDataService.uploadAsset).toHaveBeenCalledTimes(1);
      expect(component.playAsset).not.toHaveBeenCalled();
    }));

    it("should fallback to constructed AssetView if single uploaded audio is not in listAssets", fakeAsync(() => {
      mockDataService.uploadAsset.calls.reset();
      mockDataService.listAssets.calls.reset();
      const uploadedAudio = {
        id: "audio_orphan",
        name: "engine.wav",
        type: "audio",
        size: "20 KB",
        url: "/assets/engine.wav",
      };
      mockDataService.uploadAsset.and.returnValue(of(uploadedAudio));
      mockDataService.listAssets.and.returnValue(of([]));

      spyOn(component, "playAsset");

      spyOn(window as any, "FileReader").and.callFake(function () {
        const mockReader: any = {
          readAsArrayBuffer: jasmine
            .createSpy("readAsArrayBuffer")
            .and.callFake(function () {
              setTimeout(() => {
                if (mockReader.onload) {
                  mockReader.onload({ target: { result: new ArrayBuffer(0) } });
                }
              });
            }),
          onload: null,
        };
        return mockReader;
      });

      const files = [new File([""], "engine.wav", { type: "audio/wav" })];
      const fileList = {
        0: files[0],
        length: 1,
        item: (index: number) => files[index],
      } as unknown as FileList;

      component.uploadFiles(fileList);
      tick();
      fixture.detectChanges();

      expect(component.playAsset).toHaveBeenCalled();
      const played = (component.playAsset as jasmine.Spy).calls.mostRecent()
        .args[0];
      expect(played.name).toBe("engine.wav");
    }));

    it("should not play audio if component is destroyed before upload completes", fakeAsync(() => {
      mockDataService.uploadAsset.calls.reset();
      spyOn(component, "playAsset");

      spyOn(window as any, "FileReader").and.callFake(function () {
        const mockReader: any = {
          readAsArrayBuffer: jasmine
            .createSpy("readAsArrayBuffer")
            .and.callFake(function () {
              setTimeout(() => {
                if (mockReader.onload) {
                  mockReader.onload({ target: { result: new ArrayBuffer(0) } });
                }
              });
            }),
          onload: null,
        };
        return mockReader;
      });

      const files = [new File([""], "horn.mp3", { type: "audio/mpeg" })];
      const fileList = {
        0: files[0],
        length: 1,
        item: (index: number) => files[index],
      } as unknown as FileList;

      component.uploadFiles(fileList);
      component.ngOnDestroy();
      tick();
      fixture.detectChanges();

      expect(component.playAsset).not.toHaveBeenCalled();
    }));

    it("should handle audio set saved handler", () => {
      component.showAudioSetEditor = true;
      component.onAudioSetSaved({} as any);
      expect(component.showAudioSetEditor).toBeFalse();
    });

    it("should return all 10 guide steps in correct order", () => {
      const steps = component.getHelpSteps();
      expect(steps.length).toBe(10);

      const targetIds = steps.map((s) => s.targetId);
      expect(targetIds).toEqual([
        undefined,
        "toolbar-container",
        "asset-stats-panel",
        "asset-creation-actions",
        "asset-new-set-zone",
        "asset-library-panel",
        "asset-folder-tree",
        "asset-type-filter",
        "asset-layout-switcher",
        "asset-filter-input",
      ]);
    });

    it("should start guide via HelpService when startHelp is called", () => {
      const helpService = TestBed.inject(HelpService);
      component.startHelp();
      expect(helpService.startGuide).toHaveBeenCalledWith(
        component.getHelpSteps(),
      );
    });

    it("should verify that all guide step DOM targets exist in the component DOM", () => {
      fixture.detectChanges();
      const steps = component.getHelpSteps();
      GuideStepTestHelper.verifyGuideStepsExistInDom(fixture, steps);
    });

    it("should default layoutMode to medium and reflect in DOM", () => {
      expect(component.layoutMode).toBe("medium");
      fixture.detectChanges();
      const grid = fixture.nativeElement.querySelector(".asset-grid");
      expect(grid.classList.contains("layout-medium")).toBeTrue();
    });

    it("should update asset-grid and asset-card classes when layoutMode changes", () => {
      component.assets = [
        {
          id: "1",
          name: "Test Asset",
          type: "image",
          size: "10KB",
          url: "test.png",
        },
      ];
      component.layoutMode = "list";
      fixture.detectChanges();

      const grid = fixture.nativeElement.querySelector(".asset-grid");
      expect(grid.classList.contains("layout-list")).toBeTrue();

      const card = fixture.nativeElement.querySelector(".asset-card");
      expect(card.classList.contains("layout-list")).toBeTrue();

      component.layoutMode = "small";
      fixture.detectChanges();
      expect(grid.classList.contains("layout-small")).toBeTrue();
      expect(card.classList.contains("layout-small")).toBeTrue();

      component.layoutMode = "large";
      fixture.detectChanges();
      expect(grid.classList.contains("layout-large")).toBeTrue();
      expect(card.classList.contains("layout-large")).toBeTrue();
    });

    it("should reserve top padding on asset-grid so top-row card hover lift is not clipped", () => {
      fixture.detectChanges();
      const grid = fixture.nativeElement.querySelector(
        ".asset-grid",
      ) as HTMLElement;
      expect(
        parseFloat(getComputedStyle(grid).paddingTop),
      ).toBeGreaterThanOrEqual(8);

      component.layoutMode = "list";
      fixture.detectChanges();
      expect(
        parseFloat(getComputedStyle(grid).paddingTop),
      ).toBeGreaterThanOrEqual(8);
    });

    describe("updateListGridDimensions", () => {
      let mockGrid: {
        clientWidth: number;
        clientHeight: number;
        style: {
          setProperty: jasmine.Spy;
        };
      };

      beforeEach(() => {
        mockGrid = {
          clientWidth: 1200,
          clientHeight: 600,
          style: {
            setProperty: jasmine.createSpy("setProperty"),
          },
        };
        component.assetGridRef = {
          nativeElement: mockGrid as unknown as HTMLDivElement,
        };
      });

      it("should set CSS variable --list-row-count when layoutMode is list", () => {
        component.layoutMode = "list";
        component.assets = [
          { id: "1", name: "a", type: "image", size: "1 B", url: "" },
          { id: "2", name: "b", type: "image", size: "1 B", url: "" },
        ];
        component.updateListGridDimensions();

        expect(mockGrid.style.setProperty).toHaveBeenCalledWith(
          "--list-row-count",
          "13",
        );
        expect(mockGrid.style.setProperty).toHaveBeenCalledTimes(1);
      });

      it("should not update dimensions when layoutMode is not list", () => {
        component.layoutMode = "medium";
        component.updateListGridDimensions();

        expect(mockGrid.style.setProperty).not.toHaveBeenCalled();
      });

      it("should not update dimensions if assetGridRef is undefined", () => {
        component.layoutMode = "list";
        component.assetGridRef = undefined;
        component.updateListGridDimensions();

        expect(mockGrid.style.setProperty).not.toHaveBeenCalled();
      });

      it("should skip setting properties if dimensions and count have not changed", () => {
        component.layoutMode = "list";
        component.assets = [];
        component.updateListGridDimensions();
        expect(mockGrid.style.setProperty).toHaveBeenCalledTimes(1);

        // Second call with same dimensions and asset count should no-op
        component.updateListGridDimensions();
        expect(mockGrid.style.setProperty).toHaveBeenCalledTimes(1);
      });

      it("should update dimensions on window resize event", () => {
        component.layoutMode = "list";
        spyOn(component, "updateListGridDimensions");

        window.dispatchEvent(new Event("resize"));

        expect(component.updateListGridDimensions).toHaveBeenCalled();
      });

      it("should update layoutMode and recalculate dimensions on onLayoutModeChange", () => {
        spyOn(component, "updateListGridDimensions");
        component.onLayoutModeChange("list");
        expect(component.layoutMode).toBe("list");
        expect(component.updateListGridDimensions).toHaveBeenCalled();
      });

      it("should recalculate dimensions on setFilterType", () => {
        spyOn(component, "updateListGridDimensions");
        component.setFilterType("image");
        expect(component.filterType).toBe("image");
        expect(component.updateListGridDimensions).toHaveBeenCalled();
      });
    });

    describe("onAssetGridWheel", () => {
      let mockGrid: {
        clientWidth: number;
        scrollWidth: number;
        scrollLeft: number;
      };

      beforeEach(() => {
        mockGrid = {
          clientWidth: 800,
          scrollWidth: 1600,
          scrollLeft: 100,
        };
        component.assetGridRef = {
          nativeElement: mockGrid as unknown as HTMLDivElement,
        };
        component.layoutMode = "list";
      });

      it("should translate vertical wheel scroll into horizontal scroll in list mode", () => {
        const event = {
          deltaY: 120,
          deltaX: 0,
          deltaMode: WheelEvent.DOM_DELTA_PIXEL,
          preventDefault: jasmine.createSpy("preventDefault"),
        } as unknown as WheelEvent;

        component.onAssetGridWheel(event);

        expect(event.preventDefault).toHaveBeenCalled();
        expect(mockGrid.scrollLeft).toBe(220);
      });

      it("should scale line-mode wheel deltas", () => {
        const event = {
          deltaY: 3,
          deltaX: 0,
          deltaMode: WheelEvent.DOM_DELTA_LINE,
          preventDefault: jasmine.createSpy("preventDefault"),
        } as unknown as WheelEvent;

        component.onAssetGridWheel(event);

        expect(event.preventDefault).toHaveBeenCalled();
        expect(mockGrid.scrollLeft).toBe(220);
      });

      it("should scale page-mode wheel deltas", () => {
        const event = {
          deltaY: 1,
          deltaX: 0,
          deltaMode: WheelEvent.DOM_DELTA_PAGE,
          preventDefault: jasmine.createSpy("preventDefault"),
        } as unknown as WheelEvent;

        component.onAssetGridWheel(event);

        expect(event.preventDefault).toHaveBeenCalled();
        expect(mockGrid.scrollLeft).toBe(900);
      });

      it("should ignore wheel events when not in list mode", () => {
        component.layoutMode = "medium";
        const event = {
          deltaY: 120,
          deltaX: 0,
          deltaMode: WheelEvent.DOM_DELTA_PIXEL,
          preventDefault: jasmine.createSpy("preventDefault"),
        } as unknown as WheelEvent;

        component.onAssetGridWheel(event);

        expect(event.preventDefault).not.toHaveBeenCalled();
        expect(mockGrid.scrollLeft).toBe(100);
      });

      it("should ignore wheel events when there is no horizontal overflow", () => {
        mockGrid.scrollWidth = 800;
        const event = {
          deltaY: 120,
          deltaX: 0,
          deltaMode: WheelEvent.DOM_DELTA_PIXEL,
          preventDefault: jasmine.createSpy("preventDefault"),
        } as unknown as WheelEvent;

        component.onAssetGridWheel(event);

        expect(event.preventDefault).not.toHaveBeenCalled();
        expect(mockGrid.scrollLeft).toBe(100);
      });

      it("should defer to native horizontal scrolling when deltaX dominates", () => {
        const event = {
          deltaY: 10,
          deltaX: 50,
          deltaMode: WheelEvent.DOM_DELTA_PIXEL,
          preventDefault: jasmine.createSpy("preventDefault"),
        } as unknown as WheelEvent;

        component.onAssetGridWheel(event);

        expect(event.preventDefault).not.toHaveBeenCalled();
        expect(mockGrid.scrollLeft).toBe(100);
      });
    });

    it("should load layoutMode from localStorage on ngOnInit", () => {
      localStorage.setItem(ASSET_MANAGER_LAYOUT_STORAGE_KEY, "small");
      component.ngOnInit();
      expect(component.layoutMode).toBe("small");
      localStorage.removeItem(ASSET_MANAGER_LAYOUT_STORAGE_KEY);
    });

    it("should save filterType to localStorage when setFilterType is called", () => {
      component.setFilterType("image");
      expect(localStorage.getItem(ASSET_MANAGER_FILTER_STORAGE_KEY)).toBe(
        "image",
      );

      component.setFilterType("audio");
      expect(localStorage.getItem(ASSET_MANAGER_FILTER_STORAGE_KEY)).toBe(
        "audio",
      );

      component.setFilterType("image_set");
      expect(localStorage.getItem(ASSET_MANAGER_FILTER_STORAGE_KEY)).toBe(
        "image_set",
      );

      component.setFilterType("audio_set");
      expect(localStorage.getItem(ASSET_MANAGER_FILTER_STORAGE_KEY)).toBe(
        "audio_set",
      );

      component.setFilterType("all");
      expect(localStorage.getItem(ASSET_MANAGER_FILTER_STORAGE_KEY)).toBe(
        "all",
      );
    });

    it("should load filterType from localStorage on ngOnInit", () => {
      localStorage.setItem(ASSET_MANAGER_FILTER_STORAGE_KEY, "image_set");
      component.ngOnInit();
      expect(component.filterType).toBe("image_set");
    });

    it("should fallback to am_filter_type if am_filter_tab is not present", () => {
      localStorage.removeItem(ASSET_MANAGER_FILTER_STORAGE_KEY);
      localStorage.setItem("am_filter_type", "sound");
      component.ngOnInit();
      expect(component.filterType).toBe("sound");
    });

    it("should default filterType to 'all' if localStorage value is invalid", () => {
      localStorage.setItem(
        ASSET_MANAGER_FILTER_STORAGE_KEY,
        "invalid_filter" as any,
      );
      component.ngOnInit();
      expect(component.filterType).toBe("all");
    });

    it("should handle localStorage errors gracefully when loading filterType", () => {
      spyOn(localStorage, "getItem").and.throwError("Access denied");
      component.filterType = "all";
      expect(() => component.ngOnInit()).not.toThrow();
      expect(component.filterType).toBe("all");
    });

    it("should handle localStorage errors gracefully when saving filterType", () => {
      spyOn(localStorage, "setItem").and.throwError("QuotaExceeded");
      expect(() => component.setFilterType("image")).not.toThrow();
      expect(component.filterType).toBe("image");
    });

    it("should sort filteredAssets first by asset type then by asset name", () => {
      component.assets = [
        {
          id: "1",
          name: "Zebra Image",
          type: "image",
          size: "10KB",
          url: "z.png",
        },
        {
          id: "2",
          name: "Banana Audio",
          type: "audio",
          size: "10KB",
          url: "b.mp3",
        },
        {
          id: "3",
          name: "Apple Sound",
          type: "sound",
          size: "10KB",
          url: "a.wav",
        },
        {
          id: "4",
          name: "Alpha Image Set",
          type: "image_set",
          size: "10KB",
          url: "",
        },
        {
          id: "5",
          name: "Beta Image",
          type: "image",
          size: "10KB",
          url: "b.png",
        },
        {
          id: "6",
          name: "Delta Audio Set",
          type: "audio_set",
          size: "10KB",
          url: "",
        },
      ];
      component.filterType = "all";
      component.filterName = "";

      const filtered = component.filteredAssets;
      expect(filtered.map((a) => `${a.type}:${a.name}`)).toEqual([
        "sound:Apple Sound",
        "audio:Banana Audio",
        "audio_set:Delta Audio Set",
        "image:Beta Image",
        "image:Zebra Image",
        "image_set:Alpha Image Set",
      ]);
    });

    it("should sort allImages and allAudio by type then name", () => {
      component.assets = [
        {
          id: "1",
          name: "Zebra Image",
          type: "image",
          size: "10KB",
          url: "z.png",
        },
        {
          id: "2",
          name: "Apple Set",
          type: "image_set",
          size: "10KB",
          url: "",
        },
        {
          id: "3",
          name: "Beta Image",
          type: "image",
          size: "10KB",
          url: "b.png",
        },
        {
          id: "4",
          name: "Zulu Audio",
          type: "audio",
          size: "10KB",
          url: "z.mp3",
        },
        {
          id: "5",
          name: "Alpha Sound",
          type: "sound",
          size: "10KB",
          url: "a.wav",
        },
        {
          id: "6",
          name: "Beta Audio Set",
          type: "audio_set",
          size: "10KB",
          url: "",
        },
      ];

      expect(component.allImages.map((a) => `${a.type}:${a.name}`)).toEqual([
        "image:Beta Image",
        "image:Zebra Image",
        "image_set:Apple Set",
      ]);

      expect(component.allAudio.map((a) => `${a.type}:${a.name}`)).toEqual([
        "sound:Alpha Sound",
        "audio:Zulu Audio",
        "audio_set:Beta Audio Set",
      ]);
    });

    it("should preserve percentage and triggerMode when opening audio set editor", () => {
      const asset: any = {
        id: "set-1",
        name: "Fuel Set",
        audioEntries: [
          {
            timeSeconds: 10,
            percentage: 10,
            url: "low.wav",
            name: "Low",
            triggerMode: "elapsed",
          },
          {
            timeSeconds: 0,
            percentage: 0,
            text: "{driver.nickname} out of fuel",
            type: "tts",
            name: "Empty",
            // triggerMode omitted, should default to "remaining"
          },
        ],
      };
      component.openEditAudioSetEditor(asset);
      expect(component.showAudioSetEditor).toBeTrue();
      expect(component.editingAudioAssetId).toBe("set-1");
      expect(component.editingAudioAssetName).toBe("Fuel Set");
      expect((component.editingAudioAssetEntries[0] as any).percentage).toBe(
        10,
      );
      expect(component.editingAudioAssetEntries[0].triggerMode).toBe("elapsed");
      expect((component.editingAudioAssetEntries[1] as any).percentage).toBe(0);
      expect(component.editingAudioAssetEntries[1].text).toBe(
        "{driver.nickname} out of fuel",
      );
      expect(component.editingAudioAssetEntries[1].triggerMode).toBe(
        "remaining",
      );
    });

    it("should trim asset name in saveName and ignore whitespace-only names", () => {
      component.assets = [{ id: "a1", name: "Old", editMode: true }] as any;
      mockDataService.renameAsset.calls.reset();

      component.saveName("a1", "   ");
      expect(mockDataService.renameAsset).not.toHaveBeenCalled();

      component.saveName("a1", "  Trimmed Asset  ");
      expect(mockDataService.renameAsset).toHaveBeenCalledWith(
        "a1",
        "Trimmed Asset",
      );
    });
  });

  describe("Folder Organization", () => {
    beforeEach(() => {
      component.folders = [
        "Defaults",
        "Defaults/Images",
        "Defaults/Images/Helmets",
        "Defaults/Audio",
        "Custom",
      ];
      component.assets = [
        {
          id: "h1",
          name: "Helmet Black",
          type: "image",
          size: "10 KB",
          url: "/a/h1",
          folder: "Defaults/Images/Helmets",
        },
        {
          id: "s1",
          name: "Beep",
          type: "audio",
          size: "5 KB",
          url: "/a/s1",
          folder: "Defaults/Audio",
        },
        {
          id: "r1",
          name: "Root Logo",
          type: "image",
          size: "8 KB",
          url: "/a/r1",
          folder: "",
        },
      ];
      fixture.detectChanges();
    });

    it("should behave like Explorer by default and support flatten toggle", () => {
      expect(component.currentFolder).toBe("");
      expect(component.visibleSubfolders.map((f) => f.path)).toEqual([
        "Custom",
        "Defaults",
      ]);
      expect(component.filteredAssets.map((a) => a.id)).toEqual(["r1"]);

      component.selectFolder("Defaults");
      expect(component.visibleSubfolders.map((f) => f.path)).toEqual([
        "Defaults/Audio",
        "Defaults/Images",
      ]);
      expect(component.filteredAssets.length).toBe(0);

      component.toggleFlattenFolders();
      expect(component.flattenFolders).toBeTrue();
      expect(component.visibleSubfolders.length).toBe(0);
      expect(component.filteredAssets.map((a) => a.id)).toEqual(["s1", "h1"]);
    });

    it("should search across all folders when filterName is entered", () => {
      component.selectFolder("Custom");
      expect(component.filteredAssets.length).toBe(0);

      component.filterName = "Helmet";
      expect(component.visibleSubfolders.length).toBe(0);
      expect(component.filteredAssets.map((a) => a.id)).toEqual(["h1"]);
    });

    it("should create, rename, delete folders and move selected assets", () => {
      mockDataService.createAssetFolder.and.returnValue(
        of([...component.folders, "Custom/GT3"]),
      );
      component.openCreateFolderModal("Custom");
      component.onConfirmCreateFolder("GT3");
      expect(mockDataService.createAssetFolder).toHaveBeenCalledWith(
        "Custom/GT3",
      );

      const renamedFolders = ["Defaults", "CustomRenamed"];
      mockDataService.loadedFolders = renamedFolders;
      mockDataService.listAssets.and.returnValue(
        of([
          {
            model: { entityId: "r1" },
            name: "Root Logo",
            type: "image",
            size: "8 KB",
            url: "/a/r1",
            folder: "",
          },
        ]),
      );
      mockDataService.renameAssetFolder.and.returnValue(of(renamedFolders));
      component.selectFolder("Custom");
      component.openRenameFolderModal("Custom");
      component.onConfirmRenameFolder("CustomRenamed");
      expect(mockDataService.renameAssetFolder).toHaveBeenCalledWith(
        "Custom",
        "CustomRenamed",
      );
      expect(component.currentFolder).toBe("CustomRenamed");

      mockDataService.loadedFolders = ["Defaults"];
      mockDataService.deleteAssetFolder.and.returnValue(of(["Defaults"]));
      component.openDeleteFolderModal("CustomRenamed");
      component.onConfirmDeleteFolder(false);
      expect(mockDataService.deleteAssetFolder).toHaveBeenCalledWith(
        "CustomRenamed",
        false,
      );
      expect(component.currentFolder).toBe("");

      const rootAsset = component.assets.find((a) => a.id === "r1")!;
      rootAsset.selected = true;
      mockDataService.moveAssets.and.returnValue(of(["Defaults"]));
      component.openMoveAssetsModal();
      component.onConfirmMoveAssets("Defaults/Images/Helmets");
      expect(mockDataService.moveAssets).toHaveBeenCalledWith(
        ["r1"],
        "Defaults/Images/Helmets",
      );
    });

    it("should validate duplicate and invalid folder names", () => {
      component.openCreateFolderModal("");
      component.onConfirmCreateFolder("..");
      expect(component.folderModalError).toBe("AM_FOLDER_ERR_INVALID_NAME");

      component.onConfirmCreateFolder("Defaults");
      expect(component.folderModalError).toBe("AM_FOLDER_ERR_EXISTS");
    });

    it("should upload dropped files into the current folder", fakeAsync(() => {
      component.selectFolder("Custom");
      const mockFile = new File(["img"], "car.png", { type: "image/png" });
      spyOn(component, "readFile").and.returnValue(
        Promise.resolve({
          name: "car.png",
          type: "image",
          data: new Uint8Array([1, 2, 3]),
        }),
      );
      mockDataService.uploadAsset.and.returnValue(
        of({ model: { entityId: "u1" }, name: "car.png", type: "image" }),
      );

      component.uploadFiles({
        0: mockFile,
        length: 1,
        item: () => mockFile,
      } as any);
      tick();

      expect(mockDataService.uploadAsset).toHaveBeenCalledWith(
        "car.png",
        "image",
        jasmine.any(Uint8Array),
        "Custom",
      );
    }));
  });

  describe("Collapsible Database Info", () => {
    it("should default to expanded and show stats content", () => {
      expect(component.statsCollapsed).toBeFalse();
      const sidePanel =
        fixture.nativeElement.querySelector("#asset-side-panel");
      const statsPanel =
        fixture.nativeElement.querySelector("#asset-stats-panel");
      const toggleBtn =
        fixture.nativeElement.querySelector("#btn-toggle-stats");
      const statsContent = fixture.nativeElement.querySelector(
        "#asset-stats-panel .stats-content",
      );

      expect(sidePanel.classList.contains("stats-collapsed")).toBeFalse();
      expect(statsPanel.classList.contains("collapsed")).toBeFalse();
      expect(toggleBtn.getAttribute("aria-expanded")).toBe("true");
      expect(statsContent).toBeTruthy();
    });

    it("should toggle collapsed state, update DOM, and persist to localStorage", () => {
      const toggleBtn = fixture.nativeElement.querySelector(
        "#btn-toggle-stats",
      ) as HTMLButtonElement;

      toggleBtn.click();
      fixture.detectChanges();

      expect(component.statsCollapsed).toBeTrue();
      expect(
        localStorage.getItem(ASSET_MANAGER_STATS_COLLAPSED_STORAGE_KEY),
      ).toBe("true");
      expect(toggleBtn.getAttribute("aria-expanded")).toBe("false");
      expect(
        fixture.nativeElement
          .querySelector("#asset-side-panel")
          .classList.contains("stats-collapsed"),
      ).toBeTrue();
      expect(
        fixture.nativeElement
          .querySelector("#asset-stats-panel")
          .classList.contains("collapsed"),
      ).toBeTrue();
      expect(
        fixture.nativeElement.querySelector(
          "#asset-stats-panel .stats-content",
        ),
      ).toBeNull();
      expect(
        getComputedStyle(
          fixture.nativeElement.querySelector("#asset-folder-tree"),
        ).flexGrow,
      ).toBe("1");

      component.foldersCollapsed = true;
      fixture.detectChanges();
      expect(
        fixture.nativeElement
          .querySelector("#asset-folder-tree")
          .classList.contains("collapsed"),
      ).toBeTrue();
      expect(
        getComputedStyle(
          fixture.nativeElement.querySelector("#asset-folder-tree"),
        ).flexGrow,
      ).toBe("0");

      component.foldersCollapsed = false;
      fixture.detectChanges();

      toggleBtn.click();
      fixture.detectChanges();

      expect(component.statsCollapsed).toBeFalse();
      expect(
        localStorage.getItem(ASSET_MANAGER_STATS_COLLAPSED_STORAGE_KEY),
      ).toBe("false");
      expect(toggleBtn.getAttribute("aria-expanded")).toBe("true");
      expect(
        fixture.nativeElement.querySelector(
          "#asset-stats-panel .stats-content",
        ),
      ).toBeTruthy();
    });

    it("should restore saved collapsed state on initialization", () => {
      localStorage.setItem(ASSET_MANAGER_STATS_COLLAPSED_STORAGE_KEY, "true");

      const rehydratedFixture = TestBed.createComponent(AssetManagerComponent);
      const rehydratedComponent = rehydratedFixture.componentInstance;
      rehydratedFixture.detectChanges();

      expect(rehydratedComponent.statsCollapsed).toBeTrue();
      expect(
        rehydratedFixture.nativeElement.querySelector(
          "#asset-stats-panel .stats-content",
        ),
      ).toBeNull();
      expect(
        rehydratedFixture.nativeElement
          .querySelector("#btn-toggle-stats")
          .getAttribute("aria-expanded"),
      ).toBe("false");
    });

    it("should expand collapsed stats and folders panels on help step onEnter without overwriting localStorage", () => {
      localStorage.setItem(ASSET_MANAGER_STATS_COLLAPSED_STORAGE_KEY, "true");
      component.statsCollapsed = true;
      component.foldersCollapsed = true;
      fixture.detectChanges();

      const steps = component.getHelpSteps();
      const statsStep = steps.find((s) => s.targetId === "asset-stats-panel");
      const foldersStep = steps.find((s) => s.targetId === "asset-folder-tree");

      expect(statsStep?.onEnter).toBeDefined();
      expect(foldersStep?.onEnter).toBeDefined();

      statsStep!.onEnter!();
      expect(component.statsCollapsed).toBeFalse();
      expect(
        fixture.nativeElement.querySelector(
          "#asset-stats-panel .stats-content",
        ),
      ).toBeTruthy();
      expect(
        localStorage.getItem(ASSET_MANAGER_STATS_COLLAPSED_STORAGE_KEY),
      ).toBe("true");

      foldersStep!.onEnter!();
      expect(component.foldersCollapsed).toBeFalse();
      expect(
        fixture.nativeElement.querySelector(
          "#asset-folder-tree .folder-tree-list",
        ),
      ).toBeTruthy();
    });

    it("should keep folder tree row height stable when row action icons are displayed", () => {
      component.folders = ["Custom", "Defaults", "Defaults/Images"];
      component.foldersCollapsed = false;
      fixture.detectChanges();

      const rows = Array.from(
        fixture.nativeElement.querySelectorAll(".folder-tree-row"),
      ) as HTMLElement[];
      expect(rows.length).toBeGreaterThanOrEqual(3);

      const folderRows = rows.filter((r) => !r.classList.contains("root-row"));
      const rootHeight = rows[0].getBoundingClientRect().height;
      expect(rootHeight).toBeGreaterThan(0);

      for (const row of folderRows) {
        const restingHeight = row.getBoundingClientRect().height;
        expect(restingHeight).toBe(rootHeight);

        const countEl = row.querySelector(".tree-folder-count") as HTMLElement;
        const actionsEl = row.querySelector(".tree-row-actions") as HTMLElement;
        const actionBtns = Array.from(
          actionsEl.querySelectorAll(".ghost-icon-btn.mini"),
        ) as HTMLElement[];
        expect(actionBtns.length).toBe(3);

        countEl.style.display = "none";
        actionsEl.style.display = "inline-flex";

        const hoveredHeight = row.getBoundingClientRect().height;
        expect(hoveredHeight).toBe(restingHeight);
        for (const btn of actionBtns) {
          expect(btn.getBoundingClientRect().height).toBeLessThanOrEqual(
            hoveredHeight,
          );
        }
      }
    });
  });

  describe("Explorer-style inline rename", () => {
    it("should keep asset in its original position while typing and only re-order on Save", fakeAsync(() => {
      const serverAssets = [
        {
          model: { entityId: "a1" },
          name: "Alpha",
          type: "image",
          size: "10 KB",
          url: "/a.png",
        },
        {
          model: { entityId: "a2" },
          name: "Beta",
          type: "image",
          size: "10 KB",
          url: "/b.png",
        },
        {
          model: { entityId: "a3" },
          name: "Gamma",
          type: "image",
          size: "10 KB",
          url: "/g.png",
        },
      ];
      mockDataService.listAssets.and.returnValue(of(serverAssets));
      component.loadAssets();
      fixture.detectChanges();

      expect(component.filteredAssets.map((a) => a.id)).toEqual([
        "a1",
        "a2",
        "a3",
      ]);

      // Start renaming "Alpha" to "Zulu"
      component.startEditing("a1");
      fixture.detectChanges();
      tick();

      const input = fixture.nativeElement.querySelector(
        ".name-input",
      ) as HTMLInputElement;
      expect(input).toBeTruthy();
      expect(input.value).toBe("Alpha");

      // Simulate typing character-by-character via ngModel
      input.value = "Z";
      input.dispatchEvent(new Event("input"));
      fixture.detectChanges();

      // Card order MUST NOT jump while editing
      expect(component.filteredAssets.map((a) => a.id)).toEqual([
        "a1",
        "a2",
        "a3",
      ]);
      const domIdsDuringEdit = Array.from(
        fixture.nativeElement.querySelectorAll(".asset-card[data-asset-id]"),
      ).map((el: any) => el.getAttribute("data-asset-id"));
      expect(domIdsDuringEdit).toEqual(["a1", "a2", "a3"]);
      expect(component.assets.find((a) => a.id === "a1")?.name).toBe("Alpha");

      // Now save the new name
      input.value = "Zulu";
      input.dispatchEvent(new Event("input"));
      fixture.detectChanges();

      serverAssets[0].name = "Zulu";
      const saveBtn = fixture.nativeElement.querySelector(
        ".btn-save",
      ) as HTMLButtonElement;
      saveBtn.click();
      fixture.detectChanges();

      expect(mockDataService.renameAsset).toHaveBeenCalledWith("a1", "Zulu");
      // After Save, the list re-orders and keeps the renamed asset selected
      expect(component.filteredAssets.map((a) => a.id)).toEqual([
        "a2",
        "a3",
        "a1",
      ]);
      const renamed = component.assets.find((a) => a.id === "a1")!;
      expect(renamed.selected).toBeTrue();
      expect(component.selectedAssets.map((a) => a.id)).toEqual(["a1"]);
      expect(component.lastSelectedIndex).toBe(2);
    }));

    it("should keep renamed asset visible under active search filter until saved", () => {
      component.assets = [
        {
          id: "a1",
          name: "RedCar",
          type: "image",
          size: "10 KB",
          url: "/red.png",
        },
        {
          id: "a2",
          name: "BlueCar",
          type: "image",
          size: "10 KB",
          url: "/blue.png",
        },
      ];
      component.filterName = "Red";
      fixture.detectChanges();

      expect(component.filteredAssets.map((a) => a.id)).toEqual(["a1"]);

      component.startEditing("a1");
      fixture.detectChanges();

      const input = fixture.nativeElement.querySelector(
        ".name-input",
      ) as HTMLInputElement;
      input.value = "GreenCar";
      input.dispatchEvent(new Event("input"));
      fixture.detectChanges();

      // Still visible in search results while editing
      expect(component.filteredAssets.map((a) => a.id)).toEqual(["a1"]);
      expect(component.assets.find((a) => a.id === "a1")?.editingName).toBe(
        "GreenCar",
      );
    });

    it("should discard draft name cleanly on cancel or when switching to edit another asset", () => {
      component.assets = [
        {
          id: "a1",
          name: "Alpha",
          type: "image",
          size: "10 KB",
          url: "/a.png",
        },
        {
          id: "a2",
          name: "Beta",
          type: "image",
          size: "10 KB",
          url: "/b.png",
        },
      ];
      fixture.detectChanges();
      mockDataService.listAssets.calls.reset();

      component.startEditing("a1");
      component.assets[0].editingName = "TempName";
      component.cancelEditing("a1");

      expect(component.assets[0].editMode).toBeFalse();
      expect(component.assets[0].editingName).toBeUndefined();
      expect(component.assets[0].name).toBe("Alpha");
      expect(mockDataService.listAssets).not.toHaveBeenCalled();

      // Switching to another asset discards draft on the first asset
      component.startEditing("a1");
      component.assets[0].editingName = "Abandoned";
      component.startEditing("a2");

      expect(component.assets[0].editMode).toBeFalse();
      expect(component.assets[0].editingName).toBeUndefined();
      expect(component.assets[0].name).toBe("Alpha");
      expect(component.assets[1].editMode).toBeTrue();
      expect(component.assets[1].editingName).toBe("Beta");
    });

    it("should focus input and select filename stem without extension like Windows Explorer", fakeAsync(() => {
      component.assets = [
        {
          id: "a1",
          name: "car_red.png",
          type: "image",
          size: "10 KB",
          url: "/car_red.png",
        },
      ];
      fixture.detectChanges();

      component.startEditing("a1");
      fixture.detectChanges();
      tick();

      const input = fixture.nativeElement.querySelector(
        ".name-input",
      ) as HTMLInputElement;
      expect(document.activeElement).toBe(input);
      expect(input.selectionStart).toBe(0);
      expect(input.selectionEnd).toBe(7); // "car_red" before ".png"
    }));

    it("should select entire name when no extension is present", fakeAsync(() => {
      component.assets = [
        {
          id: "a1",
          name: "RedCar",
          type: "image",
          size: "10 KB",
          url: "/car_red.png",
        },
      ];
      fixture.detectChanges();

      component.startEditing("a1");
      fixture.detectChanges();
      tick();

      const input = fixture.nativeElement.querySelector(
        ".name-input",
      ) as HTMLInputElement;
      expect(input.selectionStart).toBe(0);
      expect(input.selectionEnd).toBe(6);
    }));

    it("should exit edit mode without calling renameAsset when saved name is unchanged", () => {
      component.assets = [
        {
          id: "a1",
          name: "Alpha",
          type: "image",
          size: "10 KB",
          url: "/a.png",
          selected: false,
        },
      ];
      mockDataService.renameAsset.calls.reset();

      component.startEditing("a1");
      component.saveName("a1", "  Alpha  ");

      expect(mockDataService.renameAsset).not.toHaveBeenCalled();
      expect(component.assets[0].editMode).toBeFalse();
      expect(component.assets[0].editingName).toBeUndefined();
      expect(component.assets[0].selected).toBeTrue();
    });

    it("should trigger rename on F2 when a single asset is selected", () => {
      component.assets = [
        {
          id: "a1",
          name: "Alpha",
          type: "image",
          size: "10 KB",
          url: "/a.png",
          selected: true,
        },
      ];
      fixture.detectChanges();

      const f2Event = new KeyboardEvent("keydown", {
        key: "F2",
        bubbles: true,
        cancelable: true,
      });
      document.dispatchEvent(f2Event);

      expect(f2Event.defaultPrevented).toBeTrue();
      expect(component.assets[0].editMode).toBeTrue();
    });

    it("should ignore F2 when typing in filter input or when a modal is open", () => {
      component.assets = [
        {
          id: "a1",
          name: "Alpha",
          type: "image",
          size: "10 KB",
          url: "/a.png",
          editMode: false,
          selected: true,
        },
      ];
      fixture.detectChanges();

      const filterInput = fixture.nativeElement.querySelector(
        "#asset-filter-input",
      ) as HTMLInputElement;
      const inputF2 = new KeyboardEvent("keydown", {
        key: "F2",
        bubbles: true,
        cancelable: true,
      });
      filterInput.dispatchEvent(inputF2);
      expect(component.assets[0].editMode).toBeFalse();

      component.showDeleteConfirm = true;
      const modalF2 = new KeyboardEvent("keydown", {
        key: "F2",
        bubbles: true,
        cancelable: true,
      });
      document.dispatchEvent(modalF2);
      expect(component.assets[0].editMode).toBeFalse();
    });
  });
});
