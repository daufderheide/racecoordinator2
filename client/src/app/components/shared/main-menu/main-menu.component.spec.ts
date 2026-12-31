import { ComponentFixture, TestBed } from "@angular/core/testing";
import { NavigationEnd, Router } from "@angular/router";
import { of, Subject } from "rxjs";
import { DataService } from "@app/data.service";
import { Role } from "@app/models/role";
import { BugReportService } from "@app/services/bug-report.service";
import { HelpLinkService } from "@app/services/help-link.service";
import { KeyboardShortcutsService } from "@app/services/keyboard-shortcuts.service";
import { LoggerService } from "@app/services/logger.service";
import { ServerFileSystemService } from "@app/services/server-filesystem.service";
import { SettingsService } from "@app/services/settings.service";
import { TranslationService } from "@app/services/translation.service";
import { provideMockAuthService } from "@app/testing/mock-auth.service";

import deJson from "../../../../assets/i18n/de.json";
import enJson from "../../../../assets/i18n/en.json";
import esJson from "../../../../assets/i18n/es.json";
import frJson from "../../../../assets/i18n/fr.json";
import itJson from "../../../../assets/i18n/it.json";
import nlJson from "../../../../assets/i18n/nl.json";
import ptJson from "../../../../assets/i18n/pt.json";
import { MainMenuComponent } from "./main-menu.component";
import { MainMenuService } from "./main-menu.service";

