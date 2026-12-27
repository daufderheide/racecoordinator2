import { ComponentFixture, TestBed } from "@angular/core/testing";
import { BehaviorSubject } from "rxjs";
import { Role } from "@app/models/role";
import { AbsoluteWidgetNode } from "@app/models/settings";
import { AuthService } from "@app/services/auth.service";
import { LoginDialogService } from "@app/services/login-dialog.service";
import { TranslationService } from "@app/services/translation.service";

import { RacedayRoleBadgeComponent } from "./raceday-role-badge.component";

describe("RacedayRoleBadgeComponent", () => {
  let fixture: ComponentFixture<RacedayRoleBadgeComponent>;
  let roleSubject: BehaviorSubject<Role>;

  const baseWidget: AbsoluteWidgetNode = {
    id: "role-1",
    widgetType: "role-badge",
    x: 0,
    y: 0,
    width: 240,
    height: 44,
    zIndex: 100,
    fontSize: 18,
    textColor: "#e2e8f0",
  };

  beforeEach(async () => {
    roleSubject = new BehaviorSubject<Role>(Role.VIEWER);

    await TestBed.configureTestingModule({
      imports: [RacedayRoleBadgeComponent],
      providers: [
        {
          provide: AuthService,
          useValue: {
            currentRole$: roleSubject.asObservable(),
            get currentRole() {
              return roleSubject.value;
            },
            logout: jasmine.createSpy("logout"),
          },
        },
        {
          provide: LoginDialogService,
          useValue: jasmine.createSpyObj("LoginDialogService", ["open"]),
        },
        {
          provide: TranslationService,
          useValue: { translate: (k: string) => k },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RacedayRoleBadgeComponent);
    fixture.componentRef.setInput("widget", baseWidget);
    fixture.detectChanges();
  });

  it("renders widget-styled role badge for VIEWER", () => {
    const pill = fixture.nativeElement.querySelector(
      '[data-testid="role-badge-login"]',
    ) as HTMLElement;
    expect(pill).toBeTruthy();
    expect(pill.classList.contains("is-widget")).toBeTrue();
  });

  it("hides badge for ADMIN in live mode and previews it in editor mode", () => {
    roleSubject.next(Role.ADMIN);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector(".role-badge-pill")).toBeNull();

    fixture.componentRef.setInput("isEditor", true);
    fixture.detectChanges();
    const preview = fixture.nativeElement.querySelector(
      '[data-testid="role-badge-login"]',
    ) as HTMLElement;
    expect(preview).toBeTruthy();
    expect(preview.classList.contains("is-preview")).toBeTrue();
  });

  it("renders Admin badge in live mode when customSettings.showForAdmin is true", () => {
    roleSubject.next(Role.ADMIN);
    fixture.componentRef.setInput("isEditor", false);
    fixture.componentRef.setInput("widget", {
      ...baseWidget,
      customSettings: { showForAdmin: true },
    });
    fixture.detectChanges();

    const adminBadge = fixture.nativeElement.querySelector(
      '[data-testid="role-badge-admin"]',
    ) as HTMLElement;
    expect(adminBadge).toBeTruthy();
    expect(adminBadge.textContent).toContain("MENU_ROLE_ADMIN");
  });
});
