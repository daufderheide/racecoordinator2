import {
  buildCellPickerOptions,
  computeCellPickerPosition,
  getRotationSitOutKeys,
  RotationCellPickerState,
} from "./rotation-cell-picker.helper";
import { RotationChecks } from "./rotation-checks.utils";
import { LocalRotation } from "./rotation-export.utils";

describe("rotation-cell-picker.helper", () => {
  it("computes picker position with downward default and upward flip near viewport bottom", () => {
    const downEl = {
      closest: () => ({ scrollTop: 42 }),
      getBoundingClientRect: () => ({
        left: 100,
        top: 120,
        bottom: 160,
      }),
    } as any;

    const downPos = computeCellPickerPosition(downEl);
    expect(downPos.scrollTop).toBe(42);
    expect(downPos.left).toBe(100);
    expect(downPos.openUpward).toBeFalse();
    expect(downPos.top).toBe(166);

    const upEl = {
      closest: () => null,
      getBoundingClientRect: () => ({
        left: 1200,
        top: window.innerHeight - 80,
        bottom: window.innerHeight - 40,
      }),
    } as any;

    const upPos = computeCellPickerPosition(upEl);
    expect(upPos.openUpward).toBeTrue();
    expect(upPos.left).toBeLessThanOrEqual(window.innerWidth - 292);
  });

  it("builds available drivers excluding drivers already in the heat", () => {
    const rotations: LocalRotation[] = [
      {
        numDrivers: 4,
        heats: [{ driverIndices: [1, 2, 0, 0] }],
      },
    ];
    const picker: RotationCellPickerState = {
      rotIdx: 0,
      heatIdx: 0,
      laneIdx: 1,
      top: 0,
      left: 0,
      openUpward: false,
    };
    const mockChecks = () => ({ heatCounts: [1, 1, 2, 0] }) as RotationChecks;

    const opts = buildCellPickerOptions(picker, rotations, mockChecks);
    expect(opts.current).toBe(2);
    expect(opts.available).toEqual([
      { id: 3, count: 2 },
      { id: 4, count: 0 },
    ]);

    expect(buildCellPickerOptions(null, rotations, mockChecks)).toEqual({
      current: 0,
      available: [],
    });
  });

  it("collects sit-out collapse keys only for heats with sitting-out drivers", () => {
    const rotation = {
      numDrivers: 5,
      heats: [
        { driverIndices: [1, 2, 3, 4] },
        { driverIndices: [1, 2, 3, 4, 5] },
      ],
    };
    const keys = getRotationSitOutKeys(rotation, 1, [rotation.heats[0]]);
    expect(keys).toEqual(["1:0"]);
  });
});
