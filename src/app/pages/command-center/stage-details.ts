import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { UiButton, UiProgress, UiStatus } from '@ui';
import {
  type RequestType,
  type StageDetails as Stage,
  VERIFY_DETAILS,
  type VerifyFix,
} from '../../data/command-center';

// Bodies of the Platform pulse drawer: one for a healthy stage, one for the slow Verify
// identity stage. Both share these styles (kept as two strings; see the note in ui/button.ts).
const SHARED = `
  :host { display: flex; flex-direction: column; gap: var(--ui-spacing-5); font-size: var(--ui-font-size-sm); }
  p { margin: 0; }
  .muted { color: var(--ui-muted-foreground); font-weight: var(--ui-font-weight-default); }
  h3 { margin: 0 0 var(--ui-spacing-2); font-size: var(--ui-font-size-sm); font-weight: var(--ui-font-weight-emphasis); }
  ul { display: flex; flex-direction: column; margin: 0; padding: 0; list-style: none; }
  .metrics { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--ui-spacing-3); margin: 0; }
  .metric {
    padding: var(--ui-spacing-3);
    border: var(--ui-container-border-width) solid var(--ui-border);
    border-radius: var(--ui-containers-radius-level-2);
  }
  dt { color: var(--ui-muted-foreground); font-size: var(--ui-font-size-xs); }
  dd { display: flex; flex-direction: column; margin: var(--ui-spacing-1) 0 0; }
  dd strong { font-size: var(--ui-font-size-lg); font-weight: var(--ui-font-weight-emphasis); }
  dd span { color: var(--ui-muted-foreground); font-size: var(--ui-font-size-xs); }
  .reqs li {
    display: grid;
    grid-template-columns: 5.5rem 7.5rem minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--ui-spacing-2);
    padding: var(--ui-spacing-2) 0;
    border-bottom: var(--ui-container-border-width) solid var(--ui-border);
    font-size: var(--ui-font-size-xs);
  }
  .req-id { color: var(--ui-primary); font-weight: var(--ui-font-weight-emphasis); }
  .req-type { display: inline-flex; align-items: center; gap: var(--ui-spacing-1); }
  .dot { width: 8px; height: 8px; border-radius: 50%; }
  .req-who { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .req-note { color: var(--ui-muted-foreground); white-space: nowrap; }
`;

