import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  HostListener,
  inject,
  NgZone,
  OnDestroy,
  signal,
} from "@angular/core";
import { takeUntilDestroyed, toSignal } from "@angular/core/rxjs-interop";
import { NavigationEnd, Router } from "@angular/router";
import { filter, of } from "rxjs";
import { LanguageSelectorComponent } from "@app/components/shared/language-selector/language-selector.component";
import { LogLevelSelectorComponent } from "@app/components/shared/log-level-selector/log-level-selector.component";
import { UpdateSelectorComponent } from "@app/components/shared/update-selector/update-selector.component";
import { Role } from "@app/models/role";
import { TranslatePipe } from "@app/pipes/translate.pipe";
import { AuthService } from "@app/services/auth.service";
import { BugReportService } from "@app/services/bug-report.service";
import { HelpLinkService } from "@app/services/help-link.service";
import { KeyboardShortcutsService } from "@app/services/keyboard-shortcuts.service";
import { LoggerService } from "@app/services/logger.service";
import { ServerFileSystemService } from "@app/services/server-filesystem.service";
import { TranslationService } from "@app/services/translation.service";

import {
  MainMenuAction,
  mainMenuPlace,
  MainMenuService,
} from "./main-menu.service";

/** The seven top menus. */
export type MainMenuId =
  | "file"
  | "edit"
  | "view"
  | "setup"
  | "racers"
  | "settings"
  | "help";

interface MainMenuItem {
  id: MainMenuId;
  label: string;
  tooltip: string;
}

/**
 * The main menu bar (Home icon, File, Edit, View, Race Setup, Drivers & Cars,
 * Settings, Help) and the RaceCoordinator 2 logo.
 */
@Component({
  standalone: true,
  selector: "app-main-menu",
  templateUrl: "./main-menu.component.html",
  styleUrls: ["./main-menu.component.css"],
  imports: [
    TranslatePipe,
    LanguageSelectorComponent,
    LogLevelSelectorComponent,
    UpdateSelectorComponent,
  ],
})
export class MainMenuComponent implements AfterViewInit, OnDestroy {
  private readonly menu = inject(MainMenuService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly elementRef = inject(ElementRef);
  private readonly ngZone = inject(NgZone);
  private readonly helpLinkService = inject(HelpLinkService);
  private readonly bugReportService = inject(BugReportService, {
    optional: true,
  });
  private readonly router = inject(Router);
  private readonly shortcuts = inject(KeyboardShortcutsService);
  private readonly authService = inject(AuthService, { optional: true });
  private readonly serverFileSystem = inject(ServerFileSystemService, {
    optional: true,
  });
  private readonly translationService = inject(TranslationService, {
    optional: true,
  });
  private readonly logger = inject(LoggerService, { optional: true });

  readonly currentRole = toSignal(
    this.authService?.currentRole$ || of(Role.ADMIN),
    { initialValue: this.authService?.currentRole ?? Role.ADMIN },
  );

  readonly canOpenFolders = signal(false);
  readonly openFoldersUnavailableReason = signal<
    "NOT_LOCALHOST" | "HEADLESS" | "UNAVAILABLE"
  >("UNAVAILABLE");
  private folderCapabilityLoaded = false;

  private static readonly DIRECTOR_ACTIONS = new Set<MainMenuAction>([
    "resume-saved-race",
    "quit",
    "drivers",
    "teams",
    "cars",
    "track",
    "race-formats",
    "custom-rotations",
    "events",
    "seasons",
    "assets",
    "databases",
    "export-settings",
    "import-settings",
  ]);

  isActionDisabled(action: MainMenuAction): boolean {
    if (action === "open-database-folder" || action === "open-install-folder") {
      return !this.canOpenFolders();
    }
    return (
      this.currentRole() === Role.VIEWER &&
      MainMenuComponent.DIRECTOR_ACTIONS.has(action)
    );
  }

  getActionTooltip(action: MainMenuAction): string {
    if (action === "open-database-folder" || action === "open-install-folder") {
      if (this.canOpenFolders()) {
        return "";
      }
      const reason = this.openFoldersUnavailableReason();
      const key =
        reason === "NOT_LOCALHOST" ||
        (reason !== "HEADLESS" && this.currentRole() !== Role.ADMIN)
          ? "RDS_MENU_OPEN_FOLDER_REMOTE_TOOLTIP"
          : reason === "HEADLESS"
            ? "RDS_MENU_OPEN_FOLDER_HEADLESS_TOOLTIP"
            : "RDS_MENU_OPEN_FOLDER_UNAVAILABLE_TOOLTIP";
      return this.translationService?.translate(key) ?? key;
    }
    return this.isActionDisabled(action)
      ? (this.translationService?.translate(
          "RD_MENU_DIRECTOR_REQUIRED_TOOLTIP",
        ) ?? "RD_MENU_DIRECTOR_REQUIRED_TOOLTIP")
      : "";
  }

  /** The URL of the page this menu sits on. */
  private readonly url = signal(this.router.url);
  /** The top menu and entry of the current page ("you are here"). */
  readonly place = computed(() => mainMenuPlace(this.url()));

  readonly menuItems: MainMenuItem[] = [
    { id: "file", label: "MENU_FILE", tooltip: "MENU_TOOLTIP_FILE" },
    { id: "edit", label: "MENU_EDIT", tooltip: "MENU_TOOLTIP_EDIT" },
    { id: "view", label: "MENU_VIEW", tooltip: "MENU_TOOLTIP_VIEW" },
    {
      id: "setup",
      label: "MENU_RACE_SETUP",
      tooltip: "MENU_TOOLTIP_RACE_SETUP",
    },
    {
      id: "racers",
      label: "MENU_DRIVERS_CARS",
      tooltip: "MENU_TOOLTIP_DRIVERS_CARS",
    },
    {
      id: "settings",
      label: "MENU_SETTINGS",
      tooltip: "MENU_TOOLTIP_SETTINGS",
    },
    { id: "help", label: "MENU_HELP", tooltip: "MENU_TOOLTIP_HELP" },
  ];

  private readonly isMac =
    typeof navigator !== "undefined" &&
    /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || "");

