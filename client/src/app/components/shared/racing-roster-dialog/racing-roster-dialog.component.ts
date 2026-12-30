import {
  AfterViewInit,
  Component,
  computed,
  effect,
  ElementRef,
  HostListener,
  inject,
  input,
  OnDestroy,
  output,
  signal,
  untracked,
} from "@angular/core";
import { Driver } from "@app/models/driver";
import { DriverLabel } from "@app/models/driver-label";
import { Team } from "@app/models/team";
import { TranslatePipe } from "@app/pipes/translate.pipe";
import { TranslationService } from "@app/services/translation.service";
import { naturalSortCompare } from "@app/utils/sorting.utils";

export interface RosterItem {
  seed: number;
  name: string;
  nickname: string;
  primaryName: string;
  secondaryName: string;
  teamName?: string;
  avatarUrl?: string;
  isTeam?: boolean;
  labels?: DriverLabel[];
}

export type RosterSortOption = "seed" | "nickname" | "driverName" | "name";

@Component({
  standalone: true,
  selector: "app-racing-roster-dialog",
  templateUrl: "./racing-roster-dialog.component.html",
  styleUrl: "./racing-roster-dialog.component.css",
  imports: [TranslatePipe],
})
export class RacingRosterDialogComponent implements AfterViewInit, OnDestroy {
  private translationService = inject(TranslationService);
  private elementRef = inject(ElementRef);

  visible = input<boolean>(false);
  participants = input<any[]>([]);
  teams = input<Team[]>([]);
  allDrivers = input<Driver[]>([]);
  driverLabels = input<DriverLabel[]>([]);

  close = output<void>();

  sortBy = signal<RosterSortOption>("nickname");

  private resizeObserver?: ResizeObserver;
  private canvasContext?: CanvasRenderingContext2D | null;

  constructor() {
    let prevVisible = false;
    effect(
      () => {
        const isVis = this.visible();
        if (isVis && !prevVisible) {
          untracked(() => this.sortBy.set("nickname"));
        }
        prevVisible = isVis;

        const items = this.rosterItems();
        if (isVis && items.length > 0) {
          requestAnimationFrame(() => {
            this.scaleText();
          });
        }
      },
      { allowSignalWrites: true },
    );
  }

