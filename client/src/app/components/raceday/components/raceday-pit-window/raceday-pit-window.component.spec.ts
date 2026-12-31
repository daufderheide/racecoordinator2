import { Pipe, PipeTransform } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { PitWindowStatus } from "@app/proto/antigravity";

import { RacedayPitWindowComponent } from "./raceday-pit-window.component";

@Pipe({ standalone: true, name: "translate" })
class MockTranslatePipe implements PipeTransform {
  transform(value: string): string {
    return value;
  }
}

describe("RacedayPitWindowComponent", () => {
  let component: RacedayPitWindowComponent;
  let fixture: ComponentFixture<RacedayPitWindowComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RacedayPitWindowComponent],
    })
      .overrideComponent(RacedayPitWindowComponent, {
        add: { imports: [MockTranslatePipe] },
      })
      .compileComponents();
    fixture = TestBed.createComponent(RacedayPitWindowComponent);
    component = fixture.componentInstance;
  });

  it("hides when disabled and displays active state, window index, and formatted countdown", () => {
    const mockParent: any = {
      pitWindowStatus: PitWindowStatus.PIT_WINDOW_DISABLED,
      pitWindowRemainingSeconds: 0,
      pitWindowRemainingLaps: 0,
      activePitWindowIndex: 0,
      totalPitWindows: 0,
      pitWindowNotificationRemainingSeconds: 0,
    };
    fixture.componentRef.setInput("parent", mockParent);
    fixture.detectChanges();
    expect(component.isVisible).toBeFalse();

    mockParent.pitWindowStatus = PitWindowStatus.PIT_WINDOW_OPEN;
    mockParent.pitWindowRemainingSeconds = 75;
    mockParent.activePitWindowIndex = 2;
    mockParent.totalPitWindows = 3;
    mockParent.pitWindowNotificationRemainingSeconds = 2;
    expect(component.isVisible).toBeTrue();
    expect(component.statusLabelKey).toBe("RD_PIT_WINDOW_OPEN");
    expect(component.statusClass).toBe("pit-window-open pit-window-flash");
    expect(component.countdownText).toBe("1:15");
  });

  it("shows closing warning and lap-based countdown when remainingLaps is positive", () => {
    const mockParent: any = {
      pitWindowStatus: PitWindowStatus.PIT_WINDOW_CLOSING_SOON,
      pitWindowRemainingSeconds: 0,
      pitWindowRemainingLaps: 3,
      activePitWindowIndex: 1,
      totalPitWindows: 1,
      pitWindowNotificationRemainingSeconds: 0,
    };
    fixture.componentRef.setInput("parent", mockParent);
    expect(component.statusLabelKey).toBe("RD_PIT_WINDOW_CLOSING");
    expect(component.statusClass).toBe("pit-window-closing pit-window-flash");
    expect(component.countdownText).toBe("3L");
  });
});
