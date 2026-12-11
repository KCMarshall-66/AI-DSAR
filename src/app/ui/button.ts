import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type UiButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'accent' | 'destructive';
export type UiButtonSize = 'xs' | 'sm' | 'md';

// Shared look for ui-button and ui-icon-button. Each component's styles must be a distinct
// string: Angular 21.2 leaks a build context for identical inline stylesheets, which keeps
// `ng build` from exiting.
const BUTTON_STYLES = `
  :host {
    --_h: 36px;
    --_px: 14px;
    --_bg: var(--ui-primary);
    --_bg-hover: var(--ui-primary-hover);
    --_fg: var(--ui-primary-foreground);
    --_border: transparent;
    box-sizing: border-box;
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: var(--_h);
    padding: 0 var(--_px);
    border: var(--ui-container-border-width) solid var(--_border);
    border-radius: var(--ui-control-radius-md);
    background: var(--_bg);
    color: var(--_fg);
    font: inherit;
    font-size: var(--ui-font-size-md);
    font-weight: var(--ui-font-weight-emphasis);
    line-height: 1;
    white-space: nowrap;
    text-decoration: none;
    cursor: pointer;
    transition: background 120ms ease, border-color 120ms ease, color 120ms ease;
  }
  :host(:hover) { background: var(--_bg-hover); }
  :host(:focus-visible) { outline: 2px solid var(--ui-ring); outline-offset: 2px; }
  :host([disabled]), :host([aria-disabled='true']) { opacity: 0.5; pointer-events: none; }
  :host([data-size='sm']) { --_h: 30px; --_px: 10px; font-size: var(--ui-font-size-sm); }
  :host([data-size='xs']) { --_h: 24px; --_px: 8px; font-size: var(--ui-font-size-xs); }
  :host([data-variant='secondary']) {
    --_bg: var(--ui-background);
    --_bg-hover: var(--ui-secondary);
    --_fg: var(--ui-foreground);
    --_border: var(--ui-border-strong);
  }
  :host([data-variant='tertiary']) {
    --_bg: transparent;
    --_bg-hover: var(--ui-item-hover);
    --_fg: var(--ui-foreground);
  }
  :host([data-variant='accent']) {
    --_bg: var(--ui-accent-gradient);
    --_bg-hover: var(--ui-accent-gradient-hover);
    --_fg: var(--ui-accent-foreground);
  }
  :host([data-variant='destructive']) {
    --_bg: var(--ui-destructive);
    --_bg-hover: var(--ui-destructive-strong);
    --_fg: #fff;
  }
`;

/** A button or link styled as a button: `<button ui-button variant="secondary">`. */
@Component({
  selector: 'button[ui-button], a[ui-button]',
  template: `<ng-content select="[slot=leading]" /><ng-content /><ng-content select="[slot=trailing]" />`,
  host: { '[attr.data-variant]': 'variant()', '[attr.data-size]': 'size()' },
  styles: BUTTON_STYLES + '/* ui-button */',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiButton {
  readonly variant = input<UiButtonVariant>('primary');
  readonly size = input<UiButtonSize>('md');
}

/** A square button holding one ui-icon. `label` names it for screen readers and as a tooltip. */
@Component({
  selector: 'button[ui-icon-button], a[ui-icon-button]',
  template: `<ng-content />`,
  host: {
    '[attr.data-variant]': 'variant()',
    '[attr.data-size]': 'size()',
    '[attr.aria-label]': 'label()',
    '[attr.title]': 'label()',
  },
  styles: BUTTON_STYLES + `:host { width: var(--_h); padding: 0; }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiIconButton {
  readonly label = input.required<string>();
  readonly variant = input<UiButtonVariant>('tertiary');
  readonly size = input<UiButtonSize>('md');
}
