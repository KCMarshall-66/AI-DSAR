import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChild,
  contentChildren,
  Directive,
  inject,
  input,
  signal,
  TemplateRef,
} from '@angular/core';
import { UiButton, UiIconButton } from './button';
import { UiIcon } from './icon';
import { UiCheckbox, UiInput } from './controls';
import { UiMenu, UiMenuItemCheckbox, UiMenuItemRadio, UiMenuRadioGroup, UiMenuTrigger } from './menu';

// A small client-side data grid: sorting, global search, per-column "select" filters, column
// visibility, row selection and pagination, all held in signals.
//
//   readonly grid = createGrid({ columns: COLUMNS, data: () => this.rows(), rowId: (r) => r.id });
//   <ui-data-grid [grid]="grid" aria-label="…">
//     <ui-data-grid-toolbar> … <ui-data-grid-search slot="end" /> </ui-data-grid-toolbar>
//     <ng-template uiDataGridCellDef="name" let-row="row">{{ row.original.name }}</ng-template>
//     <ng-template uiDataGridNoResultsDef>No matches</ng-template>
//     <ui-data-grid-bulk-bar> … actions for the selected rows … </ui-data-grid-bulk-bar>
//     <ui-data-grid-footer [pageSizes]="[20, 50]" />
//   </ui-data-grid>

export interface UiGridColumn<T> {
  id: string;
  header: string;
  /** The cell's value, used for display (unless a cell template is given), sorting and filtering. */
  value: (row: T) => unknown;
  /** Width in px. */
  size?: number;
  minSize?: number;
  /** Default true. */
  sortable?: boolean;
  /** 'basic' compares raw values (numbers, ISO dates); the default compares as text with numbers. */
  sort?: 'alphanumeric' | 'basic';
  /** Include in the global search. Default true. */
  searchable?: boolean;
  /** Adds a header menu that filters to one or more of the column's values. */
  filter?: 'select';
  /** Render the cell as the row's header (th scope=row). */
  rowHeader?: boolean;
  /** Keep the header for screen readers only (for an actions column). */
  headerHidden?: boolean;
  /** List it in the column menu. Default true. */
  hideable?: boolean;
}

export interface UiGridRow<T> {
  id: string;
  original: T;
}

export interface UiGridOptions<T> {
  columns: readonly UiGridColumn<T>[];
  data: () => readonly T[];
  rowId: (row: T) => string;
  /** Rows per page; leave out to show every row. */
  pageSize?: number;
  /** Adds a checkbox column for selecting rows. */
  selectable?: boolean;
  /** Initial sort. */
  sort?: { id: string; desc: boolean };
  /** Columns hidden at first (the column menu can show them). */
  hidden?: readonly string[];
}

type SortState = { id: string; desc: boolean } | null;

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

export class UiGrid<T> {
  readonly columns: readonly UiGridColumn<T>[];
  readonly #data: () => readonly T[];
  readonly #rowId: (row: T) => string;

  readonly query = signal('');
  readonly sort = signal<SortState>(null);
  readonly filters = signal<Record<string, ReadonlySet<string>>>({});
  readonly hidden = signal<ReadonlySet<string>>(new Set());
  readonly pageIndex = signal(0);
  readonly pageSize = signal<number | null>(null);
  readonly selectable: boolean;
  readonly selected = signal<ReadonlySet<string>>(new Set());

  constructor(o: UiGridOptions<T>) {
    this.columns = o.columns;
    this.#data = o.data;
    this.#rowId = o.rowId;
    this.pageSize.set(o.pageSize ?? null);
    this.selectable = o.selectable ?? false;
    this.sort.set(o.sort ?? null);
    this.hidden.set(new Set(o.hidden ?? []));
  }

  readonly visibleColumns = computed(() => this.columns.filter((c) => !this.hidden().has(c.id)));

