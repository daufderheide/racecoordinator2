import {
  Driver,
  DRIVER_AUDIO_DEFAULTS,
  DriverAudioConfigKey,
  DriverAudioSlotDefault,
  EMPTY_DRIVER_ID,
  sanitizeDriverAudio,
} from "@app/models/driver";
import { IDriverModel } from "@app/proto/antigravity";

import { ConverterCache } from "./converter_cache";

export class DriverConverter {
  private static cache = new ConverterCache<Driver>();

  static clearCache() {
    this.cache.clear();
  }

  static get(id: string): Driver | undefined {
    return this.cache.get(id);
  }

  static getEmptyDriver(): Driver {
    return new Driver(EMPTY_DRIVER_ID, "Empty", "", undefined, {
      lapAudio: { type: "preset" },
      bestLapAudio: { type: "preset" },
      penaltyAudio: { type: "preset", url: "/assets/default_penalty_Penalty" },
    });
  }

  private static mapAudio(
    protoAudio?: any,
    defaultType: "preset" | "tts" | "none" | "audio_set" = "preset",
  ): {
    type: "preset" | "tts" | "none" | "audio_set";
    url?: string;
    text?: string;
  } {
    let type = protoAudio?.type as any;

    // Fix incorrectly backfilled drivers that saved fuel audio as 'preset'
    if (defaultType === "audio_set" && (type === "preset" || !type)) {
      type = "audio_set";
    }
    if (type === "preset" && protoAudio?.url === "default_fuel_level") {
      type = "audio_set";
    }

    return {
      type: type || defaultType,
      url: protoAudio?.url || undefined,
      text: protoAudio?.text || undefined,
    };
  }

  private static updateDriverAudio(target: Driver, source: any): void {
    for (const [key, def] of Object.entries(DRIVER_AUDIO_DEFAULTS) as Array<
      [DriverAudioConfigKey, DriverAudioSlotDefault]
    >) {
      const raw =
        key === "penaltyAudio"
          ? source.falseStartAudio || source.penaltyAudio
          : source[key];
      (target as unknown as Record<string, any>)[key] = sanitizeDriverAudio(
        this.mapAudio(raw, def.type),
        def.url,
        def.type,
        def.text,
      );
    }
  }

  static fromProto(proto: IDriverModel): Driver {
    if (!proto) {
      return this.getEmptyDriver();
    }

    const entityId = proto.model?.entityId;

    // Is Reference if name is missing but entityId is present
    const isReference = !proto.name && !!entityId;

    if (isReference) {
      const cached = this.cache.get(entityId);
      if (cached) return cached;
      if (entityId === EMPTY_DRIVER_ID) return this.getEmptyDriver();
    }

    const finalId = entityId || (proto.name ? "" : EMPTY_DRIVER_ID);

    if (finalId) {
      const cached = this.cache.get(finalId);
      if (cached) {
        if (isReference) {
          return cached;
        }
        // Update in place to preserve references
        cached.name =
          proto.name || (finalId === EMPTY_DRIVER_ID ? "Empty" : "Unknown");
        cached.nickname = proto.nickname || "";
        cached.avatarUrl = proto.avatarUrl || undefined;
        cached.labelIds = (proto as any).label_ids
          ? [...(proto as any).label_ids]
          : (proto as any).labelIds
            ? [...(proto as any).labelIds]
            : cached.labelIds || [];
        this.updateDriverAudio(cached, proto as any);
        return cached;
      }
    }

    return this.cache.process(finalId, isReference, () => {
      const d = new Driver(
        finalId,
        proto.name || (finalId === EMPTY_DRIVER_ID ? "Empty" : "Unknown"),
        proto.nickname || "",
        proto.avatarUrl || undefined,
        {
          lapAudio: this.mapAudio(proto.lapAudio),
          bestLapAudio: this.mapAudio(proto.bestLapAudio),
          penaltyAudio: this.mapAudio(proto.penaltyAudio),
          overallBestLapAudio: this.mapAudio(proto.overallBestLapAudio),
          overallLaneBestLapAudio: this.mapAudio(proto.overallLaneBestLapAudio),
          raceBestLapAudio: this.mapAudio(proto.raceBestLapAudio),
          raceLaneBestLapAudio: this.mapAudio(proto.raceLaneBestLapAudio),
          heatBestLapAudio: this.mapAudio(proto.heatBestLapAudio),
          newRaceLeaderAudio: this.mapAudio(proto.newRaceLeaderAudio),
          newHeatLeaderAudio: this.mapAudio(proto.newHeatLeaderAudio),
          pitInAudio: this.mapAudio(proto.pitInAudio),
          fuelAudio: this.mapAudio(proto.fuelAudio, "audio_set"),
          driftLapAudio: this.mapAudio(proto.driftLapAudio),
        },
      );
      d.labelIds = (proto as any).label_ids
        ? [...(proto as any).label_ids]
        : (proto as any).labelIds
          ? [...(proto as any).labelIds]
          : [];
      return d;
    });
  }

