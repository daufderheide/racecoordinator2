import { Injectable, signal } from "@angular/core";

/**
 * Shared root-level state for the Director Login dialog so any page or widget
 * (e.g. the main editor role badge or the raceday role-badge widget) can prompt
 * for Race Director elevation without nesting modals inside header stacking contexts.
 */
@Injectable({ providedIn: "root" })
export class LoginDialogService {
  readonly isOpen = signal(false);

  open(): void {
    this.isOpen.set(true);
  }

  close(): void {
    this.isOpen.set(false);
  }
}
