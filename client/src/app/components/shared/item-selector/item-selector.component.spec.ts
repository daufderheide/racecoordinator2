import { TestbedHarnessEnvironment } from "@angular/cdk/testing/testbed";
import { Component, input, Pipe, PipeTransform } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormsModule } from "@angular/forms";
import { ASSET_MANAGER_LAYOUT_STORAGE_KEY } from "@app/components/asset-manager/asset-manager-storage.helper";
import { DataService } from "@app/data.service";
import { AssetLayoutMode } from "@app/models/asset";

import { ItemSelectorComponent } from "./item-selector.component";
import { ItemSelectorHarness } from "./testing/item-selector.harness";

@Pipe({ name: "avatarUrl" })
class MockAvatarUrlPipe implements PipeTransform {
  transform(value: string): string {
    return value;
  }
}

@Pipe({ name: "translate" })
class MockTranslatePipe implements PipeTransform {
  transform(value: string): string {
    return value;
  }
}

@Component({
  selector: "app-asset-preview",
  standalone: true,
  template: "",
  imports: [FormsModule],
})
class MockAssetPreviewComponent {
  assetId = input<string | undefined>();
  type = input<string>("image");
  imageUrl = input<string | undefined>();
  name = input<string>("");
  images = input<any[] | undefined>();
  animate = input<boolean>(true);
}

