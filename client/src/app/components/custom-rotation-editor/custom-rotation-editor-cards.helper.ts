import { ActivatedRoute, Router } from "@angular/router";
import { EditorSavedItem } from "@app/components/shared/editor-saved-list/editor-saved-list.component";
import {
  CardNavGroup,
  CardNavSection,
  EditorCardNav,
} from "@app/components/shared/editor-section-nav/editor-card-nav";
import { EditorNavOption } from "@app/components/shared/editor-section-nav/editor-section-nav.component";
import { CustomRotationSet } from "@app/models/custom-rotation-set";
import { IAssetMessage, ITrackModel } from "@app/proto/antigravity";
import { TranslationService } from "@app/services/translation.service";
import { naturalSortCompare } from "@app/utils/sorting.utils";

import { LocalRotation } from "./rotation-export.utils";

/** The card with the track select, field sizes overview, and add-rotation control. */
export const ROTATION_SETUP_CARD_ID = "rotation-setup-section";
const ROTATION_CARD_PREFIX = "rotation-card-";
const ROTATION_GENERAL_PREFIX = "rotation-general-";
const ROTATION_HEATS_PREFIX = "rotation-heats-";
const ROTATION_SUMMARY_PREFIX = "rotation-summary-";

/** Element id of the card of the rotation at this index. */
export function rotationCardId(index: number): string {
  return `${ROTATION_CARD_PREFIX}${index}`;
}

/** Element id of the General sub-section inside a rotation card. */
export function rotationGeneralId(index: number): string {
  return `${ROTATION_GENERAL_PREFIX}${index}`;
}

/** Element id of the Heat List sub-section inside a rotation card. */
export function rotationHeatsId(index: number): string {
  return `${ROTATION_HEATS_PREFIX}${index}`;
}

/** Element id of the Summary sub-section inside a rotation card. */
export function rotationSummaryId(index: number): string {
  return `${ROTATION_SUMMARY_PREFIX}${index}`;
}

/** Sub-sections listed under each rotation card in the navigation outline. */
export function rotationSubSections(index: number): CardNavSection[] {
  return [
    { id: rotationGeneralId(index), titleKey: "RE_GENERAL_HEADER" },
    { id: rotationHeatsId(index), titleKey: "RD_WIN_HEAT_LIST" },
    {
      id: rotationSummaryId(index),
      titleKey: "UE_INSPECTOR_HEAT_LIST_OPTION_SUMMARY",
    },
  ];
}

/** Index of the rotation whose card has this id, or -1 for any other card. */
export function rotationIndexFromCardId(id: string): number {
  if (!id.startsWith(ROTATION_CARD_PREFIX)) return -1;
  const rest = id.slice(ROTATION_CARD_PREFIX.length);
  return /^\d+$/.test(rest) ? Number(rest) : -1;
}

/** Menu label and card title of a rotation, such as "8 drivers". */
export function rotationTitle(
  rotation: LocalRotation,
  t: TranslationService,
): string {
  return t.translate("AM_ROT_DRIVERS_COUNT", {
    count: rotation.numDrivers ?? 0,
  });
}

/** The menu: "Setup" (track and field sizes), then one entry per rotation. */
export function buildRotationNavGroups(
  rotations: LocalRotation[],
  t: TranslationService,
): CardNavGroup[] {
  return [
    {
      id: "rotation-group-setup",
      labelKey: "AM_ROT_GROUP_SETUP",
      sections: [{ id: ROTATION_SETUP_CARD_ID, titleKey: "AM_ROT_CARD_SETUP" }],
    },
    {
      id: "rotation-group-rotations",
      labelKey: "AM_LABEL_ROTATIONS",
      sections: rotations.map((r, i) => ({
        id: rotationCardId(i),
        titleKey: "AM_LABEL_ROTATIONS",
        title: rotationTitle(r, t),
        children: rotationSubSections(i),
      })),
    },
  ];
}

