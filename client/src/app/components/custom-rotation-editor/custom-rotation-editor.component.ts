import { CdkDragDrop, DragDropModule } from "@angular/cdk/drag-drop";
import { CommonModule } from "@angular/common";
import {
  ChangeDetectorRef,
  Component,
  HostListener,
  inject,
  input,
  OnDestroy,
  OnInit,
  output,
} from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { Subscription } from "rxjs";
import { ConfirmationModalComponent } from "@app/components/shared/confirmation-modal/confirmation-modal.component";
import {
  CustomOptionComponent,
  CustomSelectComponent,
} from "@app/components/shared/custom-select/custom-select.component";
import { EditorEmptyComponent } from "@app/components/shared/editor-empty/editor-empty.component";
import { EditorPanelToggleComponent } from "@app/components/shared/editor-panel-toggle/editor-panel-toggle.component";
import { EditorSectionComponent } from "@app/components/shared/editor-section/editor-section.component";
import { EditorSectionClickDirective } from "@app/components/shared/editor-section-nav/editor-section-click.directive";
import {
  EditorNavOption,
  EditorSectionNavComponent,
} from "@app/components/shared/editor-section-nav/editor-section-nav.component";
import { EditorTitleComponent } from "@app/components/shared/editor-title/editor-title.component";
import { HeatsFilterBarComponent } from "@app/components/shared/heats-filter-bar/heats-filter-bar.component";
import { SitOutCollapseController } from "@app/components/shared/heats-filter-bar/sit-out-collapse.helper";
import { HeatsGridDividerComponent } from "@app/components/shared/heats-grid-divider/heats-grid-divider.component";
import {
  UndoEventType,
  UndoManager,
} from "@app/components/shared/undo-redo-controls/undo-manager";
import { DataService } from "@app/data.service";
import { AutoSelectDefaultDirective } from "@app/directives/auto-select-default.directive";
import { DirtyComponent } from "@app/interfaces/dirty-component";
import { CustomRotationSet } from "@app/models/custom-rotation-set";
import { TranslatePipe } from "@app/pipes/translate.pipe";
import {
  ICustomHeat,
  ICustomRotation,
  ITrackModel,
} from "@app/proto/antigravity";
import { AssistantService } from "@app/services/assistant.service";
import { GuideStep } from "@app/services/help.service";
import { HelpLinkService } from "@app/services/help-link.service";
import { LoggerService } from "@app/services/logger.service";
import { TranslationService } from "@app/services/translation.service";
import { EditorLifecycleHelper } from "@app/utils/editor-lifecycle.helper";

import {
  rotationCardId,
  RotationEditorCards,
  rotationHeatsId,
  rotationSummaryId,
} from "./custom-rotation-editor-cards.helper";
import {
  addHeatToRotationHelper,
  addRotationHelper,
  autoSaveRotationSetHelper,
  confirmDeleteRotationSetHelper,
  createRotationUndoManagerHelper,
  discardRotationChangesHelper,
  fillRotationFromServerHelper,
  handlePendingSaveActionsHelper,
  handleRotationRouteChangeHelper,
  importRotationFilesHelper,
  initRotationEditorStateHelper,
  loadRotationSetsHelper,
  loadTracksHelper,
  navigateToNewRotationSetHelper,
  removeHeatFromRotationHelper,
  removeRotationHelper,
  saveRotationSetHelper,
  toggleRotationEditModeHelper,
} from "./custom-rotation-editor-persistence.helper";
import {
  buildCellPickerOptions,
  computeCellPickerPosition,
  getRotationSitOutKeys,
  RotationCellPickerState,
} from "./rotation-cell-picker.helper";
import {
  RotationChecks,
  RotationChecksCache,
  rotationGroupColor,
  trackLaneColors,
} from "./rotation-checks.utils";
import {
  adjustHeatLanes,
  buildCustomRotationHelpSteps,
  buildHeatDropListIds,
  BUILTIN_FILL_ROTATION_OPTIONS,
  calculateWindowScale,
  exportRotationsAssetHelper,
  exportSingleRotationHelper,
  generateStepUpDrivers,
  generateUniqueRotationSetName,
  generateVirtualDrivers,
  getRotationUnsavedReasons,
  handleRotationDrop,
  isRotationSetNameUnique,
  reorderFilteredRotationHeat,
  StepUpDriver,
  syncRotationDriverCounts,
  VirtualDriver,
} from "./rotation-editor.utils";
import { RotationEqualityManager } from "./rotation-equality.helper";
import {
  areRotationsSorted,
  assignCustomRotationStepNumbers,
  CustomRotationState,
  driverHasGroupConflict,
  getDriverGroupConflicts,
  hasValidationErrors,
  heatHasError,
  heatHasGroupConflict,
  heatHasStepUpInStepOne,
  isRotationDriverCountDuplicate,
  LocalRotation,
  rotationHasStepUps,
  sortRotationsByDrivers,
} from "./rotation-export.utils";
import { RotationFilterView } from "./rotation-filter.helper";
import {
  GridCell,
  GridDragSource,
  heatSitsOut,
  RotationGridController,
} from "./rotation-grid.helper";
import {
  getContrastTextColor,
  RotationHighlightManager,
} from "./rotation-highlight.helper";