/** Drawer body for a stage that is running normally. */
@Component({
  selector: 'app-stage-details',
  imports: [UiProgress],
  template: `
    <p>{{ stage().summary }}</p>
    <dl class="metrics">
      @for (m of stage().metrics; track m.label) {
        <div class="metric">
          <dt>{{ m.label }}</dt>
          <dd><strong>{{ m.value }}</strong><span>Usually {{ m.usual }}</span></dd>
        </div>
      }
    </dl>
    <section [attr.aria-labelledby]="stage().id + '-breakdown'">
      <h3 [id]="stage().id + '-breakdown'">{{ stage().breakdown.title }}</h3>
      <ul class="breakdown">
        @for (row of stage().breakdown.rows; track row.label) {
          <li>
            <span class="row-head">
              <span>
                {{ row.label }}
                @if (row.note) {
                  <span class="muted">· {{ row.note }}</span>
                }
              </span>
              <span class="row-count">{{ row.count }}</span>
            </span>
            <ui-progress size="sm" class="good" [value]="row.count" [max]="breakdownTotal()"
              [label]="row.label + ': ' + row.count + ' of ' + breakdownTotal()" />
          </li>
        }
      </ul>
    </section>
    <section [attr.aria-labelledby]="stage().id + '-requests'">
      <h3 [id]="stage().id + '-requests'">
        {{ stage().requests.title }} <span class="muted">· {{ stage().requests.rows.length }}</span>
      </h3>
      <ul class="reqs">
        @for (r of stage().requests.rows; track r.id) {
          <li>
            <span class="req-id">{{ r.id }}</span>
            <span class="req-type"><span class="dot" [style.background]="colors()[r.type]"></span>{{ r.type }}</span>
            <span class="req-who">{{ r.requester }}</span>
            <span class="req-note">{{ r.note }}</span>
          </li>
        }
      </ul>
    </section>
  `,
  styles:
    SHARED +
    `.breakdown { gap: var(--ui-spacing-3); }
     .breakdown li { display: flex; flex-direction: column; gap: var(--ui-spacing-1); }
     .row-head { display: flex; justify-content: space-between; gap: var(--ui-spacing-2); font-size: var(--ui-font-size-xs); }
     .row-count { font-weight: var(--ui-font-weight-emphasis); }
     .good { --ui-primary: var(--ui-success); }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StageDetails {
  readonly stage = input.required<Stage>();
  readonly colors = input.required<Record<RequestType, string>>();
  protected readonly breakdownTotal = computed(() =>
    this.stage().breakdown.rows.reduce((n, r) => n + r.count, 0),
  );
}

/** Drawer body for "Why Verify identity is slower than usual", with fixes the user can run. */
@Component({
  selector: 'app-verify-details',
  imports: [UiButton, UiProgress, UiStatus],
  template: `
    <div class="intro">
      <p>{{ data.summary }}</p>
      <p class="since">{{ data.since }}</p>
    </div>
    <dl class="metrics">
      @for (m of data.metrics; track m.label) {
        <div class="metric">
          <dt>{{ m.label }}</dt>
          <dd><strong>{{ m.value }}</strong><span>Usually {{ m.usual }}</span></dd>
        </div>
      }
    </dl>
    <section aria-labelledby="verify-causes">
      <h3 id="verify-causes">What’s causing it</h3>
      <p class="hint">Choose a cause to see the requests it’s holding up.</p>
      <ul class="causes">
        @for (c of data.causes; track c.id) {
          <li>
            <button type="button" class="cause" [class.selected]="cause() === c.id"
              [attr.aria-pressed]="cause() === c.id" (click)="toggleCause(c.id)">
              <span class="cause-head">
                <span class="cause-title">{{ c.title }}</span>
                <span class="cause-count">{{ c.count }} of {{ total }}</span>
              </span>
              <ui-progress size="sm" class="warn" [value]="c.count" [max]="total"
                [label]="c.title + ': ' + c.count + ' of ' + total + ' waiting requests'" />
              <span class="cause-detail">{{ c.detail }}</span>
            </button>
          </li>
        }
      </ul>
    </section>
    <section aria-labelledby="verify-waiting">
      <div class="section-head">
        <h3 id="verify-waiting">
          Waiting at Verify identity
          <span class="muted">· {{ waiting().length }}{{ cause() ? ' of ' + total : '' }}</span>
        </h3>
        @if (cause()) {
          <button ui-button variant="tertiary" size="sm" (click)="cause.set(null)">Show all</button>
        }
      </div>
      <ul class="reqs">
        @for (r of waiting(); track r.id) {
          <li>
            <span class="req-id">{{ r.id }}</span>
            <span class="req-type"><span class="dot" [style.background]="colors()[r.type]"></span>{{ r.type }}</span>
            <span class="req-who">{{ r.requester }}</span>
            <span class="req-note">{{ r.waiting }}</span>
          </li>
        }
      </ul>
    </section>
    <section aria-labelledby="verify-fixes">
      <h3 id="verify-fixes">Suggested fixes</h3>
      <ul class="fixes">
        @for (f of data.actions; track f.id) {
          <li>
            <div class="fix-text"><strong>{{ f.label }}</strong><span>{{ f.detail }}</span></div>
            @if (done().includes(f.id)) {
              <ui-status intent="success" [label]="f.done" />
            } @else {
              <button ui-button variant="secondary" size="sm" (click)="run.emit(f)">{{ f.label }}</button>
            }
          </li>
        }
      </ul>
    </section>
  `,
  styles:
    SHARED +
    `.intro { display: flex; flex-direction: column; gap: var(--ui-spacing-1); }
     .since, .hint { color: var(--ui-muted-foreground); font-size: var(--ui-font-size-xs); }
     h3 { margin-bottom: var(--ui-spacing-1); }
     .causes { gap: var(--ui-spacing-2); margin-top: var(--ui-spacing-2); }
     .cause {
       box-sizing: border-box;
       display: flex;
       flex-direction: column;
       gap: var(--ui-spacing-2);
       width: 100%;
       padding: var(--ui-spacing-3);
       border: var(--ui-container-border-width) solid var(--ui-border);
       border-radius: var(--ui-containers-radius-level-2);
       background: var(--ui-card);
       color: inherit;
       font: inherit;
       text-align: start;
       cursor: pointer;
     }
     .cause:hover { background: var(--ui-item-hover); }
     .cause:focus-visible { outline: 2px solid var(--ui-ring); outline-offset: 2px; }
     .cause.selected { border-color: var(--ui-primary); box-shadow: inset 0 0 0 1px var(--ui-primary); }
     .cause-head { display: flex; justify-content: space-between; gap: var(--ui-spacing-2); }
     .cause-title { font-weight: var(--ui-font-weight-emphasis); }
     .cause-count, .cause-detail { color: var(--ui-muted-foreground); font-size: var(--ui-font-size-xs); }
     .cause-count { white-space: nowrap; }
     .warn { --ui-primary: var(--ui-warning); }
     .section-head { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-spacing-2); }
     .fixes { gap: var(--ui-spacing-3); margin-top: var(--ui-spacing-2); }
     .fixes li { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-spacing-4); }
     .fix-text { display: flex; flex-direction: column; gap: 2px; }
     .fix-text strong { font-weight: var(--ui-font-weight-emphasis); }
     .fix-text span { color: var(--ui-muted-foreground); font-size: var(--ui-font-size-xs); }
     .fixes button, .fixes ui-status { flex: none; }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VerifyDetails {
  readonly colors = input.required<Record<RequestType, string>>();
  /** Ids of the fixes already run. */
  readonly done = input.required<readonly string[]>();
  readonly run = output<VerifyFix>();

  protected readonly data = VERIFY_DETAILS;
  protected readonly total = VERIFY_DETAILS.waiting.length;
  protected readonly cause = signal<string | null>(null);
  protected readonly waiting = computed(() => {
    const c = this.cause();
    return c ? this.data.waiting.filter((w) => w.cause === c) : this.data.waiting;
  });

  protected toggleCause(id: string): void {
    this.cause.update((c) => (c === id ? null : id));
  }
}