  readonly quitShortcut = this.isMac ? "Cmd+Q" : "Ctrl+Q";
  readonly undoShortcut = this.isMac ? "Cmd+Z" : "Ctrl+Z";
  readonly redoShortcut = this.isMac ? "Cmd+Shift+Z" : "Ctrl+Shift+Z";

  /**
   * Narrow windows: the logo hides first, so the menu never runs into the
   * page's buttons. A long title shrinks its font size after that so it fits
   * without truncating.
   */
  readonly compact = signal(false);
  private resizeObserver: ResizeObserver | null = null;
  private titleObserver: MutationObserver | null = null;
  private rafId: number | null = null;
  private destroyed = false;

  openMenu: MainMenuId | null = null;
  private hoverOpenedMenu: MainMenuId | null = null;

  constructor() {
    if (typeof document !== "undefined") {
      const onClick = (e: MouseEvent): void => this.onDocumentClick(e);
      document.addEventListener("click", onClick, true);
      inject(DestroyRef).onDestroy(() =>
        document.removeEventListener("click", onClick, true),
      );
    }
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((e) => this.url.set((e as NavigationEnd).urlAfterRedirects));
  }

  ngAfterViewInit(): void {
    const host = this.elementRef.nativeElement as HTMLElement;
    const row = host.parentElement;
    if (!row) return;
    this.fit();
    const title = this.titleElement();
    this.ngZone.runOutsideAngular(() => {
      if (typeof ResizeObserver !== "undefined") {
        this.resizeObserver = new ResizeObserver(() => this.scheduleFit());
        this.resizeObserver.observe(row);
        const nav = host.querySelector(".setup-menu-bar");
        if (nav) {
          this.resizeObserver.observe(nav);
        }
        host
          .querySelectorAll(".setup-menu-item")
          .forEach((el) => this.resizeObserver!.observe(el));
        if (title) {
          this.resizeObserver.observe(title);
        }
      }
      if (title && typeof MutationObserver !== "undefined") {
        this.titleObserver = new MutationObserver(() => this.scheduleFit());
        this.titleObserver.observe(title, {
          characterData: true,
          childList: true,
          subtree: true,
        });
      }
      if (typeof document !== "undefined" && document.fonts?.ready) {
        void document.fonts.ready.then(() => {
          if (!this.destroyed) {
            this.scheduleFit();
          }
        });
      }
    });
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    if (this.rafId !== null && typeof cancelAnimationFrame !== "undefined") {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.titleObserver?.disconnect();
    this.titleObserver = null;
  }

  private scheduleFit(): void {
    if (this.destroyed) return;
    if (typeof requestAnimationFrame === "undefined") {
      this.fit();
      return;
    }
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    this.rafId = requestAnimationFrame(() => {
      this.rafId = null;
      if (!this.destroyed) {
        this.fit();
      }
    });
  }

  /** The page title next to this menu (it gives way after the logo). */
  private titleElement(): HTMLElement | null {
    const row = (this.elementRef.nativeElement as HTMLElement).parentElement;
    return (row?.querySelector(".title-main") ??
      row?.querySelector(".page-title")) as HTMLElement | null;
  }

  /** Hides the logo when the row is too narrow, and shrinks the title font size if needed. */
  fit(): void {
    const host = this.elementRef.nativeElement as HTMLElement;
    const title = this.titleElement();
    const nav = host.querySelector(".setup-menu-bar") as HTMLElement | null;
    if (!nav) return;

    if (title) {
      title.style.removeProperty("font-size");
    }
    const isTitleCut = (): boolean =>
      Boolean(
        title &&
        title.clientWidth > 0 &&
        title.scrollWidth > title.clientWidth + 1,
      );

    if (this.compact()) {
      if (isTitleCut()) {
        if (title) this.fitTitleFontSize(title);
        return;
      }
      // Re-test with the branding visible using live font and translation metrics
      // so a transient compact state during initial load always recovers cleanly.
      this.compact.set(false);
      this.cdr.detectChanges();
    }

    const navOverflow =
      nav.clientWidth > 0 && nav.scrollWidth > nav.clientWidth + 1;
    if (isTitleCut() || navOverflow) {
      this.compact.set(true);
      // Apply .compact immediately so .rc2-branding is hidden before measuring
      // whether the title still overflows.
      this.cdr.detectChanges();
      if (title) this.fitTitleFontSize(title);
    }
  }

  private fitTitleFontSize(title: HTMLElement): void {
    if (title.clientWidth <= 0 || title.scrollWidth <= title.clientWidth + 1) {
      return;
    }
    const basePx = parseFloat(getComputedStyle(title).fontSize);
    if (!Number.isFinite(basePx) || basePx <= 0) return;

    const minPx = 16;
    let nextPx = Math.max(
      minPx,
      Math.floor((basePx * title.clientWidth) / title.scrollWidth),
    );
    title.style.fontSize = `${nextPx}px`;
    while (title.scrollWidth > title.clientWidth + 1 && nextPx > minPx) {
      nextPx -= 1;
      title.style.fontSize = `${nextPx}px`;
    }
  }

  /** True for the top menu that holds the current page. */
  isCurrentMenu(id: MainMenuId | "home"): boolean {
    return this.place()?.menu === id;
  }

  canUndo(): boolean {
    return Boolean(this.menu.canUndo?.());
  }

  canRedo(): boolean {
    return Boolean(this.menu.canRedo?.());
  }

  runUndo(): void {
    if (!this.canUndo()) return;
    this.closeAll();
    this.cdr.detectChanges();
    this.menu.undo?.();
  }

  runRedo(): void {
    if (!this.canRedo()) return;
    this.closeAll();
    this.cdr.detectChanges();
    this.menu.redo?.();
  }

  /** True for the menu entry of the current page. */
  isCurrent(action: MainMenuAction): boolean {
    return this.place()?.action === action;
  }

  isOpen(id: MainMenuId): boolean {
    return this.openMenu === id;
  }

  async refreshFolderCapability(): Promise<void> {
    if (!this.serverFileSystem) {
      this.canOpenFolders.set(false);
      this.openFoldersUnavailableReason.set("UNAVAILABLE");
      return;
    }
    const dirs = await this.serverFileSystem.getDirectories();
    if (this.destroyed) return;
    if (dirs.failed) {
      this.folderCapabilityLoaded = false;
      this.canOpenFolders.set(false);
      this.openFoldersUnavailableReason.set(
        this.currentRole() !== Role.ADMIN ? "NOT_LOCALHOST" : "UNAVAILABLE",
      );
    } else {
      this.folderCapabilityLoaded = true;
      const canOpen = Boolean(dirs.canOpenFolders ?? dirs.isLocalhost);
      this.canOpenFolders.set(canOpen);
      if (canOpen) {
        this.openFoldersUnavailableReason.set("UNAVAILABLE");
      } else if (
        dirs.openFoldersUnavailableReason === "HEADLESS" ||
        dirs.openFoldersUnavailableReason === "NOT_LOCALHOST"
      ) {
        this.openFoldersUnavailableReason.set(
          dirs.openFoldersUnavailableReason,
        );
      } else {
        this.openFoldersUnavailableReason.set(
          dirs.isLocalhost ? "HEADLESS" : "NOT_LOCALHOST",
        );
      }
    }
    this.cdr.detectChanges();
  }

  toggleMenu(id: MainMenuId, event: Event): void {
    event.stopPropagation();
    // Hovering onto another top menu already opened it; clicking right after
    // landing should keep it open rather than immediately toggling it shut.
    if (this.hoverOpenedMenu === id && this.openMenu === id) {
      this.hoverOpenedMenu = null;
      return;
    }
    const wasOpen = this.openMenu === id;
    this.closeAll();
    if (!wasOpen) {
      this.openMenu = id;
      if (id === "settings" && !this.folderCapabilityLoaded) {
        void this.refreshFolderCapability();
      }
    }
    this.cdr.detectChanges();
  }

  /** Moving over another top menu while one is open switches to it. */
  onMenuItemHover(id: MainMenuId): void {
    if (this.openMenu === null || this.openMenu === id) return;
    this.closeAll();
    this.openMenu = id;
    this.hoverOpenedMenu = id;
    if (id === "settings" && !this.folderCapabilityLoaded) {
      void this.refreshFolderCapability();
    }
    this.cdr.detectChanges();
  }

  closeAll(): void {
    this.openMenu = null;
    this.hoverOpenedMenu = null;
  }

  run(action: MainMenuAction): void {
    if (this.isActionDisabled(action)) {
      return;
    }
    this.closeAll();
    this.cdr.detectChanges();
    if (action === "help-center") {
      this.helpLinkService.openHelp("");
      return;
    }
    if (action === "report-bug") {
      this.bugReportService?.open();
      return;
    }
    if (action === "keyboard-shortcuts") {
      this.shortcuts.open();
      return;
    }
    if (action === "open-database-folder" || action === "open-install-folder") {
      const target = action === "open-database-folder" ? "database" : "install";
      void this.openServerFolder(target);
      return;
    }
    this.menu.run(action);
  }

  private async openServerFolder(
    target: "database" | "install",
  ): Promise<void> {
    if (!this.serverFileSystem) return;
    const result = await this.serverFileSystem.openFolder(target);
    if (!result.success) {
      this.logger?.warn?.(
        `Failed to open ${target} folder: ${result.error || "unknown error"}`,
      );
    }
  }

  onBrandingClick(): void {
    this.run("help-center");
  }

  onBrandingKeyDown(event: KeyboardEvent): void {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      this.onBrandingClick();
    }
  }

