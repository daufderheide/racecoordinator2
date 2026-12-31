import {
  CdkDragDrop,
  CdkDragMove,
  DragDropModule,
  moveItemInArray,
} from "@angular/cdk/drag-drop";
import { CommonModule } from "@angular/common";
import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  inject,
  input,
  OnDestroy,
} from "@angular/core";
import { FormsModule } from "@angular/forms";
import {
  CustomOptionComponent,
  CustomSelectComponent,
} from "@app/components/shared/custom-select/custom-select.component";
import { InspectorContext } from "@app/components/ui-editor/inspector-kit/inspector-schema";
import { getCustomUiDisplayNameKey } from "@app/components/ui-editor/ui-editor-crud.helper";
import { sortCustomUisForDisplay } from "@app/components/ui-editor/ui-editor-custom-ui.helper";
import { CustomUI } from "@app/models/custom-ui";
import {
  AbsoluteWidgetNode,
  BUILTIN_WINDOW_ACTIONS,
  BuiltinWindowAction,
  WindowsMenuItemConfig,
} from "@app/models/settings";
import { TranslatePipe } from "@app/pipes/translate.pipe";
import { CustomUiService } from "@app/services/custom-ui.service";
import { TranslationService } from "@app/services/translation.service";
import {
  BUILTIN_ACTION_TO_LAYOUT_ID,
  getAvailableDefaultWindowsMenuItems,
} from "@app/utils/windows-menu.utils";

const BUILTIN_WINDOW_ONLY_UI_IDS = new Set([
  "driver_station_ui_layout_rc2",
  "heat_results_ui_layout_rc2",
  "race_results_ui_layout_rc2",
  "season_results_ui_layout_rc2",
  "prediction_results_ui_layout_rc2",
  "elo_rankings_ui_layout_rc2",
  "driver_results_ui_layout_rc2",
]);

@Component({
  standalone: true,
  selector: "app-windows-menu-inspector",
  templateUrl: "./windows-menu-inspector.component.html",
  styleUrls: ["./windows-menu-inspector.component.css"],
  imports: [
    CommonModule,
    FormsModule,
    DragDropModule,
    TranslatePipe,
    CustomSelectComponent,
    CustomOptionComponent,
  ],
})
export class WindowsMenuInspectorComponent implements OnDestroy {
  settings = input<Record<string, any>>({});
  widget = input<AbsoluteWidgetNode | null>(null);
  context = input<InspectorContext | null>(null);
  notify = input<() => void>(() => undefined);

  private customUiService = inject(CustomUiService, { optional: true });
  private translationService = inject(TranslationService, { optional: true });
  private cdr = inject(ChangeDetectorRef);
  private elementRef = inject(ElementRef<HTMLElement>);

  private autoScrollFrameId: number | null = null;
  private autoScrollVelocity = 0;
  private autoScrollTarget: HTMLElement | null = null;

  selectedItemToAdd = "";

  ngOnDestroy(): void {
    this.stopAutoScroll();
  }

  get items(): WindowsMenuItemConfig[] {
    const raw = this.settings()?.["windowsMenuItems"];
    if (Array.isArray(raw)) {
      return raw;
    }
    return getAvailableDefaultWindowsMenuItems(
      this.customUiService?.getCustomUIs?.(),
    ).items;
  }

  get builtinWindowOptions(): { value: string; labelKey: string }[] {
    const uis = this.customUiService?.getCustomUIs?.() || [];
    const existingIds =
      uis.length > 0
        ? new Set(uis.map((u) => u.entity_id).filter(Boolean))
        : null;
    return BUILTIN_WINDOW_ACTIONS.filter((action) => {
      if (!existingIds) return true;
      return existingIds.has(BUILTIN_ACTION_TO_LAYOUT_ID[action]);
    }).map((action) => ({
      value: `builtin:${action}`,
      labelKey: this.getBuiltinLabelKey(action),
    }));
  }

  get availableLayouts(): CustomUI[] {
    const customUIs = (this.customUiService?.getCustomUIs?.() || []).filter(
      (ui) => !BUILTIN_WINDOW_ONLY_UI_IDS.has(ui.entity_id),
    );
    return sortCustomUisForDisplay(customUIs);
  }