  /** The distinct values of a column, for its filter menu. */
  facets(id: string): string[] {
    const col = this.columns.find((c) => c.id === id);
    if (!col) return [];
    return [...new Set(this.#data().map((r) => String(col.value(r) ?? '')))].sort(collator.compare);
  }

  /** A column's distinct values with how many rows have each. */
  facetCounts(id: string): { value: string; count: number }[] {
    const col = this.columns.find((c) => c.id === id);
    if (!col) return [];
    const counts = new Map<string, number>();
    for (const r of this.#data()) {
      const v = String(col.value(r) ?? '');
      counts.set(v, (counts.get(v) ?? 0) + 1);
    }
    return [...counts].sort(([a], [b]) => collator.compare(a, b)).map(([value, count]) => ({ value, count }));
  }

  readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const filters = Object.entries(this.filters()).filter(([, s]) => s.size);
    const searchable = this.columns.filter((c) => c.searchable !== false);
    return this.#data().filter(
      (r) =>
        filters.every(([id, set]) => {
          const col = this.columns.find((c) => c.id === id)!;
          return set.has(String(col.value(r) ?? ''));
        }) &&
        (!q || searchable.some((c) => String(c.value(r) ?? '').toLowerCase().includes(q))),
    );
  });

  readonly sorted = computed(() => {
    const s = this.sort();
    const rows = this.filtered();
    if (!s) return rows;
    const col = this.columns.find((c) => c.id === s.id)!;
    const cmp =
      col.sort === 'basic'
        ? (a: unknown, b: unknown) => ((a as number) < (b as number) ? -1 : (a as number) > (b as number) ? 1 : 0)
        : (a: unknown, b: unknown) => collator.compare(String(a ?? ''), String(b ?? ''));
    const out = [...rows].sort((a, b) => cmp(col.value(a), col.value(b)));
    return s.desc ? out.reverse() : out;
  });

  readonly pageCount = computed(() => {
    const size = this.pageSize();
    return size ? Math.max(1, Math.ceil(this.sorted().length / size)) : 1;
  });

  readonly rows = computed<UiGridRow<T>[]>(() => {
    const size = this.pageSize();
    const index = Math.min(this.pageIndex(), this.pageCount() - 1);
    const page = size ? this.sorted().slice(index * size, (index + 1) * size) : this.sorted();
    return page.map((original) => ({ id: this.#rowId(original), original }));
  });

  toggleSort(id: string): void {
    const s = this.sort();
    this.sort.set(!s || s.id !== id ? { id, desc: false } : !s.desc ? { id, desc: true } : null);
  }

  setFilter(id: string, value: string, on: boolean): void {
    this.filters.update((all) => {
      const next = new Set(all[id] ?? []);
      if (on) next.add(value);
      else next.delete(value);
      return { ...all, [id]: next };
    });
    this.pageIndex.set(0);
  }

  clearFilters(): void {
    this.filters.set({});
    this.pageIndex.set(0);
  }

  /** Selected rows that still match the search and filters. */
  readonly selectedIds = computed(() => {
    const sel = this.selected();
    return this.filtered().map((r) => this.#rowId(r)).filter((id) => sel.has(id));
  });

  /** 'all', 'some' or 'none' of the rows that match the search and filters. */
  readonly selectionState = computed(() => {
    const n = this.selectedIds().length;
    return n === 0 ? 'none' : n === this.filtered().length ? 'all' : 'some';
  });

  toggleRow(id: string, on: boolean): void {
    this.selected.update((s) => {
      const next = new Set(s);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  /** Selects or clears every row that matches the search and filters, on every page. */
  toggleAll(on: boolean): void {
    this.selected.set(on ? new Set(this.filtered().map((r) => this.#rowId(r))) : new Set());
  }

  clearSelection(): void {
    this.selected.set(new Set());
  }

  /** The visible columns of every matching row, sorted, as CSV. */
  toCsv(): string {
    const cols = this.visibleColumns();
    const cell = (v: unknown) => {
      const t = String(v ?? '');
      return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
    };
    return [cols.map((c) => cell(c.header)), ...this.sorted().map((r) => cols.map((c) => cell(c.value(r))))]
      .map((line) => line.join(','))
      .join('\n');
  }

  /** Saves toCsv() as a file. */
  downloadCsv(filename: string): void {
    const url = URL.createObjectURL(new Blob([this.toCsv()], { type: 'text/csv' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: filename });
    a.click();
    URL.revokeObjectURL(url);
  }

  setQuery(q: string): void {
    this.query.set(q);
    this.pageIndex.set(0);
  }

  toggleColumn(id: string, visible: boolean): void {
    this.hidden.update((h) => {
      const next = new Set(h);
      if (visible) next.delete(id);
      else next.add(id);
      return next;
    });
  }
}

export function createGrid<T>(options: UiGridOptions<T>): UiGrid<T> {
  return new UiGrid(options);
}

/** A cell template for one column: `<ng-template uiDataGridCellDef="status" let-row="row">`. */
@Directive({ selector: 'ng-template[uiDataGridCellDef]' })
export class UiDataGridCellDef {
  readonly column = input.required<string>({ alias: 'uiDataGridCellDef' });
  readonly template = inject<TemplateRef<{ row: UiGridRow<any> }>>(TemplateRef);
}

@Directive({ selector: 'ng-template[uiDataGridNoResultsDef]' })
export class UiDataGridNoResultsDef {
  readonly template = inject<TemplateRef<unknown>>(TemplateRef);
}

@Component({
  selector: 'ui-data-grid',
  imports: [NgTemplateOutlet, UiIcon, UiMenu, UiMenuTrigger, UiMenuItemCheckbox, UiCheckbox],
  template: `
    <ng-content select="ui-data-grid-toolbar" />
    <ng-content select="ui-data-grid-bulk-bar" />
    <div class="scroller" [attr.aria-busy]="loading()">
      <table [attr.aria-label]="ariaLabel()" [attr.aria-labelledby]="ariaLabelledby()">
        <thead>
          <tr>
            @if (grid().selectable) {
              <th scope="col" class="select">
                <button
                  ui-checkbox
                  [checked]="grid().selectionState() === 'all'"
                  aria-label="Select all rows"
                  (checkedChange)="grid().toggleAll(grid().selectionState() !== 'all')"
                ></button>
              </th>
            }
            @for (c of grid().visibleColumns(); track c.id) {
              <th
                scope="col"
                [style.width.px]="c.size"
                [style.min-width.px]="c.minSize"
                [attr.aria-sort]="ariaSort(c.id)"
              >
                <span class="head">
                  @if (c.headerHidden) {
                    <span class="visually-hidden">{{ c.header }}</span>
                  } @else if (c.sortable !== false) {
                    <button type="button" class="sort" (click)="grid().toggleSort(c.id)">
                      {{ c.header }}
                      <span class="arrow" [class.on]="grid().sort()?.id === c.id">
                        {{ grid().sort()?.id === c.id && grid().sort()?.desc ? '↓' : '↑' }}
                      </span>
                    </button>
                  } @else {
                    {{ c.header }}
                  }
                  @if (c.filter === 'select') {
                    <button
                      type="button"
                      class="filter"
                      [class.active]="(grid().filters()[c.id]?.size ?? 0) > 0"
                      [attr.aria-label]="'Filter ' + c.header"
                      [uiMenuTrigger]="filterMenu"
                    >
                      <ui-icon name="filter" size="xs" />
                    </button>
                    <ng-template #filterMenu>
                      <ui-menu>
                        @for (v of grid().facets(c.id); track v) {
                          <button
                            ui-menu-item-checkbox
                            [checked]="grid().filters()[c.id]?.has(v) ?? false"
                            (checkedChange)="grid().setFilter(c.id, v, $event)"
                          >
                            {{ v || '(blank)' }}
                          </button>
                        }
                      </ui-menu>
                    </ng-template>
                  }
                </span>
              </th>
            }
          </tr>
        </thead>
        <tbody>
          @for (row of grid().rows(); track row.id) {
            <tr [class.selected]="grid().selected().has(row.id)">
              @if (grid().selectable) {
                <td class="select">
                  <button
                    ui-checkbox
                    [checked]="grid().selected().has(row.id)"
                    [attr.aria-label]="'Select ' + row.id"
                    (checkedChange)="grid().toggleRow(row.id, $event)"
                  ></button>
                </td>
              }
              @for (c of grid().visibleColumns(); track c.id) {
                @if (c.rowHeader) {
                  <th scope="row">
                    <ng-container *ngTemplateOutlet="cell; context: { c: c, row: row }" />
                  </th>
                } @else {
                  <td><ng-container *ngTemplateOutlet="cell; context: { c: c, row: row }" /></td>
                }
              }
            </tr>
          } @empty {
            <tr>
              <td class="no-results" [attr.colspan]="grid().visibleColumns().length + (grid().selectable ? 1 : 0)">
                @if (noResults(); as nr) {
                  <ng-container *ngTemplateOutlet="nr.template" />
                } @else {
                  No results.
                }
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
    <ng-content select="ui-data-grid-footer" />

    <ng-template #cell let-c="c" let-row="row">
      @if (cellDef(c.id); as def) {
        <ng-container *ngTemplateOutlet="def.template; context: { row: row }" />
      } @else {
        {{ c.value(row.original) }}
      }
    </ng-template>
  `,
  host: { '[attr.data-density]': 'density()', '[attr.aria-label]': 'null', '[attr.aria-labelledby]': 'null' },
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-width: 0;
      border: var(--ui-container-border-width) solid var(--ui-border);
      border-radius: var(--ui-containers-radius-level-2);
      background: var(--ui-background);
    }
    .scroller { overflow: auto; transition: opacity 150ms ease; }
    .scroller[aria-busy='true'] { opacity: 0.5; pointer-events: none; }
    th.select, td.select { width: 16px; padding-right: 0; }
    td.select button, th.select button { vertical-align: middle; }
    tbody tr.selected > * { background: var(--ui-item-active); }
    table { width: 100%; border-collapse: collapse; font-size: var(--ui-font-size-sm); }
    th, td {
      padding: 10px var(--ui-spacing-3);
      border-bottom: var(--ui-container-border-width) solid var(--ui-border);
      text-align: left;
      vertical-align: middle;
      font-weight: var(--ui-font-weight-default);
    }
    :host([data-density='compact']) th, :host([data-density='compact']) td { padding: 6px var(--ui-spacing-3); }
    thead th {
      position: sticky;
      top: 0;
      z-index: 1;
      background: var(--ui-secondary-light-hover);
      color: var(--ui-muted-foreground);
      font-size: var(--ui-font-size-xs);
      font-weight: var(--ui-font-weight-emphasis);
      white-space: nowrap;
    }
    tbody tr:last-child > * { border-bottom: 0; }
    tbody tr:hover > * { background: var(--ui-secondary-light-hover); }
    .head { display: inline-flex; align-items: center; gap: 4px; }
    .sort, .filter {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 2px;
      border: 0;
      border-radius: var(--ui-control-radius-sm);
      background: none;
      color: inherit;
      font: inherit;
      cursor: pointer;
    }
    .sort:hover, .filter:hover { color: var(--ui-foreground); }
    .sort:focus-visible, .filter:focus-visible { outline: 2px solid var(--ui-ring); }
    .arrow { opacity: 0; }
    .sort:hover .arrow, .arrow.on { opacity: 1; }
    .filter.active { color: var(--ui-primary); }
    .no-results { padding: var(--ui-spacing-6); text-align: center; color: var(--ui-muted-foreground); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDataGrid {
  readonly grid = input.required<UiGrid<any>>();
  readonly density = input<'default' | 'compact'>('default');
  /** Dims the rows while data reloads. */
  readonly loading = input(false);
  readonly ariaLabel = input<string | undefined>(undefined, { alias: 'aria-label' });
  readonly ariaLabelledby = input<string | undefined>(undefined, { alias: 'aria-labelledby' });

  protected readonly cellDefs = contentChildren(UiDataGridCellDef);
  protected readonly noResults = contentChild(UiDataGridNoResultsDef);

  protected cellDef(id: string): UiDataGridCellDef | undefined {
    return this.cellDefs().find((d) => d.column() === id);
  }

  protected ariaSort(id: string): string | null {
    const s = this.grid().sort();
    if (s?.id !== id) return null;
    return s.desc ? 'descending' : 'ascending';
  }
}

@Component({
  selector: 'ui-data-grid-toolbar',
  template: `<ng-content /><span class="spacer"></span><ng-content select="[slot=end]" />`,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: var(--ui-spacing-2);
      padding: var(--ui-spacing-2) var(--ui-spacing-3);
      border-bottom: var(--ui-container-border-width) solid var(--ui-border);
    }
    .spacer { flex: 1; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDataGridToolbar {}

@Component({
  selector: 'ui-data-grid-search',
  imports: [UiInput, UiIcon],
  template: `
    <ui-input type="search" size="sm" placeholder="Search" aria-label="Search" clearable
      [value]="grid().query()" (valueChange)="grid().setQuery($event)">
      <ui-icon slot="leading" name="magnifying-glass" size="sm" />
    </ui-input>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDataGridSearch {
  protected readonly grid = inject(UiDataGrid).grid;
}

@Component({
  selector: 'ui-data-grid-column-menu',
  imports: [UiIconButton, UiIcon, UiMenu, UiMenuTrigger, UiMenuItemCheckbox],
  template: `
    <button ui-icon-button size="sm" label="Show or hide columns" [uiMenuTrigger]="menu">
      <ui-icon name="columns3" />
    </button>
    <ng-template #menu>
      <ui-menu>
        @for (c of hideable(); track c.id) {
          <button
            ui-menu-item-checkbox
            [checked]="!grid().hidden().has(c.id)"
            (checkedChange)="grid().toggleColumn(c.id, $event)"
          >
            {{ c.header }}
          </button>
        }
      </ui-menu>
    </ng-template>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDataGridColumnMenu {
  protected readonly grid = inject(UiDataGrid).grid;
  protected readonly hideable = computed(() => this.grid().columns.filter((c) => c.hideable !== false));
}

@Component({
  selector: 'ui-data-grid-footer',
  imports: [UiIconButton, UiIcon, UiMenu, UiMenuTrigger, UiMenuRadioGroup, UiMenuItemRadio],
  template: `
    <span>{{ range() }}</span>
    <span class="spacer"></span>
    @if (pageSizes().length > 1) {
      <span class="size">
        Rows per page
        <button type="button" class="size-button" [uiMenuTrigger]="sizes">
          {{ grid().pageSize() }} <ui-icon name="chevron-down" size="xs" />
        </button>
      </span>
      <ng-template #sizes>
        <ui-menu>
          <div uiMenuRadioGroup [value]="grid().pageSize()" (valueChange)="setSize($event)">
            @for (s of pageSizes(); track s) {
              <button ui-menu-item-radio [value]="s">{{ s }}</button>
            }
          </div>
        </ui-menu>
      </ng-template>
    }
    <span>Page {{ page() + 1 }} of {{ grid().pageCount() }}</span>
    <button ui-icon-button size="sm" label="Previous page" [disabled]="page() === 0" (click)="go(-1)">
      <ui-icon name="caret-left" />
    </button>
    <button ui-icon-button size="sm" label="Next page" [disabled]="page() >= grid().pageCount() - 1" (click)="go(1)">
      <ui-icon name="caret-right" />
    </button>
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: var(--ui-spacing-3);
      padding: var(--ui-spacing-2) var(--ui-spacing-3);
      border-top: var(--ui-container-border-width) solid var(--ui-border);
      color: var(--ui-muted-foreground);
      font-size: var(--ui-font-size-sm);
    }
    .spacer { flex: 1; }
    .size { display: inline-flex; align-items: center; gap: 6px; }
    .size-button {
      display: inline-flex; align-items: center; gap: 4px; height: 26px; padding: 0 8px;
      border: var(--ui-container-border-width) solid var(--ui-border-strong);
      border-radius: var(--ui-control-radius-md); background: var(--ui-background);
      color: var(--ui-foreground); font: inherit; cursor: pointer;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDataGridFooter {
  protected readonly grid = inject(UiDataGrid).grid;
  readonly pageSizes = input<readonly number[]>([]);

  protected readonly page = computed(() => Math.min(this.grid().pageIndex(), this.grid().pageCount() - 1));
  protected readonly range = computed(() => {
    const total = this.grid().sorted().length;
    const size = this.grid().pageSize() ?? total;
    if (!total) return '0 results';
    const start = this.page() * size + 1;
    return `${start}–${Math.min(total, start + size - 1)} of ${total}`;
  });

  protected go(step: number): void {
    this.grid().pageIndex.set(this.page() + step);
  }
  protected setSize(size: number): void {
    this.grid().pageSize.set(size);
    this.grid().pageIndex.set(0);
  }
}

/** Shown in place of nothing while rows are selected: a count, then projected actions. */
@Component({
  selector: 'ui-data-grid-bulk-bar',
  imports: [UiButton],
  template: `
    @if (count()) {
      <span class="count" role="status">{{ count() }} selected</span>
      <ng-content />
      <span class="spacer"></span>
      <button ui-button variant="tertiary" size="sm" (click)="grid().clearSelection()">Clear selection</button>
    }
  `,
  host: { '[class.open]': 'count() > 0' },
  styles: `
    :host { display: none; }
    :host(.open) {
      display: flex;
      align-items: center;
      gap: var(--ui-spacing-3);
      padding: var(--ui-spacing-2) var(--ui-spacing-3);
      border-bottom: var(--ui-container-border-width) solid var(--ui-border);
      background: var(--ui-accent-subtle);
      font-size: var(--ui-font-size-sm);
    }
    .count { font-weight: var(--ui-font-weight-emphasis); }
    .spacer { flex: 1; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDataGridBulkBar {
  protected readonly grid = inject(UiDataGrid).grid;
  protected readonly count = computed(() => this.grid().selectedIds().length);
}

/**
 * "Add filter": a menu of each listed column's values, with counts, and a removable chip for
 * every value in use. Put it in the toolbar: `<ui-data-grid-filter-bar [columns]="…" />`.
 */
@Component({
  selector: 'ui-data-grid-filter-bar',
  imports: [UiButton, UiIcon, UiMenu, UiMenuTrigger, UiMenuItemCheckbox],
  template: `
    <button ui-button variant="tertiary" size="sm" [uiMenuTrigger]="menu">
      <ui-icon slot="leading" name="plus" size="sm" />Add filter
    </button>
    <ng-template #menu>
      <ui-menu class="filter-menu">
        @for (col of columns(); track col.id) {
          <div class="group" role="presentation">{{ col.label }}</div>
          @for (f of grid().facetCounts(col.id); track f.value) {
            <button
              ui-menu-item-checkbox
              [checked]="grid().filters()[col.id]?.has(f.value) ?? false"
              (checkedChange)="grid().setFilter(col.id, f.value, $event)"
            >
              <span class="value">{{ f.value || '(blank)' }}</span>
              <span class="n">{{ f.count }}</span>
            </button>
          }
        }
      </ui-menu>
    </ng-template>
    @for (chip of chips(); track chip.key) {
      <span class="chip">
        <span class="chip-label">{{ chip.label }}:</span> {{ chip.value }}
        <button
          type="button"
          [attr.aria-label]="'Remove filter ' + chip.label + ' ' + chip.value"
          (click)="grid().setFilter(chip.id, chip.value, false)"
        >
          <ui-icon name="close" size="xs" />
        </button>
      </span>
    }
    @if (chips().length) {
      <button ui-button variant="tertiary" size="xs" (click)="grid().clearFilters()">Clear filters</button>
    }
  `,
  styles: `
    :host { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-spacing-2); }
    .group {
      padding: 8px 8px 4px;
      color: var(--ui-muted-foreground);
      font-size: var(--ui-font-size-xs);
      font-weight: var(--ui-font-weight-emphasis);
    }
    .value { flex: 1; }
    .n { min-width: 24px; color: var(--ui-muted-foreground); font-size: var(--ui-font-size-xs); text-align: right; }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      height: 26px;
      padding: 0 4px 0 10px;
      border: var(--ui-container-border-width) solid var(--ui-border-strong);
      border-radius: var(--ui-control-radius-full);
      background: var(--ui-card);
      font-size: var(--ui-font-size-xs);
    }
    .chip-label { color: var(--ui-muted-foreground); }
    .chip button {
      display: inline-flex;
      padding: 3px;
      border: 0;
      border-radius: var(--ui-control-radius-full);
      background: none;
      color: var(--ui-muted-foreground);
      cursor: pointer;
    }
    .chip button:hover { background: var(--ui-item-hover); color: var(--ui-foreground); }
    .chip button:focus-visible { outline: 2px solid var(--ui-ring); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDataGridFilterBar {
  protected readonly grid = inject(UiDataGrid).grid;
  readonly columns = input.required<readonly { id: string; label: string }[]>();

  protected readonly chips = computed(() =>
    this.columns().flatMap((col) =>
      [...(this.grid().filters()[col.id] ?? [])].map((value) => ({
        key: col.id + ':' + value,
        id: col.id,
        label: col.label,
        value,
      })),
    ),
  );
}
