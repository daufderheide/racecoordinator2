import { TestbedHarnessEnvironment } from "@angular/cdk/testing/testbed";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { of } from "rxjs";
import { TranslationService } from "@app/services/translation.service";

import { ConfirmationModalComponent } from "./confirmation-modal.component";
import { ConfirmationModalHarness } from "./testing/confirmation-modal.harness";

describe("ConfirmationModalComponent", () => {
  let component: ConfirmationModalComponent;
  let fixture: ComponentFixture<ConfirmationModalComponent>;
  let harness: ConfirmationModalHarness;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ConfirmationModalComponent],
      providers: [
        {
          provide: TranslationService,
          useValue: {
            translate: (key: string) => `TRANSLATED_${key}`,
            getTranslationsLoaded: () => of(true),
          },
        },
      ],
    }).compileComponents();
  });

  beforeEach(async () => {
    fixture = TestBed.createComponent(ConfirmationModalComponent);
    component = fixture.componentInstance;
    harness = await TestbedHarnessEnvironment.harnessForFixture(
      fixture,
      ConfirmationModalHarness,
    );
    fixture.detectChanges();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("should not be visible by default", async () => {
    expect(component.visible()).toBeFalse();
    expect(await harness.isVisible()).toBeFalse();
  });

  it("should be visible when visible input is true", async () => {
    fixture.componentRef.setInput("visible", true);
    fixture.detectChanges();
    expect(await harness.isVisible()).toBeTrue();
  });

  it("should emit cancel event on cancel click", async () => {
    spyOn(component.cancel, "emit");
    fixture.componentRef.setInput("visible", true);
    fixture.detectChanges();

    await harness.clickCancel();

    expect(component.cancel.emit).toHaveBeenCalled();
  });

  it("should emit confirm event on confirm click", async () => {
    spyOn(component.confirm, "emit");
    fixture.componentRef.setInput("visible", true);
    fixture.detectChanges();

    await harness.clickConfirm();

    expect(component.confirm.emit).toHaveBeenCalled();
  });

  it("should not set native title attribute on host element", () => {
    fixture.componentRef.setInput("title", "UE_CONFIRM_DISCARD_TITLE");
    fixture.detectChanges();
    expect(fixture.nativeElement.getAttribute("title")).toBeNull();
  });

  it("should render cancel button by default", () => {
    fixture.componentRef.setInput("visible", true);
    fixture.detectChanges();

    const cancelBtn = fixture.nativeElement.querySelector(".btn-cancel");
    expect(cancelBtn).not.toBeNull();

    const confirmBtn = fixture.nativeElement.querySelector(".btn-confirm");
    expect(confirmBtn.classList.contains("btn-primary")).toBeFalse();
  });

  it("should hide cancel button and style confirm button as primary when showCancel is false", () => {
    fixture.componentRef.setInput("visible", true);
    fixture.componentRef.setInput("showCancel", false);
    fixture.detectChanges();

    const cancelBtn = fixture.nativeElement.querySelector(".btn-cancel");
    expect(cancelBtn).toBeNull();

    const confirmBtn = fixture.nativeElement.querySelector(".btn-confirm");
    expect(confirmBtn).not.toBeNull();
    expect(confirmBtn.classList.contains("btn-primary")).toBeTrue();
  });

  it("should not render help link when helpLinkText is empty", () => {
    fixture.componentRef.setInput("visible", true);
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector(
        '[data-testid="confirmation-modal-help-link"]',
      ),
    ).toBeNull();
  });

  it("should render help link and emit helpClick when helpLinkText is set", () => {
    spyOn(component.helpClick, "emit");
    fixture.componentRef.setInput("visible", true);
    fixture.componentRef.setInput(
      "helpLinkText",
      "RDS_UPDATE_DOWNGRADE_LEARN_MORE",
    );
    fixture.detectChanges();

    const helpLink = fixture.nativeElement.querySelector(
      '[data-testid="confirmation-modal-help-link"]',
    ) as HTMLButtonElement;
    expect(helpLink).not.toBeNull();
    expect(helpLink.textContent).toContain(
      "TRANSLATED_RDS_UPDATE_DOWNGRADE_LEARN_MORE",
    );

    helpLink.click();
    expect(component.helpClick.emit).toHaveBeenCalled();
  });
});