  ngAfterViewInit(): void {
    const hostEl = this.elementRef.nativeElement as HTMLElement;
    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => {
        this.scaleText();
      });
      this.resizeObserver.observe(hostEl);
    }
  }

  ngOnDestroy(): void {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
  }

  @HostListener("window:resize")
  onWindowResize(): void {
    this.scaleText();
  }

  setSort(option: RosterSortOption): void {
    this.sortBy.set(option);
  }

  @HostListener("document:keydown.escape")
  onEscapePress(): void {
    if (this.visible()) {
      this.onClose();
    }
  }

  rosterItems = computed<RosterItem[]>(() => {
    this.visible();
    const rawList = this.participants() || [];
    const teamsList = this.teams() || [];
    const driversList = this.allDrivers() || [];
    const labelsList = this.driverLabels() || [];

    const { teamIds, teamNames } = this.collectRacingTeams(rawList);

    const items: RosterItem[] = rawList.map((p, index) =>
      this.mapParticipantToRosterItem(
        p,
        index,
        teamsList,
        driversList,
        labelsList,
        teamIds,
        teamNames,
      ),
    );

    if (this.sortBy() === "nickname" || this.sortBy() === "name") {
      return [...items].sort((a, b) => {
        const cmp = naturalSortCompare(
          a.primaryName || "",
          b.primaryName || "",
        );
        return cmp !== 0 ? cmp : a.seed - b.seed;
      });
    }

    if (this.sortBy() === "driverName") {
      return [...items].sort((a, b) => {
        const cmp = naturalSortCompare(a.name || "", b.name || "");
        return cmp !== 0 ? cmp : a.seed - b.seed;
      });
    }

    return items;
  });

  private collectRacingTeams(rawList: any[]): {
    teamIds: Set<string>;
    teamNames: Set<string>;
  } {
    const teamIds = new Set<string>();
    const teamNames = new Set<string>();
    for (const p of rawList) {
      if (p && ("driverIds" in p || p instanceof Team)) {
        if (p.entity_id) {
          teamIds.add(p.entity_id);
          teamIds.add(p.entity_id.replace(/^t_/, ""));
          teamIds.add(`t_${p.entity_id}`);
        }
        if (p.name) teamNames.add(p.name);
      } else if (p && p.team) {
        if (p.team.entity_id) {
          teamIds.add(p.team.entity_id);
          teamIds.add(p.team.entity_id.replace(/^t_/, ""));
          teamIds.add(`t_${p.team.entity_id}`);
        }
        if (p.team.name) teamNames.add(p.team.name);
      }
    }
    return { teamIds, teamNames };
  }

  private mapParticipantToRosterItem(
    p: any,
    index: number,
    teamsList: Team[],
    driversList: Driver[],
    labelsList: DriverLabel[],
    racingTeamIds: Set<string>,
    racingTeamNames: Set<string>,
  ): RosterItem {
    const isTeamParticipant = !!(p && ("driverIds" in p || p instanceof Team));
    const { name, nickname, teamName } = this.resolveParticipantNames(
      p,
      isTeamParticipant,
      teamsList,
      driversList,
      racingTeamIds,
      racingTeamNames,
    );
    const itemLabels = this.resolveParticipantLabels(
      p,
      isTeamParticipant,
      teamsList,
      driversList,
      labelsList,
    );

    const primaryName = isTeamParticipant ? name : nickname || name;
    const secondaryName = isTeamParticipant
      ? nickname
      : nickname && nickname !== name
        ? name
        : "";

    return {
      seed: index + 1,
      name,
      nickname,
      primaryName,
      secondaryName,
      teamName: teamName || undefined,
      avatarUrl: p?.avatarUrl,
      isTeam: isTeamParticipant,
      labels: itemLabels.length > 0 ? itemLabels : undefined,
    };
  }

  private resolveParticipantNames(
    p: any,
    isTeamParticipant: boolean,
    teamsList: Team[],
    driversList: Driver[],
    racingTeamIds: Set<string>,
    racingTeamNames: Set<string>,
  ): { name: string; nickname: string; teamName: string } {
    let name = "";
    let nickname = "";
    let teamName = "";

    if (p && "driver" in p && p.driver) {
      name = p.driver.name || "";
      nickname = p.driver.nickname || "";
      teamName = p.team?.name || "";
    } else if (isTeamParticipant) {
      name = p?.name || "";
      teamName = p?.name || "";
      const memberDrivers = driversList.filter(
        (d) =>
          p.driverIds &&
          (p.driverIds.includes(d.entity_id) ||
            p.driverIds.includes(d.entity_id.replace(/^d_/, "")) ||
            p.driverIds.map((id: string) => `d_${id}`).includes(d.entity_id)),
      );
      if (memberDrivers.length > 0) {
        nickname = memberDrivers
          .map((d) => d.nickname || d.name)
          .filter(Boolean)
          .join(", ");
      } else if (p && "nickname" in p && p.nickname) {
        nickname = p.nickname;
      } else if (p && "driverIds" in p && Array.isArray(p.driverIds)) {
        nickname = `${p.driverIds.length} ${this.translationService.translate("RDS_TEAM_DRIVERS")}`;
      }
    } else {
      name = p?.name || "";
      if (p && "nickname" in p && p.nickname) {
        nickname = p.nickname;
      }
      if (p?.team?.name) {
        teamName = p.team.name;
      } else if (
        (p as any)?.teamName &&
        racingTeamNames.has((p as any).teamName)
      ) {
        teamName = (p as any).teamName;
      } else if (teamsList.length > 0 && p?.entity_id) {
        const dId = p.entity_id;
        const matchedTeam = teamsList.find(
          (t) =>
            t.driverIds &&
            (t.driverIds.includes(dId) ||
              t.driverIds.includes(dId.replace(/^d_/, "")) ||
              t.driverIds.map((id) => `d_${id}`).includes(dId)),
        );
        if (
          matchedTeam &&
          (racingTeamIds.has(matchedTeam.entity_id) ||
            racingTeamNames.has(matchedTeam.name))
        ) {
          teamName = matchedTeam.name;
        }
      }
    }

    if (
      (name === "Empty" || name === "Unknown") &&
      (!p?.entity_id || p?.entity_id === "" || p?.entity_id === "empty")
    ) {
      name = this.translationService.translate("RD_EMPTY_LANE");
    }

    if (
      (nickname === "Empty" || nickname === "Unknown") &&
      (!p?.entity_id || p?.entity_id === "" || p?.entity_id === "empty")
    ) {
      nickname = this.translationService.translate("RD_EMPTY_LANE");
    }

    return { name, nickname, teamName };
  }

  private resolveParticipantLabels(
    p: any,
    isTeamParticipant: boolean,
    teamsList: Team[],
    driversList: Driver[],
    labelsList: DriverLabel[],
  ): DriverLabel[] {
    if (
      Array.isArray(p?.labels) &&
      p.labels.length > 0 &&
      typeof p.labels[0] === "object"
    ) {
      return p.labels as DriverLabel[];
    }

    let rawLabelIds: string[] = [];
    if (p) {
      if (Array.isArray(p.labelIds)) {
        rawLabelIds = p.labelIds;
      } else if (Array.isArray(p.label_ids)) {
        rawLabelIds = p.label_ids;
      } else if (Array.isArray(p.labels)) {
        rawLabelIds = p.labels;
      } else if (p.driver && Array.isArray(p.driver.labelIds)) {
        rawLabelIds = p.driver.labelIds;
      } else if (p.driver && Array.isArray(p.driver.label_ids)) {
        rawLabelIds = p.driver.label_ids;
      } else if (p.team && Array.isArray(p.team.labelIds)) {
        rawLabelIds = p.team.labelIds;
      } else if (p.team && Array.isArray(p.team.label_ids)) {
        rawLabelIds = p.team.label_ids;
      }
    }

    if (rawLabelIds.length === 0 && p?.entity_id) {
      const pid = p.entity_id;
      if (isTeamParticipant) {
        const matched = teamsList.find(
          (t) =>
            t.entity_id === pid ||
            t.entity_id === pid.replace(/^t_/, "") ||
            t.entity_id === `t_${pid}`,
        );
        if (matched?.labelIds) {
          rawLabelIds = matched.labelIds;
        }
      } else {
        const matched = driversList.find(
          (d) =>
            d.entity_id === pid ||
            d.entity_id === pid.replace(/^d_/, "") ||
            d.entity_id === `d_${pid}`,
        );
        if (matched?.labelIds) {
          rawLabelIds = matched.labelIds;
        }
      }
    }

    if (isTeamParticipant) {
      let driverIds: string[] = p?.driverIds || [];
      if (driverIds.length === 0 && p?.entity_id) {
        const pid = p.entity_id;
        const matched = teamsList.find(
          (t) =>
            t.entity_id === pid ||
            t.entity_id === pid.replace(/^t_/, "") ||
            t.entity_id === `t_${pid}`,
        );
        if (matched?.driverIds) {
          driverIds = matched.driverIds;
        }
      }
      for (const dId of driverIds) {
        const d = driversList.find(
          (driver) =>
            driver.entity_id === dId ||
            driver.entity_id === dId.replace(/^d_/, "") ||
            driver.entity_id === `d_${dId}`,
        );
        if (d && Array.isArray(d.labelIds)) {
          rawLabelIds.push(...d.labelIds);
        }
      }
    }

    if (rawLabelIds.length === 0 || labelsList.length === 0) {
      return [];
    }

    const labelIdSet = new Set<string>();
    for (const id of rawLabelIds) {
      if (id) {
        labelIdSet.add(id);
        labelIdSet.add(id.replace(/^l_/, ""));
        labelIdSet.add(`l_${id}`);
      }
    }
    return labelsList.filter(
      (l) =>
        labelIdSet.has(l.entity_id) ||
        labelIdSet.has(l.entity_id.replace(/^l_/, "")) ||
        labelIdSet.has(`l_${l.entity_id}`),
    );
  }

  gridColumns = computed<number>(() => {
    const n = this.rosterItems().length;
    if (n <= 2) return 1;
    if (n <= 6) return 2;
    if (n <= 12) return 3;
    if (n <= 24) return 4;
    if (n <= 40) return 5;
    if (n <= 60) return 6;
    if (n <= 84) return 7;
    return 8;
  });

  gridRows = computed<number>(() => {
    const n = this.rosterItems().length;
    const cols = this.gridColumns();
    return Math.max(1, Math.ceil(n / cols));
  });

  densityClass = computed<string>(() => {
    const n = this.rosterItems().length;
    if (n <= 8) return "density-spacious";
    if (n <= 20) return "density-regular";
    if (n <= 40) return "density-compact";
    if (n <= 70) return "density-dense";
    return "density-ultra";
  });

  onClose(): void {
    this.close.emit();
  }

  onBackdropClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains("roster-backdrop")) {
      this.onClose();
    }
  }

  getItemTooltip(item: RosterItem): string {
    const parts: string[] = [`(#${item.seed})`];
    if (item.primaryName) {
      parts.push(item.primaryName);
    }
    if (item.secondaryName) {
      parts.push(`(${item.secondaryName})`);
    }
    if (item.teamName && (!item.isTeam || item.teamName !== item.primaryName)) {
      parts.push(`[${item.teamName}]`);
    }
    if (item.labels && item.labels.length > 0) {
      parts.push(`{${item.labels.map((l) => l.name).join(", ")}}`);
    }
    return parts.join(" ");
  }

  scaleText(): void {
    if (!this.visible()) return;
    const hostEl = this.elementRef.nativeElement as HTMLElement;
    const cardEls = hostEl.querySelectorAll<HTMLElement>(".roster-card");
    if (cardEls.length === 0) return;

    if (!this.canvasContext) {
      const canvas = document.createElement("canvas");
      this.canvasContext = canvas.getContext("2d");
    }
    const ctx = this.canvasContext;
    if (!ctx) return;

    const items = this.rosterItems();
    const firstCard = cardEls[0];
    const fontFamily =
      typeof window !== "undefined"
        ? window.getComputedStyle(firstCard).fontFamily ||
          window.getComputedStyle(document.body).fontFamily ||
          "sans-serif"
        : "sans-serif";

    // Pass 1: apply card-level geometry (seed badge & spacing) before reading driver-info widths
    for (let i = 0; i < cardEls.length; i++) {
      const card = cardEls[i];
      if (card && items[i]) {
        this.applyCardGeometry(card);
      }
    }

    // Pass 2: measure available driver-info width and scale text to fit card height
    const cardPlans: Array<{
      card: HTMLElement;
      infoEl: HTMLElement;
      linesUsed: number;
      targetNamePx: number;
      targetMetaPx: number;
      availableHeight: number;
      gapPx: number;
      metaRatio: number;
    }> = [];

    for (let i = 0; i < cardEls.length; i++) {
      const card = cardEls[i];
      const item = items[i];
      if (card && item) {
        const plan = this.scaleCardText(card, item, ctx, fontFamily);
        if (plan) {
          cardPlans.push(plan);
        }
      }
    }

    // Pass 3: verify rendered DOM bounds so font-rendering differences never clip or overlap
    for (let pass = 0; pass < 3; pass++) {
      let adjustedAny = false;
      for (const plan of cardPlans) {
        if (this.adjustOverflowingCard(plan)) {
          adjustedAny = true;
        }
      }
      if (!adjustedAny) {
        break;
      }
    }
  }

  private applyCardGeometry(card: HTMLElement): void {
    const cardHeight = card.clientHeight;
    const cardWidth = card.clientWidth;
    if (cardHeight <= 0) return;

    let seedSize = Math.max(18, Math.min(160, Math.round(cardHeight * 0.58)));
    if (cardWidth > 0) {
      seedSize = Math.min(seedSize, Math.floor(cardWidth * 0.22));
    }
    const seedFontSize = Math.max(11, Math.round(seedSize * 0.56));
    const seedRadius = Math.max(4, Math.min(14, Math.round(seedSize * 0.12)));
    const paddingH = Math.max(4, Math.min(24, Math.round(cardHeight * 0.08)));
    const cardGap = Math.max(4, Math.min(24, Math.round(cardHeight * 0.08)));
    const cardRadius = Math.max(6, Math.min(14, Math.round(cardHeight * 0.06)));

    card.style.setProperty("--card-seed-size", `${seedSize}px`);
    card.style.setProperty("--card-seed-font-size", `${seedFontSize}px`);
    card.style.setProperty("--card-seed-radius", `${seedRadius}px`);
    card.style.setProperty("--card-padding-h", `${paddingH}px`);
    card.style.setProperty("--card-gap", `${cardGap}px`);
    card.style.setProperty("--card-radius", `${cardRadius}px`);
  }

  private scaleCardText(
    card: HTMLElement,
    item: RosterItem,
    ctx: CanvasRenderingContext2D,
    fontFamily: string,
  ): {
    card: HTMLElement;
    infoEl: HTMLElement;
    linesUsed: number;
    targetNamePx: number;
    targetMetaPx: number;
    availableHeight: number;
    gapPx: number;
    metaRatio: number;
  } | null {
    const infoEl = card.querySelector<HTMLElement>(".driver-info");
    if (!infoEl) return null;

    const cardHeight = card.clientHeight;
    const availableWidth = Math.max(20, infoEl.clientWidth - 4);
    if (availableWidth <= 0 || cardHeight <= 0) return null;

    const primaryText = item.primaryName || "";
    ctx.font = `600 100px ${fontFamily}`;
    const nameWidth100 = ctx.measureText(primaryText).width || 1;

    const line2Width100 = this.measureSecondaryWidth100(item, ctx, fontFamily);
    const hasMeta = line2Width100 > 0;
    const metaRatio = cardHeight > 120 ? 0.58 : 0.72;
    const gapPx = hasMeta
      ? Math.max(4, Math.min(16, Math.round(cardHeight * 0.045)))
      : 0;
    const verticalMargin = Math.max(8, Math.round(cardHeight * 0.12));
    const availableHeight = Math.max(16, cardHeight - verticalMargin);
    const maxNameCeiling = Math.min(
      160,
      Math.floor(cardHeight * (hasMeta ? 0.54 : 0.72)),
    );

    const widthBudget = availableWidth * 0.92;
    const maxFromHeight1 =
      (availableHeight - gapPx) / (1.18 + (hasMeta ? 1.22 * metaRatio : 0));
    const maxFromWidth1 = (widthBudget / nameWidth100) * 100;
    const size1 = Math.floor(
      Math.min(maxNameCeiling, maxFromHeight1, maxFromWidth1),
    );

    const size2 = this.findTwoLineNameSize(
      primaryText,
      size1,
      maxNameCeiling,
      widthBudget,
      availableHeight,
      gapPx,
      hasMeta,
      metaRatio,
      ctx,
      fontFamily,
    );

    const useTwoLines = size2 > size1;
    const targetNamePx = Math.max(8, useTwoLines ? size2 : size1);
    const linesUsed = useTwoLines ? 2 : 1;

    let targetMetaPx = 8;
    if (hasMeta) {
      const remainingHeight =
        availableHeight - gapPx - linesUsed * 1.18 * targetNamePx;
      const maxMetaFromHeight = Math.min(
        Math.floor(targetNamePx * metaRatio),
        Math.floor(remainingHeight / 1.22),
      );
      const maxMetaFromWidth = (widthBudget / line2Width100) * 100;
      targetMetaPx = Math.max(
        8,
        Math.min(maxMetaFromHeight, Math.floor(maxMetaFromWidth)),
      );
    }

    infoEl.style.setProperty("--card-name-font-size", `${targetNamePx}px`);
    infoEl.style.setProperty("--card-meta-font-size", `${targetMetaPx}px`);
    infoEl.style.setProperty("--card-lines-gap", `${gapPx}px`);
    infoEl.style.setProperty(
      "--card-name-white-space",
      useTwoLines ? "normal" : "nowrap",
    );

    return {
      card,
      infoEl,
      linesUsed,
      targetNamePx,
      targetMetaPx,
      availableHeight,
      gapPx,
      metaRatio,
    };
  }

  private adjustOverflowingCard(plan: {
    card: HTMLElement;
    infoEl: HTMLElement;
    linesUsed: number;
    targetNamePx: number;
    targetMetaPx: number;
    availableHeight: number;
    gapPx: number;
    metaRatio: number;
  }): boolean {
    const nameEl = plan.infoEl.querySelector<HTMLElement>(".driver-name");
    if (!nameEl || nameEl.clientWidth <= 0 || plan.infoEl.clientWidth <= 0) {
      return false;
    }

    const nameOverflowsWidth = nameEl.scrollWidth > nameEl.clientWidth + 1;
    const nameOverflowsLines =
      plan.linesUsed === 2 &&
      nameEl.scrollHeight > Math.ceil(plan.targetNamePx * 1.24 * 2 + 4);
    const infoOverflowsHeight =
      plan.infoEl.clientHeight > 0 &&
      plan.infoEl.scrollHeight > plan.infoEl.clientHeight + 1;

    if (!nameOverflowsWidth && !nameOverflowsLines && !infoOverflowsHeight) {
      return false;
    }
    if (plan.targetNamePx <= 8) {
      return false;
    }

    let nextNamePx = plan.targetNamePx;
    if (nameOverflowsWidth && nameEl.scrollWidth > 0) {
      const ratio = nameEl.clientWidth / nameEl.scrollWidth;
      nextNamePx = Math.min(
        nextNamePx - 1,
        Math.floor(nextNamePx * ratio * 0.96),
      );
    } else {
      nextNamePx = Math.floor(nextNamePx * 0.9);
    }
    nextNamePx = Math.max(8, nextNamePx);
    if (nextNamePx >= plan.targetNamePx) {
      return false;
    }

    plan.targetNamePx = nextNamePx;
    if (plan.gapPx > 0) {
      const remainingHeight =
        plan.availableHeight -
        plan.gapPx -
        plan.linesUsed * 1.18 * plan.targetNamePx;
      plan.targetMetaPx = Math.max(
        8,
        Math.min(
          plan.targetMetaPx,
          Math.floor(plan.targetNamePx * plan.metaRatio),
          Math.floor(remainingHeight / 1.22),
        ),
      );
      plan.infoEl.style.setProperty(
        "--card-meta-font-size",
        `${plan.targetMetaPx}px`,
      );
    }
    plan.infoEl.style.setProperty(
      "--card-name-font-size",
      `${plan.targetNamePx}px`,
    );
    return true;
  }

  private measureSecondaryWidth100(
    item: RosterItem,
    ctx: CanvasRenderingContext2D,
    fontFamily: string,
  ): number {
    const secondaryText = item.secondaryName || "";
    const showTeamName = !!(
      item.teamName &&
      (!item.isTeam || item.teamName !== item.primaryName)
    );
    const teamText = showTeamName ? item.teamName! : "";

    if (secondaryText && teamText) {
      ctx.font = `italic 400 100px ${fontFamily}`;
      const secWidth100 = ctx.measureText(secondaryText).width;
      ctx.font = `500 100px ${fontFamily}`;
      const teamWidth100 = ctx.measureText(teamText).width;
      return secWidth100 + teamWidth100 + 20;
    }
    if (secondaryText) {
      ctx.font = `italic 400 100px ${fontFamily}`;
      return ctx.measureText(secondaryText).width;
    }
    if (teamText) {
      ctx.font = `500 100px ${fontFamily}`;
      return ctx.measureText(teamText).width;
    }
    return 0;
  }

  private findTwoLineNameSize(
    text: string,
    singleLineSize: number,
    maxNameCeiling: number,
    widthBudget: number,
    availableHeight: number,
    gapPx: number,
    hasMeta: boolean,
    metaRatio: number,
    ctx: CanvasRenderingContext2D,
    fontFamily: string,
  ): number {
    const tokens = this.tokenizeForWrapping(text);
    if (tokens.length <= 1) {
      return 0;
    }
    const maxFromHeight2 = Math.floor(
      (availableHeight - gapPx) / (2.36 + (hasMeta ? 1.22 * metaRatio : 0)),
    );
    const upper = Math.min(maxNameCeiling, maxFromHeight2);
    if (upper <= singleLineSize) {
      return 0;
    }

    let low = Math.max(8, singleLineSize + 1);
    let high = upper;
    let best = 0;

    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      if (this.fitsInTwoLines(tokens, mid, widthBudget, ctx, fontFamily)) {
        best = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    return best;
  }

  private tokenizeForWrapping(
    text: string,
  ): Array<{ token: string; joinWithSpace: boolean }> {
    const spaceWords = text.trim().split(/\s+/).filter(Boolean);
    const tokens: Array<{ token: string; joinWithSpace: boolean }> = [];
    for (const word of spaceWords) {
      const parts = word.split(/(?<=-)/).filter(Boolean);
      for (let i = 0; i < parts.length; i++) {
        tokens.push({
          token: parts[i],
          joinWithSpace: i === 0 && tokens.length > 0,
        });
      }
    }
    return tokens;
  }

  private fitsInTwoLines(
    tokens: Array<{ token: string; joinWithSpace: boolean }>,
    fontPx: number,
    maxWidth: number,
    ctx: CanvasRenderingContext2D,
    fontFamily: string,
  ): boolean {
    ctx.font = `600 ${fontPx}px ${fontFamily}`;
    let lineCount = 1;
    let currentLine = "";

    for (const { token, joinWithSpace } of tokens) {
      if (ctx.measureText(token).width > maxWidth) {
        return false;
      }
      const candidate = currentLine
        ? `${currentLine}${joinWithSpace ? " " : ""}${token}`
        : token;
      if (ctx.measureText(candidate).width <= maxWidth) {
        currentLine = candidate;
      } else {
        lineCount++;
        if (lineCount > 2) {
          return false;
        }
        currentLine = token;
      }
    }
    return true;
  }
}
