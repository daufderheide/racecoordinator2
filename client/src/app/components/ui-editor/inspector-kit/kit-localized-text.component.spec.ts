import { ComponentFixture, TestBed } from "@angular/core/testing";
import { TranslatePipe } from "@app/pipes/translate.pipe";
import { TranslationService } from "@app/services/translation.service";

import { KitLocalizedTextComponent } from "./kit-localized-text.component";

describe("KitLocalizedTextComponent", () => {
  let fixture: ComponentFixture<KitLocalizedTextComponent>;
  let component: KitLocalizedTextComponent;
  let settings: Record<string, any>;

  const dict: Record<string, string> = {
    RD_COL_LANE: "LANE",
    RDS_LANG_EN: "English",
    RDS_LANG_FR: "Français",
    UE_I18N_LINKED_BADGE: "Built-in",
  };

  beforeEach(async () => {
    settings = { customLabel: "" };
    await TestBed.configureTestingModule({
      imports: [KitLocalizedTextComponent, TranslatePipe],
      providers: [
        {
          provide: TranslationService,
          useValue: {
            translate: (key: string) => dict[key] ?? key,
            getCurrentLanguageValue: () => "en",
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(KitLocalizedTextComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput("settings", settings);
    fixture.componentRef.setInput("fieldKey", "customLabel");
    fixture.componentRef.setInput("value", "");
    fixture.detectChanges();
  });

  it("emits textInput and unlinks built-in key when typing directly", () => {
    settings["customLabelKey"] = "RD_COL_LANE";
    fixture.componentRef.setInput("settings", { ...settings });
    settings = component.settings();
    fixture.detectChanges();

    expect(component.isShowingLinkedPreview()).toBeTrue();
    expect(component.effectiveInputValue()).toBe("LANE");

    const spy = jasmine.createSpy("textInput");
    component.textInput.subscribe(spy);
    const input = fixture.nativeElement.querySelector(
      "input[type='text']",
    ) as HTMLInputElement;
    input.value = "Pilot";
    input.dispatchEvent(new Event("input"));

    expect(spy).toHaveBeenCalledWith("Pilot");
    expect(settings["customLabelKey"]).toBeUndefined();
  });

  it("updates per-language overrides and clears empty entries", () => {
    const changeSpy = jasmine.createSpy("localizedChange");
    component.localizedChange.subscribe(changeSpy);

    component.openModal();
    fixture.detectChanges();

    const frInput = fixture.nativeElement.querySelector(
      "input[data-locale='fr']",
    ) as HTMLInputElement;
    expect(frInput).toBeTruthy();

    frInput.value = "Voie";
    frInput.dispatchEvent(new Event("input"));
    fixture.detectChanges();

    expect(settings["customLabelTranslations"]).toEqual({ fr: "Voie" });
    expect(component.translationCount()).toBe(1);
    expect(changeSpy).toHaveBeenCalled();

    frInput.value = "";
    frInput.dispatchEvent(new Event("input"));
    expect(settings["customLabelTranslations"]).toBeUndefined();
  });

  it("links and unlinks a built-in phrase and clears all localization", () => {
    settings["customLabel"] = "Custom";
    component.onBuiltInKeySelected("RD_COL_LANE");
    expect(settings["customLabelKey"]).toBe("RD_COL_LANE");
    expect(settings["customLabel"]).toBe("");
    expect(component.badgeLabel()).toBe("7");
    expect(component.getLocalePlaceholder("en")).toBe("LANE");

    component.onLocaleValueInput("de", "Spur");
    expect(settings["customLabelTranslations"]).toEqual({ de: "Spur" });
    expect(component.badgeLabel()).toBe("1");

    component.clearAllLocalization();
    expect(settings["customLabelKey"]).toBeUndefined();
    expect(settings["customLabelTranslations"]).toBeUndefined();
    expect(component.badgeLabel()).toBe("");
  });
});
