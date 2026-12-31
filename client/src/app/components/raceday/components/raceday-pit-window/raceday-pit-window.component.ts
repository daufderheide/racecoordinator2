import { CommonModule } from "@angular/common";
import { Component, computed, input, ViewEncapsulation } from "@angular/core";
import { AbsoluteWidgetNode } from "@app/models/settings";
import { TranslatePipe } from "@app/pipes/translate.pipe";
import { PitWindowStatus } from "@app/proto/antigravity";
import { resolveWidgetBackgroundColor } from "@app/utils/widget-style.utils";

@Component({
  standalone: true,
  selector: "app-raceday-pit-window",
  templateUrl: "./raceday-pit-window.component.html",
  styleUrls: ["./raceday-pit-window.component.css"],
  encapsulation: ViewEncapsulation.None,
  imports: [CommonModule, TranslatePipe],
})
export class RacedayPitWindowComponent {
  widget = input<AbsoluteWidgetNode | null>(null);
  parent = input<any>(undefined);

  effectiveBackgroundColor = computed(() =>
    resolveWidgetBackgroundColor(this.widget()),
  );

  get isEditorMode(): boolean {
    return Boolean(this.parent()?.isUIEditorMode?.());
  }

  get status(): PitWindowStatus {
    if (this.isEditorMode) {
      return PitWindowStatus.PIT_WINDOW_OPEN;
    }
    return (
      this.parent()?.pitWindowStatus ?? PitWindowStatus.PIT_WINDOW_DISABLED
    );
  }

  get isVisible(): boolean {
    if (this.isEditorMode) return true;
    return this.status !== PitWindowStatus.PIT_WINDOW_DISABLED;
  }

  get activeWindowIndex(): number {
    if (this.isEditorMode) return 1;
    return Number(this.parent()?.activePitWindowIndex ?? 0);
  }

  get totalWindows(): number {
    if (this.isEditorMode) return 2;
    return Number(this.parent()?.totalPitWindows ?? 0);
  }

  get remainingSeconds(): number {
    if (this.isEditorMode) return 45;
    return Number(this.parent()?.pitWindowRemainingSeconds ?? 0);
  }

  get remainingLaps(): number {
    return Number(this.parent()?.pitWindowRemainingLaps ?? 0);
  }

  get notificationRemainingSeconds(): number {
    return Number(this.parent()?.pitWindowNotificationRemainingSeconds ?? 0);
  }

  get showCountdown(): boolean {
    return this.widget()?.customSettings?.["showCountdown"] !== false;
  }

  get statusClass(): string {
    switch (this.status) {
      case PitWindowStatus.PIT_WINDOW_OPEN:
        return this.notificationRemainingSeconds > 0
          ? "pit-window-open pit-window-flash"
          : "pit-window-open";
      case PitWindowStatus.PIT_WINDOW_CLOSING_SOON:
        return "pit-window-closing pit-window-flash";
      case PitWindowStatus.PIT_WINDOW_CLOSED:
        return this.notificationRemainingSeconds > 0
          ? "pit-window-closed pit-window-flash"
          : "pit-window-closed";
      case PitWindowStatus.PIT_WINDOW_PENDING:
        return "pit-window-pending";
      default:
        return "pit-window-disabled";
    }
  }

  get statusLabelKey(): string {
    switch (this.status) {
      case PitWindowStatus.PIT_WINDOW_OPEN:
        return "RD_PIT_WINDOW_OPEN";
      case PitWindowStatus.PIT_WINDOW_CLOSING_SOON:
        return "RD_PIT_WINDOW_CLOSING";
      case PitWindowStatus.PIT_WINDOW_CLOSED:
        return "RD_PIT_WINDOW_CLOSED";
      case PitWindowStatus.PIT_WINDOW_PENDING:
        return "RD_PIT_WINDOW_PENDING";
      default:
        return "RD_PIT_WINDOW_DISABLED";
    }
  }

  get countdownText(): string {
    if (!this.showCountdown) return "";
    if (this.remainingLaps > 0) {
      return `${this.remainingLaps}L`;
    }
    if (this.remainingSeconds > 0) {
      const secs = Math.ceil(this.remainingSeconds);
      const mins = Math.floor(secs / 60);
      const rem = secs % 60;
      if (mins > 0) {
        return `${mins}:${rem.toString().padStart(2, "0")}`;
      }
      return `${secs}s`;
    }
    return "";
  }
}
