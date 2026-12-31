import { CommonModule } from "@angular/common";
import { Component, input, output } from "@angular/core";
import { FormsModule } from "@angular/forms";
import {
  CustomOptionComponent,
  CustomSelectComponent,
} from "@app/components/shared/custom-select/custom-select.component";
import {
  PitOptions,
  PitPenaltyType,
  PitScope,
  PitWindowBasis,
} from "@app/models/pit_options";
import { TranslatePipe } from "@app/pipes/translate.pipe";

@Component({
  standalone: true,
  selector: "app-race-editor-pit-options",
  templateUrl: "./race-editor-pit-options.component.html",
  styleUrls: ["./race-editor-pit-options.component.css"],
  imports: [
    CommonModule,
    FormsModule,
    CustomSelectComponent,
    CustomOptionComponent,
    TranslatePipe,
  ],
})
export class RaceEditorPitOptionsComponent {
  pitOptions = input<PitOptions | undefined>(undefined);
  isEditMode = input<boolean>(false);
  hasPerLaneRelays = input<boolean>(false);
  changed = output<void>();

  readonly scopes: PitScope[] = ["PER_HEAT", "ENTIRE_RACE"];
  readonly windowBases: PitWindowBasis[] = [
    "ELAPSED_TIME",
    "REMAINING_TIME",
    "COMPLETED_LAPS",
  ];
  readonly penaltyTypes: PitPenaltyType[] = [
    "NONE",
    "WARNING",
    "TIME",
    "LAP",
    "LANE_POWER",
    "DISQUALIFY",
  ];

  onFieldChange(): void {
    this.changed.emit();
  }

  onPitWindowToggled(enabled: boolean): void {
    const pit = this.pitOptions();
    if (!pit) return;
    pit.pit_window_enabled = enabled;
    if (enabled && (!pit.windows || pit.windows.length === 0)) {
      pit.windows = [{ open_value: 30, close_value: 90 }];
    }
    this.changed.emit();
  }

  addWindow(): void {
    const pit = this.pitOptions();
    if (!this.isEditMode() || !pit) return;
    if (!pit.windows) {
      pit.windows = [];
    }
    const last = pit.windows[pit.windows.length - 1];
    const nextOpen = last ? last.close_value + 30 : 30;
    const nextClose =
      pit.window_basis === "REMAINING_TIME"
        ? Math.max(0, nextOpen - 30)
        : nextOpen + 60;
    pit.windows.push({
      open_value: nextOpen,
      close_value: nextClose,
    });
    this.changed.emit();
  }

  removeWindow(index: number): void {
    const pit = this.pitOptions();
    if (!this.isEditMode() || !pit?.windows) return;
    pit.windows.splice(index, 1);
    this.changed.emit();
  }

  needsPenaltyValue(type: PitPenaltyType): boolean {
    return type === "TIME" || type === "LAP" || type === "LANE_POWER";
  }
}
