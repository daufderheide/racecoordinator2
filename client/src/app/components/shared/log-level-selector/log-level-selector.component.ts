import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  HostListener,
  input,
  OnInit,
  output,
  ViewEncapsulation,
} from "@angular/core";
import { DataService } from "@app/data.service";
import { TranslatePipe } from "@app/pipes/translate.pipe";
import { LoggerService } from "@app/services/logger.service";
import { SettingsService } from "@app/services/settings.service";

/**
 * Shared cascading Log Levels menu item (Client and Server log levels),
 * used in both the Race Day Setup main menu and the Raceday Settings menu.
 */
@Component({
  selector: "app-log-level-selector",
  standalone: true,
  imports: [TranslatePipe],
  templateUrl: "./log-level-selector.component.html",
  styleUrl: "./log-level-selector.component.css",
  encapsulation: ViewEncapsulation.None,
})
export class LogLevelSelectorComponent implements OnInit {
  wrapperClass = input<string>("menu-item");
  itemClass = input<string>("menu-item");
  logLevelSelected = output<void>();

  readonly clientLogLevels = ["DEBUG", "INFO", "WARN", "ERROR"];
  readonly serverLogLevels = ["TRACE", "DEBUG", "INFO", "WARN", "ERROR"];

  isLogDropdownOpen = false;
  isClientLogOpen = false;
  isServerLogOpen = false;
  currentClientLogLevel = "INFO";
  currentServerLogLevel = "INFO";

  constructor(
    private settingsService: SettingsService,
    private dataService: DataService,
    private logger: LoggerService,
    private elementRef: ElementRef,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    const settings = this.settingsService.getSettings();
    this.currentClientLogLevel = settings?.clientLogLevel || "INFO";
    this.currentServerLogLevel = settings?.serverLogLevel || "INFO";
  }

  toggleLogDropdown(event: Event): void {
    event.stopPropagation();
    this.isLogDropdownOpen = !this.isLogDropdownOpen;
    if (this.isLogDropdownOpen) {
      window.dispatchEvent(
        new CustomEvent("rc-submenu-opened", { detail: this }),
      );
    } else {
      this.isClientLogOpen = false;
      this.isServerLogOpen = false;
    }
    this.cdr.markForCheck();
  }

  toggleClientLogDropdown(event: Event): void {
    event.stopPropagation();
    this.isClientLogOpen = !this.isClientLogOpen;
    if (this.isClientLogOpen) {
      this.isServerLogOpen = false;
    }
    this.cdr.markForCheck();
  }

  toggleServerLogDropdown(event: Event): void {
    event.stopPropagation();
    this.isServerLogOpen = !this.isServerLogOpen;
    if (this.isServerLogOpen) {
      this.isClientLogOpen = false;
    }
    this.cdr.markForCheck();
  }

  setClientLogLevel(level: string, event?: Event): void {
    event?.stopPropagation();
    const settings = this.settingsService.getSettings();
    settings.clientLogLevel = level;
    this.settingsService.saveSettings(settings);
    this.currentClientLogLevel = level;
    this.logger.setLevel(level as any);
    this.closeAll();
    this.logLevelSelected.emit();
    this.cdr.markForCheck();
  }

  setServerLogLevel(level: string, event?: Event): void {
    event?.stopPropagation();
    const settings = this.settingsService.getSettings();
    settings.serverLogLevel = level;
    this.settingsService.saveSettings(settings);
    this.currentServerLogLevel = level;
    this.dataService.setServerLogLevel(level).subscribe({
      next: () => this.logger.info(`Server log level set to ${level}`),
      error: (err: any) =>
        this.logger.error("Failed to set server log level", err),
    });
    this.closeAll();
    this.logLevelSelected.emit();
    this.cdr.markForCheck();
  }

  closeAll(): void {
    this.isLogDropdownOpen = false;
    this.isClientLogOpen = false;
    this.isServerLogOpen = false;
  }

  @HostListener("window:rc-submenu-opened", ["$event"])
  onOtherSubmenuOpened(event: Event): void {
    const customEvent = event as CustomEvent;
    if (customEvent.detail !== this) {
      this.closeAll();
      this.cdr.markForCheck();
    }
  }

  @HostListener("document:click", ["$event"])
  onDocumentClick(event: MouseEvent): void {
    if (!this.elementRef.nativeElement.contains(event.target)) {
      this.closeAll();
      this.cdr.markForCheck();
    }
  }
}