  private getBuiltinLabelKey(action?: BuiltinWindowAction): string {
    switch (action) {
      case "HEAT_RESULTS":
        return "RD_WIN_HEAT_RESULTS";
      case "RACE_RESULTS":
        return "RD_WIN_RACE_RESULTS";
      case "SEASON_RESULTS":
        return "RD_WIN_SEASON_RESULTS";
      case "PREDICTION_RESULTS":
        return "RD_WIN_PREDICTION_RESULTS";
      case "ELO_RANKINGS":
        return "RD_WIN_ELO_RANKINGS";
      case "DRIVERS_STATION":
        return "RD_MENU_DRIVERS_STATION";
      case "DRIVERS_VIEW":
        return "RD_MENU_DRIVERS_VIEW";
      default:
        return "";
    }
  }

  getDefaultLabelKey(item: WindowsMenuItemConfig): string {
    if (item.kind === "separator") {
      return "UE_INSPECTOR_WINDOWS_MENU_SEPARATOR";
    }
    if (item.kind === "layout" && item.layoutId) {
      const ui = (this.customUiService?.getCustomUIs?.() || []).find(
        (u) => u.entity_id === item.layoutId,
      );
      return ui
        ? getCustomUiDisplayNameKey(ui, this.translationService ?? undefined)
        : item.layoutId;
    }
    return this.getBuiltinLabelKey(item.action) || item.id;
  }

  getLayoutLabelKey(ui: CustomUI): string {
    return getCustomUiDisplayNameKey(ui, this.translationService ?? undefined);
  }

  private commitItems(next: WindowsMenuItemConfig[]): void {
    const target = this.settings();
    if (target) {
      target["windowsMenuItems"] = next;
    }
    const w = this.widget();
    if (w) {
      if (!w.customSettings) w.customSettings = {};
      w.customSettings["windowsMenuItems"] = next;
    }
    this.notify()?.();
    this.cdr.markForCheck();
  }

  updateLabel(index: number, label: string): void {
    if (this.items[index]?.kind === "separator") return;
    const next = this.items.map((item, i) =>
      i === index ? { ...item, label } : { ...item },
    );
    this.commitItems(next);
  }

