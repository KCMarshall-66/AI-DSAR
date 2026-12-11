import { ChangeDetectionStrategy, Component } from '@angular/core';

/** A bordered container: ui-card-header (title, description), ui-card-content, ui-card-footer. */
@Component({
  selector: 'ui-card',
  template: `<ng-content />`,
  styles: `
    :host {
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      gap: var(--ui-spacing-4);
      padding: var(--ui-spacing-5);
      border: var(--ui-container-border-width) solid var(--ui-border);
      border-radius: var(--ui-containers-radius-level-2);
      background: var(--ui-card);
      box-shadow: var(--ui-shadow-raised);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCard {}

@Component({
  selector: 'ui-card-header',
  template: `<ng-content />`,
  styles: `:host { display: flex; flex-direction: column; align-items: flex-start; gap: var(--ui-spacing-1); }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCardHeader {}

@Component({
  selector: 'ui-card-title',
  template: `<ng-content />`,
  styles: `
    :host {
      display: block;
      font-size: var(--ui-font-size-lg);
      font-weight: var(--ui-font-weight-emphasis);
      line-height: var(--ui-line-height-tight);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCardTitle {}

@Component({
  selector: 'ui-card-description',
  template: `<ng-content />`,
  styles: `:host { display: block; color: var(--ui-muted-foreground); font-size: var(--ui-font-size-sm); }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCardDescription {}

@Component({
  selector: 'ui-card-content',
  template: `<ng-content />`,
  styles: `:host { display: block; flex: 1; min-width: 0; }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCardContent {}

@Component({
  selector: 'ui-card-footer',
  template: `<ng-content />`,
  styles: `:host { display: flex; align-items: center; gap: var(--ui-spacing-2); }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCardFooter {}
