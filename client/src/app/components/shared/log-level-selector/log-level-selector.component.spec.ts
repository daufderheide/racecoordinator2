import { ComponentFixture, TestBed } from "@angular/core/testing";
import { of, throwError } from "rxjs";
import { DataService } from "@app/data.service";
import { TranslatePipe } from "@app/pipes/translate.pipe";
import { LoggerService } from "@app/services/logger.service";
import { SettingsService } from "@app/services/settings.service";
import { TranslationService } from "@app/services/translation.service";
import { mockTranslationService } from "@app/testing/unit-test-mocks";

import { LogLevelSelectorComponent } from "./log-level-selector.component";

describe("LogLevelSelectorComponent", () => {
  let component: LogLevelSelectorComponent;
  let fixture: ComponentFixture<LogLevelSelectorComponent>;
  let settings: any;
  let mockSettingsService: any;
  let mockDataService: any;
  let mockLoggerService: any;

  beforeEach(async () => {
    mockTranslationService.translate.and.callFake((key: string) => key);
    settings = { clientLogLevel: "WARN", serverLogLevel: "INFO" };
    mockSettingsService = {
      getSettings: jasmine
        .createSpy("getSettings")
        .and.callFake(() => settings),
      saveSettings: jasmine.createSpy("saveSettings"),
    };
    mockDataService = {
      setServerLogLevel: jasmine
        .createSpy("setServerLogLevel")
        .and.returnValue(of({})),
    };
    mockLoggerService = {
      setLevel: jasmine.createSpy("setLevel"),
      info: jasmine.createSpy("info"),
      error: jasmine.createSpy("error"),
    };

    await TestBed.configureTestingModule({
      imports: [LogLevelSelectorComponent, TranslatePipe],
      providers: [
        { provide: TranslationService, useValue: mockTranslationService },
        { provide: SettingsService, useValue: mockSettingsService },
        { provide: DataService, useValue: mockDataService },
        { provide: LoggerService, useValue: mockLoggerService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(LogLevelSelectorComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it("should create and read initial log levels from settings", () => {
    expect(component).toBeTruthy();
    expect(component.currentClientLogLevel).toBe("WARN");
    expect(component.currentServerLogLevel).toBe("INFO");
  });

  it("should toggle log dropdown and nested client/server submenus mutually exclusively", () => {
    const ev = new MouseEvent("click");
    component.toggleLogDropdown(ev);
    expect(component.isLogDropdownOpen).toBeTrue();

    component.toggleClientLogDropdown(ev);
    expect(component.isClientLogOpen).toBeTrue();
    expect(component.isServerLogOpen).toBeFalse();

    component.toggleServerLogDropdown(ev);
    expect(component.isServerLogOpen).toBeTrue();
    expect(component.isClientLogOpen).toBeFalse();

    component.toggleLogDropdown(ev);
    expect(component.isLogDropdownOpen).toBeFalse();
    expect(component.isClientLogOpen).toBeFalse();
    expect(component.isServerLogOpen).toBeFalse();
  });

  it("should save client log level, update logger, close menus, and emit logLevelSelected", () => {
    spyOn(component.logLevelSelected, "emit");
    component.isLogDropdownOpen = true;
    component.isClientLogOpen = true;
    const ev = new MouseEvent("click");
    spyOn(ev, "stopPropagation");

    component.setClientLogLevel("DEBUG", ev);

    expect(ev.stopPropagation).toHaveBeenCalled();
    expect(settings.clientLogLevel).toBe("DEBUG");
    expect(mockSettingsService.saveSettings).toHaveBeenCalledWith(settings);
    expect(component.currentClientLogLevel).toBe("DEBUG");
    expect(mockLoggerService.setLevel).toHaveBeenCalledWith("DEBUG");
    expect(component.isLogDropdownOpen).toBeFalse();
    expect(component.isClientLogOpen).toBeFalse();
    expect(component.logLevelSelected.emit).toHaveBeenCalled();
  });

  it("should save server log level, call dataService, close menus, and emit logLevelSelected", () => {
    spyOn(component.logLevelSelected, "emit");
    component.isLogDropdownOpen = true;
    component.isServerLogOpen = true;
    const ev = new MouseEvent("click");
    spyOn(ev, "stopPropagation");

    component.setServerLogLevel("TRACE", ev);

    expect(ev.stopPropagation).toHaveBeenCalled();
    expect(settings.serverLogLevel).toBe("TRACE");
    expect(mockSettingsService.saveSettings).toHaveBeenCalledWith(settings);
    expect(component.currentServerLogLevel).toBe("TRACE");
    expect(mockDataService.setServerLogLevel).toHaveBeenCalledWith("TRACE");
    expect(mockLoggerService.info).toHaveBeenCalledWith(
      "Server log level set to TRACE",
    );
    expect(component.isLogDropdownOpen).toBeFalse();
    expect(component.isServerLogOpen).toBeFalse();
    expect(component.logLevelSelected.emit).toHaveBeenCalled();
  });

  it("should log an error if setting server log level fails", () => {
    const err = new Error("network error");
    mockDataService.setServerLogLevel.and.returnValue(throwError(() => err));

    component.setServerLogLevel("ERROR");

    expect(mockLoggerService.error).toHaveBeenCalledWith(
      "Failed to set server log level",
      err,
    );
  });

  it("should close dropdown when another submenu is opened", () => {
    component.isLogDropdownOpen = true;
    component.isClientLogOpen = true;

    component.onOtherSubmenuOpened(
      new CustomEvent("rc-submenu-opened", { detail: {} }),
    );

    expect(component.isLogDropdownOpen).toBeFalse();
    expect(component.isClientLogOpen).toBeFalse();
  });

  it("should not close dropdown when this component opened event fires", () => {
    component.isLogDropdownOpen = true;

    component.onOtherSubmenuOpened(
      new CustomEvent("rc-submenu-opened", { detail: component }),
    );

    expect(component.isLogDropdownOpen).toBeTrue();
  });

  it("should close dropdown on outside document click", () => {
    component.isLogDropdownOpen = true;
    component.isServerLogOpen = true;

    component.onDocumentClick({
      target: document.createElement("div"),
    } as any);

    expect(component.isLogDropdownOpen).toBeFalse();
    expect(component.isServerLogOpen).toBeFalse();
  });
});
