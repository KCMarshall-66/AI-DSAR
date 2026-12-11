import { Dialog, DialogRef } from '@angular/cdk/dialog';
import { Overlay } from '@angular/cdk/overlay';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  Directive,
  ElementRef,
  inject,
  input,
  output,
  TemplateRef,
} from '@angular/core';
import { UiIconButton } from './button';
import { UiIcon } from './icon';

// Modal dialogs and side drawers, built on @angular/cdk/dialog (focus trap, Escape, scrim click,
// focus return). Put the content in a template and open it from a trigger:
//
//   <button ui-button [uiDialogTrigger]="ask">Ask</button>
//   <ng-template #ask>
//     <ui-dialog title="Open Requests" description="Privacy Agent">…</ui-dialog>
//   </ng-template>
//
// For a drawer, add uiDialogKind="drawer" and use <ui-drawer>. Footer buttons go in
// [slot=footer]; a [uiDialogClose] button inside closes it.

let nextId = 0;

@Directive({
  selector: '[uiDialogTrigger]',
  exportAs: 'uiDialogTrigger',
  host: { '(click)': 'open()', 'aria-haspopup': 'dialog' },
})
export class UiDialogTrigger {
  readonly template = input.required<TemplateRef<unknown>>({ alias: 'uiDialogTrigger' });
  readonly kind = input<'dialog' | 'drawer'>('dialog', { alias: 'uiDialogKind' });
  /** Panel width: sm 440px, md 560px, lg 720px. */
  readonly size = input<'sm' | 'md' | 'lg'>('md', { alias: 'uiDialogSize' });
  readonly closed = output<unknown>({ alias: 'uiDialogClosed' });

  readonly #dialog = inject(Dialog);
  readonly #overlay = inject(Overlay);

  open(): void {
    const drawer = this.kind() === 'drawer';
    const width = { sm: '440px', md: '560px', lg: '720px' }[this.size()];
    const ref = this.#dialog.open(this.template(), {
      width: drawer ? `min(${width}, 100vw)` : `min(${width}, calc(100vw - 32px))`,
      maxHeight: drawer ? '100vh' : 'calc(100vh - 32px)',
      height: drawer ? '100vh' : undefined,
      positionStrategy: drawer ? this.#overlay.position().global().top('0').right('0') : undefined,
      backdropClass: 'ui-overlay-scrim',
      panelClass: drawer ? 'ui-drawer-pane' : 'ui-dialog-pane',
      autoFocus: 'dialog',
      restoreFocus: true,
    });
    ref.closed.subscribe((result) => this.closed.emit(result));
  }
}

/** Closes the dialog or drawer it sits in. */
@Directive({ selector: '[uiDialogClose]', host: { '(click)': 'ref?.close()' } })
export class UiDialogClose {
  protected readonly ref = inject(DialogRef, { optional: true });
}

const PANEL_TEMPLATE = `
  <header>
    <div class="titles">
      <h2 class="title" [id]="titleId">
        <ng-content select="[slot=title-icon]" />{{ title() }}
      </h2>
      @if (description()) {
        <p class="description">{{ description() }}</p>
      }
    </div>
    <button ui-icon-button size="sm" label="Close" class="close" (click)="ref?.close()">
      <ui-icon name="close" />
    </button>
  </header>
  <div class="body"><ng-content /></div>
  <div class="footer"><ng-content select="[slot=footer]" /></div>
`;

// Shared panel look; see the note in button.ts on keeping inline styles distinct.
const PANEL_STYLES = `
  :host {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    max-height: inherit;
    overflow: hidden;
    background: var(--ui-card);
    color: var(--ui-foreground);
    box-shadow: var(--ui-shadow-overlay);
    font-size: var(--ui-font-size-md);
  }
  header {
    display: flex;
    align-items: flex-start;
    gap: var(--ui-spacing-3);
    padding: var(--ui-spacing-5) var(--ui-spacing-5) var(--ui-spacing-3);
  }
  .titles { display: flex; flex: 1; flex-direction: column; gap: 2px; min-width: 0; }
  .title {
    display: flex;
    align-items: center;
    gap: var(--ui-spacing-2);
    margin: 0;
    font-size: var(--ui-font-size-lg);
    font-weight: var(--ui-font-weight-emphasis);
    line-height: var(--ui-line-height-tight);
  }
  .description { margin: 0; color: var(--ui-muted-foreground); font-size: var(--ui-font-size-sm); }
  .close { margin: -4px -4px 0 0; }
  .body { flex: 1; min-height: 0; overflow-y: auto; padding: var(--ui-spacing-2) var(--ui-spacing-5) var(--ui-spacing-5); }
  .footer {
    display: flex;
    justify-content: flex-end;
    gap: var(--ui-spacing-2);
    padding: var(--ui-spacing-3) var(--ui-spacing-5);
    border-top: var(--ui-container-border-width) solid var(--ui-border);
  }
  .footer:empty { display: none; }
`;

@Directive()
abstract class UiPanel {
  readonly title = input.required<string>();
  readonly description = input<string>();
  protected readonly ref = inject(DialogRef, { optional: true });
  protected readonly titleId = `ui-dialog-title-${nextId++}`;

  constructor() {
    // Name the CDK dialog container by this panel's title.
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterNextRender(() =>
      host.closest('.cdk-dialog-container')?.setAttribute('aria-labelledby', this.titleId),
    );
  }
}

/** A centred modal panel. Open it with [uiDialogTrigger]. */
@Component({
  selector: 'ui-dialog',
  imports: [UiIconButton, UiIcon],
  template: PANEL_TEMPLATE,
  styles:
    PANEL_STYLES +
    `:host {
      border-radius: var(--ui-containers-radius-level-2);
      animation: ui-dialog-in 180ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    @keyframes ui-dialog-in { from { opacity: 0; transform: scale(0.96) translateY(-4px); } }
    @media (prefers-reduced-motion: reduce) { :host { animation: none; } }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDialogPanel extends UiPanel {}

/** A panel that slides in from the right edge. Open it with uiDialogKind="drawer". */
@Component({
  selector: 'ui-drawer',
  imports: [UiIconButton, UiIcon],
  template: PANEL_TEMPLATE,
  styles:
    PANEL_STYLES +
    `:host {
      height: 100%;
      border-left: var(--ui-container-border-width) solid var(--ui-border);
      animation: ui-drawer-in 220ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    @keyframes ui-drawer-in { from { transform: translateX(100%); } }
    @media (prefers-reduced-motion: reduce) { :host { animation: none; } }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDrawer extends UiPanel {}