/** "The Heights · 4 lanes · drag drivers from the pool below". */
export function rotationSetupSummary(
  track: ITrackModel | undefined,
  numLanes: number,
  t: TranslationService,
): string {
  return [
    track?.name,
    t.translate("AM_ROT_SUM_LANES", { count: numLanes }),
    t.translate("AM_ROT_SUM_DRAG_HINT"),
  ]
    .filter(Boolean)
    .join(" · ");
}

/** "8 drivers · Club night · 8 heats · lanes equal". */
export function rotationCardSummary(
  rotation: LocalRotation,
  isEqual: boolean,
  t: TranslationService,
): string {
  return [
    rotationTitle(rotation, t),
    (rotation.description || "").trim(),
    t.translate("RE_SUM_HEATS", { count: (rotation.heats || []).length }),
    t.translate(
      isEqual ? "AM_ROT_SUM_LANES_EQUAL" : "AM_ROT_SUM_LANES_UNEQUAL",
    ),
  ]
    .filter(Boolean)
    .join(" · ");
}

/** All custom rotation sets, for the record picker in the editor title bar. */
export function savedRotationSetItems(
  sets: CustomRotationSet[],
): EditorSavedItem[] {
  return (sets || [])
    .filter((s) => Boolean(s?.entity_id))
    .map((s) => ({ id: s.entity_id!, name: s.name || "" }))
    .sort((a, b) => naturalSortCompare(a.name, b.name));
}

