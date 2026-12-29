import { Component, input } from "@angular/core";

@Component({
  standalone: true,
  selector: "app-assistant-icon",
  template: `
    <img
      src="assets/assistant_mascot.png"
      alt=""
      [class]="imgClass()"
      [style.width.px]="size()"
      [style.height.px]="size()"
      aria-hidden="true"
    />
  `,
  styles: [
    `
      :host {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }

      img {
        object-fit: contain;
        display: block;
        filter: drop-shadow(0 0 3px rgba(56, 189, 248, 0.45));
      }
    `,
  ],
})
export class AssistantIconComponent {
  size = input<number>(20);
  imgClass = input<string>("assistant-logo");
}
