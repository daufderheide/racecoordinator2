export abstract class AssetManagerHarnessBase {
  static readonly hostSelector = "app-asset-manager";

  static readonly selectors = {
    dbName: ".active-db-name",
    totalSizeText: ".usage-text",
    assetCard: ".asset-card:not(.folder-card)",
    folderCard: ".folder-card",
    typeFilterSelect: "#asset-type-filter",
    filterInput: ".filter-input",
    btnNewImageSet: ".new-set-zone button:nth-child(1)",
    btnNewAudioSet: ".new-set-zone button:nth-child(2)",
    backBtn: "app-back-button button",
    assetName: ".asset-name",
  };

  abstract getDatabaseName(): Promise<string>;
  abstract getTotalSize(): Promise<string>;
  abstract getAssetCardsCount(): Promise<number>;
  abstract getAssetCardName(index: number): Promise<string>;
  abstract setFilterType(
    type: "all" | "image" | "image_set" | "sound" | "audio" | "audio_set",
  ): Promise<void>;
  abstract getActiveFilterType(): Promise<string>;
  abstract setSearchText(text: string): Promise<void>;
  abstract clickNewImageSet(): Promise<void>;
  abstract clickNewAudioSet(): Promise<void>;
  abstract clickBack(): Promise<void>;
}
