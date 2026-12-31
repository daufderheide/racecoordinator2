import { DataService } from "@app/data.service";
import { LoggerService } from "@app/services/logger.service";

import {
  getParentFolderPath,
  isSameOrDescendantFolder,
  normalizeFolderPath,
} from "./asset-folder.helper";
import { FolderModalMode } from "./asset-folder-modals/asset-folder-modals.component";
import { AssetView, isCsvAsset } from "./asset-manager.utils";
import { saveAssetFolder } from "./asset-manager-storage.helper";

export interface FolderActionHost {
  folders: string[];
  currentFolder: string;
  expandedFolders: Set<string>;
  allKnownFolders: string[];
  selectedAssets: AssetView[];
  assets: AssetView[];
  lastSelectedIndex: number;
  loadAssets(onLoaded?: () => void): void;
  updateListGridDimensions(): void;
  markForCheck(): void;
}

export class AssetManagerFolderController {
  dragOverFolder: string | null = null;
  draggingAssetIds: string[] = [];
  folderModalMode: FolderModalMode = "none";
  folderModalTarget = "";
  folderModalError: string | null = null;

  constructor(
    private readonly host: FolderActionHost,
    private readonly dataService: DataService,
    private readonly logger: LoggerService,
  ) {}

  openCreate(parentFolder: string): void {
    this.folderModalTarget = normalizeFolderPath(parentFolder);
    this.folderModalError = null;
    this.folderModalMode = "create";
    this.host.markForCheck();
  }

  openRename(folder: string): void {
    this.folderModalTarget = normalizeFolderPath(folder);
    this.folderModalError = null;
    this.folderModalMode = "rename";
    this.host.markForCheck();
  }

  openDelete(folder: string): void {
    this.folderModalTarget = normalizeFolderPath(folder);
    this.folderModalError = null;
    this.folderModalMode = "delete";
    this.host.markForCheck();
  }

  openMove(): void {
    if (this.host.selectedAssets.length === 0) {
      return;
    }
    this.folderModalTarget = this.host.currentFolder;
    this.folderModalError = null;
    this.folderModalMode = "move";
    this.host.markForCheck();
  }

  closeModal(): void {
    this.folderModalMode = "none";
    this.folderModalError = null;
    this.host.markForCheck();
  }

  confirmCreate(folderName: string): void {
    const cleanName = folderName.replace(/[\\/]/g, "").trim();
    if (!cleanName || cleanName === "." || cleanName === "..") {
      this.folderModalError = "AM_FOLDER_ERR_INVALID_NAME";
      return;
    }
    const newPath = this.folderModalTarget
      ? `${this.folderModalTarget}/${cleanName}`
      : cleanName;
    if (
      this.host.allKnownFolders.some(
        (f) => f.toLowerCase() === newPath.toLowerCase(),
      )
    ) {
      this.folderModalError = "AM_FOLDER_ERR_EXISTS";
      return;
    }
    this.dataService.createAssetFolder(newPath).subscribe({
      next: (folders) => {
        this.host.folders = folders;
        if (this.folderModalTarget) {
          this.host.expandedFolders.add(this.folderModalTarget);
        }
        this.closeModal();
        this.host.updateListGridDimensions();
      },
      error: (err) => {
        this.logger.error("Failed to create folder", err);
        this.folderModalError = "AM_FOLDER_ERR_ACTION_FAILED";
        this.host.markForCheck();
      },
    });
  }

