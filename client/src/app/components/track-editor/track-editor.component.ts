import {
  CdkDrag,
  CdkDragDrop,
  CdkDragHandle,
  CdkDropList,
} from "@angular/cdk/drag-drop";
import { Location } from "@angular/common";
import {
  ChangeDetectorRef,
  Component,
  DoCheck,
  HostListener,
  inject,
  OnDestroy,
  OnInit,
  QueryList,
  ViewChild,
  ViewChildren,
} from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { Subscription } from "rxjs";
import { AcknowledgementModalComponent } from "@app/components/shared/acknowledgement-modal/acknowledgement-modal.component";
import { ConfirmationModalComponent } from "@app/components/shared/confirmation-modal/confirmation-modal.component";
import {
  CustomOptionComponent,
  CustomSelectComponent,
} from "@app/components/shared/custom-select/custom-select.component";
import { DiffReviewController } from "@app/components/shared/editor-diff-review/diff-review.controller";
import { EditorDiffBannerComponent } from "@app/components/shared/editor-diff-review/editor-diff-banner.component";
import { EditorDiffFieldControlComponent } from "@app/components/shared/editor-diff-review/editor-diff-field-control.component";
import { EditorEmptyComponent } from "@app/components/shared/editor-empty/editor-empty.component";
import { EditorPanelToggleComponent } from "@app/components/shared/editor-panel-toggle/editor-panel-toggle.component";
import { EditorSectionComponent } from "@app/components/shared/editor-section/editor-section.component";
import { EditorCardNav } from "@app/components/shared/editor-section-nav/editor-card-nav";
import { EditorSectionClickDirective } from "@app/components/shared/editor-section-nav/editor-section-click.directive";
import { EditorSectionNavComponent } from "@app/components/shared/editor-section-nav/editor-section-nav.component";
import { EditorTitleComponent } from "@app/components/shared/editor-title/editor-title.component";
import { InputDialogComponent } from "@app/components/shared/input-dialog/input-dialog.component";
import { UndoManager } from "@app/components/shared/undo-redo-controls/undo-manager";
import { ArduinoEditorComponent } from "@app/components/track-editor/arduino-editor/arduino-editor.component";
import { BartEditorComponent } from "@app/components/track-editor/bart-editor/bart-editor.component";
import { DsEditorComponent } from "@app/components/track-editor/ds-editor/ds-editor.component";
import { HwArtComponent } from "@app/components/track-editor/hw-art/hw-art.component";
import { PhidgetEditorComponent } from "@app/components/track-editor/phidget-editor/phidget-editor.component";
import {
  buildTrackEditorContext,
  createTrackDiffActions,
} from "@app/components/track-editor/track-editor-assistant.helper";
import * as Cards from "@app/components/track-editor/track-editor-cards.helper";
import { TrackEditorCrudHelper } from "@app/components/track-editor/track-editor-crud.helper";
import { TrackEditorHelpHelper } from "@app/components/track-editor/track-editor-help.helper";
import { TrackEditorNav } from "@app/components/track-editor/track-editor-options.helper";
import {
  TrackEditorPersistenceHelper,
  TrackPersistenceHost,
} from "@app/components/track-editor/track-editor-persistence.helper";
import {
  TrackEditorSections,
  TrackEditorUiHelper,
} from "@app/components/track-editor/track-editor-ui.helper";
import { TrackInterfaceConfigsHelper } from "@app/components/track-editor/track-interface-configs.helper";
import {
  TRACK_SCALE_OPTIONS,
  TrackLaneHelper,
} from "@app/components/track-editor/track-lane.helper";
import { TrackLaneRemappingHelper } from "@app/components/track-editor/track-lane-remapping.helper";
import { TrackStateHelper } from "@app/components/track-editor/track-state.helper";
import { TrakmateEditorComponent } from "@app/components/track-editor/trakmate-editor/trakmate-editor.component";
import { DataService } from "@app/data.service";
import { AutoSelectDefaultDirective } from "@app/directives/auto-select-default.directive";
import { DirtyComponent } from "@app/interfaces/dirty-component";
import { Lane } from "@app/models/lane";
import {
  ArduinoConfig,
  BartConfig,
  DsConfig,
  PhidgetConfig,
  Track,
  TrackmateConfig,
} from "@app/models/track";
import { TranslatePipe } from "@app/pipes/translate.pipe";
import { AssistantService } from "@app/services/assistant.service";
import { ConnectionMonitorService } from "@app/services/connection-monitor.service";
import { GuideStep, HelpService } from "@app/services/help.service";
import { LoggerService } from "@app/services/logger.service";
import { NavigationService } from "@app/services/navigation.service";
import { RaceConnectionService } from "@app/services/race-connection.service";
import { SettingsService } from "@app/services/settings.service";
import { TranslationService } from "@app/services/translation.service";
import { EditorLifecycleHelper } from "@app/utils/editor-lifecycle.helper";
import {
  isEntityNameUnique,
  mapToSelectItems,
  showEmptyEditor,
} from "@app/utils/editor-utils";

