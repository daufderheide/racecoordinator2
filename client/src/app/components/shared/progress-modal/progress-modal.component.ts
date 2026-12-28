import {
  Component,
  effect,
  ElementRef,
  input,
  OnDestroy,
  viewChild,
} from "@angular/core";
import { TranslatePipe } from "@app/pipes/translate.pipe";

@Component({
  standalone: true,
  selector: "app-progress-modal",
  host: {
    "[attr.title]": "null",
  },
  template: `
    <dialog
      #progressDialog
      class="progress-dialog"
      closedby="none"
      [attr.aria-labelledby]="title() ? 'progress-modal-title' : null"
      [attr.aria-describedby]="message() ? 'progress-modal-message' : null"
      (cancel)="onCancel($event)"
    >
      @if (visible()) {
        <div class="modal-content" data-testid="progress-modal-content">
          @if (title()) {
            <h1 id="progress-modal-title" class="modal-title">
              {{ title() | translate }}
            </h1>
          }
          <progress
            class="loading-spinner"
            [attr.aria-label]="
              title() || message() || 'COMMON_LOADING' | translate
            "
          ></progress>
          @if (message()) {
            <p id="progress-modal-message" class="modal-message">
              {{ message() | translate: $any(messageParams() || {}) }}
            </p>
          }
        </div>
      }
    </dialog>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      dialog.progress-dialog {
        padding: 0;
        border: none;
        background: transparent;
        color: inherit;
        max-width: calc(100vw - 40px);
        max-height: calc(100vh - 40px);
        margin: auto;
        overflow: visible;
      }
      dialog.progress-dialog:modal {
        overscroll-behavior: contain;
      }
      dialog.progress-dialog::backdrop {
        background: rgba(0, 0, 0, 0.55);
        overflow: hidden;
        overscroll-behavior: contain;
      }
      .modal-content {
        background: #2b2b2b;
        color: #fff;
        padding: 24px 28px;
        border-radius: 8px;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.45);
        min-width: 300px;
        max-width: 480px;
        box-sizing: border-box;
        text-align: center;
        border: 1px solid #444;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 16px;
      }
      .modal-title {
        margin: 0;
        color: #ffa500;
        font-size: 1.4em;
      }
      .modal-message {
        margin: 0;
        font-size: 1.05em;
        line-height: 1.5;
        white-space: pre-line;
        word-break: break-word;
        color: #e2e8f0;
      }
      progress.loading-spinner:indeterminate::-webkit-progress-bar {
        display: none;
        background: none;
      }
      progress.loading-spinner:indeterminate::-webkit-progress-value {
        display: none;
        background: none;
      }
      progress.loading-spinner:indeterminate::-moz-progress-bar {
        display: none;
        background: none;
      }
      progress.loading-spinner:indeterminate::slider-fill {
        display: none;
        background: none;
      }
      progress.loading-spinner:indeterminate {
        --_from: 90deg;
        --_to: 248deg;
        --size: 44px;
        --thickness: 4px;
        --spinner-color: #ffa500;
        --track-color: rgba(255, 255, 255, 0.18);
        --spinner-duration: 1.2s;
        --_used-spinner-duration: var(--spinner-duration);

        position: relative;
        width: var(--size);
        height: var(--size);
        border-radius: 50%;
        appearance: none;
        background: conic-gradient(
            from var(--_from),
            var(--spinner-color) calc(var(--_to) - var(--_from)),
            transparent 0
          )
          var(--track-color);
        animation: progress-spin var(--_used-spinner-duration) linear infinite;
      }
      @supports (background-clip: border-area) {
        progress.loading-spinner:indeterminate {
          background-clip: border-area;
          border: var(--thickness) solid transparent;
          background-origin: border-box;
        }
      }
      @supports not (background-clip: border-area) {
        progress.loading-spinner:indeterminate {
          --clip-boundary: calc(100% - var(--thickness));
          mask-image: radial-gradient(
            farthest-side,
            transparent var(--clip-boundary),
            black var(--clip-boundary)
          );
          border: 0;
        }
      }
      @media (forced-colors: active) {
        progress.loading-spinner:indeterminate {
          forced-color-adjust: none;
          --spinner-color: CanvasText;
          --track-color: Canvas;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        progress.loading-spinner:indeterminate {
          --_used-spinner-duration: 6s;
        }
      }
      @keyframes progress-spin {
        to {
          rotate: 1turn;
        }
      }
    `,
  ],
  imports: [TranslatePipe],
})
export class ProgressModalComponent implements OnDestroy {
  private dialogRef =
    viewChild<ElementRef<HTMLDialogElement>>("progressDialog");

  visible = input(false);
  title = input("");
  message = input("");
  messageParams = input<Record<string, unknown>>({});

  constructor() {
    effect(() => {
      const isVisible = this.visible();
      const dialog = this.dialogRef()?.nativeElement;
      if (!dialog) {
        return;
      }
      if (isVisible) {
        this.openDialog(dialog);
      } else {
        this.closeDialog(dialog);
      }
    });
  }

  ngOnDestroy(): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (dialog) {
      this.closeDialog(dialog);
    }
  }

  onCancel(event: Event): void {
    event.preventDefault();
  }

  private openDialog(dialog: HTMLDialogElement): void {
    if (dialog.open) {
      return;
    }
    if (dialog.isConnected && typeof dialog.showModal === "function") {
      try {
        dialog.showModal();
      } catch {
        dialog.setAttribute("open", "");
      }
    } else {
      dialog.setAttribute("open", "");
    }
  }

  private closeDialog(dialog: HTMLDialogElement): void {
    if (!dialog.open) {
      return;
    }
    if (typeof dialog.close === "function") {
      dialog.close();
    } else {
      dialog.removeAttribute("open");
    }
  }
}