describe("ItemSelectorComponent", () => {
  let component: ItemSelectorComponent;
  let fixture: ComponentFixture<ItemSelectorComponent>;
  let harness: ItemSelectorHarness;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        FormsModule,
        ItemSelectorComponent,
        MockAvatarUrlPipe,
        MockTranslatePipe,
        MockAssetPreviewComponent,
      ],
    }).compileComponents();
  });

  beforeEach(async () => {
    localStorage.removeItem(ASSET_MANAGER_LAYOUT_STORAGE_KEY);
    fixture = TestBed.createComponent(ItemSelectorComponent);
    component = fixture.componentInstance;
    harness = await TestbedHarnessEnvironment.harnessForFixture(
      fixture,
      ItemSelectorHarness,
    );
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.removeItem(ASSET_MANAGER_LAYOUT_STORAGE_KEY);
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("should not be visible by default", async () => {
    expect(component.visible()).toBeFalse();
    expect(await harness.isVisible()).toBeFalse();
  });

  it("should display items when visible", async () => {
    fixture.componentRef.setInput("visible", true);
    fixture.componentRef.setInput("items", [
      {
        name: "Item 1",
        url: "assets/images/default_avatar.svg",
        type: "image",
      },
      {
        name: "Item 2",
        url: "assets/images/default_avatar.svg",
        type: "image",
      },
    ]);
    fixture.detectChanges();

    expect(await harness.getItemsCount()).toBe(2);
    expect(await harness.getItemText(0)).toContain("Item 1");
  });

  it("should filter items by itemType", () => {
    fixture.componentRef.setInput("items", [
      { name: "Image 1", type: "image" },
      { name: "Set 1", type: "image_set" },
      { name: "Sound 1", type: "sound" },
      { name: "Audio 1", type: "audio" },
    ]);
    fixture.componentRef.setInput("itemType", "image");
    expect(component.filteredItems().length).toBe(1);
    expect(component.filteredItems()[0].name).toBe("Image 1");

    fixture.componentRef.setInput("itemType", "image_set");
    expect(component.filteredItems().length).toBe(1);
    expect(component.filteredItems()[0].name).toBe("Set 1");

    fixture.componentRef.setInput("itemType", "audio");
    expect(component.filteredItems().length).toBe(2);
    expect(component.filteredItems().map((i) => i.name)).toEqual([
      "Audio 1",
      "Sound 1",
    ]);
  });

  it("should emit select event when item is clicked", () => {
    spyOn(component.select, "emit");
    const item = { name: "Test Item", url: "test.png", type: "image" };
    component.onSelect(item);
    expect(component.select.emit).toHaveBeenCalledWith(item);
  });

  it("should emit play event when onPlay is called", () => {
    spyOn(component.play, "emit");
    const item = { name: "Test Sound", url: "test.mp3", type: "sound" };
    const event = new MouseEvent("click");
    component.onPlay(event, item);
    expect(component.play.emit).toHaveBeenCalledWith(item);
  });

  it("should stop propagation when onPlay is called", () => {
    const event = new MouseEvent("click");
    spyOn(event, "stopPropagation");
    spyOn(event, "stopImmediatePropagation");
    component.onPlay(event, {});
    expect(event.stopPropagation).toHaveBeenCalled();
    expect(event.stopImmediatePropagation).toHaveBeenCalled();
  });

  it("should emit close event on close button click and Escape key", () => {
    spyOn(component.close, "emit");
    fixture.componentRef.setInput("visible", true);
    fixture.detectChanges();

    const closeBtn = fixture.nativeElement.querySelector(
      ".btn-close",
    ) as HTMLButtonElement;
    expect(closeBtn).toBeTruthy();
    closeBtn.click();
    expect(component.close.emit).toHaveBeenCalledTimes(1);

    const escEvent = new KeyboardEvent("keydown", {
      key: "Escape",
      cancelable: true,
    });
    document.dispatchEvent(escEvent);
    expect(component.close.emit).toHaveBeenCalledTimes(2);
  });

  it("should compute correct acceptedTypes for image and audio", () => {
    fixture.componentRef.setInput("itemType", "image");
    expect(component.acceptedTypes()).toContain("image/*");

    fixture.componentRef.setInput("itemType", "audio");
    expect(component.acceptedTypes()).toContain("audio/*");

    fixture.componentRef.setInput("itemType", "audio_set");
    expect(component.acceptedTypes()).toContain("audio/*");

    fixture.componentRef.setInput("itemType", "sound");
    expect(component.acceptedTypes()).toContain("audio/*");
  });

  it("should emit filePicked, close dialog, and reset input value when onFileInput is called", () => {
    spyOn(component.filePicked, "emit");
    spyOn(component.close, "emit");
    const testFile = new File(["sample"], "avatar.png", { type: "image/png" });
    const mockInput = {
      files: [testFile],
      value: "C:\\fakepath\\avatar.png",
    } as any;
    const mockEvent = { target: mockInput } as unknown as Event;

    component.onFileInput(mockEvent);

    expect(component.filePicked.emit).toHaveBeenCalledWith(testFile);
    expect(component.close.emit).toHaveBeenCalled();
    expect(mockInput.value).toBe("");
  });

  it("should handle drag and drop: track dragCounter and emit filePicked and close on drop", () => {
    spyOn(component.filePicked, "emit");
    spyOn(component.close, "emit");

    const enterEvent = new DragEvent("dragenter", { cancelable: true });
    spyOn(enterEvent, "preventDefault");
    spyOn(enterEvent, "stopPropagation");
    component.onDragEnter(enterEvent);
    expect(component.isDragging).toBeTrue();
    expect(component.dragCounter).toBe(1);

    const overEvent = new DragEvent("dragover", { cancelable: true });
    spyOn(overEvent, "preventDefault");
    spyOn(overEvent, "stopPropagation");
    component.onDragOver(overEvent);
    expect(component.isDragging).toBeTrue();

    const leaveEvent = new DragEvent("dragleave", { cancelable: true });
    component.onDragLeave(leaveEvent);
    expect(component.dragCounter).toBe(0);
    expect(component.isDragging).toBeFalse();

    const droppedFile = new File(["sound-data"], "engine.wav", {
      type: "audio/wav",
    });
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(droppedFile);
    const dropEvent = new DragEvent("drop", { dataTransfer });

    component.onDrop(dropEvent);

    expect(component.filePicked.emit).toHaveBeenCalledWith(droppedFile);
    expect(component.close.emit).toHaveBeenCalled();
    expect(component.isDragging).toBeFalse();
    expect(component.dragCounter).toBe(0);
  });

  it("should display upload zone when allowBrowse is true", () => {
    fixture.componentRef.setInput("visible", true);
    fixture.componentRef.setInput("allowBrowse", true);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const uploadZone = compiled.querySelector("#item-selector-upload-zone");

    expect(uploadZone).toBeTruthy();
  });

  it("should hide upload zone when allowBrowse is false", () => {
    fixture.componentRef.setInput("visible", true);
    fixture.componentRef.setInput("allowBrowse", false);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const uploadZone = compiled.querySelector("#item-selector-upload-zone");

    expect(uploadZone).toBeNull();
  });

  it("should render layout switcher and update layoutMode signal", () => {
    fixture.componentRef.setInput("visible", true);
    fixture.componentRef.setInput("items", [
      { name: "Sample Image", type: "image" },
    ]);
    fixture.detectChanges();

    const switcher = fixture.nativeElement.querySelector(
      "app-asset-layout-switcher",
    );
    expect(switcher).toBeTruthy();
    expect(component.layoutMode()).toBe("medium");

    component.layoutMode.set("list");
    fixture.detectChanges();

    const grid = fixture.nativeElement.querySelector(".item-grid");
    expect(grid.classList.contains("layout-list")).toBeTrue();

    component.layoutMode.set("small");
    fixture.detectChanges();
    expect(grid.classList.contains("layout-small")).toBeTrue();

    component.layoutMode.set("large");
    fixture.detectChanges();
    expect(grid.classList.contains("layout-large")).toBeTrue();
  });

  it("should apply layout classes to item-card and asset-grid in list mode", () => {
    fixture.componentRef.setInput("visible", true);
    fixture.componentRef.setInput("allowBrowse", true);
    fixture.componentRef.setInput("itemType", "audio");
    fixture.componentRef.setInput("items", [
      { name: "Audio Item", type: "audio" },
    ]);
    component.onLayoutModeChange("list");
    fixture.detectChanges();

    const grid = fixture.nativeElement.querySelector(".asset-grid");
    const itemCard = fixture.nativeElement.querySelector(".item-card");

    expect(grid.classList.contains("layout-list")).toBeTrue();
    expect(itemCard.classList.contains("layout-list")).toBeTrue();
    expect(grid.style.getPropertyValue("--list-row-count")).toBeTruthy();

    // Verify selecting still works in list view
    spyOn(component.select, "emit");
    itemCard.click();
    expect(component.select.emit).toHaveBeenCalledWith(
      jasmine.objectContaining({ name: "Audio Item" }),
    );

    // Verify play button still works in list view
    spyOn(component.play, "emit");
    const playBtn = fixture.nativeElement.querySelector(".play-preview");
    expect(playBtn).toBeTruthy();
    playBtn.click();
    expect(component.play.emit).toHaveBeenCalledWith(
      jasmine.objectContaining({ name: "Audio Item" }),
    );
  });

  it("should sort items first by asset type then by asset name", () => {
    fixture.componentRef.setInput("visible", true);
    fixture.componentRef.setInput("itemType", "all");
    fixture.componentRef.setInput("items", [
      { name: "Zebra Image", type: "image" },
      { name: "Banana Audio", type: "audio" },
      { name: "Apple Audio", type: "audio" },
      { name: "Alpha Image Set", type: "image_set" },
      { name: "Beta Image", type: "image" },
    ]);
    fixture.detectChanges();

    const filtered = component.filteredItems();
    expect(filtered.map((item) => `${item.type}:${item.name}`)).toEqual([
      "audio:Apple Audio",
      "audio:Banana Audio",
      "image:Beta Image",
      "image:Zebra Image",
      "image_set:Alpha Image Set",
    ]);
  });

  describe("thumbnail scaling for portrait, landscape, and square images", () => {
    function makeSvgDataUrl(width: number, height: number): string {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="${width}" height="${height}" fill="#22c55e"/></svg>`;
      return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    }

    async function waitForAllImages(
      root: HTMLElement,
    ): Promise<HTMLImageElement[]> {
      const imgs = Array.from(root.querySelectorAll("img"));
      await Promise.all(
        imgs.map(
          (img) =>
            new Promise<void>((resolve) => {
              if (img.complete && img.naturalWidth > 0) {
                resolve();
                return;
              }
              img.addEventListener("load", () => resolve(), { once: true });
              img.addEventListener("error", () => resolve(), { once: true });
            }),
        ),
      );
      return imgs;
    }

    it("should contain portrait, landscape, and square thumbnails inside item-preview across all layout modes", async () => {
      const dataService = TestBed.inject(DataService);
      spyOn(dataService, "resolveAssetUrl").and.callFake(
        (url?: string) => url || "",
      );

      fixture.componentRef.setInput("visible", true);
      fixture.componentRef.setInput("itemType", "image");
      fixture.componentRef.setInput("items", [
        {
          name: "Portrait 335x1000",
          type: "image",
          url: makeSvgDataUrl(335, 1000),
        },
        {
          name: "Landscape 1000x335",
          type: "image",
          url: makeSvgDataUrl(1000, 335),
        },
        {
          name: "Square 100x100",
          type: "image",
          url: makeSvgDataUrl(100, 100),
        },
      ]);

      const modes: AssetLayoutMode[] = ["small", "medium", "large", "list"];
      for (const mode of modes) {
        component.layoutMode.set(mode);
        fixture.detectChanges();
        await waitForAllImages(fixture.nativeElement);
        fixture.detectChanges();

        const cards = Array.from(
          fixture.nativeElement.querySelectorAll(".item-card"),
        ) as HTMLElement[];
        expect(cards.length).toBe(3);

        const [landscapeCard, portraitCard, squareCard] = cards;

        const portraitPreview = portraitCard.querySelector(
          ".item-preview",
        ) as HTMLElement;
        const portraitImg = portraitCard.querySelector(
          "img.preview-img",
        ) as HTMLImageElement;
        const portraitPreviewRect = portraitPreview.getBoundingClientRect();
        const portraitImgRect = portraitImg.getBoundingClientRect();

        expect(portraitPreviewRect.width).toBeGreaterThan(0);
        expect(portraitPreviewRect.height).toBeGreaterThan(0);
        expect(portraitImgRect.height).toBeLessThanOrEqual(
          portraitPreviewRect.height + 0.5,
        );
        expect(portraitImgRect.width).toBeLessThanOrEqual(
          portraitPreviewRect.width + 0.5,
        );
        expect(portraitImgRect.width).toBeLessThan(portraitImgRect.height);

        const landscapePreview = landscapeCard.querySelector(
          ".item-preview",
        ) as HTMLElement;
        const landscapeImg = landscapeCard.querySelector(
          "img.preview-img",
        ) as HTMLImageElement;
        const landscapePreviewRect = landscapePreview.getBoundingClientRect();
        const landscapeImgRect = landscapeImg.getBoundingClientRect();

        expect(landscapeImgRect.width).toBeLessThanOrEqual(
          landscapePreviewRect.width + 0.5,
        );
        expect(landscapeImgRect.height).toBeLessThanOrEqual(
          landscapePreviewRect.height + 0.5,
        );
        expect(landscapeImgRect.width).toBeGreaterThan(landscapeImgRect.height);

        const squarePreview = squareCard.querySelector(
          ".item-preview",
        ) as HTMLElement;
        const squareImg = squareCard.querySelector(
          "img.preview-img",
        ) as HTMLImageElement;
        const squarePreviewRect = squarePreview.getBoundingClientRect();
        const squareImgRect = squareImg.getBoundingClientRect();

        expect(squareImgRect.width).toBeLessThanOrEqual(
          squarePreviewRect.width + 0.5,
        );
        expect(squareImgRect.height).toBeLessThanOrEqual(
          squarePreviewRect.height + 0.5,
        );
        expect(
          Math.abs(squareImgRect.width - squareImgRect.height),
        ).toBeLessThan(1);
      }
    });
  });

  describe("Folder tree, explorer navigation, flatten toggle, and global search", () => {
    const folderItems = [
      {
        id: "1",
        name: "Green Flag",
        type: "image",
        url: "/a/1",
        folder: "Defaults/Images/Flags/Classic",
      },
      {
        id: "2",
        name: "Helmet Red",
        type: "image",
        url: "/a/2",
        folder: "Defaults/Images/Helmets",
      },
      {
        id: "3",
        name: "Custom Car",
        type: "image",
        url: "/a/3",
        folder: "",
      },
    ];

    it("should navigate folders via tree and folder cards, support flatten toggle, and search globally", () => {
      fixture.componentRef.setInput("visible", true);
      fixture.componentRef.setInput("itemType", "image");
      fixture.componentRef.setInput("items", folderItems);
      fixture.detectChanges();

      expect(component.availableFolders()).toEqual([
        "Defaults",
        "Defaults/Images",
        "Defaults/Images/Flags",
        "Defaults/Images/Flags/Classic",
        "Defaults/Images/Helmets",
      ]);

      // At root without flatten: only root item and top-level Defaults subfolder card are visible
      expect(component.visibleSubfolders().map((f) => f.path)).toEqual([
        "Defaults",
      ]);
      expect(component.filteredItems().map((i) => i.id)).toEqual(["3"]);

      // Click subfolder card in grid to drill into Defaults
      const folderCard = fixture.nativeElement.querySelector(
        ".folder-card",
      ) as HTMLElement;
      expect(folderCard).toBeTruthy();
      folderCard.click();
      fixture.detectChanges();

      expect(component.currentFolder()).toBe("Defaults");
      expect(component.breadcrumbs()).toEqual([
        { label: "Defaults", path: "Defaults" },
      ]);
      expect(component.visibleSubfolders().map((f) => f.path)).toEqual([
        "Defaults/Images",
      ]);
      expect(component.filteredItems()).toEqual([]);

      // Toggle flatten inside Defaults: subfolder cards hide, all descendant items appear with folder subtitle
      const flattenBtn = fixture.nativeElement.querySelector(
        "#item-selector-flatten-toggle",
      ) as HTMLButtonElement;
      flattenBtn.click();
      fixture.detectChanges();

      expect(component.flattenFolders()).toBeTrue();
      expect(component.visibleSubfolders()).toEqual([]);
      expect(component.filteredItems().map((i) => i.id)).toEqual(["1", "2"]);
      const subtitles = Array.from(
        fixture.nativeElement.querySelectorAll(".asset-folder-subtitle"),
      ).map((el: any) => el.textContent.trim());
      expect(subtitles).toEqual([
        "Defaults/Images/Flags/Classic",
        "Defaults/Images/Helmets",
      ]);

      // Navigate into Flags/Classic via selectFolder and verify breadcrumbs & ancestors expanded
      component.flattenFolders.set(false);
      component.selectFolder("Defaults/Images/Flags/Classic");
      fixture.detectChanges();
      expect(component.breadcrumbs().map((b) => b.label)).toEqual([
        "Defaults",
        "Images",
        "Flags",
        "Classic",
      ]);
      expect(component.filteredItems().map((i) => i.id)).toEqual(["1"]);

      // Non-empty search overrides currentFolder and searches across all folders
      component.searchTerm.set("Helmet");
      fixture.detectChanges();
      expect(component.filteredItems().map((i) => i.id)).toEqual(["2"]);
      expect(component.visibleSubfolders()).toEqual([]);
    });

    it("should reset currentFolder to root if items change and no longer contain it", () => {
      fixture.componentRef.setInput("visible", true);
      fixture.componentRef.setInput("itemType", "image");
      fixture.componentRef.setInput("items", folderItems);
      component.selectFolder("Defaults/Images/Helmets");
      fixture.detectChanges();
      expect(component.currentFolder()).toBe("Defaults/Images/Helmets");

      fixture.componentRef.setInput("items", [
        { id: "99", name: "Other", type: "image", url: "/a/99", folder: "" },
      ]);
      fixture.detectChanges();
      expect(component.currentFolder()).toBe("");
    });

    it("should expand, collapse, and toggle folder tree panel and nodes", () => {
      fixture.componentRef.setInput("visible", true);
      fixture.componentRef.setInput("itemType", "image");
      fixture.componentRef.setInput("items", folderItems);
      fixture.detectChanges();

      const treeEl = fixture.nativeElement.querySelector(
        "#item-selector-folder-tree",
      ) as HTMLElement;
      expect(treeEl.classList.contains("collapsed")).toBeFalse();

      const treeToggle = treeEl.querySelector(
        ".folder-tree-toggle",
      ) as HTMLButtonElement;
      treeToggle.click();
      fixture.detectChanges();
      expect(component.foldersCollapsed()).toBeTrue();
      expect(treeEl.classList.contains("collapsed")).toBeTrue();

      treeToggle.click();
      fixture.detectChanges();
      expect(component.foldersCollapsed()).toBeFalse();

      // Expand Defaults node via chevron button without changing currentFolder
      const chevronBtn = treeEl.querySelector(
        ".tree-chevron-btn",
      ) as HTMLButtonElement;
      expect(chevronBtn).toBeTruthy();
      chevronBtn.click();
      fixture.detectChanges();
      expect(component.expandedFolders().has("Defaults")).toBeTrue();
      expect(component.currentFolder()).toBe("");

      // Collapse Defaults again
      chevronBtn.click();
      fixture.detectChanges();
      expect(component.expandedFolders().has("Defaults")).toBeFalse();
    });

    it("should scroll horizontally on wheel only in list mode", () => {
      fixture.componentRef.setInput("visible", true);
      fixture.componentRef.setInput("itemType", "image");
      fixture.componentRef.setInput("items", folderItems);
      fixture.detectChanges();

      const gridEl = fixture.nativeElement.querySelector(
        ".asset-grid",
      ) as HTMLElement;
      Object.defineProperty(gridEl, "scrollWidth", {
        value: 1000,
        configurable: true,
      });
      Object.defineProperty(gridEl, "clientWidth", {
        value: 400,
        configurable: true,
      });

      const nonListWheel = new WheelEvent("wheel", {
        deltaY: 50,
        cancelable: true,
      });
      component.onAssetGridWheel(nonListWheel);
      expect(nonListWheel.defaultPrevented).toBeFalse();

      component.onLayoutModeChange("list");
      fixture.detectChanges();

      const listWheel = new WheelEvent("wheel", {
        deltaY: 50,
        cancelable: true,
      });
      component.onAssetGridWheel(listWheel);
      expect(listWheel.defaultPrevented).toBeTrue();
    });
  });
});
