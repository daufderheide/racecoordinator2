import { TestBed } from "@angular/core/testing";
import { Router } from "@angular/router";

import { mainMenuPlace, MainMenuService } from "./main-menu.service";

describe("MainMenuService", () => {
  let service: MainMenuService;
  let router: { url: string; navigate: jasmine.Spy };

  beforeEach(() => {
    router = { url: "/driver-editor?id=d1", navigate: jasmine.createSpy() };
    TestBed.configureTestingModule({
      providers: [{ provide: Router, useValue: router }],
    });
    service = TestBed.inject(MainMenuService);
  });

  it("opens a page directly when no Race Day Setup page is open", () => {
    service.run("teams");
    expect(router.navigate).toHaveBeenCalledWith(["/team-editor"]);
  });

  it("does nothing when the page is already open", () => {
    service.run("drivers");
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it("passes the page to return to for the Layout Editor", () => {
    service.run("layout-editor");
    expect(router.navigate).toHaveBeenCalledWith(["/layout-editor"], {
      queryParams: { returnUrl: "/driver-editor" },
    });
  });

  it("goes to Race Day Setup first for actions that need it, then hands them over", () => {
    service.run("server");
    expect(router.navigate).toHaveBeenCalledWith(["/raceday-setup"]);
    expect(service.takePending()).toBe("server");
    expect(service.takePending()).toBeNull();
  });

  it("lets the registered page handle every action while it is open", () => {
    const handler = jasmine.createSpy("handler");
    const unregister = service.register(handler);
    service.run("drivers");
    expect(handler).toHaveBeenCalledWith("drivers");
    expect(router.navigate).not.toHaveBeenCalled();
    unregister();
    service.run("teams");
    expect(handler).toHaveBeenCalledTimes(1);
    expect(router.navigate).toHaveBeenCalledWith(["/team-editor"]);
  });

  it("only unregisters its own handler", () => {
    const first = jasmine.createSpy("first");
    const second = jasmine.createSpy("second");
    const unregisterFirst = service.register(first);
    service.register(second);
    unregisterFirst();
    service.run("about");
    expect(second).toHaveBeenCalledWith("about");
  });

  it("knows which menu each page belongs to", () => {
    expect(mainMenuPlace("/raceday-setup")?.menu).toBe("home");
    expect(mainMenuPlace("/track-editor?id=t1")?.menu).toBe("setup");
    expect(mainMenuPlace("/custom-rotation-editor?id=cr1")?.menu).toBe("setup");
    expect(mainMenuPlace("/custom-rotation-editor?id=cr1")?.action).toBe(
      "custom-rotations",
    );
    expect(mainMenuPlace("/car-editor")?.action).toBe("cars");
    expect(mainMenuPlace("/race-history")?.menu).toBe("view");
    expect(mainMenuPlace("/layout-editor#x")?.menu).toBe("edit");
    expect(mainMenuPlace("/ui-editor")?.menu).toBe("edit");
    expect(mainMenuPlace("/ui-editor")?.action).toBe("customize-ui");
    expect(mainMenuPlace("/database-manager")?.menu).toBe("settings");
    expect(mainMenuPlace("/unknown")).toBeNull();
  });

  it("registers an active UndoManager and delegates undo/redo safely", () => {
    expect(service.canUndo()).toBeFalse();
    expect(service.canRedo()).toBeFalse();

    const undoManager = {
      canUndo: jasmine.createSpy("canUndo").and.returnValue(true),
      canRedo: jasmine.createSpy("canRedo").and.returnValue(false),
      undo: jasmine.createSpy("undo"),
      redo: jasmine.createSpy("redo"),
    } as any;

    const unregister = service.registerUndoManager(undoManager);
    expect(service.canUndo()).toBeTrue();
    expect(service.canRedo()).toBeFalse();
    service.undo();
    service.redo();
    expect(undoManager.undo).toHaveBeenCalledTimes(1);
    expect(undoManager.redo).toHaveBeenCalledTimes(1);

    unregister();
    expect(service.canUndo()).toBeFalse();
  });
});
