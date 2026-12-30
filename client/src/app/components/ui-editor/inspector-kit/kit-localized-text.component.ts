import { CommonModule } from "@angular/common";
import { HttpClient } from "@angular/common/http";
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from "@angular/core";
import { FormsModule } from "@angular/forms";
import {
  CustomOptionComponent,
  CustomSelectComponent,
} from "@app/components/shared/custom-select/custom-select.component";
import { TranslatePipe } from "@app/pipes/translate.pipe";
import { TranslationService } from "@app/services/translation.service";
import {
  BUILT_IN_PHRASE_KEYS,
  countLocalizedTranslations,
  getBuiltInKeyProp,
  getTranslationsProp,
  SUPPORTED_UI_LOCALES,
} from "@app/utils/localized-text.utils";

const localeDictCache = new Map<string, Record<string, string>>();

@Component({
  standalone: true,
  selector: "app-kit-localized-text",
  templateUrl: "./kit-localized-text.component.html",
  styleUrls: ["./kit-localized-text.component.css"],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    TranslatePipe,
    CustomSelectComponent,
    CustomOptionComponent,
  ],
})
export class KitLocalizedTextComponent {
  private readonly translationService = inject(TranslationService);
  private readonly http = inject(HttpClient, { optional: true });

  settings = input.required<Record<string, any>>();
  fieldKey = input.required<string>();
  keyProp = input<string | undefined>(undefined);
  value = input<string>("");
  placeholder = input<string>("");
  maxLength = input<number>(60);
  inputId = input<string>("");
  ariaLabel = input<string>("");
  inputClass = input<string>("kit-input");
  localizable = input<boolean>(true);
  allowBuiltInPhrase = input<boolean>(true);

  textInput = output<string>();
  textChange = output<string>();
  localizedChange = output<void>();
  inputFocus = output<void>();
  inputBlur = output<void>();

  modalOpen = signal(false);
  private readonly revision = signal(0);
  private readonly dictRevision = signal(0);

  readonly locales = SUPPORTED_UI_LOCALES;
  readonly builtInPhraseKeys = BUILT_IN_PHRASE_KEYS;

  readonly resolvedKeyProp = computed(() =>
    getBuiltInKeyProp(this.fieldKey(), this.keyProp()),
  );

  readonly translationsProp = computed(() =>
    getTranslationsProp(this.fieldKey()),
  );

  readonly linkedKey = computed(() => {
    this.revision();
    const raw = this.settings()?.[this.resolvedKeyProp()];
    return typeof raw === "string" && raw.trim() ? raw.trim() : "";
  });

  readonly translationCount = computed(() => {
    this.revision();
    return countLocalizedTranslations(this.settings(), this.fieldKey());
  });

  readonly isLocalized = computed(
    () => this.translationCount() > 0 || !!this.linkedKey(),
  );

  readonly badgeLabel = computed(() => {
    const manual = this.translationCount();
    if (manual > 0) return String(manual);
    return this.linkedKey() ? String(this.locales.length) : "";
  });

  readonly effectiveInputValue = computed(() => {
    const plain = this.value();
    if (plain) return plain;
    const key = this.linkedKey();
    if (key) {
      return this.translationService.translate(key);
    }
    return "";
  });

  readonly isShowingLinkedPreview = computed(
    () => !this.value() && !!this.linkedKey(),
  );

  getLocaleLabel(code: string): string {
    const key = `RDS_LANG_${code.toUpperCase()}`;
    const translated = this.translationService.translate(key);
    return translated && translated !== key ? translated : code.toUpperCase();
  }

  getPhraseLabel(key: string): string {
    const translated = this.translationService.translate(key);
    return translated && translated !== key ? translated : key;
  }

  getLocaleValue(code: string): string {
    const map = this.settings()?.[this.translationsProp()];
    if (!map || typeof map !== "object") return "";
    const val = map[code];
    return typeof val === "string" ? val : "";
  }

  getLocalePlaceholder(code: string): string {
    this.dictRevision();
    const key = this.linkedKey();
    if (key) {
      const cached = localeDictCache.get(code)?.[key];
      const currentLang =
        this.translationService.getCurrentLanguageValue?.() || "en";
      const currentVal =
        code === currentLang ? this.translationService.translate(key) : "";
      const resolved =
        cached || (currentVal && currentVal !== key ? currentVal : "");
      if (resolved) {
        const formatted = this.translationService.translate(
          "UE_I18N_BUILTIN_VALUE_PLACEHOLDER",
          { value: resolved },
        );
        return formatted !== "UE_I18N_BUILTIN_VALUE_PLACEHOLDER"
          ? formatted
          : resolved;
      }
    }
    return this.translationService.translate("UE_I18N_LANGUAGE_PLACEHOLDER");
  }

  onMainInput(val: string): void {
    const s = this.settings();
    if (s && this.linkedKey()) {
      delete s[this.resolvedKeyProp()];
      this.revision.update((n) => n + 1);
    }
    this.textInput.emit(val);
  }

  onMainChange(val: string): void {
    const s = this.settings();
    if (s && this.linkedKey() && val) {
      delete s[this.resolvedKeyProp()];
      this.revision.update((n) => n + 1);
    }
    this.textChange.emit(val);
  }

  unlinkBuiltInKey(): void {
    const s = this.settings();
    if (!s) return;
    delete s[this.resolvedKeyProp()];
    this.revision.update((n) => n + 1);
    this.localizedChange.emit();
  }

  onBuiltInKeySelected(key: string): void {
    const s = this.settings();
    if (!s) return;
    const keyProp = this.resolvedKeyProp();
    if (key && key.trim()) {
      s[keyProp] = key.trim();
      s[this.fieldKey()] = "";
    } else {
      delete s[keyProp];
    }
    this.revision.update((n) => n + 1);
    this.localizedChange.emit();
  }

  onDefaultTextModalInput(val: string): void {
    const s = this.settings();
    if (!s) return;
    if (val && this.linkedKey()) {
      delete s[this.resolvedKeyProp()];
    }
    s[this.fieldKey()] = val;
    this.revision.update((n) => n + 1);
    this.textInput.emit(val);
  }

  onLocaleValueInput(code: string, val: string): void {
    const s = this.settings();
    if (!s) return;
    const prop = this.translationsProp();
    const existing =
      s[prop] && typeof s[prop] === "object" ? { ...s[prop] } : {};
    if (val) {
      existing[code] = val;
      s[prop] = existing;
    } else {
      delete existing[code];
      if (Object.keys(existing).length === 0) {
        delete s[prop];
      } else {
        s[prop] = existing;
      }
    }
    this.revision.update((n) => n + 1);
    this.localizedChange.emit();
  }

  clearAllLocalization(): void {
    const s = this.settings();
    if (!s) return;
    delete s[this.translationsProp()];
    delete s[this.resolvedKeyProp()];
    this.revision.update((n) => n + 1);
    this.localizedChange.emit();
  }

  openModal(): void {
    this.modalOpen.set(true);
    this.preloadLocaleDictionaries();
  }

  private preloadLocaleDictionaries(): void {
    if (!this.http) return;
    for (const code of this.locales) {
      if (localeDictCache.has(code)) continue;
      this.http.get<Record<string, any>>(`assets/i18n/${code}.json`).subscribe({
        next: (data) => {
          if (data && typeof data === "object") {
            localeDictCache.set(code, data as Record<string, string>);
            this.dictRevision.update((n) => n + 1);
          }
        },
        error: () => {
          // Ignore asset fetch errors in tests or offline edge cases
        },
      });
    }
  }

  closeModal(): void {
    this.modalOpen.set(false);
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closeModal();
    }
  }
}
