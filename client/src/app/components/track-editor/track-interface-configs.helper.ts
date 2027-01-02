import { ChangeDetectorRef } from "@angular/core";
import { EditorTab } from "@app/components/shared/editor-section-nav/editor-section-nav.component";
import { DataService } from "@app/data.service";
import {
  ArduinoConfig,
  BartConfig,
  DsConfig,
  DsType,
  PhidgetConfig,
  TrackmateConfig,
} from "@app/models/track";
import { PinBehavior } from "@app/proto/antigravity";
import { LoggerService } from "@app/services/logger.service";

import {
  INTERFACE_FALLBACK_PREFIXES,
  interfaceCardTitle,
  TrackInterfaceKind,
  TrackInterfaceLists,
} from "./track-editor-cards.helper";
import { TrackEditorHelpEditors } from "./track-editor-help.helper";

const INTERFACE_LIST_KEYS: Record<
  TrackInterfaceKind,
  keyof TrackInterfaceLists
> = {
  arduino: "arduinoConfigs",
  trackmate: "trackmateConfigs",
  phidget: "phidgetConfigs",
  bart: "bartConfigs",
  ds: "dsConfigs",
};

export interface InitializeInterfacesOptions {
  arduinoConfigs: ArduinoConfig[];
  trackmateConfigs: TrackmateConfig[];
  phidgetConfigs: PhidgetConfig[];
  bartConfigs: BartConfig[];
  dsConfigs: DsConfig[];
  numLanes: number;
}

export class TrackInterfaceConfigsHelper {
  static nextDefaultInterfaceName(
    configs: { name?: string }[],
    prefix: string,
  ): string {
    const used = new Set(
      configs
        .map((c) => c?.name?.trim().toLowerCase())
        .filter((n): n is string => Boolean(n)),
    );
    let n = configs.length + 1;
    while (used.has(`${prefix} ${n}`.toLowerCase())) {
      n++;
    }
    return `${prefix} ${n}`;
  }

  static createDefaultArduinoConfig(count: number): ArduinoConfig {
    return {
      name: `Arduino ${count + 1}`,
      commPort: "",
      baudRate: 115200,
      debounceUs: 200,
      hardwareType: 0,
      normallyClosedLaneSensors: true,
      normallyClosedRelays: true,
      activeLowAnalogLeds: false,
      usePitsAsLaps: false,
      useLapsForSegments: false,
      lapPinPitBehavior: 3,
      digitalIds: [],
      analogIds: [],
      ledStrings: [],
    };
  }

  static addArduinoConfig(configs: ArduinoConfig[]): ArduinoConfig[] {
    const config = TrackInterfaceConfigsHelper.createDefaultArduinoConfig(
      configs.length,
    );
    config.name = TrackInterfaceConfigsHelper.nextDefaultInterfaceName(
      configs,
      "Arduino",
    );
    return [...configs, config];
  }

  static removeArduinoConfig(
    configs: ArduinoConfig[],
    index: number,
  ): ArduinoConfig[] {
    const copy = [...configs];
    copy.splice(index, 1);
    return copy;
  }

  static createDefaultTrackmateConfig(
    count: number,
    numLanes: number,
  ): TrackmateConfig {
    return {
      name: `Trackmate ${count + 1}`,
      commPort: "",
      normallyClosedRelays: true,
      normallyClosedLaneSensors: true,
      useIR: true,
      debounce: 1,
      numLanes,
      hasPerLaneRelays: false,
      lapPinPitBehavior: 3,
      lapPinBehaviors: Array(numLanes)
        .fill(0)
        .map((_, i) => PinBehavior.BEHAVIOR_LAP_BASE + i),
    };
  }

  static addTrackmateConfig(
    configs: TrackmateConfig[],
    numLanes: number,
  ): TrackmateConfig[] {
    const config = TrackInterfaceConfigsHelper.createDefaultTrackmateConfig(
      configs.length,
      numLanes,
    );
    config.name = TrackInterfaceConfigsHelper.nextDefaultInterfaceName(
      configs,
      "Trackmate",
    );
    return [...configs, config];
  }

  static removeTrackmateConfig(
    configs: TrackmateConfig[],
    index: number,
  ): TrackmateConfig[] {
    const copy = [...configs];
    copy.splice(index, 1);
    return copy;
  }