describe("MainMenuComponent", () => {
  let fixture: ComponentFixture<MainMenuComponent>;
  let component: MainMenuComponent;
  let menuService: jasmine.SpyObj<MainMenuService>;
  let helpLink: jasmine.SpyObj<HelpLinkService>;
  let bugReport: jasmine.SpyObj<BugReportService>;
  let shortcuts: jasmine.SpyObj<KeyboardShortcutsService>;
  let serverFileSystem: jasmine.SpyObj<ServerFileSystemService>;
  let settings: any;
  let routerEvents: Subject<any>;
  const router: any = { url: "/driver-editor", navigate: jasmine.createSpy() };

  beforeEach(async () => {
    routerEvents = new Subject();
    router.events = routerEvents;
    router.url = "/driver-editor";
    settings = { clientLogLevel: "WARN", serverLogLevel: "INFO" };
    menuService = jasmine.createSpyObj("MainMenuService", [
      "run",
      "canUndo",
      "canRedo",
      "undo",
      "redo",
    ]);
    menuService.canUndo.and.returnValue(false);
    menuService.canRedo.and.returnValue(false);
    helpLink = jasmine.createSpyObj("HelpLinkService", ["openHelp"]);
    bugReport = jasmine.createSpyObj("BugReportService", ["open"]);
    shortcuts = jasmine.createSpyObj("KeyboardShortcutsService", ["open"]);
    serverFileSystem = jasmine.createSpyObj("ServerFileSystemService", [
      "getDirectories",
      "openFolder",
    ]);
    serverFileSystem.getDirectories.and.resolveTo({
      isLocalhost: true,
      canOpenFolders: true,
      openFoldersUnavailableReason: null,
    });
    serverFileSystem.openFolder.and.resolveTo({ success: true });
    await TestBed.configureTestingModule({
      imports: [MainMenuComponent],
      providers: [
        provideMockAuthService(Role.DIRECTOR),
        { provide: MainMenuService, useValue: menuService },
        { provide: HelpLinkService, useValue: helpLink },
        { provide: BugReportService, useValue: bugReport },
        { provide: KeyboardShortcutsService, useValue: shortcuts },
        { provide: ServerFileSystemService, useValue: serverFileSystem },
        {
          provide: LoggerService,
          useValue: {
            setLevel: jasmine.createSpy("setLevel"),
            info: jasmine.createSpy("info"),
            warn: jasmine.createSpy("warn"),
            error: jasmine.createSpy("error"),
            debug: jasmine.createSpy("debug"),
          },
        },
        { provide: Router, useValue: router },
        {
          provide: SettingsService,
          useValue: {
            getSettings: () => settings,
            saveSettings: jasmine.createSpy("saveSettings"),
          },
        },
        {
          provide: DataService,
          useValue: {
            serverUrl: "",
            setServerLogLevel: jasmine
              .createSpy("setServerLogLevel")
              .and.returnValue(of({})),
          },
        },
        {
          provide: TranslationService,
          useValue: {
            translate: (k: string) => k,
            getTranslationsLoaded: () => of(true),
            getCurrentLanguage: () => "en",
            getSupportedLanguages: () => ["en"],
            setLanguage: () => undefined,
          },
        },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(MainMenuComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  const el = (): HTMLElement => fixture.nativeElement;
  const open = (id: string): void => {
    (
      el().querySelector(`[data-testid="setup-menu-${id}"]`) as HTMLElement
    ).click();
    fixture.detectChanges();
  };
  const dropdownText = (): string =>
    Array.from(el().querySelector(".setup-menu-dropdown")!.children)
      .filter((c) => c.tagName !== "INPUT")
      .map((c) =>
        c.tagName === "HR"
          ? "|"
          : c.tagName.startsWith("APP-")
            ? c.tagName.toLowerCase()
            : (c.firstChild?.textContent || "").trim(),
      )
      .join(" ");

  it("shows the home icon button and the seven menus in order", () => {
    expect(
      el().querySelector('[data-testid="setup-menu-home-btn"]'),
    ).toBeTruthy();
    const labels = Array.from(el().querySelectorAll(".setup-menu-item")).map(
      (m) => m.textContent!.trim(),
    );
    expect(labels).toEqual([
      "MENU_FILE",
      "MENU_EDIT",
      "MENU_VIEW",
      "MENU_RACE_SETUP",
      "MENU_DRIVERS_CARS",
      "MENU_SETTINGS",
      "MENU_HELP",
    ]);
  });

  it("renders each menu with its items in order", () => {
    const menus: Record<string, string> = {};
    for (const id of ["file", "edit", "view", "setup", "racers", "help"]) {
      component.closeAll();
      open(id);
      menus[id] = dropdownText();
    }
    expect(menus["racers"]).toContain("RDS_MENU_CAR_MANAGER");
    expect(menus["setup"]).toBe(
      "MENU_RACE_FORMATS MENU_CUSTOM_ROTATIONS RDS_MENU_EVENT | RDS_MENU_SEASON | RDS_MENU_TRACK",
    );
    expect(enJson.MENU_RACE_FORMATS).toBe("Race");
    expect(deJson.MENU_RACE_FORMATS).toBe("Rennen");
    expect(esJson.MENU_RACE_FORMATS).toBe("Carrera");
    expect(frJson.MENU_RACE_FORMATS).toBe("Course");
    expect(itJson.MENU_RACE_FORMATS).toBe("Gara");
    expect(nlJson.MENU_RACE_FORMATS).toBe("Race");
    expect(ptJson.MENU_RACE_FORMATS).toBe("Corrida");
    expect(menus["edit"]).toContain("KS_UNDO");
    expect(menus["edit"]).toContain("KS_REDO");
    expect(menus["edit"]).toContain("MENU_LAYOUT_EDITOR");
    expect(menus["edit"]).toContain("RDS_MENU_CUSTOM_UI");
    expect(menus["edit"]).toContain("RDS_MENU_ASSETS");
    expect(menus["edit"]).not.toContain("MENU_THEME_EDITOR");
    expect(menus["file"]).toContain("RDS_MENU_IMPORT_SETTINGS");
    expect(menus["file"]).toContain("RDS_MENU_EXPORT_SETTINGS");
    expect(menus["file"]).toContain("RDS_MENU_QUIT");
  });

  it("navigates home on single click of the home icon and puts history and rankings under View", () => {
    (
      el().querySelector('[data-testid="setup-menu-home-btn"]') as HTMLElement
    ).click();
    expect(menuService.run).toHaveBeenCalledWith("race-day-setup");

    open("file");
    const file = dropdownText();
    expect(file).toContain("MENU_RESUME_SAVED_RACE");
    expect(file).not.toContain("RDS_MENU_RACE_HISTORY");
    expect(file).not.toContain("RDS_MENU_ELO_EXPLORER");
    // The real Quit key: Ctrl+Q (Cmd+Q on a Mac), never Alt+F4.
    const key = el().querySelector(".setup-menu-shortcut")!.textContent!.trim();
    expect(["Ctrl+Q", "Cmd+Q"]).toContain(key);

    component.closeAll();
    open("view");
    const view = dropdownText();
    expect(view).toContain("RDS_MENU_RACE_HISTORY");
    expect(view).toContain("RDS_MENU_ELO_EXPLORER");
  });

  it("does not show a preview badge on Slotcars or other menu items", () => {
    open("racers");
    const item = el().querySelector("#setup-menu-slotcars")!;
    expect(item.querySelector("app-preview-badge")).toBeNull();
    expect(
      el().querySelectorAll(".setup-menu-dropdown-item app-preview-badge")
        .length,
    ).toBe(0);
  });

  it("opens the Slotcar editor through the menu service and closes the menu", () => {
    open("racers");
    (el().querySelector("#setup-menu-slotcars") as HTMLElement).click();
    expect(menuService.run).toHaveBeenCalledWith("cars");
    expect(component.openMenu).toBeNull();
  });

  it("toggles a menu closed on a second click and closes on Escape", () => {
    open("setup");
    expect(component.isOpen("setup")).toBeTrue();
    open("setup");
    expect(component.openMenu).toBeNull();
    open("setup");
    component.onEscape();
    expect(component.openMenu).toBeNull();
  });

  it("closes when a control outside stops the click from bubbling", () => {
    open("setup");
    const outside = document.createElement("button");
    outside.addEventListener("click", (e) => e.stopPropagation());
    document.body.appendChild(outside);
    outside.click();
    outside.remove();
    expect(component.openMenu).toBeNull();
  });

  it("stays open when clicking inside it", () => {
    open("setup");
    (el().querySelector(".setup-menu-dropdown") as HTMLElement).click();
    expect(component.openMenu).toBe("setup");
  });

  it("switches menus on hover only while one is open", () => {
    component.onMenuItemHover("help");
    expect(component.openMenu).toBeNull();
    open("file");
    component.onMenuItemHover("help");
    expect(component.openMenu).toBe("help");
  });

  it("keeps a single dropdown open when clicking another top menu and does not snap shut after hover", () => {
    open("file");
    expect(el().querySelectorAll(".setup-menu-dropdown").length).toBe(1);
    open("racers");
    expect(component.openMenu).toBe("racers");
    expect(el().querySelectorAll(".setup-menu-dropdown").length).toBe(1);

    component.onMenuItemHover("settings");
    expect(component.openMenu).toBe("settings");
    // Clicking immediately after hovering keeps the menu open.
    open("settings");
    expect(component.openMenu).toBe("settings");
    // A subsequent click toggles it closed.
    open("settings");
    expect(component.openMenu).toBeNull();
  });

  it("opens the Help Center from the help menu and the logo", () => {
    open("help");
    (
      Array.from(el().querySelectorAll(".setup-menu-dropdown-item")).find((i) =>
        i.textContent!.includes("RDS_MENU_HELP_CENTER"),
      ) as HTMLElement
    )?.click();
    (
      el().querySelector(
        '[data-testid="raceday-setup-branding"]',
      ) as HTMLElement
    ).click();
    expect(helpLink.openHelp).toHaveBeenCalledTimes(2);
    expect(menuService.run).not.toHaveBeenCalled();
  });

  it("opens the keyboard shortcuts sheet from the help menu", () => {
    open("help");
    (
      el().querySelector("#setup-menu-keyboard-shortcuts") as HTMLElement
    ).click();
    expect(shortcuts.open).toHaveBeenCalled();
  });

  it("opens Report a Bug from the help menu", () => {
    open("help");
    (el().querySelector("#setup-menu-report-bug") as HTMLElement).click();
    expect(bugReport.open).toHaveBeenCalled();
    expect(menuService.run).not.toHaveBeenCalled();
  });

  it("has no Demo Race Setup item: the gear next to Demo Race opens those settings", () => {
    open("setup");
    expect(el().querySelector('[data-testid="menu-demo"]')).toBeNull();
  });

  it("opens Customize UI and delegates Undo/Redo from the Edit menu", () => {
    open("edit");
    (el().querySelector("#setup-menu-customize-ui") as HTMLElement).click();
    expect(menuService.run).toHaveBeenCalledWith("customize-ui");
    expect(component.openMenu).toBeNull();

    menuService.canUndo.and.returnValue(true);
    menuService.canRedo.and.returnValue(true);
    open("edit");
    (el().querySelector('[data-testid="menu-undo"]') as HTMLElement).click();
    expect(menuService.undo).toHaveBeenCalledTimes(1);
    expect(component.openMenu).toBeNull();

    open("edit");
    (el().querySelector('[data-testid="menu-redo"]') as HTMLElement).click();
    expect(menuService.redo).toHaveBeenCalledTimes(1);
    expect(component.openMenu).toBeNull();
  });

  it("marks the menu and entry of the current page", () => {
    expect(component.isCurrentMenu("racers")).toBeTrue();
    expect(component.isCurrent("drivers")).toBeTrue();
    routerEvents.next(new NavigationEnd(1, "/track-editor", "/track-editor"));
    expect(component.isCurrentMenu("setup")).toBeTrue();
    expect(component.isCurrent("track")).toBeTrue();
  });

  it("opens a menu with the keyboard and moves between menus", () => {
    const tops = el().querySelectorAll<HTMLElement>(".setup-menu-item");
    tops[0].focus();
    tops[0].dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
    );
    fixture.detectChanges();
    expect(component.openMenu).toBe("file");
    (document.activeElement as HTMLElement).dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
    );
    fixture.detectChanges();
    expect(component.openMenu).toBe("edit");
    (document.activeElement as HTMLElement).dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    expect(component.openMenu).toBeNull();
  });

  it("saves the client and server log levels through the log level selector", () => {
    open("settings");
    (
      el().querySelector('[data-testid="menu-item-log-levels"]') as HTMLElement
    ).click();
    fixture.detectChanges();

    (
      el().querySelector(
        '[data-testid="menu-item-client-log-level"]',
      ) as HTMLElement
    ).click();
    fixture.detectChanges();
    (
      el().querySelector(
        '[data-testid="client-log-level-debug"]',
      ) as HTMLElement
    ).click();
    fixture.detectChanges();
    expect(settings.clientLogLevel).toBe("DEBUG");
    expect(component.openMenu).toBeNull();

    open("settings");
    (
      el().querySelector('[data-testid="menu-item-log-levels"]') as HTMLElement
    ).click();
    fixture.detectChanges();
    (
      el().querySelector(
        '[data-testid="menu-item-server-log-level"]',
      ) as HTMLElement
    ).click();
    fixture.detectChanges();
    (
      el().querySelector(
        '[data-testid="server-log-level-trace"]',
      ) as HTMLElement
    ).click();
    fixture.detectChanges();
    expect(settings.serverLogLevel).toBe("TRACE");
    expect(TestBed.inject(DataService).setServerLogLevel).toHaveBeenCalledWith(
      "TRACE",
    );
    expect(component.openMenu).toBeNull();
  });

  it("shrinks the title font size when compacting is not enough and restores it when space frees up", () => {
    const host = el();
    const row = host.parentElement!;
    const styleEl = document.createElement("style");
    styleEl.textContent = "h1.page-title { font-size: 40px; }";
    document.head.appendChild(styleEl);

    const title = document.createElement("h1");
    title.className = "page-title";
    title.textContent = "GESTIONNAIRE D'ASSETS";
    row.prepend(title);

    const nav = host.querySelector(".setup-menu-bar") as HTMLElement;
    let navClientWidth = 600;
    spyOnProperty(nav, "clientWidth", "get").and.callFake(() => navClientWidth);
    spyOnProperty(nav, "scrollWidth", "get").and.returnValue(580);

    let titleClientWidth = 300;
    spyOnProperty(title, "clientWidth", "get").and.callFake(
      () => titleClientWidth,
    );
    // Simulate linear width scaling with font size so shrinking past 25px fits.
    spyOnProperty(title, "scrollWidth", "get").and.callFake(() => {
      const px = parseFloat(title.style.fontSize || "40");
      return Math.round(px * 12);
    });

    try {
      component.fit();
      expect(component.compact()).toBeTrue();
      const shrunkPx = parseFloat(title.style.fontSize);
      expect(shrunkPx).toBeLessThanOrEqual(25);
      expect(shrunkPx).toBeGreaterThanOrEqual(16);

      // Re-run fit in compact mode while still narrow keeps the shrunk font size.
      component.fit();
      expect(component.compact()).toBeTrue();
      expect(parseFloat(title.style.fontSize)).toBeLessThanOrEqual(25);

      // Widen available nav and title space so logo and natural 40px title fit again.
      navClientWidth = 1200;
      titleClientWidth = 520;
      component.fit();
      expect(component.compact()).toBeFalse();
      expect(title.style.fontSize).toBe("");
    } finally {
      title.remove();
      styleEl.remove();
    }
  });

  it("defers ResizeObserver-triggered fit via requestAnimationFrame and cancels pending frame on destroy", () => {
    const originalRO = window.ResizeObserver;
    let observerCallback: ResizeObserverCallback | null = null;
    const observed: Element[] = [];
    class MockResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        observerCallback = cb;
      }
      observe(target: Element): void {
        observed.push(target);
      }
      unobserve(): void {}
      disconnect(): void {}
    }

    let rafCallback: FrameRequestCallback | null = null;
    const rafSpy = spyOn(window, "requestAnimationFrame").and.callFake(
      (cb: FrameRequestCallback) => {
        rafCallback = cb;
        return 42;
      },
    );
    const cancelSpy = spyOn(window, "cancelAnimationFrame");
    const fitSpy = spyOn(component, "fit").and.callThrough();

    (window as any).ResizeObserver = MockResizeObserver;
    try {
      component.ngAfterViewInit();
      expect(observed).toContain(el().querySelector(".setup-menu-bar")!);
      // Initial layout runs synchronously once during ngAfterViewInit.
      expect(fitSpy).toHaveBeenCalledTimes(1);
      fitSpy.calls.reset();

      expect(observerCallback).toBeTruthy();
      observerCallback!([], {} as ResizeObserver);

      // Must NOT run fit() synchronously inside the ResizeObserver callback.
      expect(fitSpy).not.toHaveBeenCalled();
      expect(rafSpy).toHaveBeenCalledTimes(1);

      rafCallback!(16);
      expect(fitSpy).toHaveBeenCalledTimes(1);

      // Trigger another resize and destroy before the scheduled frame fires.
      observerCallback!([], {} as ResizeObserver);
      component.ngOnDestroy();
      expect(cancelSpy).toHaveBeenCalledWith(42);

      // Even if the frame callback fires afterward, destroyed guard skips fit().
      fitSpy.calls.reset();
      rafCallback!(32);
      expect(fitSpy).not.toHaveBeenCalled();
    } finally {
      (window as any).ResizeObserver = originalRO;
    }
  });

  it("applies compact mode in the DOM before measuring title overflow", () => {
    const host = el();
    const row = host.parentElement!;
    const styleEl = document.createElement("style");
    styleEl.textContent =
      "h1.page-title { font-size: 40px; } .setup-menu-bar.compact .rc2-branding { display: none; }";
    document.head.appendChild(styleEl);

    const title = document.createElement("h1");
    title.className = "page-title";
    title.textContent = "STATISTIQUES DES VOITURES";
    row.prepend(title);

    const nav = host.querySelector(".setup-menu-bar") as HTMLElement;
    spyOnProperty(nav, "clientWidth", "get").and.returnValue(800);
    // Nav overflows when logo is visible, fits once .compact hides .rc2-branding.
    spyOnProperty(nav, "scrollWidth", "get").and.callFake(() =>
      nav.classList.contains("compact") ? 720 : 880,
    );
    // Title fits once .compact hides .rc2-branding, overflows while logo is visible.
    spyOnProperty(title, "clientWidth", "get").and.callFake(() =>
      nav.classList.contains("compact") ? 550 : 400,
    );
    spyOnProperty(title, "scrollWidth", "get").and.returnValue(500);

    try {
      component.fit();
      expect(component.compact()).toBeTrue();
      expect(nav.classList.contains("compact")).toBeTrue();
      expect(title.style.fontSize).toBe("");
    } finally {
      title.remove();
      styleEl.remove();
    }
  });

  it("recovers from a transient compact state once live layout fits without overflow", () => {
    const host = el();
    const row = host.parentElement!;
    const title = document.createElement("h1");
    title.className = "page-title";
    title.textContent = "RANKINGS EXPLORER";
    row.prepend(title);

    const nav = host.querySelector(".setup-menu-bar") as HTMLElement;
    const logo = host.querySelector(".rc2-branding") as HTMLElement;
    // Simulate a transient untranslated/pre-font state where logo is wider and nav overflows.
    let loaded = false;
    spyOnProperty(logo, "offsetWidth", "get").and.callFake(() =>
      loaded ? 182 : 210,
    );
    spyOnProperty(nav, "clientWidth", "get").and.returnValue(759);
    spyOnProperty(nav, "scrollWidth", "get").and.callFake(() => {
      if (nav.classList.contains("compact")) return 759;
      return loaded ? 759 : 820;
    });
    spyOnProperty(title, "clientWidth", "get").and.returnValue(445);
    spyOnProperty(title, "scrollWidth", "get").and.returnValue(445);

    try {
      component.fit();
      expect(component.compact()).toBeTrue();

      // Once translations and fonts finish loading, nav fits without overflow.
      loaded = true;
      component.fit();
      expect(component.compact()).toBeFalse();
      expect(nav.classList.contains("compact")).toBeFalse();
    } finally {
      title.remove();
    }
  });

  it("disables director-only menu items with tooltip when role is VIEWER", () => {
    TestBed.resetTestingModule();
    // Re-create with VIEWER role
    const viewerRouter: any = {
      url: "/race-history",
      events: new Subject(),
      navigate: jasmine.createSpy(),
    };
    const viewerMenuService = jasmine.createSpyObj("MainMenuService", ["run"]);
    TestBed.configureTestingModule({
      imports: [MainMenuComponent],
      providers: [
        provideMockAuthService(Role.VIEWER),
        { provide: MainMenuService, useValue: viewerMenuService },
        { provide: HelpLinkService, useValue: helpLink },
        { provide: BugReportService, useValue: bugReport },
        { provide: KeyboardShortcutsService, useValue: shortcuts },
        { provide: Router, useValue: viewerRouter },
        {
          provide: SettingsService,
          useValue: {
            getSettings: () => settings,
            saveSettings: jasmine.createSpy("saveSettings"),
          },
        },
        {
          provide: DataService,
          useValue: {
            serverUrl: "",
            setServerLogLevel: jasmine
              .createSpy("setServerLogLevel")
              .and.returnValue(of({})),
          },
        },
        {
          provide: TranslationService,
          useValue: {
            translate: (k: string) => k,
            getTranslationsLoaded: () => of(true),
            getCurrentLanguage: () => "en",
            getSupportedLanguages: () => ["en"],
            setLanguage: () => undefined,
          },
        },
      ],
    });
    const viewerFixture = TestBed.createComponent(MainMenuComponent);
    viewerFixture.detectChanges();

    (
      viewerFixture.nativeElement.querySelector(
        '[data-testid="setup-menu-racers"]',
      ) as HTMLElement
    ).click();
    viewerFixture.detectChanges();

    const driversItem = viewerFixture.nativeElement.querySelector(
      '[data-testid="menu-drivers"]',
    ) as HTMLElement;
    expect(driversItem.classList.contains("disabled")).toBeTrue();
    expect(driversItem.getAttribute("title")).toBe(
      "RD_MENU_DIRECTOR_REQUIRED_TOOLTIP",
    );
    driversItem.click();
    expect(viewerMenuService.run).not.toHaveBeenCalled();

    (
      viewerFixture.nativeElement.querySelector(
        '[data-testid="setup-menu-view"]',
      ) as HTMLElement
    ).click();
    viewerFixture.detectChanges();

    const historyItem = viewerFixture.nativeElement.querySelector(
      '[data-testid="menu-race-history"]',
    ) as HTMLElement;
    expect(historyItem.classList.contains("disabled")).toBeFalse();
    historyItem.click();
    expect(viewerMenuService.run).toHaveBeenCalledWith("race-history");
    viewerFixture.destroy();
  });

  it("renders Open Database Folder and Open Install Folder in their own Settings group and opens them when available", async () => {
    open("settings");
    await Promise.resolve();
    fixture.detectChanges();

    const text = dropdownText();
    expect(text).toContain(
      "app-log-level-selector | RDS_MENU_OPEN_DATABASE_FOLDER RDS_MENU_OPEN_INSTALL_FOLDER",
    );

    const dbItem = el().querySelector(
      '[data-testid="menu-open-database-folder"]',
    ) as HTMLElement;
    const installItem = el().querySelector(
      '[data-testid="menu-open-install-folder"]',
    ) as HTMLElement;
    expect(dbItem.classList.contains("disabled")).toBeFalse();
    expect(dbItem.getAttribute("title")).toBe("");
    expect(installItem.classList.contains("disabled")).toBeFalse();

    dbItem.click();
    expect(serverFileSystem.openFolder).toHaveBeenCalledWith("database");
    expect(component.openMenu).toBeNull();

    open("settings");
    (
      el().querySelector(
        '[data-testid="menu-open-install-folder"]',
      ) as HTMLElement
    ).click();
    expect(serverFileSystem.openFolder).toHaveBeenCalledWith("install");
    expect(menuService.run).not.toHaveBeenCalled();
  });

  it("disables folder actions with tooltips when remote, headless, or unavailable", async () => {
    serverFileSystem.getDirectories.and.resolveTo({
      isLocalhost: false,
      canOpenFolders: false,
      openFoldersUnavailableReason: "NOT_LOCALHOST",
    });
    await component.refreshFolderCapability();
    open("settings");
    fixture.detectChanges();

    let dbItem = el().querySelector(
      '[data-testid="menu-open-database-folder"]',
    ) as HTMLElement;
    let installItem = el().querySelector(
      '[data-testid="menu-open-install-folder"]',
    ) as HTMLElement;
    expect(dbItem.classList.contains("disabled")).toBeTrue();
    expect(dbItem.getAttribute("title")).toBe(
      "RDS_MENU_OPEN_FOLDER_REMOTE_TOOLTIP",
    );
    expect(installItem.classList.contains("disabled")).toBeTrue();
    expect(installItem.getAttribute("title")).toBe(
      "RDS_MENU_OPEN_FOLDER_REMOTE_TOOLTIP",
    );
    dbItem.click();
    installItem.click();
    expect(serverFileSystem.openFolder).not.toHaveBeenCalled();

    serverFileSystem.getDirectories.and.resolveTo({
      isLocalhost: true,
      canOpenFolders: false,
      openFoldersUnavailableReason: "HEADLESS",
    });
    await component.refreshFolderCapability();
    fixture.detectChanges();
    dbItem = el().querySelector(
      '[data-testid="menu-open-database-folder"]',
    ) as HTMLElement;
    expect(dbItem.classList.contains("disabled")).toBeTrue();
    expect(dbItem.getAttribute("title")).toBe(
      "RDS_MENU_OPEN_FOLDER_HEADLESS_TOOLTIP",
    );

    serverFileSystem.getDirectories.and.resolveTo({
      isLocalhost: false,
      canOpenFolders: false,
      failed: true,
    });
    await component.refreshFolderCapability();
    fixture.detectChanges();
    dbItem = el().querySelector(
      '[data-testid="menu-open-database-folder"]',
    ) as HTMLElement;
    expect(dbItem.classList.contains("disabled")).toBeTrue();
    expect(dbItem.getAttribute("title")).toBe(
      "RDS_MENU_OPEN_FOLDER_REMOTE_TOOLTIP",
    );

    for (const lang of [
      enJson,
      deJson,
      esJson,
      frJson,
      itJson,
      nlJson,
      ptJson,
    ]) {
      expect(lang.RDS_MENU_OPEN_DATABASE_FOLDER).toBeTruthy();
      expect(lang.RDS_MENU_OPEN_INSTALL_FOLDER).toBeTruthy();
      expect(lang.RDS_MENU_OPEN_FOLDER_REMOTE_TOOLTIP).toBeTruthy();
      expect(lang.RDS_MENU_OPEN_FOLDER_HEADLESS_TOOLTIP).toBeTruthy();
      expect(lang.RDS_MENU_OPEN_FOLDER_UNAVAILABLE_TOOLTIP).toBeTruthy();
    }
  });
});
