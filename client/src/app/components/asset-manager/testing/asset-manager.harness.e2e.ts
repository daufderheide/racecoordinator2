import { Locator } from "@playwright/test";
import { CustomSelectHarnessE2e } from "@app/components/shared/custom-select/testing/custom-select.harness.e2e";

import { AssetManagerHarnessBase } from "./asset-manager.harness.base";

export class AssetManagerHarnessE2e implements AssetManagerHarnessBase {
  constructor(private locator: Locator) {}

  private get base() {
    return AssetManagerHarnessBase;
  }

  private get dbName() {
    return this.locator.locator(this.base.selectors.dbName);
  }
  private get totalSizeText() {
    return this.locator.locator(this.base.selectors.totalSizeText);
  }
  private get assetCards() {
    return this.locator.locator(this.base.selectors.assetCard);
  }
  private get typeFilterSelect() {
    return this.locator.locator(this.base.selectors.typeFilterSelect);
  }
  private get filterInput() {
    return this.locator.locator(this.base.selectors.filterInput);
  }
  private get btnNewImageSet() {
    return this.locator.locator(this.base.selectors.btnNewImageSet);
  }
  private get btnNewAudioSet() {
    return this.locator.locator(this.base.selectors.btnNewAudioSet);
  }
  private get backButton() {
    return this.locator.locator(this.base.selectors.backBtn);
  }

  async getDatabaseName(): Promise<string> {
    return await this.dbName.innerText();
  }

  async getTotalSize(): Promise<string> {
    return await this.totalSizeText.innerText();
  }

  async getAssetCardsCount(): Promise<number> {
    return await this.assetCards.count();
  }

  async getAssetCardName(index: number): Promise<string> {
    const card = this.assetCards.nth(index);
    return await card.locator(this.base.selectors.assetName).innerText();
  }

  async setFilterType(
    type: "all" | "image" | "image_set" | "sound" | "audio" | "audio_set",
  ): Promise<void> {
    const normalized = type === "sound" ? "audio" : type;
    const select = new CustomSelectHarnessE2e(this.typeFilterSelect);
    await select.toggle();
    await select.selectOptionByValue(normalized);
  }

  async getActiveFilterType(): Promise<string> {
    return (await this.typeFilterSelect.getAttribute("data-value")) || "";
  }

  async setSearchText(text: string): Promise<void> {
    await this.filterInput.fill(text);
  }

  async clickNewImageSet(): Promise<void> {
    await this.btnNewImageSet.click();
  }

  async clickNewAudioSet(): Promise<void> {
    await this.btnNewAudioSet.click();
  }

  async clickBack(): Promise<void> {
    await this.backButton.click();
  }

  async setLayoutMode(
    mode: "list" | "small" | "medium" | "large",
  ): Promise<void> {
    await this.locator.locator(`.layout-btn-${mode}`).click();
  }
}
