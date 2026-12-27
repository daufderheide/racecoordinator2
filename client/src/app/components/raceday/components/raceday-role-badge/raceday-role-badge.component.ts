import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  ViewEncapsulation,
} from "@angular/core";
import { RoleBadgeComponent } from "@app/components/shared/role-badge/role-badge.component";
import { PartTextStyleDirective } from "@app/directives/part-text-style.directive";
import { AbsoluteWidgetNode } from "@app/models/settings";
import { resolveWidgetBackgroundColor } from "@app/utils/widget-style.utils";

/**
 * Raceday canvas widget wrapping the shared RoleBadgeComponent so users can
 * optionally place a Viewer/Director role pill anywhere on a custom layout.
 * Hidden at runtime for ADMIN users; shows a preview pill in the UI/Layout Editor.
 */
@Component({
  standalone: true,
  selector: "app-raceday-role-badge",
  templateUrl: "./raceday-role-badge.component.html",
  styleUrls: ["./raceday-role-badge.component.css"],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RoleBadgeComponent, PartTextStyleDirective],
})
export class RacedayRoleBadgeComponent {
  widget = input<AbsoluteWidgetNode | null>(null);
  isEditor = input(false);

  readonly effectiveBackgroundColor = computed(() =>
    resolveWidgetBackgroundColor(this.widget(), "rgba(15, 23, 42, 0.72)"),
  );

  readonly showForAdmin = computed(() =>
    Boolean(this.widget()?.customSettings?.["showForAdmin"]),
  );
}
