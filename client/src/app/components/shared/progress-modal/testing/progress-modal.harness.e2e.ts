import { Locator } from "@playwright/test";

import { ProgressModalHarnessBase } from "./progress-modal.harness.base";

export class ProgressModalHarnessE2e implements ProgressModalHarnessBase {
  constructor(private locator: Locator) {}

  private get base() {
    return ProgressModalHarnessBase;
  }

  private get modalContent() {
    return this.locator.locator(this.base.selectors.content);
  }

  private get titleElement() {
    return this.locator.locator(this.base.selectors.title);
  }

  private get messageElement() {
    return this.locator.locator(this.base.selectors.message);
  }

  private get spinnerElement() {
    return this.locator.locator(this.base.selectors.spinner);
  }

  async waitForVisible(timeout = 10000): Promise<void> {
    await this.modalContent.waitFor({ state: "visible", timeout });
  }

  async isVisible(): Promise<boolean> {
    return (
      (await this.modalContent.count()) > 0 &&
      (await this.modalContent.isVisible())
    );
  }

  async getTitle(): Promise<string> {
    return await this.titleElement.innerText();
  }

  async getMessage(): Promise<string> {
    return await this.messageElement.innerText();
  }

  async hasSpinner(): Promise<boolean> {
    return (
      (await this.spinnerElement.count()) > 0 &&
      (await this.spinnerElement.isVisible())
    );
  }
}
