import {
  CdkMenu,
  CdkMenuGroup,
  CdkMenuItem,
  CdkMenuItemCheckbox,
  CdkMenuItemRadio,
  CdkMenuTrigger,
} from '@angular/cdk/menu';
import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  Directive,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { UiIcon } from './icon';

// Menus are built on @angular/cdk/menu, which handles the overlay, focus and keyboard.
//   <button ui-button [uiMenuTrigger]="menu">…</button>
//   <ng-template #menu><ui-menu><button ui-menu-item>…</button></ui-menu></ng-template>

@Directive({
  selector: '[uiMenuTrigger]',
  hostDirectives: [
    {
      directive: CdkMenuTrigger,
      inputs: ['cdkMenuTriggerFor: uiMenuTrigger', 'cdkMenuPosition: uiMenuPosition'],
      outputs: ['cdkMenuOpened: menuOpened', 'cdkMenuClosed: menuClosed'],
    },
  ],
})
export class UiMenuTrigger {}

@Component({
  selector: 'ui-menu',
  template: `<ng-content />`,
  hostDirectives: [CdkMenu],
  styles: `
    :host {
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      min-width: 180px;
      max-height: 360px;
      overflow: auto;
      margin: 4px 0;
      padding: 4px;
      border: var(--ui-container-border-width) solid var(--ui-border);
      border-radius: var(--ui-control-radius-md);
      background: var(--ui-background);
      box-shadow: var(--ui-shadow-floating);
      color: var(--ui-foreground);
      font-family: var(--ui-font-family);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiMenu {}

// Shared by the menu items; see the note in button.ts on keeping inline styles distinct.
const ITEM = `
  :host {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    min-height: 32px;
    padding: 6px 8px;
    border: 0;
    border-radius: var(--ui-control-radius-sm);
    background: none;
    color: var(--ui-foreground);
    font: inherit;
    font-size: var(--ui-font-size-sm);
    text-align: left;
    white-space: nowrap;
    cursor: pointer;
  }
  :host(:hover), :host(:focus) { outline: 0; background: var(--ui-item-hover); }
  .check { width: 14px; color: var(--ui-primary); }
`;

@Component({
  selector: 'button[ui-menu-item]',
  template: `<ng-content select="[slot=leading]" /><ng-content />`,
  hostDirectives: [{ directive: CdkMenuItem, outputs: ['cdkMenuItemTriggered: triggered'] }],
  host: { type: 'button' },
  styles: ITEM + '/* ui-menu-item */',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiMenuItem {}

/** Groups ui-menu-item-radio items; holds the selected value. */
@Directive({ selector: '[uiMenuRadioGroup]', hostDirectives: [CdkMenuGroup] })
export class UiMenuRadioGroup {
  readonly value = input<unknown>();
  readonly valueChange = output<any>();
}

@Component({
  selector: 'button[ui-menu-item-radio]',
  imports: [UiIcon],
  template: `<span class="check">@if (checked()) {
      <ui-icon name="check" size="sm" />
    }</span><ng-content />`,
  hostDirectives: [CdkMenuItemRadio],
  host: { type: 'button' },
  styles: ITEM + '/* ui-menu-item-radio */',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiMenuItemRadio {
  protected readonly group = inject(UiMenuRadioGroup);
  readonly value = input.required<unknown>();
  readonly #radio = inject(CdkMenuItemRadio);

  protected checked(): boolean {
    return this.group.value() === this.value();
  }

  constructor() {
    effect(() => (this.#radio.checked = this.checked()));
    this.#radio.triggered.pipe(takeUntilDestroyed()).subscribe(() => this.group.valueChange.emit(this.value()));
  }
}

@Component({
  selector: 'button[ui-menu-item-checkbox]',
  imports: [UiIcon],
  template: `<span class="check">@if (checked()) {
      <ui-icon name="check" size="sm" />
    }</span><ng-content />`,
  hostDirectives: [CdkMenuItemCheckbox],
  host: { type: 'button' },
  styles: ITEM + '/* ui-menu-item-checkbox */',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiMenuItemCheckbox {
  readonly checked = input(false, { transform: booleanAttribute });
  readonly checkedChange = output<boolean>();
  readonly #box = inject(CdkMenuItemCheckbox);

  constructor() {
    effect(() => (this.#box.checked = this.checked()));
    this.#box.triggered.pipe(takeUntilDestroyed()).subscribe(() => this.checkedChange.emit(!this.checked()));
  }
}
