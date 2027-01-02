import { of, throwError } from "rxjs";

import { TrackInterfaceConfigsHelper } from "./track-interface-configs.helper";

describe("TrackInterfaceConfigsHelper", () => {
  describe("factory and add/remove methods", () => {
    it("should create, add and remove ArduinoConfig", () => {
      const config = TrackInterfaceConfigsHelper.createDefaultArduinoConfig(0);
      expect(config.name).toBe("Arduino 1");
      expect(config.baudRate).toBe(115200);
      expect(config.debounceUs).toBe(200);

      const added = TrackInterfaceConfigsHelper.addArduinoConfig([]);
      expect(added.length).toBe(1);
      expect(added[0].name).toBe("Arduino 1");

      const removed = TrackInterfaceConfigsHelper.removeArduinoConfig(added, 0);
      expect(removed.length).toBe(0);
    });

    it("should create, add and remove TrackmateConfig", () => {
      const config = TrackInterfaceConfigsHelper.createDefaultTrackmateConfig(
        1,
        4,
      );
      expect(config.name).toBe("Trackmate 2");
      expect(config.numLanes).toBe(4);

      const added = TrackInterfaceConfigsHelper.addTrackmateConfig([], 2);
      expect(added.length).toBe(1);
      expect(added[0].numLanes).toBe(2);

      const removed = TrackInterfaceConfigsHelper.removeTrackmateConfig(
        added,
        0,
      );
      expect(removed.length).toBe(0);
    });

    it("should create, add and remove BartConfig", () => {
      const config = TrackInterfaceConfigsHelper.createDefaultBartConfig(0, 2);
      expect(config.name).toBe("BART 1");
      expect(config.minLapMs).toBe(1);

      const added = TrackInterfaceConfigsHelper.addBartConfig([], 3);
      expect(added.length).toBe(1);
      expect(added[0].numLanes).toBe(3);

      const removed = TrackInterfaceConfigsHelper.removeBartConfig(added, 0);
      expect(removed.length).toBe(0);
    });

    it("should create, add and remove PhidgetConfig", () => {
      const config = TrackInterfaceConfigsHelper.createDefaultPhidgetConfig(2);
      expect(config.name).toBe("Phidget 3");
      expect(config.digitalInIds.length).toBe(32);

      const added = TrackInterfaceConfigsHelper.addPhidgetConfig([]);
      expect(added.length).toBe(1);

      const removed = TrackInterfaceConfigsHelper.removePhidgetConfig(added, 0);
      expect(removed.length).toBe(0);
    });

    it("should create, add and remove DsConfig", () => {
      const config = TrackInterfaceConfigsHelper.createDefaultDsConfig(0);
      expect(config.name).toBe("DS 1");
      expect(config.baudRate).toBe(57600);

      const added = TrackInterfaceConfigsHelper.addDsConfig([]);
      expect(added.length).toBe(1);
      expect(added[0].name).toBe("DS 1");

      const removed = TrackInterfaceConfigsHelper.removeDsConfig(added, 0);
      expect(removed.length).toBe(0);
    });

    it("should pick non-colliding default names when adding after a removal or rename", () => {
      const existing = [
        {
          ...TrackInterfaceConfigsHelper.createDefaultArduinoConfig(0),
          name: "Arduino 2",
        },
      ];
      const added = TrackInterfaceConfigsHelper.addArduinoConfig(existing);
      expect(added[1].name).toBe("Arduino 3");
    });

    it("should get display names and rename any interface kind cleanly", () => {
      const lists = {
        arduinoConfigs: [{ name: "Arduino 1" } as any],
        trackmateConfigs: [{ name: "Trackmate 1" } as any],
        phidgetConfigs: [{ name: "Phidget 1" } as any],
        bartConfigs: [{ name: "BART 1" } as any],
        dsConfigs: [{ name: "DS 1" } as any],
      };

      expect(
        TrackInterfaceConfigsHelper.getInterfaceDisplayName(
          lists,
          "phidget",
          0,
        ),
      ).toBe("Phidget 1");
      expect(
        TrackInterfaceConfigsHelper.getInterfaceDisplayName(
          lists,
          "phidget",
          9,
        ),
      ).toBeNull();

      expect(
        TrackInterfaceConfigsHelper.renameInterfaceConfig(
          lists,
          "arduino",
          0,
          "  Main Arduino  ",
        ),
      ).toBeTrue();
      expect(lists.arduinoConfigs[0].name).toBe("Main Arduino");
      expect(
        TrackInterfaceConfigsHelper.renameInterfaceConfig(
          lists,
          "trackmate",
          0,
          "Club TM",
        ),
      ).toBeTrue();
      expect(lists.trackmateConfigs[0].name).toBe("Club TM");
      expect(
        TrackInterfaceConfigsHelper.renameInterfaceConfig(
          lists,
          "phidget",
          0,
          "Pit Phidget",
        ),
      ).toBeTrue();
      expect(lists.phidgetConfigs[0].name).toBe("Pit Phidget");
      expect(
        TrackInterfaceConfigsHelper.renameInterfaceConfig(
          lists,
          "bart",
          0,
          "BLE Gantry",
        ),
      ).toBeTrue();
      expect(lists.bartConfigs[0].name).toBe("BLE Gantry");
      expect(
        TrackInterfaceConfigsHelper.renameInterfaceConfig(
          lists,
          "ds",
          0,
          "Start DS",
        ),
      ).toBeTrue();
      expect(lists.dsConfigs[0].name).toBe("Start DS");

      // Blank or unchanged names return false
      expect(
        TrackInterfaceConfigsHelper.renameInterfaceConfig(
          lists,
          "ds",
          0,
          "   ",
        ),
      ).toBeFalse();
      expect(
        TrackInterfaceConfigsHelper.renameInterfaceConfig(
          lists,
          "ds",
          0,
          "Start DS",
        ),
      ).toBeFalse();
    });
  });

  describe("buildInterfaceTabs", () => {
    it("should build tab list for all configured interfaces", () => {
      const tabs = TrackInterfaceConfigsHelper.buildInterfaceTabs(
        [{ name: "A1" } as any],
        [{ name: "TM1" } as any],
        [{ name: "P1" } as any],
        [{ name: "B1" } as any],
        [{ name: "DS1" } as any],
      );

      expect(tabs.length).toBe(5);
      expect(tabs[0]).toEqual({
        id: "interface-arduino-0",
        label: "Arduino 1",
      });
      expect(tabs[1]).toEqual({
        id: "interface-trackmate-0",
        label: "Trakmate 1",
      });
      expect(tabs[2]).toEqual({
        id: "interface-phidget-0",
        label: "Phidget 1",
      });
      expect(tabs[3]).toEqual({
        id: "interface-bart-0",
        label: "BART 1",
      });
      expect(tabs[4]).toEqual({
        id: "interface-ds-0",
        label: "DS 1",
      });
    });

    it("should return empty list when no configs provided", () => {
      expect(
        TrackInterfaceConfigsHelper.buildInterfaceTabs(
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
        ),
      ).toEqual([]);
    });
  });

  describe("scrollToAndExpandInterface", () => {
    it("should ignore invalid tab IDs", () => {
      expect(() =>
        TrackInterfaceConfigsHelper.scrollToAndExpandInterface(
          "invalid-tab",
          {},
        ),
      ).not.toThrow();
    });

    it("should expand correct editor on match", () => {
      const mockArduino = { ensureSectionsExpanded: jasmine.createSpy() };
      const mockDs = { ensureSectionsExpanded: jasmine.createSpy() };
      const editors = {
        arduinoEditors: {
          get: (index: number) => (index === 0 ? mockArduino : undefined),
        } as any,
        dsEditors: {
          get: (index: number) => (index === 0 ? mockDs : undefined),
        } as any,
      };

      const cdr = { detectChanges: jasmine.createSpy() };

      TrackInterfaceConfigsHelper.scrollToAndExpandInterface(
        "interface-arduino-0",
        editors,
        cdr as any,
      );

      expect(mockArduino.ensureSectionsExpanded).toHaveBeenCalled();
      expect(cdr.detectChanges).toHaveBeenCalled();

      TrackInterfaceConfigsHelper.scrollToAndExpandInterface(
        "interface-ds-0",
        editors,
        cdr as any,
      );
      expect(mockDs.ensureSectionsExpanded).toHaveBeenCalled();
    });
  });

  describe("initializeInterfaces", () => {
    let mockDataService: any;
    let mockLogger: any;

    beforeEach(() => {
      mockDataService = {
        initializeInterface: jasmine
          .createSpy("initializeInterface")
          .and.returnValue(of({ success: true })),
        closeInterface: jasmine
          .createSpy("closeInterface")
          .and.returnValue(of({})),
      };
      mockLogger = {
        info: jasmine.createSpy("info"),
        warn: jasmine.createSpy("warn"),
        error: jasmine.createSpy("error"),
        debug: jasmine.createSpy("debug"),
      };
    });

    it("should call initializeInterface when any interface config exists", () => {
      TrackInterfaceConfigsHelper.initializeInterfaces(
        mockDataService,
        mockLogger,
        {
          arduinoConfigs: [{ name: "A1" } as any],
          trackmateConfigs: [],
          phidgetConfigs: [],
          bartConfigs: [],
          dsConfigs: [],
          numLanes: 2,
        },
      );
      expect(mockDataService.initializeInterface).toHaveBeenCalled();
      expect(mockLogger.info).toHaveBeenCalled();
    });

    it("should call initializeInterface when only dsConfig exists", () => {
      TrackInterfaceConfigsHelper.initializeInterfaces(
        mockDataService,
        mockLogger,
        {
          arduinoConfigs: [],
          trackmateConfigs: [],
          phidgetConfigs: [],
          bartConfigs: [],
          dsConfigs: [{ name: "DS 1" } as any],
          numLanes: 2,
        },
      );
      expect(mockDataService.initializeInterface).toHaveBeenCalled();
      expect(mockLogger.info).toHaveBeenCalled();
    });

    it("should warn if initializeInterface returns unsuccessful", () => {
      mockDataService.initializeInterface.and.returnValue(
        of({ success: false, message: "Port busy" }),
      );
      TrackInterfaceConfigsHelper.initializeInterfaces(
        mockDataService,
        mockLogger,
        {
          arduinoConfigs: [{ name: "A1" } as any],
          trackmateConfigs: [],
          phidgetConfigs: [],
          bartConfigs: [],
          dsConfigs: [],
          numLanes: 2,
        },
      );
      expect(mockLogger.warn).toHaveBeenCalled();
    });

    it("should error if initializeInterface throws", () => {
      mockDataService.initializeInterface.and.returnValue(
        throwError(() => new Error("Network error")),
      );
      TrackInterfaceConfigsHelper.initializeInterfaces(
        mockDataService,
        mockLogger,
        {
          arduinoConfigs: [{ name: "A1" } as any],
          trackmateConfigs: [],
          phidgetConfigs: [],
          bartConfigs: [],
          dsConfigs: [],
          numLanes: 2,
        },
      );
      expect(mockLogger.error).toHaveBeenCalled();
    });

    it("should call closeInterface when no configs exist", () => {
      TrackInterfaceConfigsHelper.initializeInterfaces(
        mockDataService,
        mockLogger,
        {
          arduinoConfigs: [],
          trackmateConfigs: [],
          phidgetConfigs: [],
          bartConfigs: [],
          dsConfigs: [],
          numLanes: 2,
        },
      );
      expect(mockDataService.closeInterface).toHaveBeenCalled();
      expect(mockLogger.debug).toHaveBeenCalled();
    });
  });

  describe("applyInterfaceAction", () => {
    const allKinds = [
      { kind: "arduino" as const, key: "arduinoConfigs" as const },
      { kind: "trackmate" as const, key: "trackmateConfigs" as const },
      { kind: "phidget" as const, key: "phidgetConfigs" as const },
      { kind: "bart" as const, key: "bartConfigs" as const },
      { kind: "ds" as const, key: "dsConfigs" as const },
    ];

    it("should add, shallow-clone on change, and remove for every interface kind", () => {
      for (const { kind, key } of allKinds) {
        const lists = {
          arduinoConfigs: [],
          trackmateConfigs: [],
          phidgetConfigs: [],
          bartConfigs: [],
          dsConfigs: [],
        };

        const addedPatch = TrackInterfaceConfigsHelper.applyInterfaceAction(
          lists,
          kind,
          "add",
          4,
        );
        const addedList = addedPatch[key]!;
        expect(addedList.length).toBe(1);
        if (kind === "trackmate" || kind === "bart") {
          expect((addedList[0] as any).numLanes).toBe(4);
        }

        Object.assign(lists, addedPatch);
        const changedPatch = TrackInterfaceConfigsHelper.applyInterfaceAction(
          lists,
          kind,
          "change",
          4,
        );
        expect(changedPatch[key]).not.toBe(lists[key]);
        expect(changedPatch[key]!.length).toBe(1);

        const removedPatch = TrackInterfaceConfigsHelper.applyInterfaceAction(
          lists,
          kind,
          "remove",
          4,
          0,
        );
        expect(removedPatch[key]!.length).toBe(0);
      }
    });
  });
});
