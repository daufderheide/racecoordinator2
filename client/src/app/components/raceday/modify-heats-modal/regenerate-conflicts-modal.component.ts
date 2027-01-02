import { Component, effect, input, output, signal } from "@angular/core";
import { TranslatePipe } from "@app/pipes/translate.pipe";

import { RegenerateHeatConflictDetail } from "./modify-heats-validation.helper";

@Component({
  standalone: true,
  selector: "app-regenerate-conflicts-modal",
  imports: [TranslatePipe],
  template: `
    @if (conflicts(); as conflictList) {
      <div class="conflict-overlay" (click)="onClose()">
        <div
          class="regenerate-conflicts-modal"
          (click)="$event.stopPropagation()"
        >
          <div class="conflict-header">
            <h4 class="conflict-modal-title">
              <span class="material-icons warn-icon">warning</span>
              <span>{{ "RD_REGENERATE_HEATS_FAILED" | translate }}</span>
            </h4>
            <button type="button" class="close-btn" (click)="onClose()">
              <span class="material-icons">close</span>
            </button>
          </div>
          <div class="conflict-content">
            <p class="conflict-summary">
              {{ "RD_ERR_REGENERATE_STARTED_HEATS" | translate }}
            </p>
            <div class="conflict-section-label">
              {{
                "MH_REGEN_AFFECTED_HEATS_LABEL"
                  | translate: { count: conflictList.length }
              }}
            </div>
            <ul class="conflict-heat-list">
              @for (conflict of conflictList; track conflict.heatNumber) {
                <li class="conflict-heat-item">
                  <span class="material-icons conflict-lock-icon">lock</span>
                  <div class="conflict-heat-body">
                    <div class="conflict-heat-header">
                      <span class="conflict-heat-name"
                        >{{ "RD_HEAT" | translate }}
                        {{ conflict.heatNumber }}</span
                      >
                      <span class="conflict-heat-badge">
                        @if (conflict.heatRemoved) {
                          {{ "MH_REGEN_HEAT_REMOVED" | translate }}
                        } @else if (conflict.laneConflicts.length === 1) {
                          {{ "MH_REGEN_LANE_CHANGE_ONE" | translate }}
                        } @else {
                          {{
                            "MH_REGEN_LANE_CHANGE_MANY"
                              | translate
                                : { count: conflict.laneConflicts.length }
                          }}
                        }
                      </span>
                    </div>
                    @if (
                      showDetails() &&
                      !conflict.heatRemoved &&
                      conflict.laneConflicts.length > 0
                    ) {
                      <ul class="conflict-lane-list">
                        @for (lc of conflict.laneConflicts; track lc.lane) {
                          <li class="conflict-lane-item">
                            <span class="conflict-lane-label"
                              >{{ "RD_LANE" | translate }} {{ lc.lane }}:</span
                            >
                            <span class="conflict-driver current">{{
                              lc.currentDriver || ("RD_EMPTY_LANE" | translate)
                            }}</span>
                            <span class="material-icons conflict-arrow"
                              >arrow_forward</span
                            >
                            <span class="conflict-driver regenerated">{{
                              lc.regeneratedDriver ||
                                ("RD_EMPTY_LANE" | translate)
                            }}</span>
                          </li>
                        }
                      </ul>
                    }
                  </div>
                </li>
              }
            </ul>
          </div>
          <div class="conflict-footer">
            @if (hasLaneDetails()) {
              <button
                type="button"
                class="btn-details-toggle"
                (click)="toggleDetails()"
              >
                <span class="material-icons">{{
                  showDetails() ? "expand_less" : "expand_more"
                }}</span>
                <span>{{
                  (showDetails() ? "MH_REGEN_HIDE_INFO" : "MH_REGEN_MORE_INFO")
                    | translate
                }}</span>
              </button>
            }
            <button type="button" class="btn-conflict-ok" (click)="onClose()">
              {{ "GEN_OK" | translate }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .conflict-overlay {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(2, 6, 23, 0.85);
        backdrop-filter: blur(8px);
        z-index: 7000;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .regenerate-conflicts-modal {
        width: 600px;
        max-width: calc(100vw - 32px);
        background: #0f172a;
        border: 1px solid rgba(239, 68, 68, 0.45);
        border-radius: 12px;
        box-shadow:
          0 20px 50px rgba(0, 0, 0, 0.8),
          0 0 20px rgba(239, 68, 68, 0.15);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        max-height: 80vh;
      }

      .conflict-header {
        padding: 16px 20px;
        border-bottom: 1px solid rgba(56, 189, 248, 0.2);
        display: flex;
        align-items: center;
        justify-content: space-between;
        background: rgba(30, 41, 59, 0.8);
      }

      .conflict-modal-title {
        margin: 0;
        font-size: 1.2rem;
        color: #f8fafc;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        display: inline-flex;
        align-items: center;
        gap: 8px;
      }

      .conflict-modal-title .warn-icon {
        color: #f59e0b;
        font-size: 1.35rem;
      }

      .close-btn {
        background: transparent;
        border: 1px solid transparent;
        color: rgba(148, 163, 184, 0.8);
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border-radius: 6px;
        padding: 4px;
      }

      .close-btn:hover {
        color: #38bdf8;
        background: rgba(56, 189, 248, 0.15);
      }

      .conflict-content {
        padding: 20px;
        overflow-y: auto;
      }

      .conflict-summary {
        margin: 0 0 14px;
        color: #e2e8f0;
        font-size: 0.98rem;
        line-height: 1.45;
      }

      .conflict-section-label {
        margin-bottom: 10px;
        color: #94a3b8;
        font-size: 0.82rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.05em;
      }

      .conflict-heat-list {
        list-style: none;
        padding: 0;
        margin: 0;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .conflict-heat-item {
        display: flex;
        align-items: flex-start;
        gap: 12px;
        padding: 12px 16px;
        border-radius: 8px;
        font-size: 1rem;
        line-height: 1.5;
        border: 1px solid rgba(239, 68, 68, 0.3);
        background: rgba(239, 68, 68, 0.08);
        color: #f8fafc;
      }

      .conflict-lock-icon {
        color: #f87171;
        font-size: 1.15rem;
        margin-top: 2px;
      }

      .conflict-heat-body {
        flex: 1;
        min-width: 0;
      }

      .conflict-heat-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }

      .conflict-heat-name {
        font-weight: 700;
        color: #f8fafc;
      }

      .conflict-heat-badge {
        font-size: 0.82rem;
        color: #fca5a5;
        background: rgba(239, 68, 68, 0.15);
        border: 1px solid rgba(239, 68, 68, 0.3);
        border-radius: 999px;
        padding: 2px 10px;
        white-space: nowrap;
      }

      .conflict-lane-list {
        list-style: none;
        margin: 10px 0 0;
        padding: 10px 0 0;
        border-top: 1px solid rgba(255, 255, 255, 0.08);
        display: flex;
        flex-direction: column;
        gap: 6px;
      }

      .conflict-lane-item {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
        font-size: 0.88rem;
        color: #cbd5e1;
      }

      .conflict-lane-label {
        font-weight: 600;
        color: #94a3b8;
        min-width: 58px;
      }

      .conflict-driver.current {
        color: #fca5a5;
      }

      .conflict-driver.regenerated {
        color: #7dd3fc;
      }

      .conflict-arrow {
        font-size: 1rem;
        color: #64748b;
      }

      .conflict-footer {
        padding: 16px 20px;
        background: rgba(30, 41, 59, 0.6);
        border-top: 1px solid rgba(56, 189, 248, 0.15);
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
      }

      .btn-details-toggle {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        background: rgba(30, 41, 59, 0.9);
        border: 1px solid rgba(56, 189, 248, 0.35);
        color: #38bdf8;
        font-weight: 700;
        font-size: 0.95rem;
        padding: 7px 14px;
        border-radius: 6px;
        cursor: pointer;
        font-family: inherit;
      }

      .btn-details-toggle .material-icons {
        font-size: 1.15rem;
      }

      .btn-details-toggle:hover {
        background: rgba(56, 189, 248, 0.15);
      }

      .btn-conflict-ok {
        margin-left: auto;
        background: linear-gradient(135deg, #38bdf8, #0284c7);
        border: none;
        color: #0f172a;
        font-weight: 700;
        font-size: 1rem;
        padding: 8px 24px;
        border-radius: 6px;
        cursor: pointer;
        font-family: inherit;
      }

      .btn-conflict-ok:hover {
        box-shadow: 0 0 12px rgba(56, 189, 248, 0.4);
        filter: brightness(1.1);
      }
    `,
  ],
})
export class RegenerateConflictsModalComponent {
  conflicts = input<RegenerateHeatConflictDetail[] | null>(null);
  close = output<void>();

  protected showDetails = signal(false);

  constructor() {
    effect(() => {
      this.conflicts();
      this.showDetails.set(false);
    });
  }

  protected hasLaneDetails(): boolean {
    return !!this.conflicts()?.some(
      (c) => !c.heatRemoved && c.laneConflicts.length > 0,
    );
  }

  protected toggleDetails(): void {
    this.showDetails.update((v) => !v);
  }

  protected onClose(): void {
    this.showDetails.set(false);
    this.close.emit();
  }
}
