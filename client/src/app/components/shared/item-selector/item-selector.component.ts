import {
  Component,
  computed,
  ElementRef,
  input,
  output,
  signal,
  ViewChild,
} from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Router } from "@angular/router";
import {
  collectAllFolderPaths,
  isSameOrDescendantFolder,
  normalizeFolderPath,
} from "@app/components/asset-manager/asset-folder.helper";
import { AssetLayoutSwitcherComponent } from "@app/components/shared/asset-layout-switcher/asset-layout-switcher.component";
import { AssetPreviewComponent } from "@app/components/shared/asset-preview/asset-preview.component";
import {
  CustomOptionComponent,
  CustomSelectComponent,
} from "@app/components/shared/custom-select/custom-select.component";
import {
  AssetLayoutMode,
  compareAssetsByTypeThenName,
  normalizeAssetType,
} from "@app/models/asset";
import { TranslatePipe } from "@app/pipes/translate.pipe";

@Component({
  standalone: true,
  selector: "app-item-selector",
  templateUrl: "./item-selector.component.html",
  styleUrls: ["./item-selector.component.css"],
  imports: [
    FormsModule,
    AssetPreviewComponent,
    AssetLayoutSwitcherComponent,
    CustomSelectComponent,
    CustomOptionComponent,
    TranslatePipe,
  ],
})
export class ItemSelectorComponent {
  static readonly ALL_FOLDERS = "__ALL__";
  static readonly ROOT_FOLDER = "__ROOT__";

  @ViewChild("filePicker") filePicker?: ElementRef<HTMLInputElement>;

  visible = input(false);
  title = input<string>();
  items = input<any[]>([]);
  searchTerm = signal("");
  selectedFolder = signal<string>(ItemSelectorComponent.ALL_FOLDERS);
  layoutMode = signal<AssetLayoutMode>("medium");

  itemType = input<"image" | "image_set" | "audio" | "audio_set" | string>(
    "image",
  );

  isDragging = false;
  dragCounter = 0;

  typeFilteredItems = computed(() => {
    let results = this.items();
    const type = this.itemType();

    // Filter by type if itemType is specified and not "all"
    if (type && type !== "all") {
      const targetType = normalizeAssetType(type);
      results = results.filter(
        (item) => normalizeAssetType(item.type) === targetType,
      );
    }

    return results;
  });

  availableFolders = computed(() =>
    collectAllFolderPaths([], this.typeFilteredItems()),
  );

  hasRootItems = computed(() =>
    this.typeFilteredItems().some((item) => !normalizeFolderPath(item.folder)),
  );

  filteredItems = computed(() => {
    let results = this.typeFilteredItems();

    const term = this.searchTerm().trim();
    if (term) {
      const lowerTerm = term.toLowerCase();
      results = results.filter(
        (item) => item.name && item.name.toLowerCase().includes(lowerTerm),
      );
    } else {
      const folder = this.selectedFolder();
      if (folder === ItemSelectorComponent.ROOT_FOLDER) {
        results = results.filter((item) => !normalizeFolderPath(item.folder));
      } else if (folder && folder !== ItemSelectorComponent.ALL_FOLDERS) {
        results = results.filter((item) =>
          isSameOrDescendantFolder(item.folder, folder),
        );
      }
    }

    return results
      .slice()
      .sort((a, b) => compareAssetsByTypeThenName(a, b, this.itemType()));
  });

  select = output<any>();
  play = output<any>();
  close = output<void>();

  allowBrowse = input(true);
  filePicked = output<File>();

  acceptedTypes = computed(() => {
    const type = this.itemType();
    if (type === "audio" || type === "audio_set" || type === "sound") {
      return "audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac";
    }
    return "image/*,.png,.jpg,.jpeg,.gif,.webp,.svg";
  });

  constructor(private router: Router) {}

  onSelect(item: any) {
    this.select.emit(item);
  }

  onPlay(event: MouseEvent, item: any) {
    event.stopPropagation();
    event.stopImmediatePropagation();
    this.play.emit(item);
  }

  onDragEnter(event: DragEvent) {
    if (!this.allowBrowse()) return;
    event.preventDefault();
    event.stopPropagation();
    this.dragCounter++;
    this.isDragging = true;
  }

  onDragOver(event: DragEvent) {
    if (!this.allowBrowse()) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = "copy";
    }
    this.isDragging = true;
  }

  onDragLeave(event: DragEvent) {
    if (!this.allowBrowse()) return;
    event.preventDefault();
    event.stopPropagation();
    this.dragCounter--;
    if (this.dragCounter <= 0) {
      this.dragCounter = 0;
      this.isDragging = false;
    }
  }

  onDrop(event: DragEvent) {
    if (!this.allowBrowse()) return;
    event.preventDefault();
    event.stopPropagation();
    this.dragCounter = 0;
    this.isDragging = false;

    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      const file = files[0];
      this.filePicked.emit(file);
      this.onClose();
    }
  }

  onFileInput(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      const file = input.files[0];
      input.value = "";
      this.filePicked.emit(file);
      this.onClose();
    }
  }

  triggerFilePicker() {
    this.filePicker?.nativeElement.click();
  }

  onClose() {
    this.close.emit();
  }
}
