import { ComponentHarness } from "@angular/cdk/testing";
import { CustomSelectHarness } from "@app/components/shared/custom-select/testing/custom-select.harness";

import { AssetManagerHarnessBase } from "./asset-manager.harness.base";

export class AssetManagerHarness
  extends ComponentHarness
  implements AssetManagerHarnessBase
{
  static hostSelector = AssetManagerHarnessBase.hostSelector;

  protected getDbName = this.locatorFor(
    AssetManagerHarnessBase.selectors.dbName,
  );
  protected getTotalSizeText = this.locatorFor(
    AssetManagerHarnessBase.selectors.totalSizeText,
  );
  protected getAssetCards = this.locatorForAll(
    AssetManagerHarnessBase.selectors.assetCard,
  );
  protected getAssetCardNames = this.locatorForAll(
    `${AssetManagerHarnessBase.selectors.assetCard} ${AssetManagerHarnessBase.selectors.assetName}`,
  );
  protected getTypeFilterSelect = this.locatorFor(
    CustomSelectHarness.with({
      selector: AssetManagerHarnessBase.selectors.typeFilterSelect,
    }),
  );
  protected getFilterInput = this.locatorFor(
    AssetManagerHarnessBase.selectors.filterInput,
  );
  protected getBtnNewImageSet = this.locatorFor(
    AssetManagerHarnessBase.selectors.btnNewImageSet,
  );
  protected getBtnNewAudioSet = this.locatorFor(
    AssetManagerHarnessBase.selectors.btnNewAudioSet,
  );
  protected getBackButton = this.locatorFor(
    AssetManagerHarnessBase.selectors.backBtn,
  );

  async getDatabaseName(): Promise<string> {
    const el = await this.getDbName();
    return await el.text();
  }

  async getTotalSize(): Promise<string> {
    const el = await this.getTotalSizeText();
    return await el.text();
  }

  async getAssetCardsCount(): Promise<number> {
    return (await this.getAssetCards()).length;
  }

  async getAssetCardName(index: number): Promise<string> {
    const names = await this.getAssetCardNames();
    if (index < names.length) {
      return await names[index].text();
    }
    return "";
  }

  async setFilterType(
    type: "all" | "image" | "image_set" | "sound" | "audio" | "audio_set",
  ): Promise<void> {
    const normalized = type === "sound" ? "audio" : type;
    const select = await this.getTypeFilterSelect();
    await select.selectOptionByValue(normalized);
  }

  async getActiveFilterType(): Promise<string> {
    const select = await this.getTypeFilterSelect();
    return await select.getValue();
  }

  async setSearchText(text: string): Promise<void> {
    const input = await this.getFilterInput();
    await input.clear();
    if (text) {
      await input.sendKeys(text);
    }
  }

  async clickNewImageSet(): Promise<void> {
    const btn = await this.getBtnNewImageSet();
    await btn.click();
  }

  async clickNewAudioSet(): Promise<void> {
    const btn = await this.getBtnNewAudioSet();
    await btn.click();
  }

  async clickBack(): Promise<void> {
    const btn = await this.getBackButton();
    await btn.click();
  }
}
