import { TestbedHarnessEnvironment } from "@angular/cdk/testing/testbed";
import { Component } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { TranslationService } from "@app/services/translation.service";

import { ProgressModalComponent } from "./progress-modal.component";
import { ProgressModalHarness } from "./testing/progress-modal.harness";

@Component({
  standalone: true,
  imports: [ProgressModalComponent],
  template: `
    <app-progress-modal
      [visible]="true"
      title="RD_EXPORT_XLS_PROGRESS_TITLE"
      message="RD_EXPORT_XLS_PROGRESS_MSG"
    ></app-progress-modal>
  `,
})
class TestHostComponent {}

describe("ProgressModalComponent", () => {
  let component: ProgressModalComponent;
  let fixture: ComponentFixture<ProgressModalComponent>;
  let harness: ProgressModalHarness;
  let translationServiceSpy: jasmine.SpyObj<TranslationService>;

  beforeEach(async () => {
    translationServiceSpy = jasmine.createSpyObj("TranslationService", [
      "translate",
    ]);
    translationServiceSpy.translate.and.callFake((key: string) => key);

    await TestBed.configureTestingModule({
      imports: [ProgressModalComponent],
      providers: [
        { provide: TranslationService, useValue: translationServiceSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProgressModalComponent);
    component = fixture.componentInstance;
    harness = await TestbedHarnessEnvironment.harnessForFixture(
      fixture,
      ProgressModalHarness,
    );
    fixture.detectChanges();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("should not be visible by default and keep dialog closed", async () => {
    expect(component.visible()).toBeFalse();
    expect(await harness.isVisible()).toBeFalse();
    const dialog: HTMLDialogElement = fixture.nativeElement.querySelector(
      "dialog.progress-dialog",
    );
    expect(dialog.open).toBeFalse();
  });

  it("should open native dialog and show spinner, title, and message when visible", async () => {
    fixture.componentRef.setInput("visible", true);
    fixture.componentRef.setInput("title", "EXPORT_TITLE");
    fixture.componentRef.setInput("message", "EXPORT_MESSAGE");
    fixture.detectChanges();

    expect(await harness.isVisible()).toBeTrue();
    expect(await harness.hasSpinner()).toBeTrue();
    expect(await harness.getTitle()).toBe("EXPORT_TITLE");
    expect(await harness.getMessage()).toBe("EXPORT_MESSAGE");

    const dialog: HTMLDialogElement = fixture.nativeElement.querySelector(
      "dialog.progress-dialog",
    );
    expect(dialog.open).toBeTrue();
    expect(dialog.getAttribute("aria-labelledby")).toBe("progress-modal-title");
    expect(dialog.getAttribute("aria-describedby")).toBe(
      "progress-modal-message",
    );
  });

  it("should close native dialog when visible returns to false", async () => {
    fixture.componentRef.setInput("visible", true);
    fixture.detectChanges();
    const dialog: HTMLDialogElement = fixture.nativeElement.querySelector(
      "dialog.progress-dialog",
    );
    expect(dialog.open).toBeTrue();

    fixture.componentRef.setInput("visible", false);
    fixture.detectChanges();
    expect(dialog.open).toBeFalse();
    expect(await harness.isVisible()).toBeFalse();
  });

  it("should prevent default on cancel event so Escape cannot dismiss while busy", () => {
    const cancelEvent = new Event("cancel", { cancelable: true });
    component.onCancel(cancelEvent);
    expect(cancelEvent.defaultPrevented).toBeTrue();
  });

  it("should close open dialog on destroy", () => {
    fixture.componentRef.setInput("visible", true);
    fixture.detectChanges();
    const dialog: HTMLDialogElement = fixture.nativeElement.querySelector(
      "dialog.progress-dialog",
    );
    expect(dialog.open).toBeTrue();

    fixture.destroy();
    expect(dialog.open).toBeFalse();
  });

  it("should strip the native title attribute when bound via static title attribute", async () => {
    const hostFixture = TestBed.createComponent(TestHostComponent);
    hostFixture.detectChanges();
    await hostFixture.whenStable();

    const modalEl: HTMLElement | null =
      hostFixture.nativeElement.querySelector("app-progress-modal");
    expect(modalEl).toBeTruthy();
    expect(modalEl?.hasAttribute("title")).toBeFalse();
  });
});
