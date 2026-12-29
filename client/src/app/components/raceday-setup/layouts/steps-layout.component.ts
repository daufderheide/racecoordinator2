import { NgTemplateOutlet } from "@angular/common";
import {
  AfterViewChecked,
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  inject,
  input,
  NgZone,
  OnDestroy,
  signal,
  viewChild,
} from "@angular/core";
import { FormsModule } from "@angular/forms";
import { getContrastColor } from "@app/components/raceday-setup/raceday-setup-formatting.helper";
import { Participant } from "@app/components/raceday-setup/raceday-setup-participant.helper";
import { DriverLabelsOverflowDirective } from "@app/directives/driver-labels-overflow.directive";
import { TranslatePipe } from "@app/pipes/translate.pipe";
import { TranslationService } from "@app/services/translation.service";

import {
  avatarOf,
  idOf,
  labelsOf,
  laneColor,
  onAvatarError,
  poolOf,
  RacedayLayoutHost,
} from "./raceday-layout";
import { RdlDrag } from "./rdl-drag";
import {
  focusLane,
  focusPoolTileNow,
  focusSearchNow,
  RdlKeys,
} from "./rdl-keys";
import {
  RdlLabelFilterComponent,
  RdlLineupToolsComponent,
  RdlRaceBoxComponent,
  RdlStandingsComponent,
  RdlStartComponent,
} from "./rdl-parts.component";

/**
 * Race Day layout: three columns left to right —
 * 1 who's available, 2 who's racing, 3 which race (its info, and Start/Demo).
 */
