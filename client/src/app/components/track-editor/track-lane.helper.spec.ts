import { fakeAsync, tick } from "@angular/core/testing";
import { Lane } from "@app/models/lane";
import { ArduinoConfig } from "@app/models/track";

import {
  DEFAULT_LANE_COLORS,
  TrackColorDebouncer,
  TrackLaneHelper,
} from "./track-lane.helper";

describe("TrackLaneHelper", () => {
  describe("normalizeTrackScale", () => {
    it("should return preset scale if within epsilon", () => {
      expect(TrackLaneHelper.normalizeTrackScale(1 / 64)).toBeCloseTo(1 / 64);
      expect(TrackLaneHelper.normalizeTrackScale(1 / 32)).toBeCloseTo(1 / 32);
    });

    it("should fallback to 1.0 for invalid scales", () => {
      expect(TrackLaneHelper.normalizeTrackScale(undefined)).toBe(1.0);
      expect(TrackLaneHelper.normalizeTrackScale(null as any)).toBe(1.0);
      expect(TrackLaneHelper.normalizeTrackScale(NaN)).toBe(1.0);
      expect(TrackLaneHelper.normalizeTrackScale(0)).toBe(1.0);
      expect(TrackLaneHelper.normalizeTrackScale(-0.5)).toBe(1.0);
      expect(TrackLaneHelper.normalizeTrackScale(1.5)).toBe(1.0);
    });

    it("should return valid custom scale if not matched to preset", () => {
      expect(TrackLaneHelper.normalizeTrackScale(0.75)).toBe(0.75);
    });
  });

  describe("createDefaultLane", () => {
    it("should create lane with default values", () => {
      const lane = TrackLaneHelper.createDefaultLane("l-1");
      expect(lane.entity_id).toBe("l-1");
      expect(lane.foreground_color).toBe("black");
      expect(lane.background_color).toBe("#ffffff");
      expect(lane.length).toBe(100);
    });

    it("should accept custom values", () => {
      const lane = TrackLaneHelper.createDefaultLane(
        "l-2",
        "yellow",
        "blue",
        45,
      );
      expect(lane.foreground_color).toBe("yellow");
      expect(lane.background_color).toBe("blue");
      expect(lane.length).toBe(45);
    });
  });

  describe("getDefaultLaneColor & createNextDefaultLane", () => {
    it("should define 8 distinct constant colors starting with the 4 factory defaults", () => {
      expect(DEFAULT_LANE_COLORS.length).toBe(8);
      expect(DEFAULT_LANE_COLORS.slice(0, 4)).toEqual([
        "#ef4444",
        "#ffffff",
        "#3b82f6",
        "#fbbf24",
      ]);
      expect(new Set(DEFAULT_LANE_COLORS).size).toBe(8);
    });

    it("should return all 8 distinct colors sequentially when building an 8-lane track from empty", () => {
      const lanes: Lane[] = [];
      for (let i = 0; i < 8; i++) {
        lanes.push(TrackLaneHelper.createNextDefaultLane(`l-${i}`, lanes));
      }
      expect(lanes.map((l) => l.background_color)).toEqual([
        ...DEFAULT_LANE_COLORS,
      ]);
      expect(lanes.every((l) => l.foreground_color === "black")).toBeTrue();
    });

    it("should pick an unused default color when an earlier default lane was removed", () => {
      const existing = [
        new Lane("l0", "black", "#ef4444", 100),
        new Lane("l2", "black", "#3b82f6", 100),
        new Lane("l3", "black", "#FBBF24", 100),
      ];
      expect(TrackLaneHelper.getDefaultLaneColor(existing)).toBe("#ffffff");
    });

    it("should wrap around cleanly after 8 lanes", () => {
      const eightLanes = DEFAULT_LANE_COLORS.map(
        (color, i) => new Lane(`l-${i}`, "black", color, 100),
      );
      expect(TrackLaneHelper.getDefaultLaneColor(eightLanes)).toBe(
        DEFAULT_LANE_COLORS[0],
      );
    });
  });

  describe("updateLaneLength", () => {
    it("should update lane length with number or string", () => {
      const lanes = [new Lane("l1", "w", "b", 10)];
      const updated = TrackLaneHelper.updateLaneLength(lanes, 0, 25.5);
      expect(updated[0].length).toBe(25.5);

      const updatedStr = TrackLaneHelper.updateLaneLength(lanes, 0, "30");
      expect(updatedStr[0].length).toBe(30);

      const updatedNan = TrackLaneHelper.updateLaneLength(lanes, 0, "invalid");
      expect(updatedNan[0].length).toBe(0);
    });
  });

  describe("updateLaneBackgroundColor & updateLaneForegroundColor", () => {
    it("should update background color and sync with arduino led overrides", () => {
      const lanes = [new Lane("l1", "white", "black", 10)];
      const arduinoConfigs: ArduinoConfig[] = [
        {
          ledStrings: [
            {
              ledLaneColorOverrides: ["black", "yellow"],
            } as any,
          ],
        } as any,
      ];

      const updated = TrackLaneHelper.updateLaneBackgroundColor(
        lanes,
        0,
        "#ff0000",
        arduinoConfigs,
      );

      expect(updated[0].background_color).toBe("#ff0000");
      expect(arduinoConfigs[0].ledStrings![0].ledLaneColorOverrides![0]).toBe(
        "#ff0000",
      );
    });

    it("should update foreground color", () => {
      const lanes = [new Lane("l1", "white", "black", 10)];
      const updated = TrackLaneHelper.updateLaneForegroundColor(
        lanes,
        0,
        "#00ff00",
      );
      expect(updated[0].foreground_color).toBe("#00ff00");
    });
  });

  describe("handleLaneDropped", () => {
    it("should reorder lanes when previousIndex and currentIndex differ", () => {
      const l1 = new Lane("l1", "w", "b", 10);
      const l2 = new Lane("l2", "y", "k", 20);
      const lanes = [l1, l2];
      const result = TrackLaneHelper.handleLaneDropped(lanes, 0, 1);
      expect(result.changed).toBeTrue();
      expect(result.lanes[0]).toBe(l2);
      expect(result.lanes[1]).toBe(l1);
    });

    it("should not reorder lanes when previousIndex equals currentIndex", () => {
      const l1 = new Lane("l1", "w", "b", 10);
      const lanes = [l1];
      const result = TrackLaneHelper.handleLaneDropped(lanes, 0, 0);
      expect(result.changed).toBeFalse();
      expect(result.lanes).toBe(lanes);
    });
  });

  describe("TrackColorDebouncer", () => {
    it("should debounce schedule calls and reset timer on re-schedule", fakeAsync(() => {
      const onFlush = jasmine.createSpy("onFlush");
      const onSchedule = jasmine.createSpy("onSchedule");
      const debouncer = new TrackColorDebouncer(400, onFlush, onSchedule);

      debouncer.schedule();
      expect(onSchedule).toHaveBeenCalledTimes(1);
      tick(300);
      expect(onFlush).not.toHaveBeenCalled();

      debouncer.schedule();
      expect(onSchedule).toHaveBeenCalledTimes(2);
      tick(300);
      expect(onFlush).not.toHaveBeenCalled();

      tick(100);
      expect(onFlush).toHaveBeenCalledTimes(1);
    }));

    it("should flush immediately when pending and ignore flush when idle", fakeAsync(() => {
      const onFlush = jasmine.createSpy("onFlush");
      const debouncer = new TrackColorDebouncer(400, onFlush);

      debouncer.flush();
      expect(onFlush).not.toHaveBeenCalled();

      debouncer.schedule();
      debouncer.flush();
      expect(onFlush).toHaveBeenCalledTimes(1);

      tick(500);
      expect(onFlush).toHaveBeenCalledTimes(1);
    }));

    it("should cancel pending flush when clear is called", fakeAsync(() => {
      const onFlush = jasmine.createSpy("onFlush");
      const debouncer = new TrackColorDebouncer(400, onFlush);

      debouncer.schedule();
      debouncer.clear();
      tick(500);
      expect(onFlush).not.toHaveBeenCalled();
    }));
  });
});