  static fromJSON(json: any): Driver {
    const id = json.entity_id || json.id || "";
    const cached = this.cache.get(id);
    if (cached) {
      cached.name = json.name || "";
      cached.nickname = json.nickname || "";
      cached.avatarUrl = json.avatarUrl;
      cached.labelIds = Array.isArray(json.labelIds)
        ? [...json.labelIds]
        : Array.isArray(json.label_ids)
          ? [...json.label_ids]
          : cached.labelIds || [];
      this.updateDriverAudio(cached, json);
      return cached;
    }
    const d = new Driver(
      id,
      json.name || "",
      json.nickname || "",
      json.avatarUrl,
      {
        lapAudio: this.mapAudio(json.lapAudio),
        bestLapAudio: this.mapAudio(json.bestLapAudio),
        penaltyAudio: this.mapAudio(json.penaltyAudio),
        overallBestLapAudio: this.mapAudio(json.overallBestLapAudio),
        overallLaneBestLapAudio: this.mapAudio(json.overallLaneBestLapAudio),
        raceBestLapAudio: this.mapAudio(json.raceBestLapAudio),
        raceLaneBestLapAudio: this.mapAudio(json.raceLaneBestLapAudio),
        heatBestLapAudio: this.mapAudio(json.heatBestLapAudio),
        newRaceLeaderAudio: this.mapAudio(json.newRaceLeaderAudio),
        newHeatLeaderAudio: this.mapAudio(json.newHeatLeaderAudio),
        pitInAudio: this.mapAudio(json.pitInAudio),
        fuelAudio: this.mapAudio(json.fuelAudio, "audio_set"),
        driftLapAudio: this.mapAudio(json.driftLapAudio),
      },
    );
    d.labelIds = Array.isArray(json.labelIds)
      ? [...json.labelIds]
      : Array.isArray(json.label_ids)
        ? [...json.label_ids]
        : [];
    this.cache.process(id, false, () => d);
    return d;
  }

  static register(driver: Driver): void {
    if (!driver || !driver.entity_id) return;

    const existing = this.cache.get(driver.entity_id);
    if (existing) {
      // Update in place to preserve references
      existing.name = driver.name;
      existing.nickname = driver.nickname;
      existing.avatarUrl = driver.avatarUrl;
      existing.lapAudio = driver.lapAudio;
      existing.bestLapAudio = driver.bestLapAudio;
      existing.penaltyAudio = driver.penaltyAudio;
      existing.overallBestLapAudio = driver.overallBestLapAudio;
      existing.overallLaneBestLapAudio = driver.overallLaneBestLapAudio;
      existing.raceBestLapAudio = driver.raceBestLapAudio;
      existing.raceLaneBestLapAudio = driver.raceLaneBestLapAudio;
      existing.heatBestLapAudio = driver.heatBestLapAudio;
      existing.newRaceLeaderAudio = driver.newRaceLeaderAudio;
      existing.newHeatLeaderAudio = driver.newHeatLeaderAudio;
      existing.pitInAudio = driver.pitInAudio;
      existing.fuelAudio = driver.fuelAudio;
      existing.driftLapAudio = driver.driftLapAudio;
      existing.labelIds = [...(driver.labelIds || [])];
    } else {
      // Manually populate cache using process to ensure valid state
      // access private cache if possible, or use a workaround.
      // Since `process` is the main entry, we can use it with isRef=false
      this.cache.process(driver.entity_id, false, () => driver);
    }
  }
}
