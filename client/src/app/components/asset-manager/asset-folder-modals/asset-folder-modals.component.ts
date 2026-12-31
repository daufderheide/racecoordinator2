import { Component, effect, input, output } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { getFolderName } from "@app/components/asset-manager/asset-folder.helper";
import {
  CustomOptionComponent,
  CustomSelectComponent,
} from "@app/components/shared/custom-select/custom-select.component";
import { TranslatePipe } from "@app/pipes/translate.pipe";

export type FolderModalMode = "none" | "create" | "rename" | "delete" | "move";

@Component({
  standalone: true,
  selector: "app-asset-folder-modals",
  templateUrl: "./asset-folder-modals.component.html",
  styleUrls: ["./asset-folder-modals.component.css"],
  imports: [
    FormsModule,
    TranslatePipe,
    CustomSelectComponent,
    CustomOptionComponent,
  ],
})
export class AssetFolderModalsComponent {
  mode = input<FolderModalMode>("none");
  targetFolder = input<string>("");
  allFolders = input<string[]>([]);
  moveCount = input<number>(0);
  errorMessage = input<string | null>(null);

  cancel = output<void>();
  confirmCreate = output<string>();
  confirmRename = output<string>();
  confirmDelete = output<boolean>();
  confirmMove = output<string>();

  folderNameInput = "";
  moveTargetFolder = "";
  deleteContents = false;

  constructor() {
    effect(() => {
      const m = this.mode();
      const target = this.targetFolder();
      if (m === "create") {
        this.folderNameInput = "";
      } else if (m === "rename") {
        this.folderNameInput = getFolderName(target);
      } else if (m === "delete") {
        this.deleteContents = false;
      } else if (m === "move") {
        this.moveTargetFolder = target || "";
      }
    });
  }

  get folderDisplayName(): string {
    return getFolderName(this.targetFolder()) || this.targetFolder();
  }

  onSubmitName(): void {
    const trimmed = (this.folderNameInput || "").trim();
    if (!trimmed) {
      return;
    }
    if (this.mode() === "create") {
      this.confirmCreate.emit(trimmed);
    } else if (this.mode() === "rename") {
      this.confirmRename.emit(trimmed);
    }
  }

  onConfirmDelete(): void {
    this.confirmDelete.emit(this.deleteContents);
  }

  onConfirmMove(): void {
    this.confirmMove.emit(this.moveTargetFolder || "");
  }

  onCancel(): void {
    this.cancel.emit();
  }
}