@Component({
  standalone: true,
  selector: "app-raceday-steps-layout",
  templateUrl: "./steps-layout.component.html",
  styleUrls: ["./raceday-layouts.css", "./steps-layout.component.css"],
  imports: [
    FormsModule,
    TranslatePipe,
    NgTemplateOutlet,
    DriverLabelsOverflowDirective,
    RdlRaceBoxComponent,
    RdlStandingsComponent,
    RdlStartComponent,
    RdlLineupToolsComponent,
    RdlLabelFilterComponent,
  ],
})
export class StepsLayoutComponent
  implements AfterViewInit, AfterViewChecked, OnDestroy
{
  host = input.required<RacedayLayoutHost>();
  /** Drag drivers onto lanes, swap lanes, drag back to take out. */
  readonly drag = new RdlDrag(
    () => this.host(),
    () => this.racingBox()?.nativeElement ?? null,
    () => this.cdr.markForCheck(),
  );
  /** A practice can start without drivers (#471). */
  readonly canStartEmpty = () =>
    !this.host().isEventMode && !!this.host().selectedRace?.practice;
  readonly avatarOf = avatarOf;
  readonly labelsOf = labelsOf;
  readonly getContrastColor = getContrastColor;
  readonly onAvatarError = onAvatarError;
  private readonly t = inject(TranslationService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly ngZone = inject(NgZone);
  private readonly racingList =
    viewChild<ElementRef<HTMLElement>>("racingList");
  /** The window the racing list scrolls in. */
  private readonly racingBox = viewChild<ElementRef<HTMLElement>>("racingBox");
  /** The available drivers grid container. */
  private readonly driverPool =
    viewChild<ElementRef<HTMLElement>>("driverPool");
  private readonly searchInput =
    viewChild<ElementRef<HTMLInputElement>>("searchInput");
  private readonly availablePanel =
    viewChild<ElementRef<HTMLElement>>("availablePanel");
  /** Number of equal columns that fit across the available drivers pool. */
  private readonly poolColumnCount = signal(1);
  /** Max rendered width across `.rdl-first` badges so car icons align across rows. */
  readonly firstHeatWidth = signal(0);
  /** Max rendered width across `.rdl-first-lane` squares (e.g. 1- vs 2-digit lanes). */
  readonly firstLaneWidth = signal(0);
  private resizeObserver?: ResizeObserver;
  private lastLayoutKey = "";
  private lastPoolWidth = 0;
  private fitCheckScheduled = false;

  private localSearch = "";

  /** Driver search query, synced with host so it persists across navigation. */
  get search(): string {
    return this.host().availableSearchQuery ?? this.localSearch;
  }

  set search(value: string) {
    this.localSearch = value;
    const h = this.host();
    if (h.onAvailableSearchQueryChange) {
      h.onAvailableSearchQueryChange(value);
    } else if ("availableSearchQuery" in h) {
      h.availableSearchQuery = value;
    }
  }
  /** Whether the "Find a driver" box has the keyboard. */
  searchFocused = false;
  /** Whether keyboard navigation is active directly inside the available pool. */
  poolKeyboardActive = false;
  private restoreSearchOnPoolClick = false;
  private destroyed = false;
  readonly idOf = idOf;
  /** Up/Down/Enter in the search box, Delete on a lane: like Classic. */
  readonly keys = new RdlKeys(
    () => this.host(),
    () => this.available(),
    () => (this.search = ""),
  );

  ngAfterViewInit(): void {
    const pool = this.driverPool()?.nativeElement;
    if (pool && typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => {
        this.ngZone.run(() => this.measurePoolColumns());
      });
      this.resizeObserver.observe(pool);
    }
    this.scheduleFitCheck();
  }

  ngAfterViewChecked(): void {
    this.drag.flushPendingScroll(this.racingBox()?.nativeElement ?? null);
    const key = this.buildLayoutKey();
    const pool = this.driverPool()?.nativeElement;
    const poolW = pool?.clientWidth ?? 0;

    if (key !== this.lastLayoutKey || poolW !== this.lastPoolWidth) {
      this.lastLayoutKey = key;
      this.lastPoolWidth = poolW;
      this.scheduleFitCheck();
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.drag.end();
    this.resizeObserver?.disconnect();
    this.resizeObserver = undefined;
  }

  /** Number of columns currently displayed in the available drivers pool. */
  poolColumns(): number {
    return this.poolColumnCount();
  }

  /** Explicit column tracks for the available pool when populated. */
  poolGridColumns(): string | null {
    return this.available().length > 0
      ? `repeat(${this.poolColumns()}, minmax(0, 1fr))`
      : null;
  }

  /** Row tracks sized so the first column gets the first half of available drivers. */
  poolGridRows(): string | null {
    const n = this.available().length;
    if (n === 0) return null;
    const rows = Math.max(1, Math.ceil(n / this.poolColumns()));
    return `repeat(${rows}, max-content)`;
  }

  /** Sizes the available driver pool columns and aligns racing lane heat badges. */
  fitColumns(): void {
    this.measurePoolColumns();
    this.measureFirstHeatWidth();
  }

  /** Aligns `.rdl-car` icons across rows by sizing all `.rdl-first` badges to the widest one. */
  private measureFirstHeatWidth(): void {
    const listEl = this.racingList()?.nativeElement;
    if (!listEl) return;
    const badges = Array.from(
      listEl.querySelectorAll<HTMLElement>(".rdl-first"),
    );
    if (badges.length === 0) {
      if (this.firstHeatWidth() !== 0 || this.firstLaneWidth() !== 0) {
        this.firstHeatWidth.set(0);
        this.firstLaneWidth.set(0);
        listEl.style.removeProperty("--rdl-first-width");
        listEl.style.removeProperty("--rdl-first-lane-width");
        this.cdr.markForCheck();
      }
      return;
    }

    listEl.style.setProperty("--rdl-first-width", "auto");
    listEl.style.setProperty("--rdl-first-lane-width", "18px");

    let maxLane = 18;
    for (const badge of badges) {
      const laneEl = badge.querySelector<HTMLElement>(".rdl-first-lane");
      if (laneEl) {
        const lw = Math.ceil(laneEl.getBoundingClientRect().width);
        if (lw > maxLane) maxLane = lw;
      }
    }

    listEl.style.setProperty("--rdl-first-lane-width", `${maxLane}px`);
    let maxFirst = 0;
    for (const badge of badges) {
      const w = Math.ceil(badge.getBoundingClientRect().width);
      if (w > maxFirst) maxFirst = w;
    }
    maxFirst = Math.max(
      maxFirst,
      this.measureTwoDigitHeatWidth(listEl, badges[0]),
    );

    if (maxFirst > 0) {
      listEl.style.setProperty("--rdl-first-width", `${maxFirst}px`);
      if (
        maxFirst !== this.firstHeatWidth() ||
        maxLane !== this.firstLaneWidth()
      ) {
        this.firstHeatWidth.set(maxFirst);
        this.firstLaneWidth.set(maxLane);
        this.cdr.markForCheck();
      }
    } else {
      listEl.style.removeProperty("--rdl-first-width");
      listEl.style.removeProperty("--rdl-first-lane-width");
    }
  }

  /**
   * Reserves at least two-digit heat width so crossing from 9 to 10+ heats never shifts rows.
   * Clones the badge into an offscreen node rather than mutating Angular's live text node.
   */
  private measureTwoDigitHeatWidth(
    listEl: HTMLElement,
    sampleBadge: HTMLElement,
  ): number {
    const clone = sampleBadge.cloneNode(true) as HTMLElement;
    const heatEl = clone.querySelector<HTMLElement>(".rdl-first-heat");
    if (!heatEl) return 0;
    heatEl.textContent = this.t.translate("RDL_FIRST_HEAT", { heat: 88 });
    clone.style.position = "absolute";
    clone.style.left = "0";
    clone.style.top = "0";
    clone.style.visibility = "hidden";
    clone.style.pointerEvents = "none";
    clone.style.minWidth = "auto";
    listEl.appendChild(clone);
    try {
      return Math.ceil(clone.getBoundingClientRect().width);
    } finally {
      clone.remove();
    }
  }

  /** Computes how many 190px-min columns fit across the available drivers pool. */
  private measurePoolColumns(): void {
    const pool = this.driverPool()?.nativeElement;
    if (!pool || pool.clientWidth <= 0) return;
    const style = getComputedStyle(pool);
    const contentWidth =
      pool.clientWidth -
      (parseFloat(style.paddingLeft) || 0) -
      (parseFloat(style.paddingRight) || 0);
    if (contentWidth <= 0) return;
    const colGap = parseFloat(style.columnGap) || 8;
    const minTileWidth = 190;
    const cols = Math.max(
      1,
      Math.floor((contentWidth + colGap) / (minTileWidth + colGap)),
    );
    if (cols === this.poolColumnCount()) return;
    this.poolColumnCount.set(cols);
    this.cdr.markForCheck();
  }

  private scheduleFitCheck(): void {
    if (this.fitCheckScheduled) return;
    this.fitCheckScheduled = true;
    const run = () => {
      this.fitCheckScheduled = false;
      this.fitColumns();
    };
    if (typeof queueMicrotask !== "undefined") {
      queueMicrotask(run);
    } else {
      setTimeout(run, 0);
    }
  }

  private buildLayoutKey(): string {
    const h = this.host();
    const showCar = h.showCarPick();
    return h.selectedParticipants
      .map((p, i) => {
        const first = h.firstHeats?.[i + 1];
        const heat = first ? `${first.heat}:${first.lane}` : "";
        const car = showCar ? h.carSummary(p) : "";
        return `${idOf(p)}|${this.racingLabel(p)}|${car}|${heat}`;
      })
      .join(";");
  }

  /** A lane's colour on the selected race's track. */
  color(i: number): string {
    return laneColor(this.host(), i);
  }

  /** Display label in the racing and pool lists: nickname when available, otherwise name. */
  racingLabel(p: Participant): string {
    return (
      this.host().getLocalizedNickname(p) || this.host().getLocalizedName(p)
    );
  }

  /** Secondary name shown underneath nickname in the available pool when distinct. */
  secondaryLabel(p: Participant): string {
    const nick = this.host().getLocalizedNickname(p);
    const name = this.host().getLocalizedName(p);
    return nick && nick !== name ? name : "";
  }

  /** Tooltip showing full name and nickname when both exist and differ. */
  participantTitle(p: Participant): string {
    const nick = this.host().getLocalizedNickname(p);
    const name = this.host().getLocalizedName(p);
    return nick && nick !== name ? `${name} (${nick})` : this.racingLabel(p);
  }

  available(): Participant[] {
    return poolOf(this.host(), this.search, this.t);
  }

  onPoolTileMouseDown(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    if (target?.closest?.(".rdl-edit-p")) {
      this.restoreSearchOnPoolClick = false;
      return;
    }
    this.restoreSearchOnPoolClick = this.searchFocused;
    this.poolKeyboardActive = false;
  }

  onPoolTileFocus(event: FocusEvent): void {
    const el = event.currentTarget as HTMLElement | null;
    if (el?.matches?.(":focus-visible")) {
      this.poolKeyboardActive = true;
    }
  }

  onPoolFocusOut(event: FocusEvent): void {
    const pool = this.driverPool()?.nativeElement;
    const related = event.relatedTarget as Node | null;
    if (!pool || !related || !pool.contains(related)) {
      this.poolKeyboardActive = false;
    }
  }

  onPoolTileKeyDown(event: KeyboardEvent, index: number, p: Participant): void {
    if (
      event.key === "ArrowDown" ||
      event.key === "ArrowUp" ||
      event.key === "ArrowLeft" ||
      event.key === "ArrowRight"
    ) {
      this.poolKeyboardActive = true;
    }
    this.keys.onPoolKey(event, index, p);
  }

  onPoolDragEnd(): void {
    this.drag.end();
    this.restoreSearchOnPoolClick = false;
  }

  add(p: Participant, index?: number): void {
    const restoreSearch = this.restoreSearchOnPoolClick || this.searchFocused;
    this.restoreSearchOnPoolClick = false;
    const beforeCount = this.available().length;
    const idx = index ?? this.available().indexOf(p);
    this.host().toggleParticipantSelection(p, false);
    const remaining = this.available().length;
    if (idx >= 0 && remaining < beforeCount) {
      this.keys.active = Math.min(idx, Math.max(0, remaining - 1));
    }
    const panel: ParentNode = this.availablePanel()?.nativeElement ?? document;
    if (restoreSearch) {
      setTimeout(() => {
        if (this.destroyed) return;
        const input = this.searchInput()?.nativeElement;
        if (input) {
          input.focus();
        } else {
          focusSearchNow(panel);
        }
        this.cdr.markForCheck();
      });
    } else if (remaining > 0) {
      const nextIdx = this.keys.clampedActive();
      setTimeout(() => {
        if (this.destroyed) return;
        focusPoolTileNow(nextIdx, panel, false);
        this.cdr.markForCheck();
      });
    }
  }

  remove(p: Participant, index?: number): void {
    const beforeCount = this.host().selectedParticipants.length;
    const idx = index ?? this.host().selectedParticipants.indexOf(p);
    this.host().toggleParticipantSelection(p, true);
    const remaining = this.host().selectedParticipants.length;
    if (idx >= 0 && remaining < beforeCount && remaining > 0) {
      focusLane(Math.min(idx, remaining - 1), {
        focusVisible: false,
      } as FocusOptions);
    }
  }

  /** Opens the Driver (or Team) Editor on this one; it comes back here. */
  edit(p: Participant, event?: Event): void {
    event?.stopPropagation();
    this.restoreSearchOnPoolClick = false;
    this.host().editParticipant?.(p);
  }

  /** What deserves a look before starting; never stops you. */
  notes(): string[] {
    const h = this.host();
    if (h.isRaceRunning) return [];
    const notes: string[] = [];
    const limit = h.isEventMode ? h.getEventDriverLimitWarning?.() : null;
    if (limit) notes.push(limit);
    return notes;
  }
}
