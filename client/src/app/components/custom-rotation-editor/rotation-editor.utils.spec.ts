import { CdkDragDrop } from "@angular/cdk/drag-drop";

import {
  adjustHeatLanes,
  appendHeatToRotation,
  areAllRotationsExpanded,
  buildHeatDropListIds,
  BUILTIN_FILL_ROTATION_OPTIONS,
  calculateMaxDriverAndStepUp,
  calculateWindowScale,
  convertPreviewHeatsToCustomHeats,
  generateStepUpDrivers,
  generateUniqueRotationAssetName,
  generateUniqueRotationSetName,
  generateVirtualDrivers,
  getRotationUnsavedReasons,
  handleRotationDrop,
  insertRotationSorted,
  isRotationNameUnique,
  reorderFilteredRotationHeat,
  restoreRotationsWithExpandedState,
  syncRotationDriverCounts,
  toggleAllRotationsExpanded,
} from "./rotation-editor.utils";
import { LocalRotation } from "./rotation-export.utils";

describe("rotation-editor.utils", () => {
  it("should generate virtual drivers and step-up drivers", () => {
    const vDrivers = generateVirtualDrivers(3);
    expect(vDrivers.length).toBe(3);
    expect(vDrivers[0]).toEqual({ id: 1, name: "Driver 1" });
    expect(vDrivers[2]).toEqual({ id: 3, name: "Driver 3" });

    const sDrivers = generateStepUpDrivers(2);
    expect(sDrivers.length).toBe(2);
    expect(sDrivers[0]).toEqual({ id: -1, stepUpIndex: 1, name: "Step-Up 1" });
    expect(sDrivers[1]).toEqual({ id: -2, stepUpIndex: 2, name: "Step-Up 2" });
  });

  it("should build heat drop list IDs including expanded rotations", () => {
    const rotations: LocalRotation[] = [
      {
        isExpanded: true,
        heats: [{ driverIndices: [0, 0] }],
      },
      {
        isExpanded: false,
        heats: [{ driverIndices: [0, 0] }],
      },
    ];

    const ids = buildHeatDropListIds(rotations, 2);
    expect(ids).toContain("rot-0-heat-0-lane-0");
    expect(ids).toContain("rot-0-heat-0-lane-1");
    expect(ids).not.toContain("rot-1-heat-0-lane-0");
  });

  it("should adjust heat lanes when number of lanes changes", () => {
    const rotations: LocalRotation[] = [
      {
        heats: [{ driverIndices: [1, 2] }],
      },
    ];

    // Expand to 4 lanes
    adjustHeatLanes(rotations, 4);
    expect(rotations[0].heats?.[0]?.driverIndices).toEqual([1, 2, 0, 0]);

    // Shrink to 3 lanes
    adjustHeatLanes(rotations, 3);
    expect(rotations[0].heats?.[0]?.driverIndices).toEqual([1, 2, 0]);
  });

  it("should generate unique rotation set names with underscore suffixes", () => {
    const sets = [
      { entity_id: "s1", name: "Club", num_lanes: 4, custom_rotations: [] },
      { entity_id: "s2", name: "Club_1", num_lanes: 4, custom_rotations: [] },
    ];

    expect(generateUniqueRotationSetName("New Custom Rotation Set", [])).toBe(
      "New Custom Rotation Set",
    );
    expect(generateUniqueRotationSetName("Club", sets, false)).toBe("Club_2");
    expect(generateUniqueRotationSetName("Club", sets, true)).toBe("Club_2");
    expect(generateUniqueRotationSetName("Club_1", sets, true)).toBe("Club_2");
    expect(generateUniqueRotationSetName("Club 1", sets, true)).toBe(
      "Club 1_1",
    );
  });

  it("should generate unique rotation asset names", () => {
    const assets = [
      { type: "custom_rotation", name: "New Custom Rotation 1" },
      { type: "custom_rotation", name: "New Custom Rotation 2" },
    ] as any[];

    const unique = generateUniqueRotationAssetName(
      "New Custom Rotation",
      assets,
    );
    expect(unique).toBe("New Custom Rotation 3");
  });

  describe("handleRotationDrop", () => {
    it("should handle drop from driver-pool or step-up-pool to lane", () => {
      const rotations: LocalRotation[] = [
        {
          heats: [{ driverIndices: [0, 0, 0, 0] }],
        },
      ];

      const event = {
        previousContainer: { id: "step-up-pool" },
        container: { id: "rot-0-heat-0-lane-2" },
        item: { data: { id: -1 } },
      } as unknown as CdkDragDrop<any>;

      const changed = handleRotationDrop(event, rotations);
      expect(changed).toBeTrue();
      expect(rotations[0].heats?.[0]?.driverIndices?.[2]).toBe(-1);
    });

    it("should handle swap between two lanes in same rotation", () => {
      const rotations: LocalRotation[] = [
        {
          heats: [
            { driverIndices: [1, 2, 3, 4] },
            { driverIndices: [5, 6, 7, 8] },
          ],
        },
      ];

      const event = {
        previousContainer: { id: "rot-0-heat-0-lane-1" },
        container: { id: "rot-0-heat-1-lane-3" },
      } as unknown as CdkDragDrop<any>;

      const changed = handleRotationDrop(event, rotations);
      expect(changed).toBeTrue();
      expect(rotations[0].heats?.[0]?.driverIndices?.[1]).toBe(8);
      expect(rotations[0].heats?.[1]?.driverIndices?.[3]).toBe(2);
    });

    it("should clear lane when dropped back to driver-pool or step-up-pool", () => {
      const rotations: LocalRotation[] = [
        {
          heats: [{ driverIndices: [1, 2, 3, 4] }],
        },
      ];

      const event = {
        previousContainer: { id: "rot-0-heat-0-lane-0" },
        container: { id: "driver-pool" },
      } as unknown as CdkDragDrop<any>;

      const changed = handleRotationDrop(event, rotations);
      expect(changed).toBeTrue();
      expect(rotations[0].heats?.[0]?.driverIndices?.[0]).toBe(0);
    });

    it("should calculate maximum virtual driver and step-up IDs across rotations and heats", () => {
      const rotations: LocalRotation[] = [
        {
          numDrivers: 6,
          heats: [
            { driverIndices: [1, 2, 3, 4] },
            { driverIndices: [-1, -3, 7, 0] },
          ],
        },
        {
          numDrivers: 8,
          heats: [{ driverIndices: [5, 6, 9, 8] }],
        },
      ];

      const result = calculateMaxDriverAndStepUp(rotations);
      expect(result.maxDriverId).toBe(9);
      expect(result.maxStepUpId).toBe(3);
    });

    it("should sync rotation driver counts based on highest driver ID in heats", () => {
      const rotations: LocalRotation[] = [
        {
          numDrivers: 4,
          heats: [{ driverIndices: [1, 2, 7, 0] }],
        },
      ];

      syncRotationDriverCounts(rotations);
      expect(rotations[0].numDrivers).toBe(7);
    });

    it("should restore rotations preserving expanded state", () => {
      const stateRotations = [
        { numDrivers: 4, heats: [] },
        { numDrivers: 6, heats: [] },
      ];
      const currentRotations: LocalRotation[] = [
        { numDrivers: 4, isExpanded: false },
        { numDrivers: 6, isExpanded: true },
      ];

      const restored = restoreRotationsWithExpandedState(
        stateRotations,
        currentRotations,
      );
      expect(restored[0].isExpanded).toBeFalse();
      expect(restored[1].isExpanded).toBeTrue();
    });

    it("should validate rotation name uniqueness", () => {
      const assets = [
        {
          type: "custom_rotation",
          name: "Club Rotation",
          model: { entityId: "a1" },
        },
      ] as any[];

      expect(isRotationNameUnique("", assets)).toBeFalse();
      expect(isRotationNameUnique("Club Rotation", assets)).toBeFalse();
      expect(isRotationNameUnique("Club Rotation", assets, "a1")).toBeTrue();
      expect(isRotationNameUnique("Unique Name", assets)).toBeTrue();
    });

    it("should generate unsaved reasons", () => {
      expect(
        getRotationUnsavedReasons("", true, [], false, false, false),
      ).toContain("DISCARD_REASON_ROTATION_NAME_EMPTY");

      expect(
        getRotationUnsavedReasons("Name", false, [], false, false, false),
      ).toContain("DISCARD_REASON_ROTATION_NAME_DUPLICATE");

      expect(
        getRotationUnsavedReasons("Name", true, [], false, false, false),
      ).toContain("DISCARD_REASON_ROTATION_EMPTY");

      expect(
        getRotationUnsavedReasons(
          "Name",
          true,
          [{ heats: [] }],
          true,
          false,
          false,
        ),
      ).toContain("DISCARD_REASON_ROTATION_ERRORS");

      expect(
        getRotationUnsavedReasons(
          "Name",
          true,
          [{ heats: [] }],
          false,
          true,
          false,
        ),
      ).toContain("DISCARD_REASON_SAVING");

      expect(
        getRotationUnsavedReasons(
          "Name",
          true,
          [{ heats: [] }],
          false,
          false,
          true,
        ),
      ).toContain("DISCARD_REASON_EXIT_TOO_QUICKLY");
    });

    it("should calculate window scale and insert rotation sorted", () => {
      expect(calculateWindowScale(1600, 900)).toBe(1);
      expect(calculateWindowScale(800, 450)).toBe(0.5);

      const rotations: LocalRotation[] = [{ numDrivers: 4 }, { numDrivers: 8 }];
      insertRotationSorted(rotations, { numDrivers: 6 });
      expect(rotations.map((r) => r.numDrivers)).toEqual([4, 6, 8]);
    });

    it("should check and toggle all rotations expanded state", () => {
      expect(areAllRotationsExpanded([])).toBeFalse();
      const rotations: LocalRotation[] = [
        { numDrivers: 4, isExpanded: false },
        { numDrivers: 6, isExpanded: true },
      ];
      expect(areAllRotationsExpanded(rotations)).toBeFalse();

      toggleAllRotationsExpanded(rotations);
      expect(areAllRotationsExpanded(rotations)).toBeTrue();

      toggleAllRotationsExpanded(rotations);
      expect(rotations.every((r) => !r.isExpanded)).toBeTrue();

      toggleAllRotationsExpanded(rotations, true);
      expect(areAllRotationsExpanded(rotations)).toBeTrue();
    });

    it("should append heat and reorder filtered heats", () => {
      const rotation: LocalRotation = { numDrivers: 4 };
      appendHeatToRotation(rotation, 4);
      appendHeatToRotation(rotation, 4);
      expect(rotation.heats?.length).toBe(2);
      expect(rotation.heats?.[0].driverIndices).toEqual([0, 0, 0, 0]);

      rotation.heats![0].isStepUpBoundary = true;
      expect(reorderFilteredRotationHeat(rotation, 0, 0)).toBeFalse();
      expect(reorderFilteredRotationHeat(rotation, 0, 1)).toBeTrue();
      expect(rotation.heats?.[1].isStepUpBoundary).toBeTrue();
    });

    it("defines built-in fill rotation options and converts preview heats", () => {
      expect(BUILTIN_FILL_ROTATION_OPTIONS.map((o) => o.value)).toEqual([
        "RoundRobin",
        "FriendlyRoundRobin",
        "EuropeanRoundRobin",
        "SingleHeat",
        "SingleHeatSolo",
        "SingleHeatSoloAllLanes",
      ]);

      const converted = convertPreviewHeatsToCustomHeats(
        [
          {
            group: 0,
            step: 1,
            isStepUpBoundary: false,
            lanes: [
              { driverNumber: 1 },
              { driverNumber: 0 },
              { isStepUp: true, stepUpIndex: 0 },
              { driverNumber: 4 },
            ],
          },
          {
            group: 2,
            step: 2,
            isStepUpBoundary: true,
            lanes: [{ driverNumber: 2 }, { driverNumber: 3 }],
          },
        ],
        4,
      );

      expect(converted).toEqual([
        {
          driverIndices: [1, 0, -1, 4],
          group: 0,
          isStepUpBoundary: false,
          step: 1,
        },
        {
          driverIndices: [2, 3, 0, 0],
          group: 2,
          isStepUpBoundary: true,
          step: 2,
        },
      ]);
      expect(convertPreviewHeatsToCustomHeats([], 4)).toEqual([]);
    });
  });
});
