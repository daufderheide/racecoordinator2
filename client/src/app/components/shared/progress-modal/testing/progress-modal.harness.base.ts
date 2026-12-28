export abstract class ProgressModalHarnessBase {
  static readonly hostSelector = "app-progress-modal";

  static readonly selectors = {
    dialog: "dialog.progress-dialog",
    content: ".modal-content",
    title: ".modal-title",
    message: ".modal-message",
    spinner: "progress.loading-spinner",
  };

  abstract isVisible(): Promise<boolean>;
  abstract getTitle(): Promise<string>;
  abstract getMessage(): Promise<string>;
  abstract hasSpinner(): Promise<boolean>;
}