  onLanguageSelected(): void {
    this.closeAll();
  }

  onLogLevelSelected(): void {
    this.closeAll();
    this.cdr.detectChanges();
  }

  onCheckForUpdates(): void {
    this.run("check-updates");
  }

  /**
   * The menu without a mouse: Tab to a menu, Enter / Space / ↓ opens it,
   * ↑ ↓ move, ← → go to the next menu, Esc closes and Tab leaves it.
   * Handled keys stop here, so the page doesn't also act on them.
   */
  @HostListener("keydown", ["$event"])
  onMenuKeyDown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    const topEl = target.closest(".setup-menu-item") as HTMLElement | null;
    const inDropdown = !!target.closest(".setup-menu-dropdown");
    if (!topEl && !inDropdown) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const tops = this.topItems();
    const current = topEl
      ? tops.indexOf(topEl)
      : this.menuItems.findIndex((m) => m.id === this.openMenu);
    const id = this.menuItems[current]?.id;
    if (!id) return;
    let handled = true;

    switch (event.key) {
      case "Enter":
      case " ":
        if (topEl) this.openWithKeyboard(id, "first");
        else target.click();
        break;
      case "ArrowDown":
        if (topEl) this.openWithKeyboard(id, "first");
        else this.moveInDropdown(target, 1);
        break;
      case "ArrowUp":
        if (topEl) this.openWithKeyboard(id, "last");
        else this.moveInDropdown(target, -1);
        break;
      case "ArrowRight":
      case "ArrowLeft": {
        const step = event.key === "ArrowRight" ? 1 : -1;
        const next = (current + step + tops.length) % tops.length;
        const wasOpen = this.openMenu !== null;
        this.closeAll();
        this.cdr.detectChanges();
        tops[next]?.focus();
        if (wasOpen) this.openWithKeyboard(this.menuItems[next].id, "first");
        break;
      }
      case "Escape":
        this.closeAll();
        this.cdr.detectChanges();
        tops[current]?.focus();
        break;
      case "Tab":
        this.closeAll();
        this.cdr.detectChanges();
        handled = false;
        break;
      default:
        handled = false;
    }
    if (handled) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  private topItems(): HTMLElement[] {
    const host = this.elementRef.nativeElement as HTMLElement;
    return Array.from(host.querySelectorAll<HTMLElement>(".setup-menu-item"));
  }

