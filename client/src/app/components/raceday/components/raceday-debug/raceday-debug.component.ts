import { CommonModule } from "@angular/common";
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  effect,
  inject,
  input,
  OnDestroy,
  OnInit,
  signal,
  ViewEncapsulation,
} from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { of, Subscription } from "rxjs";
import { DataService } from "@app/data.service";
import { PartTextStyleDirective } from "@app/directives/part-text-style.directive";
import { Role } from "@app/models/role";
import { AbsoluteWidgetNode } from "@app/models/settings";
import { TranslatePipe } from "@app/pipes/translate.pipe";
import { IPowerState, RaceState } from "@app/proto/antigravity";
import { AudioService } from "@app/services/audio.service";
import { AuthService } from "@app/services/auth.service";
import { RaceConnectionService } from "@app/services/race-connection.service";
import { SettingsService } from "@app/services/settings.service";
import { resolveWidgetBackgroundColor } from "@app/utils/widget-style.utils";

export interface DebugLaneRow {
  laneIndex: number;
  laneNumber: number;
  backgroundColor: string;
  foregroundColor: string;
  driverName: string;
  powerOn: boolean;
  isInPits: boolean;
  isRefueling: boolean;
}

const PIT_ROW_LOCATION = 1;
const PIT_BAY_BASE_LOCATION = 2000;

@Component({
  standalone: true,
  selector: "app-raceday-debug",
  templateUrl: "./raceday-debug.component.html",
  styleUrls: ["./raceday-debug.component.css"],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, TranslatePipe, PartTextStyleDirective],
})
export class RacedayDebugComponent implements OnInit, OnDestroy {
  widget = input<AbsoluteWidgetNode | null>(null);
  parent = input<any>(undefined);
  isEditor = input<boolean>(false);

  private cdr = inject(ChangeDetectorRef);
  private dataService = inject(DataService, { optional: true });
  private raceConnectionService = inject(RaceConnectionService, {
    optional: true,
  });
  private authService = inject(AuthService, { optional: true });
  private audioService = inject(AudioService, { optional: true });
  private settingsService = inject(SettingsService, { optional: true });

  private subscriptions: Subscription[] = [];
  private manualModeActivated = false;
  private lastSyncedManualMode: boolean | null = null;

  readonly currentRole = toSignal(
    this.authService?.currentRole$ || of(Role.ADMIN),
    { initialValue: this.authService?.currentRole ?? Role.ADMIN },
  );
  readonly powerStateSignal = toSignal(
    this.raceConnectionService?.powerState$ || of(null),
    { initialValue: null as IPowerState | null },
  );
  readonly connectionDemoMode = toSignal(
    this.raceConnectionService?.isDemoMode$ || of(false),
    { initialValue: false },
  );
  readonly raceStateSignal = toSignal(
    this.raceConnectionService?.raceState$ || of(RaceState.UNKNOWN_STATE),
    { initialValue: RaceState.UNKNOWN_STATE },
  );

  private laneLocations = signal<Map<number, number>>(new Map());
  private laneCanRefuel = signal<Map<number, boolean>>(new Map());
  private laneRefueling = signal<Map<number, boolean>>(new Map());
  readonly autoDemoEnabled = signal<boolean>(this.readSavedAutoDemo());

  readonly effectiveBackgroundColor = computed(() =>
    resolveWidgetBackgroundColor(this.widget(), "rgba(15, 23, 42, 0.88)"),
  );

  readonly showDriverNames = computed(
    () => this.widget()?.customSettings?.["showDriverNames"] !== false,
  );

  readonly showDemoControls = computed(
    () => this.widget()?.customSettings?.["showDemoControls"] !== false,
  );

  readonly isViewer = computed(() => this.currentRole() === Role.VIEWER);

  readonly isDemoMode = computed(() => {
    if (this.isEditor()) {
      return false;
    }
    if (this.connectionDemoMode()) {
      return true;
    }
    const p = this.parent();
    const race = p?.race || p?.raceService?.getRace?.();
    if (race?.is_demo_mode || race?.isDemoMode) {
      return true;
    }
    const sysState = this.dataService?.getSystemStateValue?.();
    return Boolean(sysState?.isDemoMode);
  });

  readonly isFuelRace = computed(() => {
    if (this.isEditor()) {
      return true;
    }
    const p = this.parent();
    if (typeof p?.isFuelRace === "function") {
      return Boolean(p.isFuelRace());
    }
    if (typeof p?.isFuelRace === "boolean") {
      return p.isFuelRace;
    }
    const race = p?.race || p?.raceService?.getRace?.();
    const track = p?.track || race?.track;
    const isDigital =
      typeof track?.hasDigitalFuel === "function"
        ? track.hasDigitalFuel()
        : Boolean(track?.has_digital_fuel || track?.hasDigitalFuel);
    const fuelOptions = isDigital
      ? race?.digital_fuel_options || race?.digitalFuelOptions
      : race?.fuel_options || race?.fuelOptions;
    return Boolean(fuelOptions?.enabled);
  });

