import { ElementRef } from "@angular/core";
import { DataService } from "@app/data.service";
import { LoggerService } from "@app/services/logger.service";

import { AssetView, getRenameSelectionEnd } from "./asset-manager.utils";

export interface RenameActionHost {
  assets: AssetView[];
  filteredAssets: AssetView[];
  selectedAssets: AssetView[];
  lastSelectedIndex: number;
  isDestroyed: boolean;
  assetGridRef?: ElementRef<HTMLDivElement>;
  renameInputRef?: ElementRef<HTMLInputElement>;
  loadAssets(onLoaded?: () => void): void;
  markForCheck(): void;
  detectChanges(): void;
  onEditSelected(): void;
}

export class AssetManagerRenameController {
  private focusTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly host: RenameActionHost,
    private readonly dataService: DataService,
    private readonly logger: LoggerService,
  ) {}

  destroy(): void {
    this.clearFocusTimer();
  }

  startEditing(id: string): void {
    this.clearFocusTimer();
    this.host.assets.forEach((a) => {
      if (a.id !== id && a.editMode) {
        a.editMode = false;
        a.editingName = undefined;
      }
    });
    const asset = this.host.assets.find((a) => a.id === id);
    if (!asset) {
      return;
    }
    asset.editingName = asset.name;
    asset.editMode = true;
    this.host.markForCheck();
    this.focusTimer = setTimeout(() => {
      this.focusTimer = null;
      this.focusRenameInput(asset.name);
    });
  }

  cancelEditing(id: string): void {
    this.clearFocusTimer();
    const asset = this.host.assets.find((a) => a.id === id);
    if (asset) {
      asset.editMode = false;
      asset.editingName = undefined;
      this.host.markForCheck();
    }
  }

  saveName(id: string, newName: string): void {
    const trimmedName = (newName || "").trim();
    if (!trimmedName) {
      return;
    }
    const asset = this.host.assets.find((a) => a.id === id);
    if (!asset) {
      return;
    }
    if (trimmedName === asset.name) {
      asset.editMode = false;
      asset.editingName = undefined;
      this.selectOnlyAsset(id);
      this.host.markForCheck();
      return;
    }
    this.dataService.renameAsset(id, trimmedName).subscribe({
      next: () => {
        asset.editMode = false;
        asset.editingName = undefined;
        asset.name = trimmedName;
        this.host.loadAssets(() => {
          if (this.host.isDestroyed) {
            return;
          }
          if (this.selectOnlyAsset(id)) {
            this.host.detectChanges();
            this.scrollAssetIntoView(id);
          }
        });
      },
      error: (err) => this.logger.error("Rename failed", err),
    });
  }

  handleF2Shortcut(event: KeyboardEvent, hasOpenModal: boolean): void {
    if (
      event.key !== "F2" ||
      hasOpenModal ||
      this.host.assets.some((a) => a.editMode)
    ) {
      return;
    }
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable)
    ) {
      return;
    }
    if (this.host.selectedAssets.length === 1) {
      event.preventDefault();
      this.host.onEditSelected();
    }
  }

  private clearFocusTimer(): void {
    if (this.focusTimer) {
      clearTimeout(this.focusTimer);
      this.focusTimer = null;
    }
  }

  private focusRenameInput(name: string): void {
    if (this.host.isDestroyed) {
      return;
    }
    const input = this.host.renameInputRef?.nativeElement;
    if (!input) {
      return;
    }
    input.focus();
    const end = getRenameSelectionEnd(name);
    input.setSelectionRange?.(0, end);
  }

  private selectOnlyAsset(id: string): boolean {
    const target = this.host.assets.find((a) => a.id === id);
    if (!target) {
      return false;
    }
    this.host.assets.forEach((a) => (a.selected = a.id === id));
    this.host.lastSelectedIndex = this.host.filteredAssets.indexOf(target);
    return true;
  }

  private scrollAssetIntoView(id: string): void {
    const cards = this.host.assetGridRef?.nativeElement.querySelectorAll(
      ".asset-card[data-asset-id]",
    );
    if (!cards) {
      return;
    }
    const target = Array.from(cards).find(
      (el) => el.getAttribute("data-asset-id") === id,
    ) as HTMLElement | undefined;
    target?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }
}