  static createDefaultBartConfig(count: number, numLanes: number): BartConfig {
    return {
      name: `BART ${count + 1}`,
      deviceName: "",
      deviceAddress: "",
      numLanes,
      minLapMs: 1,
      lapPinPitBehavior: 3,
      lapPinBehaviors: Array(numLanes)
        .fill(0)
        .map((_, i) => PinBehavior.BEHAVIOR_LAP_BASE + i),
    };
  }

  static addBartConfig(configs: BartConfig[], numLanes: number): BartConfig[] {
    const config = TrackInterfaceConfigsHelper.createDefaultBartConfig(
      configs.length,
      numLanes,
    );
    config.name = TrackInterfaceConfigsHelper.nextDefaultInterfaceName(
      configs,
      "BART",
    );
    return [...configs, config];
  }

  static removeBartConfig(configs: BartConfig[], index: number): BartConfig[] {
    const copy = [...configs];
    copy.splice(index, 1);
    return copy;
  }

  static createDefaultPhidgetConfig(count: number): PhidgetConfig {
    return {
      name: `Phidget ${count + 1}`,
      serialNumber: -1,
      isHubPort: false,
      hubPort: 0,
      normallyClosedLaneSensors: true,
      normallyClosedRelays: true,
      activeLowAnalogLeds: false,
      useLapsForSegments: false,
      lapPinPitBehavior: 3,
      digitalInIds: Array(32).fill(0),
      digitalOutIds: Array(32).fill(0),
      analogIds: Array(16).fill(0),
    };
  }

  static addPhidgetConfig(configs: PhidgetConfig[]): PhidgetConfig[] {
    const config = TrackInterfaceConfigsHelper.createDefaultPhidgetConfig(
      configs.length,
    );
    config.name = TrackInterfaceConfigsHelper.nextDefaultInterfaceName(
      configs,
      "Phidget",
    );
    return [...configs, config];
  }

  static removePhidgetConfig(
    configs: PhidgetConfig[],
    index: number,
  ): PhidgetConfig[] {
    const copy = [...configs];
    copy.splice(index, 1);
    return copy;
  }

  static createDefaultDsConfig(count: number): DsConfig {
    return {
      name: `DS ${count + 1}`,
      commPort: "",
      type: DsType.DS_300,
      baudRate: 57600,
    };
  }

  static addDsConfig(configs: DsConfig[]): DsConfig[] {
    const config = TrackInterfaceConfigsHelper.createDefaultDsConfig(
      configs.length,
    );
    config.name = TrackInterfaceConfigsHelper.nextDefaultInterfaceName(
      configs,
      "DS",
    );
    return [...configs, config];
  }

  static removeDsConfig(configs: DsConfig[], index: number): DsConfig[] {
    const copy = [...configs];
    copy.splice(index, 1);
    return copy;
  }

  static getInterfaceDisplayName(
    lists: TrackInterfaceLists,
    kind: TrackInterfaceKind,
    index: number,
  ): string | null {
    const config = TrackInterfaceConfigsHelper.getConfigList(lists, kind)[
      index
    ];
    if (!config) return null;
    return interfaceCardTitle(config, INTERFACE_FALLBACK_PREFIXES[kind], index);
  }

  static applyInterfaceAction(
    lists: TrackInterfaceLists,
    kind: TrackInterfaceKind,
    action: "add" | "remove" | "change",
    numLanes: number,
    index: number = -1,
  ): Partial<TrackInterfaceLists> {
    const key = INTERFACE_LIST_KEYS[kind];
    if (action === "change") {
      return { [key]: [...lists[key]] };
    }
    if (action === "remove") {
      const copy = [...lists[key]];
      copy.splice(index, 1);
      return { [key]: copy };
    }
    const addHandlers: Record<TrackInterfaceKind, () => unknown[]> = {
      arduino: () =>
        TrackInterfaceConfigsHelper.addArduinoConfig(lists.arduinoConfigs),
      trackmate: () =>
        TrackInterfaceConfigsHelper.addTrackmateConfig(
          lists.trackmateConfigs,
          numLanes,
        ),
      phidget: () =>
        TrackInterfaceConfigsHelper.addPhidgetConfig(lists.phidgetConfigs),
      bart: () =>
        TrackInterfaceConfigsHelper.addBartConfig(lists.bartConfigs, numLanes),
      ds: () => TrackInterfaceConfigsHelper.addDsConfig(lists.dsConfigs),
    };
    return { [key]: addHandlers[kind]() };
  }

