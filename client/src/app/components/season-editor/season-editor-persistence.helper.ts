import { ChangeDetectorRef } from "@angular/core";
import { ActivatedRoute, Router } from "@angular/router";
import { Subscription } from "rxjs";
import { UndoManager } from "@app/components/shared/undo-redo-controls/undo-manager";
import { DataService } from "@app/data.service";
import { Season } from "@app/models/season";
import { LoggerService } from "@app/services/logger.service";
import { NavigationService } from "@app/services/navigation.service";
import { TranslationService } from "@app/services/translation.service";
import { getNextSelectionAfterDelete } from "@app/utils/editor-utils";

import { cloneSeason } from "./season-editor.utils";

export interface SeasonPersistenceHost {
  isSaving: boolean;
  isEditMode: boolean;
  isPreservingEditModeOnNavigation: boolean;
  transitionToReadOnlyOnSave: boolean;
  isReverting: boolean;
  defaultSeasonName: string;
  editingSeason: Season;
  originalSeason?: Season;
  existingSeasons: Season[];
  subscriptions: Subscription[];
  undoManager: UndoManager<Season>;
  dataService: DataService;
  navigationService: NavigationService;
  translationService: TranslationService;
  cdr: ChangeDetectorRef;
  logger: LoggerService;
  router: Router;
  route: ActivatedRoute;
  readonly isFormValid: boolean;
  generateUniqueName(baseName: string, forceSuffix?: boolean): string;
  updateSeasonSelectItems(): void;
  selectSeason(season: Season): void;
  focusNameInput(): void;
  showEmpty(): void;
}

/** Creates a season on the server and activates it in Edit mode. */
function createAndActivateSeasonHelper(
  host: SeasonPersistenceHost,
  payload: Season,
  errorLabel: string,
): void {
  host.isSaving = true;
  host.subscriptions.push(
    host.dataService.createSeason(payload).subscribe({
      next: (saved) => {
        host.isSaving = false;
        host.isEditMode = true;
        host.isPreservingEditModeOnNavigation = true;
        if (saved?.entity_id) {
          host.navigationService.setLastEditedId("season", saved.entity_id);
        }
        host.existingSeasons.push(saved);
        host.updateSeasonSelectItems();
        host.selectSeason(saved);
        host.defaultSeasonName = saved.name;
        host.cdr.detectChanges();
        host.focusNameInput();
        host.router.navigate([], {
          queryParams: { id: saved?.entity_id },
          queryParamsHandling: "merge",
          replaceUrl: true,
        });
      },
      error: (err) => {
        host.logger.error(errorLabel, err);
        host.isSaving = false;
        host.cdr.detectChanges();
      },
    }),
  );
}

/** Creates a brand-new season with a unique default name and enters Edit mode. */
export function startNewSeasonHelper(host: SeasonPersistenceHost): void {
  const defaultName =
    host.translationService.translate("SM_DEFAULT_SEASON_NAME") || "New Season";
  const uniqueName = host.generateUniqueName(defaultName, false);
  createAndActivateSeasonHelper(
    host,
    { name: uniqueName, drops: 0, races: [] },
    "Failed to create season",
  );
}

/** Duplicates the active season under a unique name and enters Edit mode. */
export function saveAsNewSeasonHelper(host: SeasonPersistenceHost): void {
  if (!host.editingSeason || !host.isFormValid || host.isSaving) return;
  const uniqueName = host.generateUniqueName(host.editingSeason.name, true);
  const newCopy: Season = {
    ...cloneSeason(host.editingSeason),
    entity_id: undefined,
    name: uniqueName,
  };
  createAndActivateSeasonHelper(host, newCopy, "Failed to copy season");
}

/** Deletes the active season from the server and selects the next season or shows empty state. */
export function confirmDeleteSeasonHelper(host: SeasonPersistenceHost): void {
  if (!host.editingSeason?.entity_id) return;
  host.isSaving = true;
  const idToDelete = host.editingSeason.entity_id;
  host.subscriptions.push(
    host.dataService.deleteSeason(idToDelete).subscribe({
      next: () => {
        host.isSaving = false;
        host.isEditMode = false;
        const nextSeason = getNextSelectionAfterDelete(
          host.existingSeasons,
          idToDelete,
        );
        host.existingSeasons = host.existingSeasons.filter(
          (s) => s.entity_id !== idToDelete,
        );
        host.updateSeasonSelectItems();
        if (nextSeason) {
          host.selectSeason(nextSeason);
          host.router.navigate([], {
            relativeTo: host.route,
            queryParams: { id: nextSeason.entity_id },
            queryParamsHandling: "merge",
            replaceUrl: true,
          });
        } else {
          host.showEmpty();
        }
        host.cdr.detectChanges();
      },
      error: (err) => {
        host.logger.error("Failed to delete season", err);
        host.isSaving = false;
        host.cdr.detectChanges();
      },
    }),
  );
}

/** Creates or updates the active season and reconciles baseline tracking and URL state. */
export function performSaveSeasonHelper(
  host: SeasonPersistenceHost,
): Promise<any> {
  if (host.isSaving) return Promise.resolve();
  host.isSaving = true;

  const payload: Season = {
    ...host.editingSeason,
    name: host.editingSeason.name,
    drops: Number(host.editingSeason.drops) || 0,
  };

  const op = payload.entity_id
    ? host.dataService.updateSeason(payload.entity_id, payload)
    : host.dataService.createSeason(payload);

  return new Promise((resolve, reject) => {
    host.subscriptions.push(
      op.subscribe({
        next: (savedSeason) => {
          if (savedSeason) {
            const isNew = !payload.entity_id;
            if (savedSeason.entity_id) {
              host.editingSeason.entity_id = savedSeason.entity_id;
              host.navigationService.setLastEditedId(
                "season",
                savedSeason.entity_id,
              );
            }
            host.originalSeason = cloneSeason(host.editingSeason);
            host.undoManager.resetTracking(host.editingSeason);
            const idx = host.existingSeasons.findIndex(
              (s) => s.entity_id === savedSeason.entity_id,
            );
            if (idx !== -1) {
              host.existingSeasons[idx] = savedSeason;
            } else {
              host.existingSeasons.push(savedSeason);
            }
            host.updateSeasonSelectItems();

            if (isNew && savedSeason.entity_id) {
              host.isReverting = true;
              host.router.navigate([], {
                relativeTo: host.route,
                queryParams: { id: savedSeason.entity_id },
                queryParamsHandling: "merge",
                replaceUrl: true,
              });
            }
          }
          if (host.transitionToReadOnlyOnSave) {
            host.isEditMode = false;
            host.transitionToReadOnlyOnSave = false;
          }
          host.isSaving = false;
          host.cdr.detectChanges();
          resolve(savedSeason);
        },
        error: (err) => {
          host.logger.error("Failed to auto-save season", err);
          host.isSaving = false;
          host.cdr.detectChanges();
          reject(err);
        },
      }),
    );
  });
}
