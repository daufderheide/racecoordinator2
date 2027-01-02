import {
  AfterViewChecked,
  Component,
  computed,
  effect,
  ElementRef,
  HostListener,
  input,
  OnDestroy,
  output,
  signal,
  untracked,
  ViewChild,
} from "@angular/core";
import { FormsModule } from "@angular/forms";
import {
  buildFolderTreeNodes,
  collectAllFolderPaths,
  FolderTreeNode,
  getBreadcrumbSegments,
  getDirectSubfolders,
  getFolderName,
  isAssetInFolder,
  normalizeFolderPath,
  SubfolderCard,
} from "@app/components/asset-manager/asset-folder.helper";
import {
  ListGridCache,
  scrollHorizontalOnWheel,
  syncListGridDimensions,
} from "@app/components/asset-manager/asset-manager.utils";
import {
  ASSET_MANAGER_LAYOUT_STORAGE_KEY,
  loadSavedAssetLayoutMode,
} from "@app/components/asset-manager/asset-manager-storage.helper";
import { AssetLayoutSwitcherComponent } from "@app/components/shared/asset-layout-switcher/asset-layout-switcher.component";
import { AssetPreviewComponent } from "@app/components/shared/asset-preview/asset-preview.component";
import {
  AssetLayoutMode,
  AssetType,
  compareAssetsByTypeThenName,
  normalizeAssetType,
} from "@app/models/asset";
import { TranslatePipe } from "@app/pipes/translate.pipe";

@Component({
  standalone: true,
  selector: "app-item-selector",
  templateUrl: "./item-selector.component.html",
  styleUrls: ["./item-selector.component.css"],
  imports: [
    FormsModule,
    AssetPreviewComponent,
    AssetLayoutSwitcherComponent,
    TranslatePipe,
  ],
})
export class ItemSelectorComponent implements AfterViewChecked, OnDestroy {
  readonly layoutStorageKey = ASSET_MANAGER_LAYOUT_STORAGE_KEY;

  @ViewChild("filePicker") filePicker?: ElementRef<HTMLInputElement>;

  private gridEl?: HTMLDivElement;
  private gridResizeObserver?: ResizeObserver;
  private listGridCache: ListGridCache = { width: 0, height: 0, count: -1 };

  @ViewChild("assetGrid")
  set assetGridRef(ref: ElementRef<HTMLDivElement> | undefined) {
    const el = ref?.nativeElement;
    if (el === this.gridEl) {
      return;
    }
    if (this.gridResizeObserver) {
      this.gridResizeObserver.disconnect();
      this.gridResizeObserver = undefined;
    }
    this.gridEl = el;
    this.listGridCache = { width: 0, height: 0, count: -1 };
    if (el && typeof ResizeObserver !== "undefined") {
      this.gridResizeObserver = new ResizeObserver(() => {
        this.updateListGridDimensions();
      });
      this.gridResizeObserver.observe(el);
    }
    this.updateListGridDimensions();
  }

  visible = input(false);
  title = input<string>();
  items = input<any[]>([]);
  searchTerm = signal("");
  currentFolder = signal<string>("");
  flattenFolders = signal<boolean>(false);
  foldersCollapsed = signal<boolean>(false);
  expandedFolders = signal<Set<string>>(new Set());
  layoutMode = signal<AssetLayoutMode>(loadSavedAssetLayoutMode("medium"));

  itemType = input<"image" | "image_set" | "audio" | "audio_set" | string>(
    "image",
  );

  isDragging = false;
  dragCounter = 0;

  isSearchingByName = computed(() => Boolean(this.searchTerm().trim()));

  currentFolderName = computed(() => getFolderName(this.currentFolder()));

  typeFilteredItems = computed(() => {
    let results = this.items();
    const type = this.itemType();

    // Filter by type if itemType is specified and not "all"
    if (type && type !== "all") {
      const targetType = normalizeAssetType(type);
      results = results.filter(
        (item) => normalizeAssetType(item.type) === targetType,
      );
    }

    return results;
  });

  availableFolders = computed(() =>
    collectAllFolderPaths([], this.typeFilteredItems()),
  );

  folderTreeNodes = computed<FolderTreeNode[]>(() =>
    buildFolderTreeNodes([], this.typeFilteredItems(), this.expandedFolders()),
  );

  breadcrumbs = computed(() => getBreadcrumbSegments(this.currentFolder()));

  visibleSubfolders = computed<SubfolderCard[]>(() => {
    if (this.isSearchingByName() || this.flattenFolders()) {
      return [];
    }
    return getDirectSubfolders(
      this.currentFolder(),
      [],
      this.typeFilteredItems(),
    );
  });

  filteredItems = computed(() => {
    const items = this.typeFilteredItems();
    const term = this.searchTerm().trim();
    let results: any[];

    if (term) {
      const lowerTerm = term.toLowerCase();
      results = items.filter(
        (item) => item.name && item.name.toLowerCase().includes(lowerTerm),
      );
    } else {
      const folder = this.currentFolder();
      const flatten = this.flattenFolders();
      results = items.filter((item) =>
        isAssetInFolder(item.folder, folder, flatten),
      );
    }

    return results
      .slice()
      .sort((a, b) => compareAssetsByTypeThenName(a, b, this.itemType()));
  });