  readonly canToggleAutoDemo = computed(
    () => !this.isEditor() && this.isDemoMode() && !this.isViewer(),
  );

  readonly canTriggerLaps = computed(
    () => !this.isEditor() && this.isDemoMode() && !this.isViewer(),
  );

  readonly canSimulateRefuel = computed(
    () =>
      !this.isEditor() &&
      this.isDemoMode() &&
      this.isFuelRace() &&
      !this.isViewer(),
  );

  readonly mainPowerOn = computed(() => {
    if (this.isEditor()) {
      return true;
    }
    const ps = this.powerStateSignal();
    return Boolean(ps?.mainPower);
  });

  readonly autoDemoTooltipKey = computed(() => {
    if (this.isViewer()) {
      return "RD_MENU_DIRECTOR_REQUIRED_TOOLTIP";
    }
    if (!this.isDemoMode()) {
      return "RD_DEBUG_DEMO_ONLY_TOOLTIP";
    }
    return "RD_DEBUG_BTN_AUTO_DEMO_TOOLTIP";
  });

  readonly lapTooltipKey = computed(() => {
    if (this.isViewer()) {
      return "RD_MENU_DIRECTOR_REQUIRED_TOOLTIP";
    }
    if (!this.isDemoMode()) {
      return "RD_DEBUG_DEMO_ONLY_TOOLTIP";
    }
    return "RD_DEBUG_TRIGGER_LAP_TOOLTIP";
  });

  readonly refuelTooltipKey = computed(() => {
    if (this.isViewer()) {
      return "RD_MENU_DIRECTOR_REQUIRED_TOOLTIP";
    }
    if (!this.isDemoMode()) {
      return "RD_DEBUG_DEMO_ONLY_TOOLTIP";
    }
    if (!this.isFuelRace()) {
      return "RD_DEBUG_FUEL_ONLY_TOOLTIP";
    }
    return "RD_DEBUG_REFUEL_TOOLTIP";
  });

  constructor() {
    effect(() => {
      const demo = this.isDemoMode();
      const editor = this.isEditor();
      const viewer = this.isViewer();
      const controlsVisible = this.showDemoControls();
      const wantsManual =
        !editor &&
        demo &&
        !viewer &&
        controlsVisible &&
        !this.autoDemoEnabled();
      if (!editor && demo && !viewer && controlsVisible) {
        this.manualModeActivated = wantsManual;
        if (this.lastSyncedManualMode !== wantsManual) {
          this.lastSyncedManualMode = wantsManual;
          this.dataService?.setDemoManualMode?.(wantsManual)?.subscribe({
            error: () => {},
          });
        }
      } else if (this.manualModeActivated) {
        this.manualModeActivated = false;
        this.lastSyncedManualMode = null;
        if (demo && !editor && !viewer) {
          this.dataService?.setDemoManualMode?.(false)?.subscribe({
            error: () => {},
          });
        }
      } else {
        this.lastSyncedManualMode = null;
      }
    });

    effect(() => {
      const state = this.raceStateSignal();
      if (state === RaceState.NOT_STARTED || state === RaceState.HEAT_OVER) {
        this.laneLocations.set(new Map());
        this.laneCanRefuel.set(new Map());
        this.laneRefueling.set(new Map());
      }
    });
  }

  ngOnInit(): void {
    if (this.raceConnectionService?.carData$) {
      this.subscriptions.push(
        this.raceConnectionService.carData$.subscribe((carData) => {
          if (!carData || carData.lane == null) {
            return;
          }
          const lane = carData.lane;
          if (carData.location != null && carData.location !== -1) {
            this.laneLocations.update((prev) => {
              const next = new Map(prev);
              next.set(lane, carData.location!);
              return next;
            });
          }
          if (carData.canRefuel != null) {
            this.laneCanRefuel.update((prev) => {
              const next = new Map(prev);
              next.set(lane, Boolean(carData.canRefuel));
              return next;
            });
          }
          if (carData.isRefueling != null) {
            this.laneRefueling.update((prev) => {
              const next = new Map(prev);
              next.set(lane, Boolean(carData.isRefueling));
              return next;
            });
          }
          this.cdr.markForCheck();
        }),
      );
    }

    if (this.raceConnectionService?.laps$) {
      this.subscriptions.push(
        this.raceConnectionService.laps$.subscribe(() => {
          this.cdr.markForCheck();
        }),
      );
    }

    if (this.settingsService?.settings$) {
      this.subscriptions.push(
        this.settingsService.settings$.subscribe((settings) => {
          const saved = Boolean(settings?.debugAutoDemoEnabled);
          if (this.autoDemoEnabled() !== saved) {
            this.autoDemoEnabled.set(saved);
            this.cdr.markForCheck();
          }
        }),
      );
    }
  }

