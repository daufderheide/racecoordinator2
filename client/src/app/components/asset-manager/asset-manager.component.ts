import {
  AfterViewChecked,
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  computed,
  ElementRef,
  HostListener,
  inject,
  OnDestroy,
  OnInit,
  ViewChild,
} from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { forkJoin, Subscription } from "rxjs";
import { AssetLayoutSwitcherComponent } from "@app/components/shared/asset-layout-switcher/asset-layout-switcher.component";
import { ConfirmationModalComponent } from "@app/components/shared/confirmation-modal/confirmation-modal.component";
import {
  CustomOptionComponent,
  CustomSelectComponent,
} from "@app/components/shared/custom-select/custom-select.component";
import { ManagerHeaderComponent } from "@app/components/shared/manager-header/manager-header.component";
import { DataService } from "@app/data.service";
import {
  AssetLayoutMode,
  AssetType,
  compareAssetsByTypeThenName,
  normalizeAssetType,
} from "@app/models/asset";
import { TranslatePipe } from "@app/pipes/translate.pipe";
import {
  IAssetMessage,
  ISaveAudioSetEntry,
  ISaveImageSetEntry,
} from "@app/proto/antigravity";
import { AudioService } from "@app/services/audio.service";
import {
  ConnectionMonitorService,
  ConnectionState,
} from "@app/services/connection-monitor.service";
import { GuideStep, HelpService } from "@app/services/help.service";
import { LoggerService } from "@app/services/logger.service";
import { RaceConnectionService } from "@app/services/race-connection.service";
import { SettingsService } from "@app/services/settings.service";
import { TranslationService } from "@app/services/translation.service";
import { resolveAudioUrl } from "@app/utils/audio";

import { AssetTtsPlayer } from "./asset-audio-playback.helper";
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
} from "./asset-folder.helper";
import {
  AssetFolderModalsComponent,
  FolderModalMode,
} from "./asset-folder-modals/asset-folder-modals.component";
import {
  advanceImageSetPreviews,
  areSupportedUploadFiles,
  AssetView,
  calculateAssetUsagePercent,
  calculateTotalAssetBytes,
  formatAssetTooltip,
  formatTotalAssetSize,
  getAssetBytesByType,
  getAssetCountByType,
  isCsvAsset,
  ListGridCache,
  mapServerAssetsToViews,
  readAssetFile,
  resolveUploadedAudioAsset,
  scrollHorizontalOnWheel,
  syncListGridDimensions,
  toAudioSetEditorEntries,
  toImageSetEditorEntries,
} from "./asset-manager.utils";
import { AssetManagerFolderController } from "./asset-manager-folder.helper";
import { getAssetManagerHelpSteps } from "./asset-manager-help";
import {
  AssetLibraryList,
  LIBRARY_FILTERS,
  libraryFilterId,
} from "./asset-manager-library.helper";
import { AssetManagerRenameController } from "./asset-manager-rename.helper";
import {
  AssetFilterType,
  loadSavedAssetFilterType,
  loadSavedAssetFolder,
  loadSavedAssetLayoutMode,
  loadSavedFlattenFolders,
  loadSavedStatsCollapsed,
  saveAssetFilterType,
  saveAssetFolder,
  saveAssetLayoutMode,
  saveFlattenFolders,
  saveStatsCollapsed,
} from "./asset-manager-storage.helper";
import { AudioSetEditorComponent } from "./audio-set-editor/audio-set-editor.component";
import { ImageSetEditorComponent } from "./image-set-editor/image-set-editor.component";

export { AssetView } from "./asset-manager.utils";
export {
  ASSET_MANAGER_FILTER_FALLBACK_STORAGE_KEY,
  ASSET_MANAGER_FILTER_STORAGE_KEY,
  ASSET_MANAGER_LAYOUT_STORAGE_KEY,
  ASSET_MANAGER_STATS_COLLAPSED_STORAGE_KEY,
  AssetFilterType,
} from "./asset-manager-storage.helper";