  gridItemCount = computed(
    () => this.visibleSubfolders().length + this.filteredItems().length,
  );

  select = output<any>();
  play = output<any>();
  close = output<void>();

  allowBrowse = input(true);
  filePicked = output<File>();

  acceptedTypes = computed(() => {
    const type = this.itemType();
    if (type === "audio" || type === "audio_set" || type === "sound") {
      return "audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac";
    }
    return "image/*,.png,.jpg,.jpeg,.gif,.webp,.svg";
  });

  constructor() {
    effect(() => {
      const current = this.currentFolder();
      const known = this.availableFolders();
      if (
        current &&
        !known.some((f) => f.toLowerCase() === current.toLowerCase())
      ) {
        untracked(() => this.selectFolder(""));
      }
    });
  }

  ngAfterViewChecked(): void {
    if (this.layoutMode() === "list") {
      this.updateListGridDimensions();
    }
  }

  ngOnDestroy(): void {
    if (this.gridResizeObserver) {
      this.gridResizeObserver.disconnect();
      this.gridResizeObserver = undefined;
    }
  }

  @HostListener("window:resize")
  onResize(): void {
    this.updateListGridDimensions();
  }

  @HostListener("document:keydown.escape", ["$event"])
  onEscapeKey(event: Event): void {
    if (!this.visible()) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    this.onClose();
  }

  selectFolder(folder: string): void {
    const normalized = normalizeFolderPath(folder);
    this.currentFolder.set(normalized);
    if (normalized) {
      this.expandedFolders.update((prev) => {
        const next = new Set(prev);
        for (const seg of getBreadcrumbSegments(normalized)) {
          next.add(seg.path);
        }
        return next;
      });
    }
    this.listGridCache = { width: 0, height: 0, count: -1 };
    this.updateListGridDimensions();
  }

  toggleFolderExpanded(folder: string, event?: MouseEvent): void {
    event?.stopPropagation();
    const normalized = normalizeFolderPath(folder);
    this.expandedFolders.update((prev) => {
      const next = new Set(prev);
      if (next.has(normalized)) {
        next.delete(normalized);
      } else {
        next.add(normalized);
      }
      return next;
    });
  }

  toggleFlattenFolders(): void {
    this.flattenFolders.update((v) => !v);
    this.listGridCache = { width: 0, height: 0, count: -1 };
    this.updateListGridDimensions();
  }

  toggleFoldersCollapsed(): void {
    this.foldersCollapsed.update((v) => !v);
  }

  onLayoutModeChange(mode: AssetLayoutMode): void {
    this.layoutMode.set(mode);
    this.listGridCache = { width: 0, height: 0, count: -1 };
    this.updateListGridDimensions();
  }

  onAssetGridWheel(event: WheelEvent): void {
    if (this.layoutMode() !== "list") {
      return;
    }
    scrollHorizontalOnWheel(event, this.gridEl);
  }

  isAudioItem(item: any): boolean {
    const type = normalizeAssetType(item?.type || this.itemType());
    return type === AssetType.AUDIO || type === AssetType.AUDIO_SET;
  }

  onSelect(item: any) {
    this.select.emit(item);
  }

  onPlay(event: MouseEvent, item: any) {
    event.stopPropagation();
    event.stopImmediatePropagation();
    this.play.emit(item);
  }

  onDragEnter(event: DragEvent) {
    if (!this.allowBrowse()) return;
    event.preventDefault();
    event.stopPropagation();
    this.dragCounter++;
    this.isDragging = true;
  }

  onDragOver(event: DragEvent) {
    if (!this.allowBrowse()) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = "copy";
    }
    this.isDragging = true;
  }

  onDragLeave(event: DragEvent) {
    if (!this.allowBrowse()) return;
    event.preventDefault();
    event.stopPropagation();
    this.dragCounter--;
    if (this.dragCounter <= 0) {
      this.dragCounter = 0;
      this.isDragging = false;
    }
  }

  onDrop(event: DragEvent) {
    if (!this.allowBrowse()) return;
    event.preventDefault();
    event.stopPropagation();
    this.dragCounter = 0;
    this.isDragging = false;

    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      const file = files[0];
      this.filePicked.emit(file);
      this.onClose();
    }
  }

  onFileInput(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      const file = input.files[0];
      input.value = "";
      this.filePicked.emit(file);
      this.onClose();
    }
  }

  triggerFilePicker() {
    this.filePicker?.nativeElement.click();
  }

  onClose() {
    this.searchTerm.set("");
    this.close.emit();
  }

  private updateListGridDimensions(): void {
    if (this.layoutMode() !== "list" || !this.gridEl) {
      return;
    }
    syncListGridDimensions(
      this.gridEl,
      this.gridItemCount(),
      this.listGridCache,
    );
  }
}