/** Legacy helper kept for asset-shaped inputs in existing tests. */
export function savedRotationItems(assets: IAssetMessage[]): EditorSavedItem[] {
  return (assets || [])
    .filter(
      (a) =>
        a.model?.entityId &&
        (a.type === "custom_rotation" || (a.customRotations?.length ?? 0) > 0),
    )
    .map((a) => ({ id: a.model!.entityId!, name: a.name || "" }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Puts a just-saved set into the list of all sets (new, or renamed). */
export function upsertSavedRotationSet(
  sets: CustomRotationSet[],
  saved: CustomRotationSet,
): CustomRotationSet[] {
  const id = saved?.entity_id;
  if (!id) return sets;
  const rest = (sets || []).filter((s) => s.entity_id !== id);
  return [...rest, saved];
}

/** Legacy helper kept for asset-shaped inputs in existing tests. */
export function upsertSavedAsset(
  assets: IAssetMessage[],
  saved: IAssetMessage,
): IAssetMessage[] {
  const id = saved.model?.entityId;
  if (!id) return assets;
  const rest = assets.filter((a) => a.model?.entityId !== id);
  return [...rest, { ...saved, type: saved.type || "custom_rotation" }];
}

/**
 * Keeps the section menu in step with the rotations: rebuilt only when the
 * number of rotations, their driver counts or the language changes.
 */
export class RotationNavSync {
  private signature = "";

  constructor(
    private readonly nav: EditorCardNav,
    private readonly t: TranslationService,
  ) {}

  sync(rotations: LocalRotation[]): void {
    const sig = `${this.t.translate("AM_LABEL_ROTATIONS")}|${rotations
      .map((r) => r.numDrivers ?? 0)
      .join(",")}`;
    if (sig === this.signature) return;
    this.signature = sig;
    this.nav.setGroups(buildRotationNavGroups(rotations, this.t));
  }
}

/**
 * The card layout of the Rotation Editor: the section menu (one entry per rotation),
 * the saved rotation sets list and the cards' summary lines.
 */
export class RotationEditorCards {
  readonly nav: EditorCardNav;
  /** All custom rotation sets, for the record picker. */
  savedItems: EditorSavedItem[] = [];
  readonly cardId = rotationCardId;
  readonly generalId = rotationGeneralId;
  readonly heatsId = rotationHeatsId;
  readonly summaryId = rotationSummaryId;
  private readonly navSync: RotationNavSync;

  constructor(
    private readonly t: TranslationService,
    private readonly router: Router,
    private readonly route: ActivatedRoute,
  ) {
    this.nav = new EditorCardNav({
      groups: buildRotationNavGroups([], t),
      container: ".rotation-sections-wrapper",
      storageKey: "custom_rotation_editor_cards",
      translation: t,
    });
    this.navSync = new RotationNavSync(this.nav, t);
  }

  /** The menu's groups, rebuilt when rotations come, go or change driver count. */
  groups(rotations: LocalRotation[]) {
    this.navSync.sync(rotations);
    return this.nav.groups;
  }

  setupSummary(track: ITrackModel | undefined, numLanes: number): string {
    return rotationSetupSummary(track, numLanes, this.t);
  }

  title(rotation: LocalRotation): string {
    return rotationTitle(rotation, this.t);
  }

  summary(rotation: LocalRotation, isEqual: boolean): string {
    return rotationCardSummary(rotation, isEqual, this.t);
  }

  generalSummary(rotation: LocalRotation): string {
    const heatCount = (rotation.heats || []).length;
    return [
      (rotation.description || "").trim(),
      rotationTitle(rotation, this.t),
      this.t.translate(heatCount === 1 ? "RE_ROT_ONE_HEAT" : "RE_SUM_HEATS", {
        count: heatCount,
      }),
    ]
      .filter(Boolean)
      .join(" · ");
  }

  heatsSummary(rotation: LocalRotation, numLanes: number): string {
    const heatCount = (rotation.heats || []).length;
    return [
      this.t.translate(heatCount === 1 ? "RE_ROT_ONE_HEAT" : "RE_SUM_HEATS", {
        count: heatCount,
      }),
      this.t.translate("AM_ROT_SUM_LANES", { count: numLanes }),
    ]
      .filter(Boolean)
      .join(" · ");
  }

  checksSummary(isEqual: boolean): string {
    return this.t.translate(
      isEqual ? "AM_ROT_SUM_LANES_EQUAL" : "AM_ROT_SUM_LANES_UNEQUAL",
    );
  }

  setSets(sets: CustomRotationSet[]): void {
    this.savedItems = savedRotationSetItems(sets);
  }

  upsertSet(
    sets: CustomRotationSet[],
    saved: CustomRotationSet,
  ): CustomRotationSet[] {
    const next = upsertSavedRotationSet(sets, saved);
    this.setSets(next);
    return next;
  }

  setAssets(assets: IAssetMessage[]): void {
    this.savedItems = savedRotationItems(assets);
  }

  upsert(assets: IAssetMessage[], saved: IAssetMessage): IAssetMessage[] {
    const next = upsertSavedAsset(assets, saved);
    this.setAssets(next);
    return next;
  }

  /**
   * A menu entry: a closed rotation opens first, so its heats show, then the page scrolls
   * to its card. The caller refreshes the drop-list connections afterwards.
   */
  openFromNav(id: string, rotations: LocalRotation[]): void {
    const idx = rotationIndexFromCardId(id);
    const rotation = rotations[idx];
    if (rotation) {
      rotation.isExpanded = true;
    }
    this.nav.setOpen(id, true);
    this.nav.openSection(id);
  }

  /**
   * Opens the parent rotation card and the chosen sub-section ("General", "Heat List",
   * or "Summary"), then scrolls to and highlights the sub-section.
   */
  openSubSection(option: EditorNavOption, rotations: LocalRotation[]): void {
    const idx = rotationIndexFromCardId(option.sectionId);
    const rotation = rotations[idx];
    if (rotation) {
      rotation.isExpanded = true;
    }
    this.nav.setOpen(option.sectionId, true);
    this.nav.setOpen(option.id, true);
    this.nav.openOption(option);
  }

  /** A rotation card opened or closed; the caller refreshes the drop-list connections. */
  setExpanded(rotation: LocalRotation, open: boolean): void {
    rotation.isExpanded = open;
  }

  /** Opens another saved set; unsaved changes are asked about. */
  openSet(id: string): void {
    const q = this.route.snapshot.queryParamMap;
    this.router.navigate(["/custom-rotation-editor"], {
      queryParams: { id, from: q.get("from"), returnUrl: q.get("returnUrl") },
    });
  }
}