import {
  HARDWARE_TILES,
  hardwareCountOf,
  HardwareTile,
} from "./track-hardware-tiles";

@Component({
  standalone: true,
  selector: "app-track-editor",
  templateUrl: "./track-editor.component.html",
  styleUrls: ["./track-editor.component.css"],
  imports: [
    EditorEmptyComponent,
    HwArtComponent,
    AutoSelectDefaultDirective,
    EditorTitleComponent,
    EditorSectionComponent,
    EditorDiffBannerComponent,
    EditorDiffFieldControlComponent,
    FormsModule,
    CdkDropList,
    CdkDrag,
    CdkDragHandle,
    EditorPanelToggleComponent,
    EditorSectionNavComponent,
    EditorSectionClickDirective,
    ArduinoEditorComponent,
    TrakmateEditorComponent,
    PhidgetEditorComponent,
    BartEditorComponent,
    DsEditorComponent,
    InputDialogComponent,
    TranslatePipe,
    ConfirmationModalComponent,
    AcknowledgementModalComponent,
    CustomSelectComponent,
    CustomOptionComponent,
  ],
})
export class TrackEditorComponent
  implements OnInit, DoCheck, OnDestroy, DirtyComponent, TrackPersistenceHost
{
  /** The left column folded into a rail. */
  sidePanelCollapsed = false;
  /** The section menu and which cards are open; rebuilt as interfaces come and go. */
  readonly nav: EditorCardNav;
  private navSignature = "";
  readonly cards = Cards;

  lifecycle!: EditorLifecycleHelper;
  readonly diffReview = new DiffReviewController();
  readonly diffActions = createTrackDiffActions(this);
  private assistantService = inject(AssistantService, { optional: true });
  showDeleteConfirm = false;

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
  isSwitchingSelection = false;
  @ViewChild(EditorTitleComponent) titleComponent!: EditorTitleComponent;
  isDestroyed = false;
  subscriptions: Subscription[] = [];
  trackName: string = "";
  defaultTrackName: string = "";

  focusNameInput() {
    TrackEditorUiHelper.focusNameInput();
  }
  numTrackSections: number = 100;
  trackScale: number = 1.0;
  readonly trackScaleOptions = TRACK_SCALE_OPTIONS;
  lanes: Lane[] = [];
  editingTrack?: Track;
  selectedTrack?: Track;
  selectedTrackId?: string;
  trackSelectItems: { id: string; name: string }[] = [];
  isEditMode: boolean = false;
  isPreservingEditModeOnNavigation: boolean = false;
  originalTrack: Track | null = null;
  transitionToReadOnlyOnSave: boolean = false;
  arduinoConfigs: ArduinoConfig[] = [];
  trackmateConfigs: TrackmateConfig[] = [];
  phidgetConfigs: PhidgetConfig[] = [];
  bartConfigs: BartConfig[] = [];
  dsConfigs: DsConfig[] = [];
  helpSteps: GuideStep[] = [];
  driverMissingError = false;

  scale: number = 1;
  isLoading: boolean = true;
  isSaving: boolean = false;
  isDirty: boolean = false;
  isAutoSaving: boolean = false;
  public navigateBackOnSave = false;
  currentSavePromise: Promise<any> | null = null;

  undoManager!: UndoManager<Track>;
  allTracks: Track[] = [];

  @ViewChildren(ArduinoEditorComponent)
  arduinoEditors!: QueryList<ArduinoEditorComponent>;
  @ViewChildren(BartEditorComponent)
  bartEditors!: QueryList<BartEditorComponent>;
  @ViewChildren(PhidgetEditorComponent)
  phidgetEditors!: QueryList<PhidgetEditorComponent>;
  @ViewChildren(TrakmateEditorComponent)
  trakmateEditors!: QueryList<TrakmateEditorComponent>;
  @ViewChildren(DsEditorComponent)
  dsEditors!: QueryList<DsEditorComponent>;
  /** The General, Lanes and Add-interface cards' open state (backed by the nav). */
  sectionsExpanded: TrackEditorSections;

  isConnectionLost = false;
  private connectionSubscription: Subscription | null = null;

  showLedStringDialog = false;
  requestingArduinoIndex = -1;

  showRenameInterfaceDialog = false;
  renamingInterfaceKind: Cards.TrackInterfaceKind | null = null;
  renamingInterfaceIndex = -1;
  renamingInterfaceInitialName = "";

  toggleSection(section: keyof TrackEditorSections, forcedState?: boolean) {
    this.sectionsExpanded[section] =
      typeof forcedState === "boolean"
        ? forcedState
        : !this.sectionsExpanded[section];
  }

  areAllSectionsExpanded(): boolean {
    return this.nav.allOpen;
  }

  toggleAllSections(forcedState?: boolean) {
    const nextState =
      typeof forcedState === "boolean" ? forcedState : !this.nav.allOpen;
    for (const id of this.nav.sectionIds()) this.nav.setOpen(id, nextState);
    if (nextState) {
      this.arduinoEditors?.forEach((e) => e.ensureSectionsExpanded());
      this.bartEditors?.forEach((e) => e.ensureSectionsExpanded());
      this.phidgetEditors?.forEach((e) => e.ensureSectionsExpanded());
      this.trakmateEditors?.forEach((e) => e.ensureSectionsExpanded());
      this.dsEditors?.forEach((e) => e.ensureSectionsExpanded());
    }
  }

  /** Keeps the section menu's interface entries in step with the configured interfaces. */
  ngDoCheck(): void {
    const lists = this.interfaceLists;
    const signature = Cards.trackInterfaceSignature(lists);
    if (signature !== this.navSignature) {
      this.navSignature = signature;
      this.nav.setGroups(Cards.trackNavGroups(lists));
    }
  }

  get interfaceLists(): Cards.TrackInterfaceLists {
    return {
      arduinoConfigs: this.arduinoConfigs,
      trackmateConfigs: this.trackmateConfigs,
      phidgetConfigs: this.phidgetConfigs,
      bartConfigs: this.bartConfigs,
      dsConfigs: this.dsConfigs,
    };
  }

  get hasInterfaces(): boolean {
    return Cards.trackInterfaceCards(this.interfaceLists).length > 0;
  }

  constructor(
    public dataService: DataService,
    public cdr: ChangeDetectorRef,
    public translationService: TranslationService,
    public router: Router,
    public route: ActivatedRoute,
    public location: Location,
    private helpService: HelpService,
    private connectionMonitor: ConnectionMonitorService,
    private raceConnectionService: RaceConnectionService,
    private settingsService: SettingsService,
    public logger: LoggerService,
    public navigationService: NavigationService,
  ) {
    // Menu entries and search results also open the part of an interface's editor they point at.
    this.nav = new TrackEditorNav(this.translationService, this);
    this.sectionsExpanded = Cards.navBackedSections(this.nav);
    this.undoManager = new UndoManager<Track>(
      {
        clonner: (t) => this.cloneTrack(t),
        equalizer: (a, b) => this.areTracksEqual(a, b),
        applier: (t) => {
          this.editingTrack = t;
          if (this.editingTrack) {
            this.trackName = this.editingTrack.name;
            this.numTrackSections = this.editingTrack.num_track_sections;
            this.trackScale = this.normalizeTrackScale(
              this.editingTrack.track_scale,
            );
            this.lanes = [...this.editingTrack.lanes];
            this.syncInterfaceConfigsFromTrack(this.editingTrack);
            this.cdr.detectChanges();
          }
        },
      },
      () => this.createSnapshot(),
    );

    this.lifecycle = new EditorLifecycleHelper({
      cdr: this.cdr,
      translationService: this.translationService,
      getUnsavedReasons: () => this.getUnsavedReasons(),
      undoManager: this.undoManager,
      hasChanges: () => this.hasChanges(),
      isSaveValid: () =>
        Boolean(this.trackName?.trim() && this.isNameUnique(true)),
      isSaving: () => this.isSaving,
      onAutoSave: () => this.updateTrack(false, true),
      logger: this.logger,
    });
  }

  ngOnInit() {
    this.updateScale();

    const routeSub = TrackEditorPersistenceHelper.setupRouteSubscription(this);
    if (routeSub) {
      this.subscriptions.push(routeSub);
    }

    this.subscriptions.push(
      this.undoManager.stateCommitted$.subscribe((event) => {
        if (
          event.type === "push" ||
          event.type === "undo" ||
          event.type === "redo"
        ) {
          this.autoSaveTrack();
        }
      }),
    );

    this.dataService.connectToInterfaceDataSocket();
    this.connectionMonitor.startMonitoring();
    this.monitorConnection();
    this.raceConnectionService.connect();
    this.assistantService?.registerContext(buildTrackEditorContext(this));
  }

  ngOnDestroy() {
    this.assistantService?.unregisterContext("track-editor");
    this.isDestroyed = true;
    this.raceConnectionService.disconnect();
    this.connectionMonitor.stopMonitoring();
    if (this.connectionSubscription) {
      this.connectionSubscription.unsubscribe();
    }
    this.undoManager.destroy();
    this.dataService.disconnectFromInterfaceDataSocket();
    this.subscriptions.forEach((s) => s.unsubscribe());
    this.subscriptions = [];
    this.dataService.closeInterface().subscribe({
      next: () => this.logger.debug("Interface closed successfully"),
      error: (err) => this.logger.error("Error closing interface", err),
    });
    if (this.colorDebounceTimer) {
      clearTimeout(this.colorDebounceTimer);
    }
  }

  @HostListener("window:resize")
  onResize() {
    this.updateScale();
  }

  @HostListener("window:keydown", ["$event"])
  handleKeyboardEvent(event: KeyboardEvent) {
    TrackEditorUiHelper.handleKeyboardEvent(
      event,
      this.isEditMode,
      () => this.undo(),
      () => this.redo(),
    );
  }

  private updateScale() {
    this.scale = TrackEditorUiHelper.calculateScale(
      window.innerWidth,
      window.innerHeight,
    );
  }

  monitorConnection() {
    this.connectionSubscription = TrackEditorUiHelper.monitorConnection(
      this.connectionMonitor,
      (isLost) => {
        this.isConnectionLost = isLost;
        if (isLost) {
          this.handleConnectionLoss();
        }
      },
    );
  }

  handleConnectionLoss() {
    TrackEditorUiHelper.handleConnectionLoss(
      () => this.isConnectionLost,
      () => this.router.navigate(["/raceday-setup"]),
    );
  }

  onRequestLedStringDialog(index: number) {
    this.requestingArduinoIndex = index;
    this.showLedStringDialog = true;
  }

  onLedStringDialogConfirm(numLeds: number) {
    this.showLedStringDialog = false;
    const changed = TrackEditorUiHelper.confirmLedStringDialog(
      this.requestingArduinoIndex,
      numLeds,
      this.arduinoEditors?.toArray() || [],
    );
    if (changed) {
      this.captureState();
    }
    this.requestingArduinoIndex = -1;
  }

  onLedStringDialogCancel() {
    this.showLedStringDialog = false;
    this.requestingArduinoIndex = -1;
  }

  openRenameInterfaceDialog(
    kind: Cards.TrackInterfaceKind,
    index: number,
  ): void {
    if (!this.isEditMode) return;
    const current = TrackInterfaceConfigsHelper.getInterfaceDisplayName(
      this.interfaceLists,
      kind,
      index,
    );
    if (current === null) return;
    this.renamingInterfaceKind = kind;
    this.renamingInterfaceIndex = index;
    this.renamingInterfaceInitialName = current;
    this.showRenameInterfaceDialog = true;
    if (!this.isDestroyed) this.cdr.detectChanges();
  }

  onRenameInterfaceConfirm(newName: string): void {
    const kind = this.renamingInterfaceKind;
    const index = this.renamingInterfaceIndex;
    this.onRenameInterfaceCancel();
    if (!kind || index < 0) return;
    const lists = this.interfaceLists;
    if (
      !TrackInterfaceConfigsHelper.renameInterfaceConfig(
        lists,
        kind,
        index,
        newName,
      )
    ) {
      return;
    }
    Object.assign(this, lists);
    this.captureState();
  }

  onRenameInterfaceCancel(): void {
    this.showRenameInterfaceDialog = false;
    this.renamingInterfaceKind = null;
    this.renamingInterfaceIndex = -1;
    this.renamingInterfaceInitialName = "";
    if (!this.isDestroyed) this.cdr.detectChanges();
  }

  loadData() {
    TrackEditorPersistenceHelper.loadTracksData(this);
  }

  updateTrackSelectItems() {
    this.trackSelectItems = mapToSelectItems(this.allTracks);
  }

  selectTrack(track: Track) {
    this.selectedTrack = track;
    this.editingTrack = this.cloneTrack(track);
    this.originalTrack = this.cloneTrack(track);
    this.selectedTrackId = track.entity_id;
    this.applyTrackToState(this.editingTrack);
  }

  get isEmpty(): boolean {
    return !this.isLoading && !this.isSaving && this.allTracks.length === 0;
  }

  readonly showEmpty = () =>
    showEmptyEditor(this, "selectedTrack", "selectedTrackId");

  startNewTrack() {
    TrackEditorPersistenceHelper.startNewTrack(this, () => this.generateId());
  }

  applyTrackToState(track: Track) {
    this.trackName = track.name;
    this.numTrackSections = track.num_track_sections;
    this.trackScale = this.normalizeTrackScale(track.track_scale);
    this.lanes = track.lanes.map(
      (l) =>
        new Lane(l.entity_id, l.foreground_color, l.background_color, l.length),
    );
    this.syncInterfaceConfigsFromTrack(track);
    this.ensureInterfaceConfigsValid();
    this.undoManager.initialize(this.createSnapshot());
    this.initializeInterfaces();
    this.updateHelpSteps();
    if (!this.isDestroyed) {
      this.cdr.detectChanges();
    }
  }

  private syncInterfaceConfigsFromTrack(track: Track) {
    Object.assign(
      this,
      TrackStateHelper.syncInterfaceConfigsFromTrack(
        track,
        this.interfaceLists,
      ),
    );
  }

  private ensureInterfaceConfigsValid() {
    TrackStateHelper.ensureInterfaceConfigsValid(this.arduinoConfigs);
  }

  onSelectTrackById(id: string) {
    if (this.isEditMode || this.selectedTrackId === id) return;
    const found = this.allTracks.find((t) => t.entity_id === id);
    if (found) {
      this.isSwitchingSelection = true;
      this.selectTrack(found);
      TrackEditorUiHelper.navigateToTrack(
        this.router,
        this.route,
        this.navigationService,
        found.entity_id,
      );
    }
  }

  onToggleEditMode() {
    if (!this.isEditMode) {
      this.isNavigationApproved = false;
      this.isEditMode = true;
      this.focusNameInput();
      return;
    }

    this.flushPendingColorChange();

    if (this.isSaving) {
      this.transitionToReadOnlyOnSave = true;
      return;
    }

    if (this.isDirtyState()) {
      if (!this.isConfigValid()) {
        this.lifecycle.confirmDiscardForEditModeExit(() =>
          this.confirmDiscard(),
        );
        return;
      }
      this.updateTrack(false, false);
    } else {
      this.isEditMode = false;
    }
  }

  onAddNewTrack() {
    this.flushPendingColorChange();
    if (this.isEditMode && this.isDirtyState()) {
      this.confirmDiscard().then((confirmed) => {
        if (confirmed) {
          this.startNewTrack();
        }
      });
    } else {
      this.startNewTrack();
    }
  }

  onDeleteTrack() {
    this.deleteTrack();
  }

  deleteTrack() {
    if (!this.editingTrack || this.editingTrack.entity_id === "new") return;
    this.showDeleteConfirm = true;
  }

  onCancelDelete() {
    this.showDeleteConfirm = false;
  }

  onConfirmDelete() {
    this.showDeleteConfirm = false;
    TrackEditorPersistenceHelper.deleteTrack(this);
  }

  private initializeInterfaces() {
    TrackInterfaceConfigsHelper.initializeInterfaces(
      this.dataService,
      this.logger,
      {
        arduinoConfigs: this.arduinoConfigs,
        trackmateConfigs: this.trackmateConfigs,
        phidgetConfigs: this.phidgetConfigs,
        bartConfigs: this.bartConfigs,
        dsConfigs: this.dsConfigs,
        numLanes: this.lanes.length,
      },
    );
  }

  private generateId(): string {
    return TrackEditorUiHelper.generateId();
  }

  cloneTrack(track: Track): Track {
    return TrackStateHelper.cloneTrack(track);
  }

  createSnapshot(): Track {
    return TrackStateHelper.createSnapshot({
      editingTrack: this.editingTrack,
      trackName: this.trackName,
      numTrackSections: this.numTrackSections,
      trackScale: this.trackScale,
      lanes: this.lanes,
      arduinoConfigs: this.arduinoConfigs,
      trackmateConfigs: this.trackmateConfigs,
      phidgetConfigs: this.phidgetConfigs,
      bartConfigs: this.bartConfigs,
      dsConfigs: this.dsConfigs,
    });
  }

  areTracksEqual(t1: Track, t2: Track): boolean {
    return TrackStateHelper.areTracksEqual(t1, t2);
  }

  areArduinoConfigsEqual(a: ArduinoConfig[], b: ArduinoConfig[]): boolean {
    return TrackStateHelper.areArduinoConfigsEqual(a, b);
  }

  areTrackmateConfigsEqual(
    a: TrackmateConfig[],
    b: TrackmateConfig[],
  ): boolean {
    return TrackStateHelper.areTrackmateConfigsEqual(a, b);
  }

  arePhidgetConfigsEqual(a: PhidgetConfig[], b: PhidgetConfig[]): boolean {
    return TrackStateHelper.arePhidgetConfigsEqual(a, b);
  }

  undo() {
    if (!this.isEditMode) return;
    this.flushPendingColorChange();
    this.undoManager.undo();
  }

  redo() {
    if (!this.isEditMode) return;
    this.flushPendingColorChange();
    this.undoManager.redo();
  }

  isConfigValid(): boolean {
    return !this.isNameInvalid;
  }
  hasChanges(): boolean {
    return this.isDirtyState();
  }
  get discardMessage(): string {
    return this.lifecycle.discardMessage;
  }
  confirmDiscard(): Promise<boolean> {
    return TrackEditorPersistenceHelper.confirmDiscardWithAutoSave(
      this,
      this.lifecycle,
      this.currentSavePromise,
      () => this.flushPendingColorChange(),
      () => this.isConfigValid(),
    );
  }
  onCancelDiscard() {
    this.lifecycle.onCancelDiscard();
  }

  isDirtyState(): boolean {
    if (!this.undoManager) return false;
    const umChanges = this.undoManager.hasChanges();
    if (!this.editingTrack || !this.originalTrack) return umChanges;
    const manualChanges = !this.areTracksEqual(
      this.createSnapshot(),
      this.originalTrack,
    );
    return this.isDirty || umChanges || manualChanges;
  }

  getUnsavedReasons(): string[] {
    return TrackEditorCrudHelper.getUnsavedTrackReasons(
      this.editingTrack,
      this.trackName,
      this.isNameUnique(true),
      this.isSaving,
      this.isDirtyState(),
    );
  }

  onConfirmDiscard() {
    this.lifecycle.onConfirmDiscard(() => {
      if (this.originalTrack) {
        this.selectTrack(this.originalTrack);
      } else if (this.allTracks.length > 0) {
        this.selectTrack(this.allTracks[0]);
      }
      this.isEditMode = false;
    });
  }

  onBackClicked() {
    this.flushPendingColorChange();
    if (this.isConfigValid() && this.isDirtyState()) {
      this.navigateBackOnSave = true;
      this.updateTrack();
    } else {
      this.onBack();
    }
  }

  getBaseHelpSteps(): GuideStep[] {
    return TrackEditorHelpHelper.getBaseHelpSteps(
      this.translationService,
      this.sectionsExpanded,
      this.nav,
    );
  }

  getHelpSteps(): GuideStep[] {
    return TrackEditorHelpHelper.getHelpSteps(
      this.translationService,
      this,
      this.interfaceLists,
      this.sectionsExpanded,
      this.nav,
    );
  }

  updateHelpSteps() {
    this.helpSteps = this.getHelpSteps();
  }

  private ensureSectionsExpandedForHelp() {
    const changed = TrackEditorHelpHelper.ensureSectionsExpandedForHelp(
      this.sectionsExpanded,
      this.lanes?.length > 0,
      this,
      this.interfaceLists,
    );
    if (changed && !this.isDestroyed) {
      this.cdr.detectChanges();
    }
  }

  startHelp() {
    this.helpService.startGuide(this.getHelpSteps());
  }

  onInputFocus() {
    this.flushPendingColorChange();
    this.undoManager.onInputFocus();
  }
  onInputChange() {
    this.isDirty = true;
    this.undoManager.onInputChange();
    this.cdr.detectChanges();
  }
  onNameBlur() {
    if (typeof this.trackName === "string") {
      this.trackName = this.trackName.trim();
    }
    this.onInputBlur();
  }
  onInputBlur() {
    this.flushPendingColorChange();
    this.undoManager.onInputBlur();
    this.cdr.detectChanges();
  }
  captureState() {
    this.isDirty = true;
    this.undoManager.captureState();
    this.cdr.detectChanges();
  }

  // Lane Management
  addLane() {
    this.lanes = [
      ...this.lanes,
      TrackLaneHelper.createNextDefaultLane(this.generateId(), this.lanes),
    ];
    this.sectionsExpanded.lanes = true;
    this.captureState();
  }

  removeLane(index: number) {
    this.lanes.splice(index, 1);
    this.lanes = [...this.lanes];
    this.remapLaneConfigs(() =>
      TrackLaneRemappingHelper.updateInterfaceConfigsOnLaneDeletion(
        this.arduinoConfigs,
        this.phidgetConfigs,
        index,
      ),
    );
    this.captureState();
  }

  onLaneDropped(event: CdkDragDrop<Lane[]>) {
    const result = TrackLaneHelper.handleLaneDropped(
      this.lanes,
      event.previousIndex,
      event.currentIndex,
    );
    if (result.changed) {
      this.lanes = result.lanes;
      this.remapLaneConfigs(() =>
        TrackLaneRemappingHelper.updateInterfaceConfigsOnLaneOrderChange(
          this.arduinoConfigs,
          this.phidgetConfigs,
          event.previousIndex,
          event.currentIndex,
        ),
      );
      this.captureState();
    }
  }

  private remapLaneConfigs(apply: () => void) {
    apply();
    this.arduinoConfigs = [...this.arduinoConfigs];
    this.phidgetConfigs = [...this.phidgetConfigs];
  }

  private colorDebounceTimer: any = null;

  private scheduleColorStateCapture(): void {
    this.isDirty = true;
    if (this.colorDebounceTimer) {
      clearTimeout(this.colorDebounceTimer);
    }
    this.colorDebounceTimer = setTimeout(() => {
      this.colorDebounceTimer = null;
      this.lanes = [...this.lanes];
      this.captureState();
    }, 400);
    if (!this.isDestroyed) {
      this.cdr.detectChanges();
    }
  }

  flushPendingColorChange(): void {
    if (this.colorDebounceTimer) {
      clearTimeout(this.colorDebounceTimer);
      this.colorDebounceTimer = null;
      this.lanes = [...this.lanes];
      this.captureState();
    }
  }

  updateLaneBackgroundColor(index: number, color: string) {
    this.lanes = TrackLaneHelper.updateLaneBackgroundColor(
      this.lanes,
      index,
      color,
      this.arduinoConfigs,
    );
    this.arduinoConfigs = [...(this.arduinoConfigs || [])];
    this.scheduleColorStateCapture();
  }

  updateLaneForegroundColor(index: number, color: string) {
    this.lanes = TrackLaneHelper.updateLaneForegroundColor(
      this.lanes,
      index,
      color,
    );
    this.scheduleColorStateCapture();
  }

  onTrackScaleChange(val: any) {
    this.trackScale = this.normalizeTrackScale(Number(val));
    this.onInputChange();
  }

  private normalizeTrackScale(scale: number | undefined): number {
    return TrackLaneHelper.normalizeTrackScale(scale);
  }

  updateLaneLength(index: number, length: any) {
    this.lanes = TrackLaneHelper.updateLaneLength(this.lanes, index, length);
    this.onInputChange();
  }

  // --- Arduino Configuration ---

  private onInterfaceListChanged() {
    this.captureState();
    if (!this.isDestroyed) {
      this.cdr.detectChanges();
    }
    this.initializeInterfaces();
  }

  /** The tiles of the Add hardware card. */
  readonly hardwareTiles = HARDWARE_TILES;

  readonly hardwareCount = (kind: HardwareTile["kind"]): number =>
    hardwareCountOf(this.interfaceLists, kind);

  addHardware(kind: HardwareTile["kind"]): void {
    if (kind === "arduino") this.addArduinoConfig();
    else if (kind === "trackmate") this.addTrackmateConfig();
    else if (kind === "phidget") this.addPhidgetConfig();
    else this.addDsConfig();
  }

  /** Lane colours, for the hardware drawings. */
  readonly laneColors = (): string[] =>
    this.lanes.map((l) => l.background_color);

  addArduinoConfig() {
    this.arduinoConfigs = TrackInterfaceConfigsHelper.addArduinoConfig(
      this.arduinoConfigs,
    );
    this.onInterfaceListChanged();
  }

  removeArduinoConfig(index: number) {
    this.arduinoConfigs = TrackInterfaceConfigsHelper.removeArduinoConfig(
      this.arduinoConfigs,
      index,
    );
    this.onInterfaceListChanged();
  }

  addTrackmateConfig() {
    this.trackmateConfigs = TrackInterfaceConfigsHelper.addTrackmateConfig(
      this.trackmateConfigs,
      this.lanes.length,
    );
    this.onInterfaceListChanged();
  }

  removeTrackmateConfig(index: number) {
    this.trackmateConfigs = TrackInterfaceConfigsHelper.removeTrackmateConfig(
      this.trackmateConfigs,
      index,
    );
    this.onInterfaceListChanged();
  }

  // --- BART Configuration ---

  addBartConfig() {
    this.bartConfigs = TrackInterfaceConfigsHelper.addBartConfig(
      this.bartConfigs,
      this.lanes.length,
    );
    this.onInterfaceListChanged();
  }

  removeBartConfig(index: number) {
    this.bartConfigs = TrackInterfaceConfigsHelper.removeBartConfig(
      this.bartConfigs,
      index,
    );
    this.onInterfaceListChanged();
  }

  onArduinoConfigChange() {
    this.arduinoConfigs = [...this.arduinoConfigs];
    this.onInterfaceListChanged();
  }

  onTrackmateConfigChange() {
    this.trackmateConfigs = [...this.trackmateConfigs];
    this.onInterfaceListChanged();
  }

  onBartConfigChange() {
    this.bartConfigs = [...this.bartConfigs];
    this.onInterfaceListChanged();
  }

  // --- DS Configuration ---

  addDsConfig() {
    this.dsConfigs = TrackInterfaceConfigsHelper.addDsConfig(this.dsConfigs);
    this.onInterfaceListChanged();
  }

  removeDsConfig(index: number) {
    this.dsConfigs = TrackInterfaceConfigsHelper.removeDsConfig(
      this.dsConfigs,
      index,
    );
    this.onInterfaceListChanged();
  }

  onDsConfigChange() {
    this.dsConfigs = [...this.dsConfigs];
    this.onInterfaceListChanged();
  }

  // --- Phidget Configuration ---

  addPhidgetConfig() {
    this.phidgetConfigs = TrackInterfaceConfigsHelper.addPhidgetConfig(
      this.phidgetConfigs,
    );
    this.captureState();
    this.initializeInterfaces();
  }

  removePhidgetConfig(index: number) {
    this.phidgetConfigs = TrackInterfaceConfigsHelper.removePhidgetConfig(
      this.phidgetConfigs,
      index,
    );
    this.onInterfaceListChanged();
  }

  onPhidgetDriverError = (): boolean => (this.driverMissingError = true);

  onPhidgetConfigChange() {
    this.phidgetConfigs = [...this.phidgetConfigs];
    this.captureState();
    if (!this.isDestroyed) {
      this.cdr.detectChanges();
    }
  }

  saveAsNew() {
    this.flushPendingColorChange();
    this.isEditMode = true;
    this.isPreservingEditModeOnNavigation = true;
    this.trackName = this.generateUniqueName(this.trackName, true);
    this.defaultTrackName = this.trackName;
    if (!this.isDestroyed) {
      this.cdr.detectChanges();
    }
    this.focusNameInput();
    this.updateTrack(true);
  }

  generateUniqueName(baseName: string, forceSuffix: boolean = false): string {
    return TrackEditorCrudHelper.generateUniqueTrackName(
      baseName,
      this.allTracks,
      forceSuffix,
    );
  }

  autoSaveTrack(): Promise<any> {
    return TrackEditorPersistenceHelper.autoSaveTrack(this);
  }

  updateTrack(
    isSaveAsNew: boolean = false,
    isAutoSave: boolean = false,
  ): Promise<any> {
    return TrackEditorPersistenceHelper.updateTrack(
      this,
      isSaveAsNew,
      isAutoSave,
    );
  }

  get isNameInvalid(): boolean {
    if (this.isLoading) return false;
    return !isEntityNameUnique(
      this.trackName,
      this.editingTrack?.entity_id,
      this.allTracks,
      true,
    );
  }

  isNameUnique(excludeSelf: boolean = true): boolean {
    return isEntityNameUnique(
      this.trackName,
      this.editingTrack?.entity_id,
      this.allTracks,
      excludeSelf,
    );
  }

  onBack() {
    this.isNavigationApproved = true;
    TrackEditorUiHelper.navigateBack(this.router, this.route);
  }

  readonly trackByLane = (_i: number, lane: Lane): string => lane.entity_id;
}
