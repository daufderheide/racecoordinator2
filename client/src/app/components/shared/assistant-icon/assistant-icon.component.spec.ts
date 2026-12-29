import { ComponentFixture, TestBed } from "@angular/core/testing";

import { AssistantIconComponent } from "./assistant-icon.component";

describe("AssistantIconComponent", () => {
  let fixture: ComponentFixture<AssistantIconComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AssistantIconComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(AssistantIconComponent);
    fixture.detectChanges();
  });

  it("renders the shared assistant mascot image with configurable size and class", () => {
    const img = fixture.nativeElement.querySelector("img") as HTMLImageElement;
    expect(img).not.toBeNull();
    expect(img.getAttribute("src")).toContain("assets/assistant_mascot.png");
    expect(img.className).toContain("assistant-logo");
    expect(img.style.width).toBe("20px");
    expect(img.style.height).toBe("20px");

    fixture.componentRef.setInput("size", 16);
    fixture.componentRef.setInput("imgClass", "assistant-mascot-icon");
    fixture.detectChanges();

    expect(img.className).toContain("assistant-mascot-icon");
    expect(img.style.width).toBe("16px");
    expect(img.style.height).toBe("16px");
  });
});