  /** The entries of the open dropdown that can be chosen, top to bottom. */
  private dropdownItems(): HTMLElement[] {
    const host = this.elementRef.nativeElement as HTMLElement;
    return Array.from(
      host.querySelectorAll<HTMLElement>(
        ".setup-menu-dropdown .setup-menu-dropdown-item",
      ),
    ).filter((el) => !el.classList.contains("disabled") && el.offsetParent);
  }

  private focusItem(el: HTMLElement | undefined): void {
    if (!el) return;
    el.tabIndex = -1;
    el.focus();
  }

  private openWithKeyboard(id: MainMenuId, at: "first" | "last"): void {
    if (this.openMenu !== id) {
      this.closeAll();
      this.openMenu = id;
      this.cdr.detectChanges();
    }
    const items = this.dropdownItems();
    this.focusItem(at === "first" ? items[0] : items[items.length - 1]);
  }

  private moveInDropdown(from: HTMLElement, step: number): void {
    const items = this.dropdownItems();
    if (!items.length) return;
    const own = from.closest(".setup-menu-dropdown-item") as HTMLElement;
    const at = items.indexOf(own);
    const next = at < 0 ? (step > 0 ? 0 : items.length - 1) : at + step;
    this.focusItem(items[(next + items.length) % items.length]);
  }

  /**
   * Any click outside the menu closes it. Listened for in the capture phase,
   * so it still works when the clicked control stops the click from bubbling
   * (e.g. the race picker on Race Day Setup).
   */
  onDocumentClick(event: MouseEvent): void {
    if (this.openMenu === null) return;
    if (this.elementRef.nativeElement.contains(event.target as Node)) return;
    this.closeAll();
    this.cdr.detectChanges();
  }

  @HostListener("document:keydown.escape")
  onEscape(): void {
    if (this.openMenu === null) return;
    this.closeAll();
    this.cdr.detectChanges();
  }
}