  static renameInterfaceConfig(
    lists: TrackInterfaceLists,
    kind: TrackInterfaceKind,
    index: number,
    newName: string,
  ): boolean {
    const trimmed = (newName || "").trim();
    if (!trimmed) return false;
    const list = TrackInterfaceConfigsHelper.getConfigList(lists, kind);
    const config = list[index];
    if (!config || config.name === trimmed) return false;
    config.name = trimmed;
    const key = INTERFACE_LIST_KEYS[kind];
    (lists[key] as { name?: string }[]) = [...list];
    return true;
  }

  private static getConfigList(
    lists: TrackInterfaceLists,
    kind: TrackInterfaceKind,
  ): { name?: string }[] {
    return lists[INTERFACE_LIST_KEYS[kind]];
  }

  static buildInterfaceTabs(
    arduinoConfigs: ArduinoConfig[] | undefined,
    trackmateConfigs: TrackmateConfig[] | undefined,
    phidgetConfigs: PhidgetConfig[] | undefined,
    bartConfigs: BartConfig[] | undefined,
    dsConfigs?: DsConfig[] | undefined,
  ): EditorTab[] {
    const tabs: EditorTab[] = [];

    arduinoConfigs?.forEach((_, i) => {
      tabs.push({ id: `interface-arduino-${i}`, label: `Arduino ${i + 1}` });
    });

    trackmateConfigs?.forEach((_, i) => {
      tabs.push({ id: `interface-trackmate-${i}`, label: `Trakmate ${i + 1}` });
    });

    phidgetConfigs?.forEach((_, i) => {
      tabs.push({ id: `interface-phidget-${i}`, label: `Phidget ${i + 1}` });
    });

    bartConfigs?.forEach((_, i) => {
      tabs.push({ id: `interface-bart-${i}`, label: `BART ${i + 1}` });
    });

    dsConfigs?.forEach((_, i) => {
      tabs.push({ id: `interface-ds-${i}`, label: `DS ${i + 1}` });
    });

    return tabs;
  }

  static scrollToAndExpandInterface(
    tabId: string,
    editors: TrackEditorHelpEditors,
    cdr?: ChangeDetectorRef,
  ): void {
    const match = tabId.match(
      /interface-(arduino|trackmate|phidget|bart|ds)-(\d+)/,
    );
    if (!match) return;

    const type = match[1];
    const index = parseInt(match[2], 10);

    switch (type) {
      case "arduino":
        editors.arduinoEditors?.get(index)?.ensureSectionsExpanded();
        break;
      case "trackmate":
        editors.trakmateEditors?.get(index)?.ensureSectionsExpanded();
        break;
      case "phidget":
        editors.phidgetEditors?.get(index)?.ensureSectionsExpanded();
        break;
      case "bart":
        editors.bartEditors?.get(index)?.ensureSectionsExpanded();
        break;
      case "ds":
        editors.dsEditors?.get(index)?.ensureSectionsExpanded();
        break;
    }

    if (cdr) {
      cdr.detectChanges();
    }

    setTimeout(() => {
      const element = document.getElementById(tabId);
      const container = document.querySelector(".preview-panel");
      if (element && container) {
        const topPos =
          element.getBoundingClientRect().top -
          container.getBoundingClientRect().top +
          container.scrollTop;

        container.scrollTo({
          top: topPos - 24,
          behavior: "smooth",
        });
      } else if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  }

  static initializeInterfaces(
    dataService: DataService,
    logger: LoggerService,
    options: InitializeInterfacesOptions,
  ): void {
    if (
      options.arduinoConfigs.length > 0 ||
      options.trackmateConfigs.length > 0 ||
      options.phidgetConfigs.length > 0 ||
      options.bartConfigs.length > 0 ||
      (options.dsConfigs && options.dsConfigs.length > 0)
    ) {
      dataService
        .initializeInterface(
          options.arduinoConfigs,
          options.trackmateConfigs,
          options.phidgetConfigs,
          options.numLanes,
          options.bartConfigs,
          options.dsConfigs,
        )
        .subscribe({
          next: (response) => {
            if (!response.success) {
              logger.warn(
                `Failed to initialize interfaces: ${response.message}`,
              );
            } else {
              logger.info("Interfaces initialized successfully");
            }
          },
          error: (err) => {
            logger.error("Error calling initializeInterface", err);
          },
        });
    } else {
      dataService.closeInterface().subscribe({
        next: () => logger.debug("Interface closed successfully"),
        error: (err) => logger.error("Error closing interface", err),
      });
    }
  }
}
