import { Pipe, PipeTransform } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { PitOptions } from "@app/models/pit_options";

import { RaceEditorPitOptionsComponent } from "./race-editor-pit-options.component";

@Pipe({ standalone: true, name: "translate" })
class MockTranslatePipe implements PipeTransform {
  transform(value: string): string {
    return value;
  }
}

describe("RaceEditorPitOptionsComponent", () => {
  let component: RaceEditorPitOptionsComponent;
  let fixture: ComponentFixture<RaceEditorPitOptionsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RaceEditorPitOptionsComponent],
    })
      .overrideComponent(RaceEditorPitOptionsComponent, {
        add: { imports: [MockTranslatePipe] },
      })
      .compileComponents();
    fixture = TestBed.createComponent(RaceEditorPitOptionsComponent);
    component = fixture.componentInstance;
  });

  it("initializes a default window when enabling pit windows with empty windows list", () => {
    const pit = new PitOptions();
    pit.windows = [];
    fixture.componentRef.setInput("pitOptions", pit);
    fixture.componentRef.setInput("isEditMode", true);
    fixture.detectChanges();
    const spy = spyOn(component.changed, "emit");

    component.onPitWindowToggled(true);
    expect(pit.pit_window_enabled).toBeTrue();
    expect(pit.windows.length).toBe(1);
    expect(pit.windows[0]).toEqual({ open_value: 30, close_value: 90 });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("adds staggered endurance windows and supports removing windows", () => {
    const pit = new PitOptions({
      pit_window_enabled: true,
      window_basis: "ELAPSED_TIME",
      windows: [{ open_value: 30, close_value: 90 }],
    });
    fixture.componentRef.setInput("pitOptions", pit);
    fixture.componentRef.setInput("isEditMode", true);
    fixture.detectChanges();

    component.addWindow();
    expect(pit.windows.length).toBe(2);
    expect(pit.windows[1]).toEqual({ open_value: 120, close_value: 180 });

    component.removeWindow(0);
    expect(pit.windows.length).toBe(1);
    expect(pit.windows[0]).toEqual({ open_value: 120, close_value: 180 });
  });

  it("identifies penalty types requiring numeric penalty values", () => {
    expect(component.needsPenaltyValue("NONE")).toBeFalse();
    expect(component.needsPenaltyValue("WARNING")).toBeFalse();
    expect(component.needsPenaltyValue("DISQUALIFY")).toBeFalse();
    expect(component.needsPenaltyValue("TIME")).toBeTrue();
    expect(component.needsPenaltyValue("LAP")).toBeTrue();
    expect(component.needsPenaltyValue("LANE_POWER")).toBeTrue();
  });
});
