import { booleanAttribute, ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { UiIcon, type UiIconName } from './icon';

export type UiBadgeColor =
  | 'neutral'
  | 'info'
  | 'success'
  | 'warning'
  | 'destructive'
  | 'purple'
  | 'accent';
export type UiTagColor = 'gray' | 'green' | 'blue' | 'purple' | 'orange' | 'red';
export type UiStatusIntent = 'neutral' | 'info' | 'success' | 'warning' | 'error';

// Shared by ui-badge and ui-tag; see the note in button.ts on keeping inline styles distinct.
const PILL = `
  :host {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    height: 22px;
    padding: 0 8px;
    border-radius: var(--ui-control-radius-full);
    background: var(--_bg, var(--ui-secondary));
    color: var(--_fg, var(--ui-foreground));
    font-size: var(--ui-font-size-xs);
    font-weight: var(--ui-font-weight-emphasis);
    line-height: 1;
    white-space: nowrap;
    vertical-align: middle;
  }
  :host([data-size='sm']) { height: 20px; padding: 0 6px; }
  :host([data-color='info']), :host([data-color='blue']) { --_bg: var(--ui-info-subtle); --_fg: var(--ui-info-strong); }
  :host([data-color='success']), :host([data-color='green']) { --_bg: var(--ui-success-subtle); --_fg: var(--ui-success-strong); }
  :host([data-color='warning']), :host([data-color='orange']) { --_bg: var(--ui-warning-subtle); --_fg: var(--ui-warning-strong); }
  :host([data-color='destructive']), :host([data-color='red']) { --_bg: var(--ui-destructive-subtle); --_fg: var(--ui-destructive-strong); }
  :host([data-color='purple']), :host([data-color='accent']) { --_bg: var(--ui-accent-subtle); --_fg: var(--ui-accent); }
`;

/** A small count or state label. */
@Component({
  selector: 'ui-badge',
  template: `<ng-content />`,
  host: { '[attr.data-color]': 'color()', '[attr.data-size]': 'size()' },
  styles: PILL + '/* ui-badge */',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiBadge {
  readonly color = input<UiBadgeColor>('neutral');
  readonly size = input<'sm' | 'md'>('md');
}

/** A category label, squarer than a badge. */
@Component({
  selector: 'ui-tag',
  template: `<ng-content select="[slot=leading]" /><ng-content />`,
  host: { '[attr.data-color]': 'color()', '[attr.data-size]': 'size()' },
  styles:
    PILL +
    `:host { border-radius: var(--ui-control-radius-sm); font-weight: var(--ui-font-weight-default); }
     :host(:not([data-color])) { border: var(--ui-container-border-width) solid var(--ui-border); background: var(--ui-background); }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiTag {
  readonly color = input<UiTagColor | undefined>(undefined);
  readonly size = input<'sm' | 'md'>('md');
}

/** A coloured dot with a text label. */
@Component({
  selector: 'ui-status',
  template: `<span class="dot" aria-hidden="true"></span>{{ label() }}`,
  host: { '[attr.data-intent]': 'intent()' },
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: var(--ui-font-size-sm);
      color: var(--ui-foreground);
      white-space: nowrap;
    }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--_dot, var(--ui-supportive-grey)); }
    :host([data-intent='info']) { --_dot: var(--ui-info); }
    :host([data-intent='success']) { --_dot: var(--ui-success); }
    :host([data-intent='warning']) { --_dot: var(--ui-warning); }
    :host([data-intent='error']) { --_dot: var(--ui-destructive); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiStatus {
  readonly intent = input<UiStatusIntent>('neutral');
  readonly label = input.required<string>();
  readonly size = input<'sm' | 'md'>('md');
}

/** Initials, or projected content (an icon), in a circle. */
@Component({
  selector: 'ui-avatar',
  template: `@if (initials()) {
      {{ initials() }}
    } @else {
      <ng-content />
    }`,
  host: {
    role: 'img',
    '[attr.aria-label]': 'label()',
    '[attr.title]': 'showTooltip() ? label() : null',
    '[attr.data-size]': 'size()',
  },
  styles: `
    :host {
      box-sizing: border-box;
      display: inline-flex;
      flex-shrink: 0;
      align-items: center;
      justify-content: center;
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: var(--ui-secondary-hover);
      color: var(--ui-foreground);
      font-size: var(--ui-font-size-xs);
      font-weight: var(--ui-font-weight-emphasis);
      line-height: 1;
    }
    :host([data-size='sm']) { width: 24px; height: 24px; font-size: 10px; }
    :host([data-size='lg']) { width: 40px; height: 40px; font-size: var(--ui-font-size-sm); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAvatar {
  readonly initials = input<string>();
  readonly label = input.required<string>();
  readonly size = input<'sm' | 'md' | 'lg'>('md');
  readonly showTooltip = input(true, { transform: booleanAttribute });
}

/** A determinate progress bar. */
@Component({
  selector: 'ui-progress',
  template: `<span class="bar" [style.width.%]="pct()"></span>`,
  host: {
    role: 'progressbar',
    '[attr.aria-label]': 'label()',
    '[attr.aria-valuenow]': 'value()',
    'aria-valuemin': '0',
    '[attr.aria-valuemax]': 'max()',
    '[attr.data-size]': 'size()',
  },
  styles: `
    :host {
      display: block;
      height: 8px;
      overflow: hidden;
      border-radius: var(--ui-control-radius-full);
      background: var(--ui-secondary-hover);
    }
    :host([data-size='sm']) { height: 6px; }
    .bar {
      display: block;
      height: 100%;
      border-radius: inherit;
      background: var(--ui-primary);
      transition: width 300ms ease;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiProgress {
  readonly value = input(0);
  readonly max = input(100);
  readonly label = input.required<string>();
  readonly size = input<'sm' | 'md'>('md');
  protected readonly pct = computed(() =>
    this.max() ? Math.min(100, Math.max(0, (this.value() / this.max()) * 100)) : 0,
  );
}

/** A loading placeholder block. Size it with CSS. */
@Component({
  selector: 'ui-skeleton',
  template: '',
  host: { 'aria-hidden': 'true' },
  styles: `
    :host {
      display: block;
      height: 12px;
      border-radius: var(--ui-control-radius-sm);
      background: linear-gradient(90deg, var(--ui-secondary) 25%, var(--ui-secondary-hover) 50%, var(--ui-secondary) 75%);
      background-size: 200% 100%;
      animation: shimmer 1.4s linear infinite;
    }
    @keyframes shimmer { to { background-position: -200% 0; } }
    @media (prefers-reduced-motion: reduce) { :host { animation: none; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiSkeleton {}

const ALERT_ICON: Record<UiStatusIntent, UiIconName> = {
  neutral: 'info',
  info: 'info',
  success: 'circle-check',
  warning: 'triangle-exclamation',
  error: 'circle-alert',
};

/** An inline notice with an optional close button. */
@Component({
  selector: 'ui-alert',
  imports: [UiIcon],
  template: `
    <ui-icon class="lead" [name]="icon()" />
    <div class="text">
      <p class="title">{{ title() }}</p>
      @if (description()) {
        <p class="description">{{ description() }}</p>
      }
      <ng-content />
    </div>
    @if (dismissible()) {
      <button type="button" class="close" aria-label="Dismiss" (click)="dismissed.emit()">
        <ui-icon name="close" size="sm" />
      </button>
    }
  `,
  host: { role: 'status', '[attr.data-intent]': 'intent()' },
  styles: `
    :host {
      --_tone: var(--ui-info);
      --_bg: var(--ui-info-subtle);
      display: flex;
      align-items: flex-start;
      gap: var(--ui-spacing-3);
      padding: var(--ui-spacing-3) var(--ui-spacing-4);
      border: var(--ui-container-border-width) solid color-mix(in srgb, var(--_tone) 30%, transparent);
      border-radius: var(--ui-containers-radius-level-2);
      background: color-mix(in srgb, var(--_bg) 60%, var(--ui-background));
      font-size: var(--ui-font-size-sm);
    }
    :host([data-intent='success']) { --_tone: var(--ui-success); --_bg: var(--ui-success-subtle); }
    :host([data-intent='warning']) { --_tone: var(--ui-warning); --_bg: var(--ui-warning-subtle); }
    :host([data-intent='error']) { --_tone: var(--ui-destructive); --_bg: var(--ui-destructive-subtle); }
    .lead { color: var(--_tone); margin-top: 2px; }
    .text { flex: 1; min-width: 0; }
    p { margin: 0; }
    .title { font-weight: var(--ui-font-weight-emphasis); }
    .description { margin-top: 2px; color: var(--ui-muted-foreground); }
    .close {
      display: inline-flex;
      padding: 4px;
      border: 0;
      border-radius: var(--ui-control-radius-sm);
      background: none;
      color: var(--ui-muted-foreground);
      cursor: pointer;
    }
    .close:hover { background: var(--ui-item-hover); color: var(--ui-foreground); }
    .close:focus-visible { outline: 2px solid var(--ui-ring); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAlert {
  readonly intent = input<UiStatusIntent>('info');
  readonly title = input.required<string>();
  readonly description = input<string>();
  readonly dismissible = input(true, { transform: booleanAttribute });
  readonly dismissed = output<void>();
  protected readonly icon = computed(() => ALERT_ICON[this.intent()]);
}