@Component({
  standalone: true,
  selector: "app-asset-manager",
  templateUrl: "./asset-manager.component.html",
  styleUrls: ["./asset-manager.component.css"],
  imports: [
    ManagerHeaderComponent,
    FormsModule,
    ImageSetEditorComponent,
    AudioSetEditorComponent,
    ConfirmationModalComponent,
    AssetLayoutSwitcherComponent,
    CustomSelectComponent,
    CustomOptionComponent,
    AssetFolderModalsComponent,
    TranslatePipe,
  ],
})
export class AssetManagerComponent
  implements OnInit, OnDestroy, AfterViewInit, AfterViewChecked
{
  @ViewChild(ManagerHeaderComponent) header!: ManagerHeaderComponent;
  @ViewChild("assetGrid") assetGridRef?: ElementRef<HTMLDivElement>;
  @ViewChild("renameInput") renameInputRef?: ElementRef<HTMLInputElement>;
  private listGridCache: ListGridCache = { width: 0, height: 0, count: -1 };
  private gridResizeObserver?: ResizeObserver;
  // Data
  assets: AssetView[] = [];
  layoutMode: AssetLayoutMode = "medium";
  currentlyPlayingAsset: AssetView | null = null;
  private currentAudio: HTMLAudioElement | null = null;
  private readonly ttsPlayer = new AssetTtsPlayer();

  // Filtering & Folders
  filterType: AssetFilterType = "all";

  filterName: string = "";
  folders: string[] = [];
  currentFolder: string = "";
  flattenFolders: boolean = false;
  foldersCollapsed: boolean = false;
  statsCollapsed: boolean = false;
  expandedFolders = new Set<string>();
  private foldersSubscription: Subscription | null = null;
  private readonly folderCtrl: AssetManagerFolderController =
    new AssetManagerFolderController(this, this.dataService, this.logger);
  private readonly renameCtrl: AssetManagerRenameController =
    new AssetManagerRenameController(this, this.dataService, this.logger);

  isUploading: boolean = false;
  isLoading: boolean = true;
  isDragOver: boolean = false;
  errorMessage: string | null = null;
  private errorTimeout: any = null;

  // Image Set Editor
  showImageSetEditor: boolean = false;
  editingAssetId?: string;
  editingAssetName: string = "";
  editingAssetEntries: ISaveImageSetEntry[] = [];

  // Audio Set Editor
  showAudioSetEditor: boolean = false;
  editingAudioAssetId?: string;
  editingAudioAssetName: string = "";
  editingAudioAssetEntries: ISaveAudioSetEntry[] = [];
  lastSelectedIndex: number = -1;

  scale: number = 1;
  private route = inject(ActivatedRoute);
  private audioService = inject(AudioService, { optional: true });
  private params = toSignal(this.route.queryParams);

  backTargetUrl = computed(() => {
    const p = this.params();
    const from = p?.["from"] || this.route.snapshot.queryParamMap.get("from");
    const returnUrl =
      p?.["returnUrl"] || this.route.snapshot.queryParamMap.get("returnUrl");
    if (from === "modify-heats") {
      return returnUrl || "/default-raceday";
    }
    return "/raceday-setup";
  });

  backQueryParams = computed(() => {
    const p = this.params();
    const from = p?.["from"] || this.route.snapshot.queryParamMap.get("from");
    return from === "modify-heats" ? { modifyHeats: "true" } : {};
  });

  // Delete Confirmation
  showDeleteConfirm: boolean = false;
  assetsToDeleteIds: string[] = [];

  constructor(
    private dataService: DataService,
    private cdr: ChangeDetectorRef,
    private translationService: TranslationService,
    private router: Router,
    private connectionMonitor: ConnectionMonitorService,
    private raceConnectionService: RaceConnectionService,
    private helpService: HelpService,
    private settingsService: SettingsService,
    private logger: LoggerService,
  ) {}

  activeDatabaseName: string = "";
  private readonly library = new AssetLibraryList(this.translationService);
  readonly typeFilterOptions = LIBRARY_FILTERS;

  get libraryFilterId(): string {
    return libraryFilterId(this.filterType);
  }

  /** The name of the current filter or folder, for the band above the grid. */
  get filterLabel(): string {
    if (this.isSearchingByName) {
      return this.translationService.translate("AM_SEARCH_RESULTS_TITLE");
    }
    if (this.currentFolder) {
      return getFolderName(this.currentFolder);
    }
    return this.library.label(this.filterType);
  }

  get isSearchingByName(): boolean {
    return Boolean(this.filterName && this.filterName.trim());
  }

  get allKnownFolders(): string[] {
    return collectAllFolderPaths(this.folders, this.assets);
  }

  get folderTreeNodes(): FolderTreeNode[] {
    return buildFolderTreeNodes(
      this.folders,
      this.assets,
      this.expandedFolders,
    );
  }

  get breadcrumbs(): { label: string; path: string }[] {
    return getBreadcrumbSegments(this.currentFolder);
  }

  get visibleSubfolders(): SubfolderCard[] {
    if (this.isSearchingByName || this.flattenFolders) {
      return [];
    }
    return getDirectSubfolders(this.currentFolder, this.folders, this.assets);
  }

  get gridItemCount(): number {
    return this.visibleSubfolders.length + this.filteredAssets.length;
  }

  ngOnInit() {
    this.layoutMode = loadSavedAssetLayoutMode(this.layoutMode);
    this.filterType = loadSavedAssetFilterType(this.filterType);
    this.currentFolder = normalizeFolderPath(loadSavedAssetFolder(""));
    this.flattenFolders = loadSavedFlattenFolders(false);
    this.statsCollapsed = loadSavedStatsCollapsed(false);
    this.expandAncestors(this.currentFolder);
    if (this.dataService?.folders$) {
      this.foldersSubscription = this.dataService.folders$.subscribe(
        (folders) => {
          this.folders = folders || [];
          this.cdr.markForCheck();
        },
      );
    }
    this.updateScale();
    this.connectionMonitor.startMonitoring();
    this.monitorConnection();
    this.loadActiveDatabase();
    this.loadAssets();
    this.raceConnectionService.connect();
  }

  ngAfterViewInit(): void {
    if (
      typeof ResizeObserver !== "undefined" &&
      this.assetGridRef?.nativeElement
    ) {
      this.gridResizeObserver = new ResizeObserver(() => {
        this.updateListGridDimensions();
      });
      this.gridResizeObserver.observe(this.assetGridRef.nativeElement);
    }
    this.updateListGridDimensions();
  }

  ngAfterViewChecked(): void {
    if (this.layoutMode === "list") {
      this.updateListGridDimensions();
    }
  }

  @HostListener("window:resize")
  onResize() {
    this.updateScale();
    this.updateListGridDimensions();
  }

  @HostListener("document:keydown", ["$event"])
  onDocumentKeyDown(event: KeyboardEvent): void {
    const hasOpenModal =
      this.showImageSetEditor ||
      this.showAudioSetEditor ||
      this.showDeleteConfirm ||
      this.folderModalMode !== "none";
    this.renameCtrl.handleF2Shortcut(event, hasOpenModal);
  }

  private updateScale() {
    const targetWidth = 1600;
    const targetHeight = 900;
    const windowWidth = window.innerWidth;
    const windowHeight = window.innerHeight;

    const scaleX = windowWidth / targetWidth;
    const scaleY = windowHeight / targetHeight;
    this.scale = Math.min(scaleX, scaleY);
  }

  loadActiveDatabase() {
    this.dataService.getCurrentDatabase().subscribe({
      next: (stats) => {
        this.logger.debug("AssetManager: Loaded active database stats:", stats);
        if (stats && stats.name) {
          this.activeDatabaseName = stats.name;
          this.cdr.detectChanges();
        } else {
          this.logger.warn("AssetManager: Stats or name missing in response");
        }
      },
      error: (err) => this.logger.error("Failed to load active database", err),
    });
  }

  ngOnDestroy() {
    this.stopAsset();
    this.isDestroyed = true;
    if (this.gridResizeObserver) {
      this.gridResizeObserver.disconnect();
    }
    this.raceConnectionService.disconnect();
    this.connectionMonitor.stopMonitoring();
    if (this.connectionSubscription) {
      this.connectionSubscription.unsubscribe();
    }
    if (this.foldersSubscription) {
      this.foldersSubscription.unsubscribe();
    }
    if (this.previewInterval) {
      clearInterval(this.previewInterval);
    }
    if (this.errorTimeout) {
      clearTimeout(this.errorTimeout);
    }
    this.renameCtrl.destroy();
  }

  isDestroyed = false;

  // Connection Monitoring
  isConnectionLost = false;
  private connectionSubscription: Subscription | null = null;

  monitorConnection() {
    this.connectionSubscription =
      this.connectionMonitor.connectionState$.subscribe((state) => {
        this.isConnectionLost = state === ConnectionState.DISCONNECTED;
        this.cdr.detectChanges();

        if (this.isConnectionLost) {
          // Start a separate check to see if we timed out too long?
          // Or just rely on user action / auto-reconnect from service.
          // Original code navigated away after 5s.
          this.handleConnectionLoss();
        }
      });
  }

  handleConnectionLoss() {
    // We can rely on the service to keep checking.
    // If we want the specific "navigate away after 5s" behavior, we implement that listener here.
    // The service continues to poll.

    // We verify if we are really lost or just glitching by checking service
    // But for now, let's keep the UI simple or consistent.

    // Original requirement: "respond to lost communication in the same way".
    // If RacedaySetup shows a overlay, we should probably do similar or just show an overlay here too.
    // The original code navigated to /raceday-setup.

    let startTime = Date.now();
    const intervalId = setInterval(() => {
      if (!this.isConnectionLost) {
        clearInterval(intervalId);
        return;
      }

      if (Date.now() - startTime > 5000) {
        clearInterval(intervalId);
        this.logger.warn(
          "Connection retry timed out. Navigating to splash screen.",
        );
        this.router.navigate(["/raceday-setup"]);
      }
    }, 1000);
  }

  loadAssets(onLoaded?: () => void) {
    this.isLoading = true;
    this.dataService.listAssets().subscribe({
      next: (serverAssets) => {
        this.assets = mapServerAssetsToViews(serverAssets, (a) =>
          this.getAssetUrl(a),
        ).filter((a) => a.type !== "custom_rotation");
        if (this.dataService.loadedFolders?.length) {
          this.folders = this.dataService.loadedFolders;
        }
        if (
          this.currentFolder &&
          !this.allKnownFolders.some(
            (f) => f.toLowerCase() === this.currentFolder.toLowerCase(),
          )
        ) {
          this.selectFolder("");
        }
        if (this.assets.length > 0) {
          this.startPreviewCycling();
        }
        this.isLoading = false;
        if (!this.isDestroyed) {
          this.cdr.detectChanges(); // Force update
          this.updateListGridDimensions();
        }
        if (onLoaded) {
          onLoaded();
        }
      },
      error: (err) => {
        this.logger.error("Failed to list assets", err);
        this.isLoading = false;
        if (!this.isDestroyed) {
          this.cdr.detectChanges(); // Force update
        }
        if (onLoaded) {
          onLoaded();
        }
      },
    });
  }

  // Helper to construct full URL if needed, or use what server sent
  getAssetUrl(asset: IAssetMessage): string {
    // If server provides a relative path, prepend base url
    if (asset.url && asset.url.startsWith("/")) {
      return `${this.dataService.serverUrl}${asset.url}`;
    }
    return asset.url || "";
  }

  get filteredAssets(): AssetView[] {
    const searching = this.isSearchingByName;
    const term = searching ? this.filterName.trim().toLowerCase() : "";
    return this.assets
      .filter((asset) => {
        const normalizedFilter = normalizeAssetType(this.filterType);
        const normalizedAsset = normalizeAssetType(asset.type);

        const typeMatch =
          this.filterType === "all" ||
          asset.type === this.filterType ||
          normalizedAsset === normalizedFilter;
        const nameMatch = !searching || asset.name.toLowerCase().includes(term);
        const folderMatch =
          searching ||
          isAssetInFolder(
            asset.folder,
            this.currentFolder,
            this.flattenFolders,
          );

        return typeMatch && nameMatch && folderMatch;
      })
      .sort(compareAssetsByTypeThenName);
  }

  get allImages(): AssetView[] {
    return this.assets
      .filter((a) => a.type === "image" || a.type === "image_set")
      .sort(compareAssetsByTypeThenName);
  }

  get allAudio(): AssetView[] {
    return this.assets
      .filter(
        (a) =>
          normalizeAssetType(a.type) === AssetType.AUDIO ||
          a.type === "audio_set",
      )
      .sort(compareAssetsByTypeThenName);
  }

  get totalSize(): string {
    return formatTotalAssetSize(this.assets);
  }

  get totalBytes(): number {
    return calculateTotalAssetBytes(this.assets);
  }

  get imageBytes(): number {
    return getAssetBytesByType(this.assets, "image");
  }
  get imageSetBytes(): number {
    return getAssetBytesByType(this.assets, "image_set");
  }
  get soundBytes(): number {
    return getAssetBytesByType(this.assets, "sound");
  }
  get audioSetBytes(): number {
    return getAssetBytesByType(this.assets, "audio_set");
  }

  get imageUsagePercent(): number {
    return calculateAssetUsagePercent(this.imageBytes, this.totalBytes);
  }
  get imageSetUsagePercent(): number {
    return calculateAssetUsagePercent(this.imageSetBytes, this.totalBytes);
  }
  get soundUsagePercent(): number {
    return calculateAssetUsagePercent(this.soundBytes, this.totalBytes);
  }
  get audioSetUsagePercent(): number {
    return calculateAssetUsagePercent(this.audioSetBytes, this.totalBytes);
  }

  formatAssetTooltip(bytes: number): string {
    return formatAssetTooltip(bytes);
  }

  get imageCount(): number {
    return getAssetCountByType(this.assets, "image");
  }
  get soundCount(): number {
    return getAssetCountByType(this.assets, "sound");
  }
  get imageSetCount(): number {
    return getAssetCountByType(this.assets, "image_set");
  }
  get audioSetCount(): number {
    return getAssetCountByType(this.assets, "audio_set");
  }

  setFilterType(type: AssetFilterType) {
    this.filterType = type;
    saveAssetFilterType(type);
    this.updateListGridDimensions();
  }

  selectFolder(folder: string) {
    const normalized = normalizeFolderPath(folder);
    this.currentFolder = normalized;
    saveAssetFolder(normalized);
    this.expandAncestors(normalized);
    if (normalized) {
      this.expandedFolders.add(normalized);
    }
    this.assets.forEach((a) => (a.selected = false));
    this.lastSelectedIndex = -1;
    this.updateListGridDimensions();
    this.cdr.markForCheck();
  }

  toggleFolderExpanded(folder: string, event?: MouseEvent) {
    event?.stopPropagation();
    const normalized = normalizeFolderPath(folder);
    if (this.expandedFolders.has(normalized)) {
      this.expandedFolders.delete(normalized);
    } else {
      this.expandedFolders.add(normalized);
    }
    this.cdr.markForCheck();
  }

  toggleFlattenFolders() {
    this.flattenFolders = !this.flattenFolders;
    saveFlattenFolders(this.flattenFolders);
    this.updateListGridDimensions();
    this.cdr.markForCheck();
  }

  toggleStatsCollapsed() {
    this.statsCollapsed = !this.statsCollapsed;
    saveStatsCollapsed(this.statsCollapsed);
    this.cdr.markForCheck();
  }

  private expandAncestors(folder: string) {
    for (const seg of getBreadcrumbSegments(folder)) {
      if (seg.path !== folder) {
        this.expandedFolders.add(seg.path);
      }
    }
  }

  get dragOverFolder(): string | null {
    return this.folderCtrl.dragOverFolder;
  }
  get folderModalMode(): FolderModalMode {
    return this.folderCtrl.folderModalMode;
  }
  get folderModalTarget(): string {
    return this.folderCtrl.folderModalTarget;
  }
  get folderModalError(): string | null {
    return this.folderCtrl.folderModalError;
  }
  markForCheck(): void {
    this.cdr.markForCheck();
  }
  detectChanges(): void {
    if (!this.isDestroyed) {
      this.cdr.detectChanges();
    }
  }

  openCreateFolderModal(parentFolder: string = this.currentFolder) {
    this.folderCtrl.openCreate(parentFolder);
  }
  openRenameFolderModal(folder: string, event?: MouseEvent) {
    event?.stopPropagation();
    this.folderCtrl.openRename(folder);
  }
  openDeleteFolderModal(folder: string, event?: MouseEvent) {
    event?.stopPropagation();
    this.folderCtrl.openDelete(folder);
  }
  openMoveAssetsModal() {
    this.folderCtrl.openMove();
  }
  closeFolderModal() {
    this.folderCtrl.closeModal();
  }
  onConfirmCreateFolder(folderName: string) {
    this.folderCtrl.confirmCreate(folderName);
  }
  onConfirmRenameFolder(newName: string) {
    this.folderCtrl.confirmRename(newName);
  }
  onConfirmDeleteFolder(deleteAssets: boolean) {
    this.folderCtrl.confirmDelete(deleteAssets);
  }
  onConfirmMoveAssets(targetFolder: string) {
    const ids = this.selectedAssets.map((a) => a.id);
    if (ids.length === 0) {
      this.closeFolderModal();
      return;
    }
    this.folderCtrl.moveAssets(ids, targetFolder, () =>
      this.closeFolderModal(),
    );
  }
  moveAssetsToFolder(
    assetIds: string[],
    targetFolder: string,
    onDone?: () => void,
  ) {
    this.folderCtrl.moveAssets(assetIds, targetFolder, onDone);
  }

  onLayoutModeChange(mode: AssetLayoutMode) {
    this.layoutMode = mode;
    saveAssetLayoutMode(mode);
    this.updateListGridDimensions();
  }

  private previewInterval: any;
  private startPreviewCycling() {
    if (this.previewInterval) {
      clearInterval(this.previewInterval);
    }
    // Disable cycling in tests to ensure deterministic screendiffs
    // TODO(aufderheide): This is a total hack for testing and should be removed.
    if ((window as any).isPlaywright) {
      return;
    }
    this.previewInterval = setInterval(() => {
      if (advanceImageSetPreviews(this.assets)) {
        this.cdr.detectChanges();
      }
    }, 1000); // 1 second per image
  }

  isCsvAsset(asset: AssetView): boolean {
    return isCsvAsset(asset);
  }

  onImageError(asset: AssetView) {
    asset.hasError = true;
  }

  getAssetImageUrl(asset: AssetView): string {
    if (asset.hasError) {
      return "assets/images/am_icon_image.svg";
    }
    if (asset.type === "image_set" && asset.images && asset.images.length > 0) {
      const entry = asset.images[asset.currentPreviewIndex ?? 0];
      return this.getFullUrl(entry.url ?? "");
    }
    return asset.url || "assets/images/am_icon_image.svg";
  }

  onAssetDragStart(event: DragEvent, asset: AssetView) {
    this.folderCtrl.onAssetDragStart(event, asset);
  }
  onAssetDragEnd() {
    this.folderCtrl.onAssetDragEnd();
  }
  onFolderDragOver(event: DragEvent, folderPath: string) {
    this.folderCtrl.onFolderDragOver(event, folderPath);
  }
  onFolderDragLeave(event: DragEvent, folderPath: string) {
    this.folderCtrl.onFolderDragLeave(event, folderPath);
  }
  onFolderDrop(event: DragEvent, targetFolder: string) {
    this.folderCtrl.onFolderDrop(event, targetFolder);
  }

  private getFullUrl(url: string): string {
    if (url && url.startsWith("/")) {
      return `${this.dataService.serverUrl}${url}`;
    }
    return url;
  }

  onContainerDragOver(event: DragEvent) {
    event.preventDefault();
  }

  onContainerDrop(event: DragEvent) {
    event.preventDefault();
  }

  onDragOver(event: DragEvent) {
    event.preventDefault();
    this.isDragOver = true;
  }

  onDragLeave(event: DragEvent) {
    event.preventDefault();
    this.isDragOver = false;
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    this.isDragOver = false;

    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      this.uploadFiles(files);
    }
  }

  onUpload(event: any) {
    const files = event.target.files;
    if (files && files.length > 0) {
      this.uploadFiles(files);
    }
  }

  uploadFiles(files: FileList) {
    if (files && files.length > 0) {
      this.errorMessage = null;
      if (this.errorTimeout) {
        clearTimeout(this.errorTimeout);
        this.errorTimeout = null;
      }

      if (!areSupportedUploadFiles(files)) {
        this.errorMessage = "AM_ERR_ONLY_IMAGE_AUDIO_SUPPORTED";
        this.errorTimeout = setTimeout(() => {
          this.errorMessage = null;
          this.cdr.detectChanges();
        }, 5000);
        this.cdr.detectChanges();
        return;
      }

      this.isUploading = true;
      this.cdr.detectChanges();

      const readFilePromises = Array.from(files).map((file: any) =>
        this.readFile(file),
      );

      Promise.all(readFilePromises).then((fileDataList) => {
        const uploadObservables = fileDataList.map((fileData: any) =>
          this.dataService.uploadAsset(
            fileData.name,
            fileData.type,
            fileData.data,
            this.currentFolder,
          ),
        );

        forkJoin(uploadObservables).subscribe({
          next: (results) => {
            this.logger.info("All uploads successful");
            const isSingleAudioUpload =
              fileDataList.length === 1 &&
              normalizeAssetType(fileDataList[0].type) === AssetType.AUDIO;
            const singleResult: any =
              results && results.length === 1 ? results[0] : null;

            this.loadAssets(() => {
              if (isSingleAudioUpload && !this.isDestroyed) {
                this.playSingleUploadedAudio(fileDataList[0], singleResult);
              }
            });
            this.isUploading = false;
            this.cdr.detectChanges();
          },
          error: (err) => {
            this.logger.error("One or more uploads failed", err);
            this.isUploading = false;
            this.cdr.detectChanges();
          },
        });
      });
    }
  }

  private playSingleUploadedAudio(
    fileData: { name: string; type: string },
    uploadedResult: any,
  ) {
    if (this.isDestroyed) {
      return;
    }
    const targetAsset = resolveUploadedAudioAsset(
      this.assets,
      fileData,
      uploadedResult,
      (a) => this.getAssetUrl(a),
    );
    this.playAsset(targetAsset);
  }

  readFile(
    file: File,
  ): Promise<{ name: string; type: string; data: Uint8Array }> {
    return readAssetFile(file);
  }

  onDelete(id: string) {
    const asset = this.assets.find((a) => a.id === id);
    if (asset && asset.selected) {
      this.assetsToDeleteIds = this.selectedAssets.map((a: AssetView) => a.id);
    } else {
      this.assetsToDeleteIds = [id];
    }
    this.showDeleteConfirm = true;
  }

  toggleSelection(asset: AssetView, event: MouseEvent) {
    const assets = this.filteredAssets;
    const currentIndex = assets.indexOf(asset);

    if (event.ctrlKey || event.metaKey) {
      // Toggle individual selection
      asset.selected = !asset.selected;
      this.lastSelectedIndex = currentIndex;
    } else if (event.shiftKey && this.lastSelectedIndex !== -1) {
      // Range selection
      const start = Math.min(this.lastSelectedIndex, currentIndex);
      const end = Math.max(this.lastSelectedIndex, currentIndex);

      const range = assets.slice(start, end + 1);
      range.forEach((a) => (a.selected = true));
    } else {
      // Single selection (clear others)
      this.assets.forEach((a) => (a.selected = false));
      asset.selected = true;
      this.lastSelectedIndex = currentIndex;
    }

    this.cdr.detectChanges();
  }

  get selectedAssets(): AssetView[] {
    return this.assets.filter((a) => a.selected);
  }

  onDeleteSelected() {
    this.assetsToDeleteIds = this.selectedAssets.map((a: AssetView) => a.id);
    if (this.assetsToDeleteIds.length > 0) {
      this.showDeleteConfirm = true;
    }
  }

  onEditSelected() {
    const selected = this.selectedAssets;
    if (selected.length === 1) {
      const asset = selected[0];
      if (asset.type === "image_set") {
        this.openEditImageSetEditor(asset);
      } else if (asset.type === "audio_set") {
        this.openEditAudioSetEditor(asset);
      } else {
        this.startEditing(asset.id);
      }
    }
  }

  playAsset(asset: AssetView) {
    if (this.currentlyPlayingAsset) {
      this.stopAsset();
    }

    if (normalizeAssetType(asset.type) === AssetType.AUDIO) {
      this.currentlyPlayingAsset = asset;
      this.cdr.detectChanges();
      this.playUrl(asset.url)
        .then(() => {
          if (this.currentlyPlayingAsset === asset) {
            this.currentlyPlayingAsset = null;
            this.cdr.detectChanges();
          }
        })
        .catch((err) => {
          this.logger.error("Error playing sound", err);
          if (this.currentlyPlayingAsset === asset) {
            this.currentlyPlayingAsset = null;
            this.cdr.detectChanges();
          }
        });
    } else if (asset.type === "audio_set") {
      this.playAudioSet(asset);
    }
  }

  stopAsset() {
    this.currentlyPlayingAsset = null;
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio = null;
    }
    this.ttsPlayer.stop();
    this.cdr.detectChanges();
  }

  private playUrl(url: string | undefined): Promise<void> {
    if (!url) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const playableUrl = resolveAudioUrl(url, this.dataService.serverUrl);
      const audio = new Audio(playableUrl);
      const masterVol = this.audioService?.getMasterVolume() ?? 100;
      audio.volume = Math.max(0, Math.min(1, masterVol / 100));
      this.currentAudio = audio;
      audio.onended = () => {
        this.currentAudio = null;
        resolve();
      };
      audio.onerror = (err) => {
        this.currentAudio = null;
        reject(err);
      };
      audio.play().catch(reject);
    });
  }

  private async playAudioSet(asset: AssetView) {
    if (!asset?.audioEntries || asset.audioEntries.length === 0) {
      return;
    }
    this.currentlyPlayingAsset = asset;
    this.cdr.detectChanges();
    await this.ttsPlayer.playAudioSet(
      asset,
      () => this.currentlyPlayingAsset === asset,
      (url) => this.playUrl(url),
      this.audioService,
      this.logger,
    );
    if (this.currentlyPlayingAsset === asset) {
      this.currentlyPlayingAsset = null;
      this.cdr.detectChanges();
    }
  }

  onConfirmDelete() {
    if (this.assetsToDeleteIds.length > 0) {
      const deleteObservables = this.assetsToDeleteIds.map((id) =>
        this.dataService.deleteAsset(id),
      );
      forkJoin(deleteObservables).subscribe({
        next: () => {
          this.loadAssets();
          this.onCancelDelete();
        },
        error: (err) => {
          this.logger.error("One or more deletes failed", err);
          this.loadAssets(); // Reload to see what's left
          this.onCancelDelete();
        },
      });
    }
  }

  onCancelDelete() {
    this.showDeleteConfirm = false;
    this.assetsToDeleteIds = [];
  }

  startEditing(id: string) {
    this.renameCtrl.startEditing(id);
  }

  cancelEditing(id: string) {
    this.renameCtrl.cancelEditing(id);
  }

  saveName(id: string, newName: string) {
    this.renameCtrl.saveName(id, newName);
  }

  // Image Set Editor Methods
  openNewImageSetEditor() {
    this.editingAssetId = undefined;
    this.editingAssetName = "";
    this.editingAssetEntries = [];
    this.showImageSetEditor = true;
  }

  openEditImageSetEditor(asset: AssetView) {
    this.editingAssetId = asset.id;
    this.editingAssetName = asset.name;
    this.editingAssetEntries = toImageSetEditorEntries(asset.images);
    this.showImageSetEditor = true;
  }

  onImageSetSaved(_asset: IAssetMessage) {
    this.loadAssets();
  }

  openNewAudioSetEditor() {
    this.editingAudioAssetId = undefined;
    this.editingAudioAssetName = "";
    this.editingAudioAssetEntries = [];
    this.showAudioSetEditor = true;
  }

  openEditAudioSetEditor(asset: AssetView) {
    this.editingAudioAssetId = asset.id;
    this.editingAudioAssetName = asset.name;
    this.editingAudioAssetEntries = toAudioSetEditorEntries(asset.audioEntries);
    this.showAudioSetEditor = true;
    this.cdr.detectChanges();
  }

  onAudioSetSaved(_asset: IAssetMessage) {
    this.showAudioSetEditor = false;
    this.loadAssets();
  }

  updateListGridDimensions(): void {
    if (this.layoutMode === "list") {
      syncListGridDimensions(
        this.assetGridRef?.nativeElement,
        this.gridItemCount,
        this.listGridCache,
      );
    }
  }

  onAssetGridWheel(event: WheelEvent): void {
    if (this.layoutMode === "list") {
      scrollHorizontalOnWheel(event, this.assetGridRef?.nativeElement);
    }
  }

  private readonly expandStatsForHelp = () => {
    if (this.statsCollapsed) {
      this.statsCollapsed = false;
      if (!this.isDestroyed) {
        this.cdr.detectChanges();
      }
    }
  };

  private readonly expandFoldersForHelp = () => {
    if (this.foldersCollapsed) {
      this.foldersCollapsed = false;
      if (!this.isDestroyed) {
        this.cdr.detectChanges();
      }
    }
  };

  getHelpSteps(): GuideStep[] {
    return getAssetManagerHelpSteps(this.translationService, {
      onEnterStats: this.expandStatsForHelp,
      onEnterFolders: this.expandFoldersForHelp,
    });
  }

  startHelp(): void {
    this.helpService.startGuide(this.getHelpSteps());
  }
}
