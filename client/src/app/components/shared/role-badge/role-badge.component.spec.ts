import { Pipe, PipeTransform } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { ActivatedRoute, Router } from "@angular/router";
import { BehaviorSubject } from "rxjs";
import { AuthGuard } from "@app/guards/auth.guard";
import { Role } from "@app/models/role";
import { AuthService } from "@app/services/auth.service";
import { LoginDialogService } from "@app/services/login-dialog.service";
import { TranslationService } from "@app/services/translation.service";

import { RoleBadgeComponent } from "./role-badge.component";

@Pipe({ name: "translate", standalone: true })
class MockTranslatePipe implements PipeTransform {
  transform(value: string): string {
    return value;
  }
}

describe("RoleBadgeComponent", () => {
  let fixture: ComponentFixture<RoleBadgeComponent>;
  let roleSubject: BehaviorSubject<Role>;
  let authServiceMock: any;
  let loginDialogMock: jasmine.SpyObj<LoginDialogService>;
  let routerMock: jasmine.SpyObj<Router>;
  let routeMock: any;

  beforeEach(async () => {
    roleSubject = new BehaviorSubject<Role>(Role.VIEWER);
    authServiceMock = {
      currentRole$: roleSubject.asObservable(),
      get currentRole() {
        return roleSubject.value;
      },
      logout: jasmine.createSpy("logout").and.callFake(() => {
        roleSubject.next(Role.VIEWER);
      }),
    };
    loginDialogMock = jasmine.createSpyObj("LoginDialogService", [
      "open",
      "close",
    ]);
    routerMock = jasmine.createSpyObj("Router", ["navigate"]);
    routeMock = {
      snapshot: {
        routeConfig: {},
        data: {},
      },
    };

    await TestBed.configureTestingModule({
      imports: [RoleBadgeComponent, MockTranslatePipe],
      providers: [
        { provide: AuthService, useValue: authServiceMock },
        { provide: LoginDialogService, useValue: loginDialogMock },
        { provide: Router, useValue: routerMock },
        { provide: ActivatedRoute, useValue: routeMock },
        {
          provide: TranslationService,
          useValue: { translate: (key: string) => key },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RoleBadgeComponent);
    fixture.detectChanges();
  });

  it("shows Viewer badge with Login action and opens LoginDialogService on click", () => {
    const btn = fixture.nativeElement.querySelector(
      '[data-testid="role-badge-login"]',
    ) as HTMLElement;
    expect(btn).toBeTruthy();
    expect(btn.textContent).toContain("MENU_ROLE_VIEWER");
    expect(btn.textContent).toContain("MENU_LOG_IN");

    btn.click();
    expect(loginDialogMock.open).toHaveBeenCalled();
  });

  it("shows Race Director badge with Logout action and logs out on click", () => {
    roleSubject.next(Role.DIRECTOR);
    fixture.detectChanges();

    const btn = fixture.nativeElement.querySelector(
      '[data-testid="role-badge-logout"]',
    ) as HTMLElement;
    expect(btn).toBeTruthy();
    expect(btn.textContent).toContain("MENU_ROLE_DIRECTOR");
    expect(btn.textContent).toContain("MENU_LOG_OUT");

    btn.click();
    expect(authServiceMock.logout).toHaveBeenCalled();
    expect(routerMock.navigate).not.toHaveBeenCalled();
  });

  it("navigates to /raceday when logging out from an AuthGuard-protected director route", () => {
    routeMock.snapshot.routeConfig = { canActivate: [AuthGuard] };
    roleSubject.next(Role.DIRECTOR);
    fixture.detectChanges();

    const btn = fixture.nativeElement.querySelector(
      '[data-testid="role-badge-logout"]',
    ) as HTMLElement;
    btn.click();

    expect(authServiceMock.logout).toHaveBeenCalled();
    expect(routerMock.navigate).toHaveBeenCalledWith(["/raceday"]);
  });

  it("renders nothing for ADMIN when previewMode is false", () => {
    roleSubject.next(Role.ADMIN);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector(".role-badge-pill")).toBeNull();
  });

  it("renders a non-interactive Viewer preview for ADMIN when previewMode is true", () => {
    roleSubject.next(Role.ADMIN);
    fixture.componentRef.setInput("previewMode", true);
    fixture.detectChanges();

    const btn = fixture.nativeElement.querySelector(
      '[data-testid="role-badge-login"]',
    ) as HTMLElement;
    expect(btn).toBeTruthy();
    expect(btn.classList.contains("is-preview")).toBeTrue();

    btn.click();
    expect(loginDialogMock.open).not.toHaveBeenCalled();
  });

  it("renders a non-clickable Admin badge when showForAdmin is true", () => {
    roleSubject.next(Role.ADMIN);
    fixture.componentRef.setInput("showForAdmin", true);
    fixture.detectChanges();

    const adminBadge = fixture.nativeElement.querySelector(
      '[data-testid="role-badge-admin"]',
    ) as HTMLElement;
    expect(adminBadge).toBeTruthy();
    expect(adminBadge.tagName).toBe("SPAN");
    expect(adminBadge.textContent).toContain("MENU_ROLE_ADMIN");
    expect(adminBadge.getAttribute("title")).toBe(
      "RD_MENU_LOGIN_DISABLED_ADMIN",
    );
  });
});
