import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute, Router } from "@angular/router";
import { of } from "rxjs";
import { AuthGuard } from "@app/guards/auth.guard";
import { isAtLeast, Role } from "@app/models/role";
import { TranslatePipe } from "@app/pipes/translate.pipe";
import { AuthService } from "@app/services/auth.service";
import { LoginDialogService } from "@app/services/login-dialog.service";

/**
 * Compact authority pill shown only when the user is not an Administrator
 * (Viewer -> click to log in as Race Director; Race Director -> click to log out).
 * In previewMode (e.g. UI/Layout Editor canvas), renders a Viewer preview even
 * when running locally as Admin so the widget can be positioned and styled.
 */
@Component({
  standalone: true,
  selector: "app-role-badge",
  templateUrl: "./role-badge.component.html",
  styleUrls: ["./role-badge.component.css"],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe],
})
export class RoleBadgeComponent {
  private readonly authService = inject(AuthService, { optional: true });
  private readonly loginDialog = inject(LoginDialogService, { optional: true });
  private readonly router = inject(Router, { optional: true });
  private readonly route = inject(ActivatedRoute, { optional: true });

  readonly Role = Role;

  /** Shows a preview badge even when authenticated as ADMIN (used in editors). */
  previewMode = input(false);
  /** Whether to show the badge when authenticated as ADMIN. */
  showForAdmin = input(false);
  /** Visual variant: 'header' for editor title bars, 'widget' for raceday canvas. */
  variant = input<"header" | "widget">("header");
  /** Whether to show the inline "Log In" / "Log Out" action label. */
  showAction = input(true);

  loginRequested = output<void>();
  logoutRequested = output<void>();

  readonly currentRole = toSignal(
    this.authService?.currentRole$ || of(Role.ADMIN),
    { initialValue: this.authService?.currentRole ?? Role.ADMIN },
  );

  readonly displayedRole = computed<Role | null>(() => {
    const role = this.currentRole();
    if (role !== Role.ADMIN) {
      return role;
    }
    if (this.showForAdmin()) {
      return Role.ADMIN;
    }
    return this.previewMode() ? Role.VIEWER : null;
  });

  onLoginClick(event: Event): void {
    event.stopPropagation();
    if (this.previewMode()) return;
    this.loginRequested.emit();
    this.loginDialog?.open();
  }

  onLogoutClick(event: Event): void {
    event.stopPropagation();
    if (this.previewMode()) return;
    this.logoutRequested.emit();
    this.authService?.logout();
    const config = this.route?.snapshot?.routeConfig;
    const hasAuthGuard = config?.canActivate?.includes(AuthGuard);
    if (hasAuthGuard) {
      const requiredRole: Role =
        (this.route?.snapshot?.data?.["requiredRole"] as Role) || Role.DIRECTOR;
      if (!isAtLeast(Role.VIEWER, requiredRole)) {
        void this.router?.navigate(["/raceday"]);
      }
    }
  }
}