@Component({
  standalone: true,
  selector: "app-custom-rotation-editor",
  templateUrl: "./custom-rotation-editor.component.html",
  styleUrls: ["./custom-rotation-editor.component.css"],
  imports: [
    CommonModule,
    FormsModule,
    TranslatePipe,
    DragDropModule,
    EditorTitleComponent,
    EditorEmptyComponent,
    EditorSectionComponent,
    EditorSectionNavComponent,
    EditorSectionClickDirective,
    ConfirmationModalComponent,
    CustomSelectComponent,
    CustomOptionComponent,
    AutoSelectDefaultDirective,
    HeatsFilterBarComponent,
    HeatsGridDividerComponent,
    EditorPanelToggleComponent,
  ],
})
export class CustomRotationEditorComponent
  implements OnInit, OnDestroy, DirtyComponent
{
  lifecycle!: EditorLifecycleHelper;

  get showDiscardConfirm(): boolean {
    return this.lifecycle.showDiscardConfirm;
  }
  set showDiscardConfirm(val: boolean) {
    this.lifecycle.showDiscardConfirm = val;
  }
  get isNavigationApproved(): boolean {
    return this.lifecycle.isNavigationApproved;
  }
  set isNavigationApproved(val: boolean) {
    this.lifecycle.isNavigationApproved = val;
  }
  get pendingDeactivate(): ((value: boolean) => void) | null {
    return this.lifecycle.pendingDeactivate;
  }
  set pendingDeactivate(val: ((value: boolean) => void) | null) {
    this.lifecycle.pendingDeactivate = val;
  }

  isReverting = false;
  pendingSavedUrlId?: string;
  readonly assetId = input<string>();
  readonly assetName = input<string>("");
  readonly numLanes = input<number>(4);
  readonly rotations = input<ICustomRotation[]>([]);

  internalAssetId?: string;
  internalAssetName: string = "";
  internalNumLanes: number = 4;
  internalRotations: LocalRotation[] = [];
  importSummary: any[] | null = null;
  allSets: CustomRotationSet[] = [];
  private equalityManager = new RotationEqualityManager();
  private highlightManager = new RotationHighlightManager(this.cdr);

  tracks: ITrackModel[] = [];
  selectedTrackId: string = "";
  selectedTrack?: ITrackModel;

  readonly saved = output<CustomRotationSet>();
  readonly cancelled = output<void>();
  defaultRotationName: string = "";
  isNew: boolean = false;
  isEditMode: boolean = false;
  showDeleteConfirm: boolean = false;
  transitionToReadOnlyOnSave = false;

  focusNameInput() {
    setTimeout(() => {
      const el = document.getElementById(
        "custom-rotation-name-input",
      ) as HTMLInputElement;
      if (el) {
        el.focus();
        el.select();
      }
    }, 0);
  }

  savingCount = 0;
  pendingSave = false;

  get isSaving(): boolean {
    return this.savingCount > 0;
  }

  isLoading = false;
  isAutoSaving = false;
  lastSavedSet?: CustomRotationSet;
  scale = 1;
  virtualDrivers: VirtualDriver[] = [];
  numVirtualDrivers: number = 10;
  stepUpDrivers: StepUpDriver[] = [];
  numStepUpDrivers: number = 2;
  sidePanelCollapsed = false;

  readonly cards = new RotationEditorCards(
    this.translationService,
    this.router,
    this.route,
  );
  readonly nav = this.cards.nav;

  undoManager!: UndoManager<CustomRotationState>;
  private subscriptions: Subscription[] = [];
  heatDropListIds: string[] = [];
  connectedTo: string[] = [];
  private assistantService = inject(AssistantService, { optional: true });

  activeRotationIdx = 0;
  cellPicker: RotationCellPickerState | null = null;
  private cellPickerOpenedScrollTop = 0;
  readonly filters = new RotationFilterView(this.translationService);
  private readonly checksCache = new RotationChecksCache();
  readonly grid = new RotationGridController({
    rotation: () => this.activeRotation,
    visibleHeats: () => this.filters.visibleIndices(this.activeRotation),
    numLanes: () => this.internalNumLanes,
    numStepUps: () => this.numStepUpDrivers,
    commit: (rot) => this.commitGridEdit(rot as LocalRotation),
  });
  readonly groupColor = rotationGroupColor;
  readonly heatSitsOut = heatSitsOut;
  readonly sitOutCollapse = new SitOutCollapseController();

  constructor(
    public dataService: DataService,
    private translationService: TranslationService,
    public cdr: ChangeDetectorRef,
    public logger: LoggerService,
    public router: Router,
    public route: ActivatedRoute,
    private helpLinkService: HelpLinkService,
  ) {
    this.undoManager = createRotationUndoManagerHelper(this);

    this.lifecycle = new EditorLifecycleHelper({
      cdr: this.cdr,
      translationService: this.translationService,
      getUnsavedReasons: () => this.getUnsavedReasons(),
      undoManager: this.undoManager,
    });
  }

  get isEmpty(): boolean {
    return (
      this.allSets.length === 0 &&
      !this.isNew &&
      !this.isLoading &&
      !this.internalAssetId
    );
  }

  @HostListener("window:resize")
  onResize() {
    this.updateScale();
  }

  @HostListener("window:keydown", ["$event"])
  handleKeyboardEvent(event: KeyboardEvent) {
    if (!this.isEditMode) {
      return;
    }
    if (event.key === "Escape" && this.cellPicker) {
      event.preventDefault();
      this.cellPicker = null;
      this.cdr.markForCheck();
      return;
    }
    if ((event.metaKey || event.ctrlKey) && event.key === "z") {
      event.preventDefault();
      if (event.shiftKey) {
        this.undoManager.redo();
      } else {
        this.undoManager.undo();
      }
    }
    if ((event.metaKey || event.ctrlKey) && event.key === "y") {
      event.preventDefault();
      this.undoManager.redo();
    }
  }

  updateScale() {
    this.scale = calculateWindowScale(window.innerWidth, window.innerHeight);
  }

  ngOnInit() {
    this.assistantService?.registerContext({
      page: "custom-rotation-editor",
      getEditorState: () => null,
      allowedFields: [],
      getHelpSteps: () => this.getHelpSteps(),
    });
    this.subscriptions.push(
      this.undoManager.stateCommitted$.subscribe((event) => {
        if (
          this.isEditMode &&
          (event.type === "undo" ||
            event.type === "redo" ||
            event.type === "push")
        ) {
          this.autoSave(event.type);
          this.cdr.detectChanges();
        }
      }),
    );

    if (this.route.queryParamMap) {
      this.subscriptions.push(
        this.route.queryParamMap.subscribe((paramMap) =>
          handleRotationRouteChangeHelper(this, paramMap),
        ),
      );
    } else {
      this.loadRotationSets();
    }
  }

  loadRotationSets() {
    loadRotationSetsHelper(this);
  }

  syncNavCardStates() {
    this.cards.groups(this.internalRotations);
    this.nav.setOpen("rotation-setup-section", true);
    this.internalRotations.forEach((r, idx) => {
      const cardId = rotationCardId(idx);
      const open = r.isExpanded ?? idx === 0;
      r.isExpanded = open;
      this.nav.setOpen(cardId, open);
    });
    this.updateDropListConnections();
  }

  generateUniqueName(
    baseName: string = "New Custom Rotation Set",
    forceSuffix: boolean = false,
  ): string {
    return generateUniqueRotationSetName(baseName, this.allSets, forceSuffix);
  }

  onAddNewSet() {
    if (this.isNew && !this.internalAssetId && !this.isDirtyState()) {
      navigateToNewRotationSetHelper(this);
      return;
    }
    if (this.hasChanges()) {
      this.confirmDiscard().then((confirmed) => {
        if (confirmed) {
          navigateToNewRotationSetHelper(this);
        }
      });
      return;
    }
    navigateToNewRotationSetHelper(this);
  }

  onSelectSetById(id: string) {
    if (this.isEditMode || this.internalAssetId === id) {
      return;
    }
    this.cards.openSet(id);
  }

  onToggleEditMode() {
    toggleRotationEditModeHelper(this);
  }

  onDeleteSet() {
    if (!this.internalAssetId || this.isSaving) {
      return;
    }
    this.showDeleteConfirm = true;
    this.cdr.detectChanges();
  }

  onConfirmDelete() {
    this.showDeleteConfirm = false;
    confirmDeleteRotationSetHelper(this);
  }

  onCancelDelete() {
    this.showDeleteConfirm = false;
    this.cdr.detectChanges();
  }

  saveAsNew() {
    if (this.isSaving) {
      return;
    }
    const base = this.internalAssetName || "New Custom Rotation Set";
    const newName = this.generateUniqueName(base, true);
    this.internalAssetId = undefined;
    this.internalAssetName = newName;
    this.defaultRotationName = newName;
    this.isNew = true;
    this.isEditMode = true;
    this.save();
    this.focusNameInput();
  }

  openLearnMore(event?: Event): void {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    this.helpLinkService.openHelp("custom-rotations");
  }

  isNameUnique = (): boolean =>
    isRotationSetNameUnique(
      this.internalAssetName,
      this.allSets,
      this.internalAssetId,
    );

  get isNameInvalid(): boolean {
    const trimmed = (this.internalAssetName || "").trim();
    return !trimmed || !this.isNameUnique();
  }

  isConfigValid(): boolean {
    return (
      !this.isNameInvalid &&
      this.internalRotations.length > 0 &&
      !this.hasValidationErrors()
    );
  }

  isDirtyState = (): boolean => this.undoManager?.hasChanges() ?? false;
  hasChanges = (): boolean =>
    this.isDirtyState() || (this.isNew && !this.internalAssetId);

  getUnsavedReasons = (): string[] =>
    getRotationUnsavedReasons(
      this.internalAssetName,
      this.isNameUnique(),
      this.internalRotations,
      this.hasValidationErrors(),
      this.isSaving,
      this.isDirtyState(),
    );

  get discardMessage(): string {
    return this.lifecycle.discardMessage;
  }
  confirmDiscard = (): Promise<boolean> => this.lifecycle.confirmDiscard();
  confirmDiscardForEditModeExit = (): Promise<boolean> =>
    this.lifecycle.confirmDiscardForEditModeExit();
  onConfirmDiscard = (): void => {
    const isEditModeExit = this.lifecycle.isEditModeExitActive;
    this.lifecycle.onConfirmDiscard(() => {
      discardRotationChangesHelper(this, isEditModeExit);
    });
  };
  onCancelDiscard = (): void => this.lifecycle.onCancelDiscard();

  initEditorState() {
    initRotationEditorStateHelper(this);
  }

  ngOnDestroy() {
    this.assistantService?.unregisterContext("custom-rotation-editor");
    this.subscriptions.forEach((s) => s.unsubscribe());
  }

  getHelpSteps(): GuideStep[] {
    return buildCustomRotationHelpSteps({
      translationService: this.translationService,
      hasRotations: this.internalRotations.length > 0,
      nav: this.nav,
      onEnsureRotationSectionExpanded: (subCard) => {
        if (this.internalRotations.length === 0) return;
        this.internalRotations[0].isExpanded = true;
        this.nav.setOpen(rotationCardId(0), true);
        const subId =
          subCard === "general"
            ? this.cards.generalId(0)
            : subCard === "heats"
              ? rotationHeatsId(0)
              : rotationSummaryId(0);
        this.nav.highlightForHelp(subId);
        this.cdr.detectChanges();
      },
    });
  }

  updateVirtualDriversList() {
    this.virtualDrivers = generateVirtualDrivers(this.numVirtualDrivers);
  }

  onNumVirtualDriversChange() {
    this.numVirtualDrivers = Math.max(1, this.numVirtualDrivers || 1);
    this.updateVirtualDriversList();
    this.cdr.detectChanges();
  }

  updateStepUpDriversList() {
    this.stepUpDrivers = generateStepUpDrivers(this.numStepUpDrivers);
  }

  onNumStepUpDriversChange() {
    this.numStepUpDrivers = Math.max(1, this.numStepUpDrivers || 1);
    this.updateStepUpDriversList();
    this.cdr.detectChanges();
  }

  loadTracks() {
    loadTracksHelper(this);
  }

  updateDropListConnections() {
    this.heatDropListIds = buildHeatDropListIds(
      this.internalRotations,
      this.internalNumLanes,
      (rotIdx) => this.nav.isOpen(rotationHeatsId(rotIdx)),
    );
    this.connectedTo = [...this.heatDropListIds];
  }

  onInputChange() {
    if (!this.isEditMode) return;
    this.undoManager.onInputChange();
    this.cdr.detectChanges();
  }

  onInputFocus() {
    this.undoManager.onInputFocus();
  }

  onNameBlur() {
    if (typeof this.internalAssetName === "string") {
      this.internalAssetName = this.internalAssetName.trim();
    }
    this.onInputBlur();
  }

  onInputBlur() {
    this.undoManager.onInputBlur();
    this.cdr.detectChanges();
  }

  captureState() {
    this.undoManager.captureState();
    this.cdr.detectChanges();
  }

  onTrackChange() {
    if (!this.isEditMode) return;
    this.selectedTrack = this.tracks.find(
      (t: any) => (t.entity_id || t.model?.entityId) === this.selectedTrackId,
    );
    if (this.selectedTrack) {
      this.internalNumLanes = this.selectedTrack.lanes?.length || 0;
      this.onNumLanesChange();
      this.updateDropListConnections();
      this.captureState();
    }
  }

  onNumDriversInputChange() {
    this.cdr.markForCheck();
  }

  onNumDriversChange() {
    this.captureState();
  }

  sortRotationsByDrivers() {
    const active = this.activeRotation;
    sortRotationsByDrivers(this.internalRotations);
    this.activeRotationIdx = Math.max(
      0,
      this.internalRotations.indexOf(active!),
    );
    this.updateDropListConnections();
  }

  isRotationsSorted(): boolean {
    return areRotationsSorted(this.internalRotations);
  }

  sortRotations() {
    if (!this.isEditMode || this.internalRotations.length <= 1) {
      return;
    }
    this.sortRotationsByDrivers();
    this.validateAllRotationsLaneEquality();
    this.syncNavCardStates();
    this.captureState();
  }

  onHeatGroupChange(
    rotation: ICustomRotation,
    heat: ICustomHeat,
    value: number,
  ) {
    if (!this.isEditMode) return;
    heat.group = Math.max(1, Math.floor(Number(value) || 1)) - 1;
    assignCustomRotationStepNumbers(rotation);
    this.captureState();
  }

  toggleStepUpBoundary(rotation: ICustomRotation, heat: ICustomHeat) {
    if (!this.isEditMode) return;
    heat.isStepUpBoundary = !heat.isStepUpBoundary;
    assignCustomRotationStepNumbers(rotation);
    this.captureState();
  }

  areAllSectionsExpanded(): boolean {
    return this.nav.allOpen;
  }

  toggleAllSections() {
    this.nav.toggleAll();
    const open = this.nav.allOpen;
    this.internalRotations.forEach((r, idx) => {
      r.isExpanded = this.nav.isOpen(rotationCardId(idx));
    });
    this.updateDropListConnections();
    this.cdr.detectChanges();
    return open;
  }

  onRotationCardToggle(rotIdx: number, expanded: boolean) {
    const cardId = rotationCardId(rotIdx);
    this.nav.setOpen(cardId, expanded);
    if (this.internalRotations[rotIdx]) {
      this.internalRotations[rotIdx].isExpanded = expanded;
      if (expanded) {
        this.activeRotationIdx = rotIdx;
      }
    }
    this.updateDropListConnections();
  }

  onSubCardToggle(subId: string, expanded: boolean) {
    this.nav.setOpen(subId, expanded);
    this.updateDropListConnections();
  }

  onSubSectionNavClick(option: EditorNavOption) {
    this.cards.openSubSection(option, this.internalRotations);
    const idx = this.internalRotations.findIndex(
      (_, i) => rotationCardId(i) === option.sectionId,
    );
    if (idx >= 0) {
      this.activeRotationIdx = idx;
    }
    this.updateDropListConnections();
  }

  onPoolDragStart(rotIdx: number, event: DragEvent, source: GridDragSource) {
    if (!this.isEditMode) {
      event.preventDefault();
      return;
    }
    this.activeRotationIdx = rotIdx;
    this.grid.startDrag(event, source);
  }

  @HostListener("document:click", ["$event"])
  onDocumentClick(event: MouseEvent) {
    if (!this.cellPicker) return;
    const target = event.target as Element | null;
    if (target?.closest?.(".cell-picker-popover, .grid-cell")) {
      return;
    }
    this.cellPicker = null;
    this.cdr.detectChanges();
  }

  onSectionsScroll(event: Event) {
    this.nav.onScroll(event);
    const target = event.target as Element | null;
    if (
      this.cellPicker &&
      target &&
      Math.abs(target.scrollTop - this.cellPickerOpenedScrollTop) > 4
    ) {
      this.cellPicker = null;
    }
    this.cdr.markForCheck();
  }

  onCellClick(
    rotIdx: number,
    heatIdx: number,
    laneIdx: number,
    event?: MouseEvent,
  ) {
    if (!this.isEditMode) return;
    this.openCellPickerAtElement(
      rotIdx,
      heatIdx,
      laneIdx,
      (event?.currentTarget as HTMLElement | undefined) ?? null,
    );
  }

  onCellDriverClick(
    rotIdx: number,
    _heatIdx: number,
    _laneIdx: number,
    driverId: number,
    event: MouseEvent,
  ) {
    event.stopPropagation();
    if (this.isEditMode) {
      this.activeRotationIdx = rotIdx;
      this.cellPicker = null;
    }
    this.highlightManager.toggleDriverHighlight(driverId, event);
    this.cdr.markForCheck();
  }

  onCellPickerButtonClick(
    rotIdx: number,
    heatIdx: number,
    laneIdx: number,
    event: MouseEvent,
  ) {
    event.stopPropagation();
    if (!this.isEditMode) return;
    const button = event.currentTarget as HTMLElement | undefined;
    const cellEl =
      (button?.closest?.(".grid-cell") as HTMLElement | null) ?? button ?? null;
    this.openCellPickerAtElement(rotIdx, heatIdx, laneIdx, cellEl);
  }

  private openCellPickerAtElement(
    rotIdx: number,
    heatIdx: number,
    laneIdx: number,
    el: HTMLElement | null,
  ) {
    this.activeRotationIdx = rotIdx;

    if (this.isCellPickerOpen(rotIdx, heatIdx, laneIdx)) {
      this.cellPicker = null;
      this.cdr.detectChanges();
      return;
    }

    const pos = computeCellPickerPosition(el);
    this.cellPickerOpenedScrollTop = pos.scrollTop;
    this.cellPicker = {
      rotIdx,
      heatIdx,
      laneIdx,
      top: pos.top,
      left: pos.left,
      openUpward: pos.openUpward,
    };
    this.cdr.detectChanges();
  }

  isCellPickerOpen(rotIdx: number, heatIdx: number, laneIdx: number): boolean {
    return (
      this.isEditMode &&
      this.cellPicker?.rotIdx === rotIdx &&
      this.cellPicker?.heatIdx === heatIdx &&
      this.cellPicker?.laneIdx === laneIdx
    );
  }

  closeCellPicker() {
    this.cellPicker = null;
    this.cdr.detectChanges();
  }

  getCellPickerOptions(): {
    current: number;
    available: { id: number; count: number }[];
  } {
    return buildCellPickerOptions(
      this.cellPicker,
      this.internalRotations,
      (r) => this.checks(r),
    );
  }

  assignDriverFromPicker(value: number) {
    if (!this.isEditMode || !this.cellPicker) return;
    const { rotIdx, heatIdx, laneIdx } = this.cellPicker;
    this.activeRotationIdx = rotIdx;
    this.cellPicker = null;
    if (this.grid.assignCell(heatIdx, laneIdx, value)) {
      this.cdr.detectChanges();
    }
  }

  onCellDragStart(rotIdx: number, event: DragEvent, cell: GridCell) {
    if (!this.isEditMode) {
      event.preventDefault();
      return;
    }
    this.activeRotationIdx = rotIdx;
    this.grid.startDrag(event, { cell });
  }

  onCellDragOver(rotIdx: number, event: DragEvent, cell: GridCell) {
    if (!this.isEditMode || this.activeRotationIdx !== rotIdx) return;
    this.grid.dragOver(event, cell);
  }

  onCellDrop(rotIdx: number, event: DragEvent, cell: GridCell) {
    if (!this.isEditMode || this.activeRotationIdx !== rotIdx) return;
    this.grid.drop(event, cell);
  }

  private sitOutKeys(rotation: ICustomRotation, rotIdx: number): string[] {
    return getRotationSitOutKeys(
      rotation,
      rotIdx,
      this.filters.heats(rotation),
    );
  }

  rotationHasSitOuts(rotation: ICustomRotation, rotIdx: number): boolean {
    return this.sitOutKeys(rotation, rotIdx).length > 0;
  }

  isHeatSitOutCollapsed(rotIdx: number, hIdx: number): boolean {
    return this.sitOutCollapse.isCollapsed(`${rotIdx}:${hIdx}`);
  }

  toggleHeatSitOut(rotIdx: number, hIdx: number): void {
    this.sitOutCollapse.toggleHeat(`${rotIdx}:${hIdx}`);
  }

  areAllSitOutsCollapsed(rotation: ICustomRotation, rotIdx: number): boolean {
    return this.sitOutCollapse.areAllCollapsed(
      this.sitOutKeys(rotation, rotIdx),
    );
  }

  toggleAllSitOuts(rotation: ICustomRotation, rotIdx: number): void {
    this.sitOutCollapse.toggleAll(this.sitOutKeys(rotation, rotIdx));
  }

  get activeRotation(): LocalRotation | undefined {
    return this.internalRotations[this.activeRotationIdx];
  }

  getHeatIndex = (rotation: ICustomRotation, heat: ICustomHeat): number =>
    (rotation.heats || []).indexOf(heat);

  selectRotation(index: number): void {
    const count = this.internalRotations.length;
    this.activeRotationIdx = Math.min(
      Math.max(0, index),
      Math.max(0, count - 1),
    );
    this.grid.clear();
    this.updateDropListConnections();
  }

  laneColors = () => trackLaneColors(this.selectedTrack, this.internalNumLanes);

  checks = (rotation: ICustomRotation): RotationChecks =>
    this.checksCache.checksFor(rotation, this.internalNumLanes);

  fieldSizes = () => this.checksCache.fieldSizes(this.internalRotations);

  fieldSizeTables = () =>
    this.checksCache.fieldSizeTables(this.internalRotations);

  commitGridEdit(rotation: LocalRotation): void {
    this.validateRotationLaneEquality(rotation);
    this.captureState();
  }

  readonly fillRotationOptions = BUILTIN_FILL_ROTATION_OPTIONS;
  fillRotationTypes: string[] = [];
  isFillingRotation = false;

  getFillRotationType(rotIdx: number): string {
    return this.fillRotationTypes[rotIdx] || "RoundRobin";
  }

  setFillRotationType(rotIdx: number, rotationType: string): void {
    this.fillRotationTypes[rotIdx] = rotationType || "RoundRobin";
    this.cdr.markForCheck();
  }

  longestFillRotationLabel(): string {
    let longest = "";
    for (const opt of this.fillRotationOptions) {
      const label = this.translationService.translate(opt.labelKey);
      if (label.length > longest.length) {
        longest = label;
      }
    }
    return longest;
  }

  fillRotation(rotation: LocalRotation, rotIdx = 0): void {
    fillRotationFromServerHelper(this, rotation, rotIdx);
  }

  addRotation() {
    addRotationHelper(this);
  }

  removeRotation(index: number) {
    removeRotationHelper(this, index);
  }

  addHeat(rotation: ICustomRotation, triggerAutoSave = true) {
    addHeatToRotationHelper(this, rotation, triggerAutoSave);
  }

  removeHeat(rotation: ICustomRotation, index: number) {
    removeHeatFromRotationHelper(this, rotation, index);
  }

  dropHeat(rotation: LocalRotation, event: CdkDragDrop<ICustomHeat[]>) {
    if (!this.isEditMode) return;
    if (
      reorderFilteredRotationHeat(
        rotation,
        event.previousIndex,
        event.currentIndex,
      )
    ) {
      this.updateDropListConnections();
      this.captureState();
    }
  }

  onNumLanesChange() {
    adjustHeatLanes(this.internalRotations, this.internalNumLanes);
  }

  onDrop(event: CdkDragDrop<any>) {
    if (!this.isEditMode) return;
    if (handleRotationDrop(event, this.internalRotations)) {
      this.captureState();
    }
  }

  handlePendingActions() {
    handlePendingSaveActionsHelper(this);
  }

  syncRotationDriverCounts() {
    syncRotationDriverCounts(this.internalRotations);
  }

  isDriverHighlighted = (driverId: number): boolean =>
    this.highlightManager.isDriverHighlighted(driverId);
  getDriverHighlightColor = (driverId: number): string | null =>
    this.highlightManager.getDriverHighlightColor(driverId);
  toggleDriverHighlight = (driverId: number, event?: MouseEvent): void =>
    this.highlightManager.toggleDriverHighlight(driverId, event);
  clearDriverHighlights = (): void =>
    this.highlightManager.clearDriverHighlights();
  hasHighlightedDrivers = (): boolean =>
    this.highlightManager.hasHighlightedDrivers();
  isHeatHighlighted = (heat: ICustomHeat): boolean =>
    this.highlightManager.isHeatHighlighted(heat);
  getHeatHighlightColors = (heat: ICustomHeat): string[] =>
    this.highlightManager.getHeatHighlightColors(heat);
  getContrastTextColor = getContrastTextColor;

  removeFromHeat(
    rotation: ICustomRotation,
    heat: ICustomHeat,
    laneIdx: number,
  ): void {
    if (!this.isEditMode) return;
    if (heat.driverIndices && heat.driverIndices[laneIdx] !== 0) {
      heat.driverIndices[laneIdx] = 0;
      this.validateRotationLaneEquality(rotation as LocalRotation);
      this.captureState();
    }
  }

  save() {
    saveRotationSetHelper(this);
  }

  autoSave(triggeredBy: UndoEventType = "push") {
    autoSaveRotationSetHelper(this, triggeredBy);
  }

  readonly getDriverGroupConflicts = getDriverGroupConflicts;
  readonly heatHasGroupConflict = heatHasGroupConflict;
  readonly driverHasGroupConflict = driverHasGroupConflict;
  readonly heatHasError = heatHasError;
  readonly rotationHasStepUps = rotationHasStepUps;
  readonly heatHasStepUpInStepOne = heatHasStepUpInStepOne;

  isRotationDriverCountDuplicate(rotIdx: number): boolean {
    return isRotationDriverCountDuplicate(this.internalRotations, rotIdx);
  }

  rotationHasError(rotation: ICustomRotation, rotIdx: number): boolean {
    if (this.isRotationDriverCountDuplicate(rotIdx)) {
      return true;
    }
    if (rotation.heats?.some((_, idx) => heatHasError(rotation, idx))) {
      return true;
    }
    return getDriverGroupConflicts(rotation).size > 0;
  }

  hasValidationErrors(): boolean {
    return hasValidationErrors(this.internalRotations);
  }

  isRotationEqual = (rotation: ICustomRotation): boolean =>
    this.equalityManager.isRotationEqual(
      rotation,
      this.internalNumLanes,
      this.translationService,
    );

  validateRotationLaneEquality = (rotation: LocalRotation): void =>
    this.equalityManager.validateRotationLaneEquality(
      rotation,
      this.internalNumLanes,
      this.translationService,
    );

  validateAllRotationsLaneEquality = (): void =>
    this.equalityManager.validateAllRotationsLaneEquality(
      this.internalRotations,
      this.internalNumLanes,
      this.translationService,
    );

  async onImportFiles(event: Event) {
    await importRotationFilesHelper(this, event);
  }

  closeImportSummary(): void {
    this.importSummary = null;
  }

  exportSingleRotation = (rotation: LocalRotation): Promise<void> =>
    exportSingleRotationHelper(
      this.internalAssetName,
      this.internalNumLanes,
      rotation,
      this.logger,
    );

  exportRotations = (): Promise<void> =>
    exportRotationsAssetHelper(
      this.internalAssetName,
      this.internalNumLanes,
      this.internalRotations,
      this.logger,
    );
}