  moveItem(index: number, delta: -1 | 1): void {
    const list = this.items.map((item) => ({ ...item }));
    const targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= list.length) return;
    const [moved] = list.splice(index, 1);
    list.splice(targetIndex, 0, moved);
    this.commitItems(list);
  }

  dropItem(event: CdkDragDrop<WindowsMenuItemConfig[]>): void {
    this.stopAutoScroll();
    if (event.previousIndex === event.currentIndex) return;
    const list = this.items.map((item) => ({ ...item }));
    moveItemInArray(list, event.previousIndex, event.currentIndex);
    this.commitItems(list);
  }

  onDragMoved(event: CdkDragMove<WindowsMenuItemConfig>): void {
    const container = this.findScrollContainer();
    if (!container) {
      this.stopAutoScroll();
      return;
    }
    const rect = container.getBoundingClientRect();
    const edgeThreshold = Math.min(48, Math.max(1, rect.height * 0.2));
    const pointerY = event.pointerPosition.y;

    if (pointerY <= rect.top + edgeThreshold && container.scrollTop > 0) {
      const ratio = Math.min(
        1,
        Math.max(0.25, (rect.top + edgeThreshold - pointerY) / edgeThreshold),
      );
      this.autoScrollVelocity = -Math.ceil(10 * ratio);
      this.autoScrollTarget = container;
      this.ensureAutoScrollLoop();
    } else if (
      pointerY >= rect.bottom - edgeThreshold &&
      container.scrollTop + container.clientHeight < container.scrollHeight
    ) {
      const ratio = Math.min(
        1,
        Math.max(
          0.25,
          (pointerY - (rect.bottom - edgeThreshold)) / edgeThreshold,
        ),
      );
      this.autoScrollVelocity = Math.ceil(10 * ratio);
      this.autoScrollTarget = container;
      this.ensureAutoScrollLoop();
    } else {
      this.stopAutoScroll();
    }
  }

  stopAutoScroll(): void {
    if (this.autoScrollFrameId !== null) {
      cancelAnimationFrame(this.autoScrollFrameId);
      this.autoScrollFrameId = null;
    }
    this.autoScrollVelocity = 0;
    this.autoScrollTarget = null;
  }

  private findScrollContainer(): HTMLElement | null {
    let current = this.elementRef.nativeElement.parentElement;
    while (current) {
      const style = getComputedStyle(current);
      const isScrollable =
        style.overflowY === "auto" || style.overflowY === "scroll";
      if (isScrollable && current.scrollHeight > current.clientHeight) {
        return current;
      }
      current = current.parentElement;
    }
    return null;
  }

  private ensureAutoScrollLoop(): void {
    if (this.autoScrollFrameId !== null) return;
    const step = () => {
      if (!this.autoScrollTarget || this.autoScrollVelocity === 0) {
        this.autoScrollFrameId = null;
        return;
      }
      const prev = this.autoScrollTarget.scrollTop;
      this.autoScrollTarget.scrollTop = prev + this.autoScrollVelocity;
      if (this.autoScrollTarget.scrollTop === prev) {
        this.stopAutoScroll();
        return;
      }
      this.autoScrollFrameId = requestAnimationFrame(step);
    };
    this.autoScrollFrameId = requestAnimationFrame(step);
  }

  onItemSelected(value: string, select?: CustomSelectComponent): void {
    if (!value) return;
    this.addItem(value);
    select?.writeValue("");
    select?.updateSelectedLabel();
  }

  addItem(selectedValue?: string): void {
    const valueToAdd = selectedValue ?? this.selectedItemToAdd;
    if (!valueToAdd) return;
    const next = this.items.map((item) => ({ ...item }));
    const stamp = `${Date.now()}_${next.length}`;
    if (valueToAdd === "separator") {
      next.push({
        id: `separator_${stamp}`,
        kind: "separator",
        visible: true,
      });
    } else if (valueToAdd.startsWith("builtin:")) {
      const action = valueToAdd.slice("builtin:".length) as BuiltinWindowAction;
      next.push({
        id: `builtin_${action.toLowerCase()}_${stamp}`,
        kind: "builtin",
        action,
        visible: true,
      });
    } else if (valueToAdd.startsWith("layout:")) {
      const layoutId = valueToAdd.slice("layout:".length);
      next.push({
        id: `layout_${layoutId}_${stamp}`,
        kind: "layout",
        layoutId,
        label: "",
        visible: true,
      });
    } else {
      return;
    }
    this.selectedItemToAdd = "";
    this.commitItems(next);
  }

  removeItem(index: number): void {
    if (!this.items[index]) return;
    const next = this.items
      .filter((_, i) => i !== index)
      .map((entry) => ({ ...entry }));
    this.commitItems(next);
  }

  resetToDefaults(): void {
    const { items, hasMissingBuiltinLayout } =
      getAvailableDefaultWindowsMenuItems(
        this.customUiService?.getCustomUIs?.(),
      );
    if (hasMissingBuiltinLayout) {
      this.commitItems(items);
      return;
    }
    const target = this.settings();
    if (target) {
      delete target["windowsMenuItems"];
    }
    const w = this.widget();
    if (w?.customSettings) {
      delete w.customSettings["windowsMenuItems"];
    }
    this.notify()?.();
    this.cdr.markForCheck();
  }
}

@Component({
  standalone: true,
  selector: "app-windows-menu-part",
  imports: [WindowsMenuInspectorComponent],
  template: `
    <app-windows-menu-inspector
      [settings]="settings()"
      [widget]="widget()"
      [context]="context()"
      [notify]="notify()"
    ></app-windows-menu-inspector>
  `,
})
export class WindowsMenuPartComponent {
  settings = input<Record<string, any>>({});
  widget = input<any>(null);
  context = input<InspectorContext | null>(null);
  notify = input<() => void>(() => undefined);
}
