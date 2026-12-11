import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  Directive,
  ElementRef,
  forwardRef,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { type ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { UiIcon } from './icon';

// ---- Breadcrumbs

export interface UiBreadcrumbItem {
  label: string;
}

/** A trail of pages; the last item is the current page. */
@Component({
  selector: 'ui-breadcrumbs',
  imports: [UiIcon],
  template: `
    <nav aria-label="Breadcrumb">
      <ol>
        @for (item of items(); track item.label; let last = $last) {
          <li>
            @if (last) {
              <span aria-current="page">{{ item.label }}</span>
            } @else {
              <button type="button" (click)="itemSelect.emit(item)">{{ item.label }}</button>
              <ui-icon name="caret-right" size="xs" />
            }
          </li>
        }
      </ol>
    </nav>
  `,
  styles: `
    ol { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 0; padding: 0; list-style: none; }
    li { display: inline-flex; align-items: center; gap: 6px; font-size: var(--ui-font-size-sm); color: var(--ui-muted-foreground); }
    [aria-current] { color: var(--ui-foreground); }
    button { padding: 0; border: 0; background: none; color: inherit; font: inherit; cursor: pointer; }
    button:hover { color: var(--ui-foreground); text-decoration: underline; }
    button:focus-visible { outline: 2px solid var(--ui-ring); border-radius: 2px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiBreadcrumbs {
  readonly items = input.required<readonly UiBreadcrumbItem[]>();
  readonly itemSelect = output<UiBreadcrumbItem>();
}

// ---- Toggle button group (single choice; value is an array to allow multi-select later)

@Component({
  selector: 'ui-toggle-button-group',
  template: `<ng-content />`,
  host: { role: 'group', '[attr.data-size]': 'size()' },
  styles: `
    :host {
      display: inline-flex;
      gap: 2px;
      padding: 2px;
      border-radius: var(--ui-control-radius-md);
      background: var(--ui-secondary);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiToggleButtonGroup {
  readonly value = input<readonly string[]>([]);
  readonly valueChange = output<string[]>();
  readonly size = input<'sm' | 'md'>('md');

  select(v: string): void {
    this.valueChange.emit([v]);
  }
}

@Component({
  selector: 'button[ui-toggle-button-group-item]',
  template: `<ng-content />`,
  host: {
    type: 'button',
    '[attr.aria-pressed]': 'pressed()',
    '[attr.data-size]': 'group.size()',
    '(click)': 'group.select(value())',
  },
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 28px;
      padding: 0 10px;
      border: 0;
      border-radius: calc(var(--ui-control-radius-md) - 2px);
      background: transparent;
      color: var(--ui-muted-foreground);
      font: inherit;
      font-size: var(--ui-font-size-sm);
      font-weight: var(--ui-font-weight-emphasis);
      white-space: nowrap;
      cursor: pointer;
    }
    :host([data-size='sm']) { height: 24px; padding: 0 8px; font-size: var(--ui-font-size-xs); }
    :host(:hover) { color: var(--ui-foreground); }
    :host([aria-pressed='true']) { background: var(--ui-background); color: var(--ui-foreground); box-shadow: var(--ui-shadow-raised); }
    :host(:focus-visible) { outline: 2px solid var(--ui-ring); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiToggleButtonGroupItem {
  protected readonly group = inject(UiToggleButtonGroup);
  readonly value = input.required<string>();
  protected readonly pressed = computed(() => this.group.value().includes(this.value()));
}

// ---- Tabs

@Component({
  selector: 'ui-tabs',
  template: `<ng-content />`,
  styles: `:host { display: flex; flex-direction: column; }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiTabs {
  readonly value = model.required<string>();
  readonly id = `ui-tabs-${nextId++}`;
}
let nextId = 0;

@Component({
  selector: 'ui-tab-list',
  template: `<ng-content />`,
  host: { role: 'tablist', '(keydown)': 'onKey($event)' },
  styles: `
    :host {
      display: flex;
      gap: var(--ui-spacing-4);
      border-bottom: var(--ui-container-border-width) solid var(--ui-border);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiTabList {
  readonly #host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected onKey(e: KeyboardEvent): void {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const tabs = [...this.#host.querySelectorAll<HTMLButtonElement>('[role=tab]')];
    const i = tabs.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
    next.focus();
    next.click();
    e.preventDefault();
  }
}

@Component({
  selector: 'button[ui-tab-button]',
  template: `<ng-content />`,
  host: {
    type: 'button',
    role: 'tab',
    '[id]': 'tabs.id + "-tab-" + value()',
    '[attr.aria-controls]': 'tabs.id + "-panel-" + value()',
    '[attr.aria-selected]': 'selected()',
    '[attr.tabindex]': 'selected() ? 0 : -1',
    '(click)': 'tabs.value.set(value())',
  },
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      margin-bottom: -1px;
      padding: var(--ui-spacing-2) 2px;
      border: 0;
      border-bottom: 2px solid transparent;
      background: none;
      color: var(--ui-muted-foreground);
      font: inherit;
      font-size: var(--ui-font-size-md);
      font-weight: var(--ui-font-weight-emphasis);
      cursor: pointer;
    }
    :host(:hover) { color: var(--ui-foreground); }
    :host([aria-selected='true']) { color: var(--ui-foreground); border-bottom-color: var(--ui-primary); }
    :host(:focus-visible) { outline: 2px solid var(--ui-ring); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiTabButton {
  protected readonly tabs = inject(UiTabs);
  readonly value = input.required<string>();
  protected readonly selected = computed(() => this.tabs.value() === this.value());
}

@Component({
  selector: 'ui-tab-panel',
  template: `@if (selected()) {
    <ng-content />
  }`,
  host: {
    role: 'tabpanel',
    '[id]': 'tabs.id + "-panel-" + value()',
    '[attr.aria-labelledby]': 'tabs.id + "-tab-" + value()',
    '[hidden]': '!selected()',
  },
  styles: `:host { display: block; padding-top: var(--ui-spacing-4); } :host([hidden]) { display: none; }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiTabPanel {
  protected readonly tabs = inject(UiTabs);
  readonly value = input.required<string>();
  protected readonly selected = computed(() => this.tabs.value() === this.value());
}

// ---- Checkbox (a button with role=checkbox)

@Component({
  selector: 'button[ui-checkbox]',
  imports: [UiIcon],
  template: `@if (checked()) {
    <ui-icon name="check" size="xs" />
  }`,
  host: {
    type: 'button',
    role: 'checkbox',
    '[attr.aria-checked]': 'checked()',
    '(click)': 'toggle()',
  },
  styles: `
    :host {
      box-sizing: border-box;
      display: inline-flex;
      flex-shrink: 0;
      align-items: center;
      justify-content: center;
      width: 16px;
      height: 16px;
      padding: 0;
      border: 1.5px solid var(--ui-border-strong);
      border-radius: var(--ui-control-radius-sm);
      background: var(--ui-background);
      color: var(--ui-primary-foreground);
      cursor: pointer;
    }
    :host([aria-checked='true']) { border-color: var(--ui-primary); background: var(--ui-primary); }
    :host(:focus-visible) { outline: 2px solid var(--ui-ring); outline-offset: 2px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCheckbox {
  readonly checked = input(false, { transform: booleanAttribute });
  readonly checkedChange = output<boolean>();
  protected toggle(): void {
    this.checkedChange.emit(!this.checked());
  }
}

// ---- Text input with an optional leading icon and clear button

@Component({
  selector: 'ui-input',
  imports: [UiIcon],
  template: `
    <ng-content select="[slot=leading]" />
    <input
      [type]="type()"
      [placeholder]="placeholder()"
      [attr.aria-label]="label()"
      [value]="value()"
      [disabled]="disabled()"
      (input)="onInput($event)"
      (blur)="onTouched()"
    />
    @if (clearable() && value()) {
      <button type="button" class="clear" aria-label="Clear" (click)="set('')">
        <ui-icon name="close" size="sm" />
      </button>
    }
  `,
  host: { '[attr.data-size]': 'size()', '[attr.aria-label]': 'null', '[attr.placeholder]': 'null' },
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => UiInput), multi: true }],
  styles: `
    :host {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 36px;
      padding: 0 10px;
      border: var(--ui-container-border-width) solid var(--ui-border-strong);
      border-radius: var(--ui-control-radius-md);
      background: var(--ui-background);
      color: var(--ui-muted-foreground);
    }
    :host([data-size='sm']) { height: 30px; padding: 0 8px; }
    :host(:focus-within) { outline: 2px solid var(--ui-ring); outline-offset: -1px; }
    input {
      flex: 1;
      min-width: 0;
      border: 0;
      outline: 0;
      background: none;
      color: var(--ui-foreground);
      font: inherit;
      font-size: var(--ui-font-size-sm);
    }
    input::-webkit-search-cancel-button { display: none; }
    .clear { display: inline-flex; padding: 2px; border: 0; border-radius: var(--ui-control-radius-sm); background: none; color: inherit; cursor: pointer; }
    .clear:hover { color: var(--ui-foreground); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiInput implements ControlValueAccessor {
  readonly type = input<'text' | 'search' | 'email'>('text');
  readonly size = input<'sm' | 'md'>('md');
  readonly placeholder = input('');
  /** Accessible name for the field (aria-label on the host is moved here). */
  readonly label = input<string | undefined>(undefined, { alias: 'aria-label' });
  readonly clearable = input(false, { transform: booleanAttribute });

  readonly value = model('');
  protected readonly disabled = signal(false);
  #onChange: (v: string) => void = () => {};
  protected onTouched: () => void = () => {};

  protected onInput(e: Event): void {
    this.set((e.target as HTMLInputElement).value);
  }
  protected set(v: string): void {
    this.value.set(v);
    this.#onChange(v);
  }

  writeValue(v: string | null): void {
    this.value.set(v ?? '');
  }
  registerOnChange(fn: (v: string) => void): void {
    this.#onChange = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
  setDisabledState(d: boolean): void {
    this.disabled.set(d);
  }
}

/** Styles a native textarea. */
@Directive({ selector: 'textarea[ui-textarea]', host: { class: 'ui-textarea' } })
export class UiTextarea {}
