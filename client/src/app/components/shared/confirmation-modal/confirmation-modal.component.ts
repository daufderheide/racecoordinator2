import { Component, input, output } from "@angular/core";
import { TranslatePipe } from "@app/pipes/translate.pipe";

@Component({
  standalone: true,
  selector: "app-confirmation-modal",
  host: {
    "[attr.title]": "null",
  },
  template: `
    @if (visible()) {
      <div
        id="confirmation-modal-backdrop"
        class="modal-backdrop"
        [class]="className()"
      >
        <div id="confirmation-modal-content" class="modal-content">
          <h2 class="modal-title">{{ title() | translate }}</h2>
          <p class="modal-message">
            {{ message() | translate: $any(messageParams() || {}) }}
          </p>
          @if (helpLinkText()) {
            <div class="modal-help-row">
              <button
                type="button"
                class="modal-help-link"
                data-testid="confirmation-modal-help-link"
                (click)="onHelpClick()"
              >
                <span class="material-icons" aria-hidden="true"
                  >help_outline</span
                >
                <span>{{ helpLinkText() | translate }}</span>
              </button>
            </div>
          }
          <div class="modal-actions">
            <button
              class="btn-confirm"
              [class.btn-primary]="!showCancel()"
              (click)="onConfirm()"
            >
              {{ confirmText() | translate }}
            </button>
            @if (showCancel()) {
              <button class="btn-cancel" (click)="onCancel()">
                {{ cancelText() | translate }}
              </button>
            }
          </div>
        </div>
      </div>
    }
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .modal-backdrop {
        position: fixed;
        top: 0;
        left: 0;
        width: 100vw;
        height: 100vh;
        background: rgba(0, 0, 0, 0.5);
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 10000;
      }
      .modal-content {
        background: #2b2b2b;
        color: #fff;
        padding: 20px;
        border-radius: 8px;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.3);
        min-width: 300px;
        text-align: center;
        border: 1px solid #444;
      }
      .modal-title {
        margin-top: 0;
        color: #ffa500;
      }
      .modal-message {
        margin: 20px 0;
        font-size: 1.1em;
        white-space: pre-line;
      }
      .modal-help-row {
        margin: -8px 0 18px;
        display: flex;
        justify-content: center;
      }
      .modal-help-link {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        background: transparent;
        border: 1px solid transparent;
        border-radius: 6px;
        color: #38bdf8;
        font-size: 0.9rem;
        font-weight: 500;
        padding: 4px 10px;
        cursor: pointer;
      }
      .modal-help-link .material-icons {
        font-size: 16px;
      }
      .modal-help-link:hover {
        background: rgba(56, 189, 248, 0.15);
        text-decoration: underline;
      }
      .modal-actions {
        display: flex;
        justify-content: center;
        gap: 15px;
      }
      button {
        padding: 10px 20px;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        font-weight: bold;
        font-size: 1em;
      }
      .btn-confirm {
        background: #444;
        color: #fff;
      }
      .btn-confirm:hover {
        background: #555;
      }
      .btn-confirm.btn-primary {
        background: #ffa500;
        color: #000;
      }
      .btn-confirm.btn-primary:hover {
        background: #ffb733;
      }
      .btn-cancel {
        background: #ffa500;
        color: #000;
      }
      .btn-cancel:hover {
        background: #ffb733;
      }
    `,
  ],
  imports: [TranslatePipe],
})
export class ConfirmationModalComponent {
  visible = input(false);
  title = input("");
  message = input("");
  messageParams = input<any>({});
  cancelText = input("NO");
  confirmText = input("YES");
  className = input("");
  showCancel = input(true);
  helpLinkText = input("");

  cancel = output<void>();
  confirm = output<void>();
  helpClick = output<void>();

  onCancel() {
    this.cancel.emit();
  }

  onConfirm() {
    this.confirm.emit();
  }

  onHelpClick() {
    this.helpClick.emit();
  }
}
