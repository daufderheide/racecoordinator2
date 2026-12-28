import { ComponentHarness } from "@angular/cdk/testing";

import { ProgressModalHarnessBase } from "./progress-modal.harness.base";

export class ProgressModalHarness
  extends ComponentHarness
  implements ProgressModalHarnessBase
{
  static hostSelector = ProgressModalHarnessBase.hostSelector;

  protected getModalContent = this.locatorForOptional(
    ProgressModalHarnessBase.selectors.content,
  );
  protected getTitleElement = this.locatorForOptional(
    ProgressModalHarnessBase.selectors.title,
  );
  protected getMessageElement = this.locatorForOptional(
    ProgressModalHarnessBase.selectors.message,
  );
  protected getSpinnerElement = this.locatorForOptional(
    ProgressModalHarnessBase.selectors.spinner,
  );

  async isVisible(): Promise<boolean> {
    return (await this.getModalContent()) !== null;
  }

  async getTitle(): Promise<string> {
    const el = await this.getTitleElement();
    return el ? (await el.text()).trim() : "";
  }

  async getMessage(): Promise<string> {
    const el = await this.getMessageElement();
    return el ? (await el.text()).trim() : "";
  }

  async hasSpinner(): Promise<boolean> {
    return (await this.getSpinnerElement()) !== null;
  }
}