  confirmRename(newName: string): void {
    const cleanName = newName.replace(/[\\/]/g, "").trim();
    if (!cleanName || cleanName === "." || cleanName === "..") {
      this.folderModalError = "AM_FOLDER_ERR_INVALID_NAME";
      return;
    }
    const oldPath = this.folderModalTarget;
    const parent = getParentFolderPath(oldPath);
    const newPath = parent ? `${parent}/${cleanName}` : cleanName;
    if (newPath === oldPath) {
      this.closeModal();
      return;
    }
    if (
      this.host.allKnownFolders.some(
        (f) =>
          f.toLowerCase() === newPath.toLowerCase() &&
          f.toLowerCase() !== oldPath.toLowerCase(),
      )
    ) {
      this.folderModalError = "AM_FOLDER_ERR_EXISTS";
      return;
    }
    this.dataService.renameAssetFolder(oldPath, newPath).subscribe({
      next: () => {
        if (isSameOrDescendantFolder(this.host.currentFolder, oldPath)) {
          const updated =
            this.host.currentFolder.toLowerCase() === oldPath.toLowerCase()
              ? newPath
              : newPath + this.host.currentFolder.substring(oldPath.length);
          this.host.currentFolder = updated;
          saveAssetFolder(updated);
        }
        this.closeModal();
        this.host.loadAssets();
      },
      error: (err) => {
        this.logger.error("Failed to rename folder", err);
        this.folderModalError = "AM_FOLDER_ERR_ACTION_FAILED";
        this.host.markForCheck();
      },
    });
  }

  confirmDelete(deleteAssets: boolean): void {
    const target = this.folderModalTarget;
    this.dataService.deleteAssetFolder(target, deleteAssets).subscribe({
      next: () => {
        if (isSameOrDescendantFolder(this.host.currentFolder, target)) {
          this.host.currentFolder = getParentFolderPath(target);
          saveAssetFolder(this.host.currentFolder);
        }
        this.closeModal();
        this.host.loadAssets();
      },
      error: (err) => {
        this.logger.error("Failed to delete folder", err);
        this.folderModalError = "AM_FOLDER_ERR_ACTION_FAILED";
        this.host.markForCheck();
      },
    });
  }

  moveAssets(
    assetIds: string[],
    targetFolder: string,
    onDone?: () => void,
  ): void {
    const normalizedTarget = normalizeFolderPath(targetFolder);
    this.dataService.moveAssets(assetIds, normalizedTarget).subscribe({
      next: () => {
        this.host.assets.forEach((a) => (a.selected = false));
        this.host.lastSelectedIndex = -1;
        this.host.loadAssets(onDone);
      },
      error: (err) => {
        this.logger.error("Failed to move assets", err);
        if (onDone) {
          onDone();
        }
      },
    });
  }

  onAssetDragStart(event: DragEvent, asset: AssetView): void {
    if (asset.editMode) {
      event.preventDefault();
      return;
    }
    const ids = asset.selected
      ? this.host.selectedAssets.map((a) => a.id)
      : [asset.id];
    this.draggingAssetIds = ids;
    event.dataTransfer?.setData(
      "application/x-rc-asset-ids",
      JSON.stringify(ids),
    );
    if (asset.type === "image" && !isCsvAsset(asset)) {
      event.dataTransfer?.setData("text/plain", asset.url);
    }
  }

  onAssetDragEnd(): void {
    this.draggingAssetIds = [];
    this.dragOverFolder = null;
  }

  onFolderDragOver(event: DragEvent, folderPath: string): void {
    const hasInternalDrag =
      this.draggingAssetIds.length > 0 ||
      Boolean(
        event.dataTransfer?.types &&
        Array.from(event.dataTransfer.types).includes(
          "application/x-rc-asset-ids",
        ),
      );
    if (!hasInternalDrag) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = "move";
    }
    this.dragOverFolder = normalizeFolderPath(folderPath);
  }

  onFolderDragLeave(event: DragEvent, folderPath: string): void {
    event.stopPropagation();
    if (this.dragOverFolder === normalizeFolderPath(folderPath)) {
      this.dragOverFolder = null;
    }
  }

  onFolderDrop(event: DragEvent, targetFolder: string): void {
    const rawIds = event.dataTransfer?.getData("application/x-rc-asset-ids");
    let ids: string[] = [];
    if (rawIds) {
      try {
        const parsed = JSON.parse(rawIds);
        if (Array.isArray(parsed)) {
          ids = parsed;
        }
      } catch {
        ids = [];
      }
    } else if (this.draggingAssetIds.length > 0) {
      ids = [...this.draggingAssetIds];
    }
    this.dragOverFolder = null;
    this.draggingAssetIds = [];
    if (ids.length === 0) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    this.moveAssets(ids, targetFolder);
  }
}