  ngOnDestroy(): void {
    this.subscriptions.forEach((s) => s.unsubscribe());
    this.subscriptions = [];
    const p = this.parent();
    const isSecondaryWindow = Boolean(p?.isSecondaryChildWindow?.());
    if (
      this.manualModeActivated &&
      !this.isEditor() &&
      !this.isViewer() &&
      (!p?.isDestroyed || isSecondaryWindow)
    ) {
      const myId = this.widget()?.id;
      const stillHasDebugWidget = Boolean(
        !p?.isDestroyed &&
        p?.layout?.widgets?.some(
          (w: any) => w?.widgetType === "debug" && w?.id !== myId,
        ),
      );
      if (!stillHasDebugWidget) {
        this.dataService?.setDemoManualMode?.(false)?.subscribe({
          error: () => {},
        });
      }
    }
  }

  get lanes(): DebugLaneRow[] {
    const p = this.parent();
    const race = p?.race || p?.raceService?.getRace?.();
    const track = p?.track || race?.track;
    const trackLanes = track?.lanes || [];
    const heatDrivers =
      p?.heat?.heatDrivers ||
      p?.currentHeat?.heatDrivers ||
      p?.raceService?.getCurrentHeat?.()?.heatDrivers ||
      [];
    const powerState = this.powerStateSignal();
    const lanePowers = powerState?.lanePower || [];
    const locs = this.laneLocations();
    const canRefuels = this.laneCanRefuel();
    const refuelings = this.laneRefueling();
    const isEditorPreview = this.isEditor();

    const count =
      trackLanes.length > 0
        ? trackLanes.length
        : Math.max(heatDrivers.length, isEditorPreview ? 4 : 0);

    const rows: DebugLaneRow[] = [];
    for (let i = 0; i < count; i++) {
      const trackLane = trackLanes[i] || {};
      const hd =
        heatDrivers.find((d: any) => d?.laneIndex === i) || heatDrivers[i];
      const driverName = this.resolveDriverName(hd);
      const loc = locs.get(i) ?? hd?.currentLocation ?? 0;
      const isRefueling = isEditorPreview
        ? i === 1
        : Boolean(refuelings.get(i) ?? hd?.isRefueling);
      const canRefuel = Boolean(canRefuels.get(i) ?? hd?.canRefuel);
      const isPitLocation =
        loc === PIT_ROW_LOCATION || loc >= PIT_BAY_BASE_LOCATION;
      const isInPits = isEditorPreview
        ? i === 1
        : isRefueling || canRefuel || isPitLocation;

      const powerOn = isEditorPreview ? i !== 3 : Boolean(lanePowers[i]);

      rows.push({
        laneIndex: i,
        laneNumber: i + 1,
        backgroundColor:
          trackLane.background_color || trackLane.color || "#334155",
        foregroundColor: trackLane.foreground_color || "#ffffff",
        driverName,
        powerOn,
        isInPits,
        isRefueling,
      });
    }
    return rows;
  }

  private resolveDriverName(hd: any): string {
    if (!hd || hd.isEmptyParticipant?.()) {
      return "";
    }
    const driver = hd.actualDriver || hd.driver || hd.participant?.driver;
    if (driver?.isEmpty?.()) {
      return "";
    }
    return driver?.nickname || driver?.name || hd.participant?.team?.name || "";
  }

  private readSavedAutoDemo(): boolean {
    const snapshot =
      this.settingsService?.getSettingsSnapshot?.() ??
      this.settingsService?.getSettings?.();
    return Boolean(snapshot?.debugAutoDemoEnabled);
  }

  onToggleAutoDemo(event: Event): void {
    event.stopPropagation();
    if (!this.canToggleAutoDemo()) {
      return;
    }
    const next = !this.autoDemoEnabled();
    this.autoDemoEnabled.set(next);
    const settings = this.settingsService?.getSettings?.();
    if (settings) {
      settings.debugAutoDemoEnabled = next;
      this.settingsService?.saveSettings?.(settings);
    }
  }

  onTriggerLap(laneIndex: number, event: Event): void {
    event.stopPropagation();
    if (!this.canTriggerLaps()) {
      return;
    }
    this.audioService?.unlockAudio?.();
    this.dataService?.simulateDemoLap?.(laneIndex)?.subscribe({
      next: () => {
        this.cdr.markForCheck();
      },
      error: () => {
        this.cdr.markForCheck();
      },
    });
  }

  onSimulateRefueling(laneIndex: number, active: boolean, event: Event): void {
    event.stopPropagation();
    if (!this.canSimulateRefuel()) {
      return;
    }
    this.dataService?.simulateDemoRefueling?.(laneIndex, active)?.subscribe({
      next: () => {
        this.laneLocations.update((prev) => {
          const next = new Map(prev);
          next.set(laneIndex, active ? PIT_ROW_LOCATION : 0);
          return next;
        });
        this.laneCanRefuel.update((prev) => {
          const next = new Map(prev);
          next.set(laneIndex, active);
          return next;
        });
        if (!active) {
          this.laneRefueling.update((prev) => {
            const next = new Map(prev);
            next.set(laneIndex, false);
            return next;
          });
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.cdr.markForCheck();
      },
    });
  }
}
