import { fakeAsync, tick } from "@angular/core/testing";

import {
  focusLane,
  focusPoolTileNow,
  focusSearchNow,
  RdlKeys,
} from "./rdl-keys";

const drv = (id: string) => ({ entity_id: id }) as any;

function setup(poolIds = ["a", "b", "c"], racingIds: string[] = []) {
  const host: any = {
    selectedParticipants: racingIds.map(drv),
    toggleParticipantSelection: jasmine.createSpy("toggle"),
    swapParticipants: jasmine.createSpy("swap"),
    editParticipant: jasmine.createSpy("edit"),
  };
  let pool = poolIds.map(drv);
  const cleared = jasmine.createSpy("clear");
  const keys = new RdlKeys(
    () => host,
    () => pool,
    cleared,
  );
  return {
    host,
    keys,
    cleared,
    setPool: (ids: string[]) => (pool = ids.map(drv)),
  };
}

const key = (k: string, init: KeyboardEventInit = {}) =>
  new KeyboardEvent("keydown", { key: k, cancelable: true, ...init });

describe("RdlKeys", () => {
  describe("in the Find a driver box", () => {
    it("adds the first driver with Enter, keeping the search box", () => {
      const { host, keys } = setup();
      const input = document.createElement("input");
      const e = key("Enter");
      Object.defineProperty(e, "target", { value: input });
      keys.onSearchKey(e);
      expect(e.defaultPrevented).toBeTrue();
      expect(host.toggleParticipantSelection).toHaveBeenCalledWith(
        jasmine.objectContaining({ entity_id: "a" }),
        false,
        input,
      );
    });

    it("moves the pick with Up/Down and stays inside the list", () => {
      const { keys } = setup();
      expect(keys.isActive(0)).toBeTrue();
      keys.onSearchKey(key("ArrowDown"));
      keys.onSearchKey(key("ArrowDown"));
      keys.onSearchKey(key("ArrowDown"));
      expect(keys.isActive(2)).toBeTrue();
      keys.onSearchKey(key("ArrowUp"));
      expect(keys.isActive(1)).toBeTrue();
      for (let i = 0; i < 4; i++) keys.onSearchKey(key("ArrowUp"));
      expect(keys.isActive(0)).toBeTrue();
    });

    it("adds the picked driver, then the pick stays in place", () => {
      const { host, keys } = setup();
      keys.onSearchKey(key("ArrowDown"));
      keys.onSearchKey(key("Enter"));
      expect(
        host.toggleParticipantSelection.calls.argsFor(0)[0].entity_id,
      ).toBe("b");
      expect(keys.active).toBe(1);
    });

    it("adds everyone shown with Shift+Enter or Ctrl+Enter", () => {
      const { host, keys } = setup();
      keys.onSearchKey(key("Enter", { shiftKey: true }));
      expect(host.toggleParticipantSelection).toHaveBeenCalledTimes(3);
      host.toggleParticipantSelection.calls.reset();
      keys.onSearchKey(key("Enter", { ctrlKey: true }));
      expect(host.toggleParticipantSelection).toHaveBeenCalledTimes(3);
      expect(keys.active).toBe(0);
    });

    it("clears the search with Esc and starts again at the top", () => {
      const { keys, cleared } = setup();
      keys.onSearchKey(key("ArrowDown"));
      keys.onSearchKey(key("Escape"));
      expect(cleared).toHaveBeenCalled();
      expect(keys.active).toBe(0);
      keys.onSearchKey(key("ArrowDown"));
      keys.onSearchChanged();
      expect(keys.active).toBe(0);
    });

    it("edits the picked driver with Ctrl+E (or Cmd+E)", () => {
      const { host, keys } = setup();
      keys.onSearchKey(key("ArrowDown"));
      keys.onSearchKey(key("e", { ctrlKey: true }));
      expect(host.editParticipant).toHaveBeenCalledWith(
        jasmine.objectContaining({ entity_id: "b" }),
      );
      keys.onSearchKey(key("E", { metaKey: true }));
      expect(host.editParticipant).toHaveBeenCalledTimes(2);
    });

    it("does nothing on an empty list or other keys", () => {
      const { host, keys, setPool } = setup();
      setPool([]);
      keys.onSearchKey(key("Enter"));
      keys.onSearchKey(key("e", { ctrlKey: true }));
      keys.onSearchKey(key("x"));
      expect(host.toggleParticipantSelection).not.toHaveBeenCalled();
      expect(host.editParticipant).not.toHaveBeenCalled();
      expect(keys.isActive(0)).toBeTrue();
    });

    it("keeps the pick valid when the list gets shorter", () => {
      const { keys, setPool } = setup();
      keys.active = 2;
      setPool(["a"]);
      expect(keys.isActive(0)).toBeTrue();
    });

    it("moves the pick horizontally with Left/Right and stays inside the list", () => {
      const { keys } = setup(["a", "b", "c", "d"]);
      keys.onSearchKey(key("ArrowRight"));
      keys.onSearchKey(key("ArrowRight"));
      expect(keys.isActive(2)).toBeTrue();
      keys.onSearchKey(key("ArrowRight"));
      keys.onSearchKey(key("ArrowRight"));
      expect(keys.isActive(3)).toBeTrue();
      keys.onSearchKey(key("ArrowLeft"));
      expect(keys.isActive(2)).toBeTrue();
      for (let i = 0; i < 4; i++) keys.onSearchKey(key("ArrowLeft"));
      expect(keys.isActive(0)).toBeTrue();
    });

    it("navigates rows visually with Up/Down in a multi-row, multi-column pool", () => {
      const panel = document.createElement("div");
      panel.className = "rdl-panel";
      const input = document.createElement("input");
      panel.appendChild(input);
      // Row 0: a (0..160), b (170..340), c (350..520)
      // Row 1: d (0..260), e (270..520)
      const rects = [
        { left: 0, top: 0, width: 160, height: 52 },
        { left: 170, top: 0, width: 170, height: 52 },
        { left: 350, top: 0, width: 170, height: 52 },
        { left: 0, top: 60, width: 260, height: 52 },
        { left: 270, top: 60, width: 250, height: 52 },
      ];
      rects.forEach((r, i) => {
        const btn = document.createElement("button");
        btn.setAttribute("data-rdl-pool-index", String(i));
        spyOn(btn, "getBoundingClientRect").and.returnValue({
          ...r,
          right: r.left + r.width,
          bottom: r.top + r.height,
          x: r.left,
          y: r.top,
          toJSON: () => ({}),
        } as DOMRect);
        panel.appendChild(btn);
      });
      document.body.appendChild(panel);

      try {
        const { keys } = setup(["a", "b", "c", "d", "e"]);
        const inputKey = (k: string) => {
          const e = key(k);
          Object.defineProperty(e, "target", { value: input });
          return e;
        };

        // Start at 0 (a) -> Down goes to 3 (d), Right goes to 4 (e)
        keys.onSearchKey(inputKey("ArrowDown"));
        expect(keys.isActive(3)).toBeTrue();
        keys.onSearchKey(inputKey("ArrowRight"));
        expect(keys.isActive(4)).toBeTrue();

        // Up from 4 (e, center=395) lands on 2 (c, 350..520)
        keys.onSearchKey(inputKey("ArrowUp"));
        expect(keys.isActive(2)).toBeTrue();

        // Left from 2 (c) goes to 1 (b, center=255), Down lands on 3 (d, 0..260)
        keys.onSearchKey(inputKey("ArrowLeft"));
        expect(keys.isActive(1)).toBeTrue();
        keys.onSearchKey(inputKey("ArrowDown"));
        expect(keys.isActive(3)).toBeTrue();
      } finally {
        panel.remove();
      }
    });

    it("navigates column-major pools horizontally and vertically", () => {
      const panel = document.createElement("div");
      panel.className = "rdl-panel";
      const input = document.createElement("input");
      panel.appendChild(input);
      // Column 1: a (0), b (1), c (2)
      // Column 2: d (3), e (4), f (5)
      const rects = [
        { left: 0, top: 0, width: 200, height: 52 },
        { left: 0, top: 60, width: 200, height: 52 },
        { left: 0, top: 120, width: 200, height: 52 },
        { left: 210, top: 0, width: 200, height: 52 },
        { left: 210, top: 60, width: 200, height: 52 },
        { left: 210, top: 120, width: 200, height: 52 },
      ];
      rects.forEach((r, i) => {
        const btn = document.createElement("button");
        btn.setAttribute("data-rdl-pool-index", String(i));
        spyOn(btn, "getBoundingClientRect").and.returnValue({
          ...r,
          right: r.left + r.width,
          bottom: r.top + r.height,
          x: r.left,
          y: r.top,
          toJSON: () => ({}),
        } as DOMRect);
        panel.appendChild(btn);
      });
      document.body.appendChild(panel);

      try {
        const { keys } = setup(["a", "b", "c", "d", "e", "f"]);
        const inputKey = (k: string) => {
          const e = key(k);
          Object.defineProperty(e, "target", { value: input });
          return e;
        };

        // Start at 0 (a): Right -> 3 (d), Down -> 4 (e), Left -> 1 (b), Up -> 0 (a)
        keys.onSearchKey(inputKey("ArrowRight"));
        expect(keys.isActive(3)).toBeTrue();
        keys.onSearchKey(inputKey("ArrowDown"));
        expect(keys.isActive(4)).toBeTrue();
        keys.onSearchKey(inputKey("ArrowLeft"));
        expect(keys.isActive(1)).toBeTrue();
        keys.onSearchKey(inputKey("ArrowUp"));
        expect(keys.isActive(0)).toBeTrue();
      } finally {
        panel.remove();
      }
    });

    it("lets Left/Right edit text in the middle of a query until pool navigation starts", () => {
      const { keys } = setup(["a", "b", "c"]);
      const input = document.createElement("input");
      input.value = "driver";
      input.selectionStart = 3;
      input.selectionEnd = 3;

      const leftMid = key("ArrowLeft");
      Object.defineProperty(leftMid, "target", { value: input });
      keys.onSearchKey(leftMid);
      expect(leftMid.defaultPrevented).toBeFalse();
      expect(keys.isActive(0)).toBeTrue();

      // At end of query, Right enters pool navigation and Left moves back in pool.
      input.selectionStart = 6;
      input.selectionEnd = 6;
      const rightEnd = key("ArrowRight");
      Object.defineProperty(rightEnd, "target", { value: input });
      keys.onSearchKey(rightEnd);
      expect(rightEnd.defaultPrevented).toBeTrue();
      expect(keys.isActive(1)).toBeTrue();

      const leftNav = key("ArrowLeft");
      Object.defineProperty(leftNav, "target", { value: input });
      keys.onSearchKey(leftNav);
      expect(leftNav.defaultPrevented).toBeTrue();
      expect(keys.isActive(0)).toBeTrue();
    });
  });

  describe("on a lane", () => {
    it("takes the driver out with Delete, Backspace or Enter", () => {
      for (const k of ["Delete", "Backspace", "Enter"]) {
        const { host, keys } = setup([], ["a", "b"]);
        const e = key(k);
        keys.onLaneKey(e, 0, drv("a"));
        expect(e.defaultPrevented).toBeTrue();
        expect(host.toggleParticipantSelection).toHaveBeenCalledWith(
          jasmine.objectContaining({ entity_id: "a" }),
          true,
        );
      }
    });

    it("swaps lanes with Alt+Up/Down, not past the ends", () => {
      const { host, keys } = setup([], ["a", "b", "c"]);
      keys.onLaneKey(key("ArrowDown", { altKey: true }), 0, drv("a"));
      expect(host.swapParticipants).toHaveBeenCalledWith(0, 1);
      keys.onLaneKey(key("ArrowUp", { altKey: true }), 0, drv("a"));
      keys.onLaneKey(key("ArrowDown", { altKey: true }), 2, drv("c"));
      expect(host.swapParticipants).toHaveBeenCalledTimes(1);
    });

    it("only moves the keyboard with plain Up/Down", () => {
      const { host, keys } = setup([], ["a", "b"]);
      keys.onLaneKey(key("ArrowDown"), 0, drv("a"));
      expect(host.swapParticipants).not.toHaveBeenCalled();
      expect(host.toggleParticipantSelection).not.toHaveBeenCalled();
    });

    it("edits the driver with Ctrl+E and ignores other keys", () => {
      const { host, keys } = setup([], ["a"]);
      keys.onLaneKey(key("e", { ctrlKey: true }), 0, drv("a"));
      expect(host.editParticipant).toHaveBeenCalled();
      keys.onLaneKey(key("q"), 0, drv("a"));
      expect(host.toggleParticipantSelection).not.toHaveBeenCalled();
    });

    it("skips Ctrl+E when the page can't edit drivers", () => {
      const { host, keys } = setup([], ["a"]);
      delete host.editParticipant;
      const e = key("e", { ctrlKey: true });
      keys.onLaneKey(e, 0, drv("a"));
      expect(e.defaultPrevented).toBeFalse();
    });
  });

  describe("in the available driver pool", () => {
    it("navigates pool tiles with Arrow keys and moves DOM focus", () => {
      const panel = document.createElement("div");
      panel.className = "rdl-panel";
      const buttons = ["a", "b", "c"].map((_, i) => {
        const btn = document.createElement("button");
        btn.style.display = "block";
        btn.style.width = "120px";
        btn.style.height = "40px";
        btn.setAttribute("data-rdl-pool-index", String(i));
        panel.appendChild(btn);
        return btn;
      });
      document.body.appendChild(panel);

      try {
        const { keys } = setup(["a", "b", "c"]);
        buttons[0].focus();

        const down = key("ArrowDown");
        Object.defineProperty(down, "currentTarget", { value: buttons[0] });
        keys.onPoolKey(down, 0, drv("a"));
        expect(down.defaultPrevented).toBeTrue();
        expect(keys.isActive(1)).toBeTrue();
        expect(document.activeElement).toBe(buttons[1]);

        const down2 = key("ArrowDown");
        Object.defineProperty(down2, "currentTarget", { value: buttons[1] });
        keys.onPoolKey(down2, 1, drv("b"));
        expect(keys.isActive(2)).toBeTrue();
        expect(document.activeElement).toBe(buttons[2]);

        const up = key("ArrowUp");
        Object.defineProperty(up, "currentTarget", { value: buttons[2] });
        keys.onPoolKey(up, 2, drv("c"));
        expect(keys.isActive(1)).toBeTrue();
        expect(document.activeElement).toBe(buttons[1]);

        const up2 = key("ArrowUp");
        Object.defineProperty(up2, "currentTarget", { value: buttons[1] });
        keys.onPoolKey(up2, 1, drv("b"));
        expect(keys.isActive(0)).toBeTrue();
        expect(document.activeElement).toBe(buttons[0]);
      } finally {
        panel.remove();
      }
    });

    it("adds the driver on Enter or Space and focuses the next tile or search when empty", fakeAsync(() => {
      const panel = document.createElement("div");
      panel.className = "rdl-panel";
      const search = document.createElement("input");
      search.id = "rdl-driver-search";
      panel.appendChild(search);
      const buttons = ["a", "b"].map((_, i) => {
        const btn = document.createElement("button");
        btn.setAttribute("data-rdl-pool-index", String(i));
        panel.appendChild(btn);
        return btn;
      });
      document.body.appendChild(panel);

      try {
        const { host, keys, setPool } = setup(["a", "b"]);
        host.toggleParticipantSelection.and.callFake((p: any) => {
          if (p.entity_id === "a") {
            setPool(["b"]);
            buttons[1].remove();
          } else {
            setPool([]);
            buttons[0].remove();
          }
        });

        buttons[0].focus();
        const enter = key("Enter");
        Object.defineProperty(enter, "currentTarget", { value: buttons[0] });
        keys.onPoolKey(enter, 0, drv("a"));
        expect(enter.defaultPrevented).toBeTrue();
        tick();
        expect(document.activeElement).toBe(buttons[0]);

        const space = key(" ");
        Object.defineProperty(space, "currentTarget", { value: buttons[0] });
        keys.onPoolKey(space, 0, drv("b"));
        tick();
        expect(document.activeElement).toBe(search);
      } finally {
        panel.remove();
      }
    }));

    it("adds all shown with Shift+Enter, clears on Escape, and edits on Ctrl+E", fakeAsync(() => {
      const panel = document.createElement("div");
      panel.className = "rdl-panel";
      const search = document.createElement("input");
      search.id = "rdl-driver-search";
      panel.appendChild(search);
      const btn = document.createElement("button");
      btn.setAttribute("data-rdl-pool-index", "0");
      panel.appendChild(btn);
      document.body.appendChild(panel);

      try {
        const { host, keys, cleared } = setup(["a", "b"]);
        const editEvt = key("e", { ctrlKey: true });
        Object.defineProperty(editEvt, "currentTarget", { value: btn });
        keys.onPoolKey(editEvt, 0, drv("a"));
        expect(host.editParticipant).toHaveBeenCalledWith(
          jasmine.objectContaining({ entity_id: "a" }),
        );

        const esc = key("Escape");
        Object.defineProperty(esc, "currentTarget", { value: btn });
        keys.onPoolKey(esc, 0, drv("a"));
        expect(cleared).toHaveBeenCalled();
        expect(document.activeElement).toBe(search);

        const shiftEnter = key("Enter", { shiftKey: true });
        Object.defineProperty(shiftEnter, "currentTarget", { value: btn });
        keys.onPoolKey(shiftEnter, 0, drv("a"));
        expect(host.toggleParticipantSelection).toHaveBeenCalledTimes(2);
        tick();
        expect(document.activeElement).toBe(search);
      } finally {
        panel.remove();
      }
    }));
  });

  describe("focusLane", () => {
    it("puts the keyboard on the lane after the redraw", fakeAsync(() => {
      const el = document.createElement("div");
      el.tabIndex = 0;
      el.setAttribute("data-rdl-lane", "3");
      document.body.appendChild(el);
      focusLane(3);
      tick();
      expect(document.activeElement).toBe(el);
      el.remove();
    }));

    it("does nothing for no lane", fakeAsync(() => {
      expect(() => {
        focusLane(-1);
        tick();
      }).not.toThrow();
    }));

    it("focusPoolTileNow and focusSearchNow ignore missing elements", () => {
      expect(() => {
        focusPoolTileNow(-1);
        focusPoolTileNow(99);
        focusSearchNow(document.createElement("div"));
      }).not.toThrow();
    });
  });
});
