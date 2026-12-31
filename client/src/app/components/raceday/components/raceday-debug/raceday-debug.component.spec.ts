import { ComponentFixture, TestBed } from "@angular/core/testing";
import { BehaviorSubject, of, Subject } from "rxjs";
import { DataService } from "@app/data.service";
import { Role } from "@app/models/role";
import { AbsoluteWidgetNode, Settings } from "@app/models/settings";
import { TranslatePipe } from "@app/pipes/translate.pipe";
import { ICarData, IPowerState, RaceState } from "@app/proto/antigravity";
import { AudioService } from "@app/services/audio.service";
import { AuthService } from "@app/services/auth.service";
import { RaceConnectionService } from "@app/services/race-connection.service";
import { SettingsService } from "@app/services/settings.service";
import { TranslationService } from "@app/services/translation.service";

import { RacedayDebugComponent } from "./raceday-debug.component";

describe("RacedayDebugComponent", () => {
  let fixture: ComponentFixture<RacedayDebugComponent>;

  let powerStateSubject: BehaviorSubject<IPowerState | null>;
  let isDemoModeSubject: BehaviorSubject<boolean>;
  let raceStateSubject: BehaviorSubject<RaceState>;
  let carDataSubject: Subject<ICarData>;
  let roleSubject: BehaviorSubject<Role>;
  let settingsSubject: BehaviorSubject<Settings>;
  let savedSettings: Settings;

  let mockDataService: any;
  let mockRaceConnectionService: any;
  let mockAuthService: any;
  let mockAudioService: any;
  let mockSettingsService: any;
  let mockTranslationService: any;

  const baseWidget: AbsoluteWidgetNode = {
    id: "debug-1",
    widgetType: "debug",
    x: 0,
    y: 0,
    width: 430,
    height: 240,
    zIndex: 100,
    customSettings: {
      showDriverNames: true,
      showDemoControls: true,
    },
  };

  const mockParent = {
    isDestroyed: false,
    isFuelRace: () => true,
    layout: {
      widgets: [baseWidget],
    },
    track: {
      lanes: [
        { background_color: "#ef4444", foreground_color: "#ffffff" },
        { background_color: "#3b82f6", foreground_color: "#ffffff" },
      ],
    },
    heat: {
      heatDrivers: [
        {
          laneIndex: 0,
          driver: { name: "Alice", nickname: "Rocket", isEmpty: () => false },
        },
        {
          laneIndex: 1,
          driver: { name: "Bob", nickname: "Drift", isEmpty: () => false },
        },
      ],
    },
  };

  beforeEach(async () => {
    powerStateSubject = new BehaviorSubject<IPowerState | null>({
      mainPower: true,
      lanePower: [true, false],
    });
    isDemoModeSubject = new BehaviorSubject<boolean>(false);
    raceStateSubject = new BehaviorSubject<RaceState>(RaceState.RACING);
    carDataSubject = new Subject<ICarData>();
    roleSubject = new BehaviorSubject<Role>(Role.ADMIN);
    savedSettings = new Settings();
    settingsSubject = new BehaviorSubject<Settings>(savedSettings);

    mockSettingsService = {
      settings$: settingsSubject.asObservable(),
      getSettingsSnapshot: jasmine
        .createSpy("getSettingsSnapshot")
        .and.callFake(() => savedSettings),
      getSettings: jasmine
        .createSpy("getSettings")
        .and.callFake(() => Object.assign(new Settings(), savedSettings)),
      saveSettings: jasmine
        .createSpy("saveSettings")
        .and.callFake((s: Settings) => {
          savedSettings = Object.assign(new Settings(), s);
          settingsSubject.next(savedSettings);
        }),
    };

    mockDataService = {
      setDemoManualMode: jasmine
        .createSpy("setDemoManualMode")
        .and.returnValue(of("ok")),
      simulateDemoLap: jasmine
        .createSpy("simulateDemoLap")
        .and.returnValue(of("ok")),
      simulateDemoRefueling: jasmine
        .createSpy("simulateDemoRefueling")
        .and.returnValue(of("ok")),
      getSystemStateValue: jasmine
        .createSpy("getSystemStateValue")
        .and.returnValue(null),
    };

    mockRaceConnectionService = {
      powerState$: powerStateSubject.asObservable(),
      isDemoMode$: isDemoModeSubject.asObservable(),
      raceState$: raceStateSubject.asObservable(),
      carData$: carDataSubject.asObservable(),
      laps$: new Subject<any>().asObservable(),
    };

    mockAuthService = {
      currentRole: Role.ADMIN,
      currentRole$: roleSubject.asObservable(),
    };

    mockAudioService = {
      unlockAudio: jasmine.createSpy("unlockAudio"),
    };

    mockTranslationService = {
      translate: (key: string, params?: any) => {
        if (key === "HL_LANE_TAG") return `L${params?.lane ?? ""}`;
        return key;
      },
      getTranslationsLoaded: () => of(true),
    };

    await TestBed.configureTestingModule({
      imports: [RacedayDebugComponent, TranslatePipe],
      providers: [
        { provide: DataService, useValue: mockDataService },
        { provide: RaceConnectionService, useValue: mockRaceConnectionService },
        { provide: AuthService, useValue: mockAuthService },
        { provide: AudioService, useValue: mockAudioService },
        { provide: SettingsService, useValue: mockSettingsService },
        { provide: TranslationService, useValue: mockTranslationService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RacedayDebugComponent);
    fixture.componentRef.setInput("widget", baseWidget);
    fixture.componentRef.setInput("parent", {
      ...mockParent,
      layout: { widgets: [baseWidget] },
    });
    fixture.componentRef.setInput("isEditor", false);
    fixture.detectChanges();
  });

  it("displays master and per-lane power state LEDs in a real race with demo controls disabled", () => {
    const masterEl = fixture.nativeElement.querySelector(
      '[data-testid="debug-master-power"]',
    );
    const lane0Led = fixture.nativeElement.querySelector(
      '[data-testid="debug-lane-power-0"]',
    );
    const lane1Led = fixture.nativeElement.querySelector(
      '[data-testid="debug-lane-power-1"]',
    );
    const lap0Btn = fixture.nativeElement.querySelector(
      '[data-testid="debug-lap-btn-0"]',
    ) as HTMLButtonElement;
    const refuelBegin0Btn = fixture.nativeElement.querySelector(
      '[data-testid="debug-refuel-begin-btn-0"]',
    ) as HTMLButtonElement;

    expect(masterEl.classList).toContain("power-on");
    expect(lane0Led.classList).toContain("led-on");
    expect(lane1Led.classList).toContain("led-off");
    expect(lap0Btn.disabled).toBeTrue();
    expect(refuelBegin0Btn.disabled).toBeTrue();
    expect(mockDataService.setDemoManualMode).not.toHaveBeenCalled();

    // Update power state dynamically
    powerStateSubject.next({ mainPower: false, lanePower: [false, true] });
    fixture.detectChanges();

    expect(masterEl.classList).toContain("power-off");
    expect(lane0Led.classList).toContain("led-off");
    expect(lane1Led.classList).toContain("led-on");
  });

  it("enables manual demo mode, lap triggering, and refueling controls in demo mode", () => {
    isDemoModeSubject.next(true);
    fixture.detectChanges();

    expect(mockDataService.setDemoManualMode).toHaveBeenCalledWith(true);

    const lap0Btn = fixture.nativeElement.querySelector(
      '[data-testid="debug-lap-btn-0"]',
    ) as HTMLButtonElement;
    const refuelBegin0Btn = fixture.nativeElement.querySelector(
      '[data-testid="debug-refuel-begin-btn-0"]',
    ) as HTMLButtonElement;
    const refuelEnd0Btn = fixture.nativeElement.querySelector(
      '[data-testid="debug-refuel-end-btn-0"]',
    ) as HTMLButtonElement;

    expect(lap0Btn.disabled).toBeFalse();
    expect(refuelBegin0Btn.disabled).toBeFalse();
    expect(refuelEnd0Btn.disabled).toBeFalse();

    lap0Btn.click();
    expect(mockAudioService.unlockAudio).toHaveBeenCalled();
    expect(mockDataService.simulateDemoLap).toHaveBeenCalledWith(0);

    refuelBegin0Btn.click();
    expect(mockDataService.simulateDemoRefueling).toHaveBeenCalledWith(0, true);
    fixture.detectChanges();
    expect(refuelBegin0Btn.classList).toContain("is-active");

    refuelEnd0Btn.click();
    expect(mockDataService.simulateDemoRefueling).toHaveBeenCalledWith(
      0,
      false,
    );
    fixture.detectChanges();
    expect(refuelBegin0Btn.classList).not.toContain("is-active");
  });

  it("disables refueling buttons in demo mode when race is not a fuel race", () => {
    fixture.componentRef.setInput("parent", {
      ...mockParent,
      isFuelRace: () => false,
    });
    isDemoModeSubject.next(true);
    fixture.detectChanges();

    const lap0Btn = fixture.nativeElement.querySelector(
      '[data-testid="debug-lap-btn-0"]',
    ) as HTMLButtonElement;
    const refuelBegin0Btn = fixture.nativeElement.querySelector(
      '[data-testid="debug-refuel-begin-btn-0"]',
    ) as HTMLButtonElement;
    const refuelEnd0Btn = fixture.nativeElement.querySelector(
      '[data-testid="debug-refuel-end-btn-0"]',
    ) as HTMLButtonElement;

    expect(lap0Btn.disabled).toBeFalse();
    expect(refuelBegin0Btn.disabled).toBeTrue();
    expect(refuelEnd0Btn.disabled).toBeTrue();
  });

  it("disables all demo controls for VIEWER role", () => {
    roleSubject.next(Role.VIEWER);
    isDemoModeSubject.next(true);
    fixture.detectChanges();

    const lap0Btn = fixture.nativeElement.querySelector(
      '[data-testid="debug-lap-btn-0"]',
    ) as HTMLButtonElement;
    const refuelBegin0Btn = fixture.nativeElement.querySelector(
      '[data-testid="debug-refuel-begin-btn-0"]',
    ) as HTMLButtonElement;

    expect(lap0Btn.disabled).toBeTrue();
    expect(refuelBegin0Btn.disabled).toBeTrue();
    expect(mockDataService.setDemoManualMode).not.toHaveBeenCalled();
  });

  it("restores automatic demo mode when widget is removed from active layout", () => {
    const parentObj = {
      ...mockParent,
      layout: { widgets: [baseWidget] },
    };
    fixture.componentRef.setInput("parent", parentObj);
    isDemoModeSubject.next(true);
    fixture.detectChanges();
    expect(mockDataService.setDemoManualMode).toHaveBeenCalledWith(true);

    mockDataService.setDemoManualMode.calls.reset();
    parentObj.layout.widgets = [];
    fixture.destroy();

    expect(mockDataService.setDemoManualMode).toHaveBeenCalledWith(false);
  });

  it("restores automatic demo mode when a secondary window containing the widget closes", () => {
    const parentObj = {
      ...mockParent,
      isDestroyed: true,
      isSecondaryChildWindow: () => true,
      layout: { widgets: [baseWidget] },
    };
    fixture.componentRef.setInput("parent", parentObj);
    isDemoModeSubject.next(true);
    fixture.detectChanges();
    expect(mockDataService.setDemoManualMode).toHaveBeenCalledWith(true);

    mockDataService.setDemoManualMode.calls.reset();
    fixture.destroy();

    expect(mockDataService.setDemoManualMode).toHaveBeenCalledWith(false);
  });

  it("renders editor preview state without calling server APIs", () => {
    fixture.componentRef.setInput("isEditor", true);
    fixture.componentRef.setInput("parent", {
      isDestroyed: false,
      track: { lanes: [{}, {}, {}, {}] },
    });
    fixture.detectChanges();

    const lane3Led = fixture.nativeElement.querySelector(
      '[data-testid="debug-lane-power-3"]',
    );
    expect(lane3Led.classList).toContain("led-off");
    expect(mockDataService.setDemoManualMode).not.toHaveBeenCalled();
  });

  it("toggles auto demo mode and keeps manual lap/refuel buttons and power LEDs active", () => {
    isDemoModeSubject.next(true);
    fixture.detectChanges();
    expect(mockDataService.setDemoManualMode).toHaveBeenCalledWith(true);

    const toggleBtn = fixture.nativeElement.querySelector(
      '[data-testid="debug-auto-demo-toggle"]',
    ) as HTMLButtonElement;
    const lap0Btn = fixture.nativeElement.querySelector(
      '[data-testid="debug-lap-btn-0"]',
    ) as HTMLButtonElement;
    const refuelBegin0Btn = fixture.nativeElement.querySelector(
      '[data-testid="debug-refuel-begin-btn-0"]',
    ) as HTMLButtonElement;
    const refuelEnd0Btn = fixture.nativeElement.querySelector(
      '[data-testid="debug-refuel-end-btn-0"]',
    ) as HTMLButtonElement;
    const masterEl = fixture.nativeElement.querySelector(
      '[data-testid="debug-master-power"]',
    );
    const lane1Led = fixture.nativeElement.querySelector(
      '[data-testid="debug-lane-power-1"]',
    );

    mockDataService.setDemoManualMode.calls.reset();
    toggleBtn.click();
    fixture.detectChanges();

    expect(toggleBtn.getAttribute("aria-checked")).toBe("true");
    expect(lap0Btn.disabled).toBeFalse();
    expect(refuelBegin0Btn.disabled).toBeFalse();
    expect(refuelEnd0Btn.disabled).toBeFalse();
    expect(mockDataService.setDemoManualMode).toHaveBeenCalledWith(false);
    expect(mockSettingsService.saveSettings).toHaveBeenCalled();
    expect(savedSettings.debugAutoDemoEnabled).toBeTrue();

    // Manual lap and refuel buttons remain callable while Auto Demo is active
    lap0Btn.click();
    expect(mockAudioService.unlockAudio).toHaveBeenCalled();
    expect(mockDataService.simulateDemoLap).toHaveBeenCalledWith(0);

    refuelBegin0Btn.click();
    expect(mockDataService.simulateDemoRefueling).toHaveBeenCalledWith(0, true);
    fixture.detectChanges();
    expect(refuelBegin0Btn.classList).toContain("is-active");

    refuelEnd0Btn.click();
    expect(mockDataService.simulateDemoRefueling).toHaveBeenCalledWith(
      0,
      false,
    );

    // Power LEDs still update normally while auto demo is active
    powerStateSubject.next({ mainPower: false, lanePower: [false, true] });
    fixture.detectChanges();
    expect(masterEl.classList).toContain("power-off");
    expect(lane1Led.classList).toContain("led-on");

    // Switching back to manual pauses random generation and persists false
    mockDataService.setDemoManualMode.calls.reset();
    toggleBtn.click();
    fixture.detectChanges();

    expect(toggleBtn.getAttribute("aria-checked")).toBe("false");
    expect(lap0Btn.disabled).toBeFalse();
    expect(refuelBegin0Btn.disabled).toBeFalse();
    expect(refuelEnd0Btn.disabled).toBeFalse();
    expect(mockDataService.setDemoManualMode).toHaveBeenCalledWith(true);
    expect(savedSettings.debugAutoDemoEnabled).toBeFalse();
  });

  it("restores saved Auto Demo setting on initialization for subsequent demo races", () => {
    savedSettings.debugAutoDemoEnabled = true;
    const freshFixture = TestBed.createComponent(RacedayDebugComponent);
    freshFixture.componentRef.setInput("widget", baseWidget);
    freshFixture.componentRef.setInput("parent", {
      ...mockParent,
      layout: { widgets: [baseWidget] },
    });
    freshFixture.componentRef.setInput("isEditor", false);
    freshFixture.detectChanges();

    mockDataService.setDemoManualMode.calls.reset();
    isDemoModeSubject.next(true);
    freshFixture.detectChanges();

    const toggleBtn = freshFixture.nativeElement.querySelector(
      '[data-testid="debug-auto-demo-toggle"]',
    ) as HTMLButtonElement;
    const lap0Btn = freshFixture.nativeElement.querySelector(
      '[data-testid="debug-lap-btn-0"]',
    ) as HTMLButtonElement;
    const refuelBegin0Btn = freshFixture.nativeElement.querySelector(
      '[data-testid="debug-refuel-begin-btn-0"]',
    ) as HTMLButtonElement;

    expect(toggleBtn.getAttribute("aria-checked")).toBe("true");
    expect(lap0Btn.disabled).toBeFalse();
    expect(refuelBegin0Btn.disabled).toBeFalse();
    expect(mockDataService.setDemoManualMode).toHaveBeenCalledWith(false);
    expect(mockDataService.setDemoManualMode).not.toHaveBeenCalledWith(true);

    freshFixture.destroy();
  });

  it("syncs Auto Demo toggle when SettingsService emits external changes", () => {
    isDemoModeSubject.next(true);
    fixture.detectChanges();

    const toggleBtn = fixture.nativeElement.querySelector(
      '[data-testid="debug-auto-demo-toggle"]',
    ) as HTMLButtonElement;
    expect(toggleBtn.getAttribute("aria-checked")).toBe("false");

    const updated = new Settings();
    updated.debugAutoDemoEnabled = true;
    savedSettings = updated;
    settingsSubject.next(updated);
    fixture.detectChanges();

    expect(toggleBtn.getAttribute("aria-checked")).toBe("true");
    expect(mockDataService.setDemoManualMode).toHaveBeenCalledWith(false);
  });

  it("does not enable manual demo mode when showDemoControls is false", () => {
    fixture.componentRef.setInput("widget", {
      ...baseWidget,
      customSettings: { showDriverNames: true, showDemoControls: false },
    });
    isDemoModeSubject.next(true);
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector(
        '[data-testid="debug-auto-demo-toggle"]',
      ),
    ).toBeNull();
    expect(mockDataService.setDemoManualMode).not.toHaveBeenCalled();
  });
});
