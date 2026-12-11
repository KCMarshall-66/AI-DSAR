import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

const SIZE = 160;
const STROKE = 22;
const R = (SIZE - STROKE) / 2;
const CIRC = 2 * Math.PI * R;
/** Gap between slices, along the circle. */
const GAP = 2;

/** A donut of shares. Hovering or focusing a slice shows its value in the centre. */
@Component({
  selector: 'app-donut-chart',
  template: `
    <svg role="img" [attr.viewBox]="'0 0 ' + size + ' ' + size" [attr.width]="size" [attr.height]="size"
      [attr.aria-label]="summary()">
      <g [attr.transform]="'rotate(-90 ' + size / 2 + ' ' + size / 2 + ')'">
        @for (a of arcs(); track a.label; let i = $index) {
          <circle
            class="slice"
            [class.dim]="active() !== null && active() !== i"
            fill="none"
            tabindex="0"
            [attr.cx]="size / 2"
            [attr.cy]="size / 2"
            [attr.r]="r"
            [attr.stroke]="a.color"
            [attr.stroke-width]="active() === i ? stroke + 4 : stroke"
            [attr.stroke-dasharray]="a.length + ' ' + circ"
            [attr.stroke-dashoffset]="-a.offset"
            (mouseenter)="active.set(i)"
            (mouseleave)="active.set(null)"
            (focus)="active.set(i)"
            (blur)="active.set(null)"
          >
            <title>{{ a.label }}: {{ a.value }} ({{ a.pct }}%)</title>
          </circle>
        }
      </g>
    </svg>
    <div class="centre" aria-hidden="true">
      @if (active() !== null) {
        <strong>{{ arcs()[active()!].value }}</strong>
        <span>{{ arcs()[active()!].label }} · {{ arcs()[active()!].pct }}%</span>
      } @else {
        <strong>{{ total() }}</strong>
        <span>{{ unit() }}</span>
      }
    </div>
  `,
  styles: `
    :host { position: relative; display: grid; place-items: center; }
    svg { display: block; overflow: visible; }
    .slice { outline: none; transition: opacity 120ms ease, stroke-width 120ms ease; }
    .slice.dim { opacity: 0.35; }
    .centre {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      pointer-events: none;
      text-align: center;
    }
    strong {
      font-size: var(--ui-font-size-3xl);
      font-weight: var(--ui-font-weight-emphasis);
      line-height: var(--ui-line-height-tight);
    }
    span { max-width: 90px; color: var(--ui-muted-foreground); font-size: var(--ui-font-size-xs); }
    @media (prefers-reduced-motion: reduce) { .slice { transition: none; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DonutChart {
  readonly slices = input.required<readonly DonutSlice[]>();
  readonly unit = input('');

  protected readonly size = SIZE;
  protected readonly stroke = STROKE;
  protected readonly r = R;
  protected readonly circ = CIRC;
  protected readonly active = signal<number | null>(null);

  protected readonly total = computed(() => this.slices().reduce((n, s) => n + s.value, 0));
  protected readonly arcs = computed(() => {
    const total = this.total() || 1;
    let offset = 0;
    return this.slices().map((s) => {
      const len = (s.value / total) * CIRC;
      const arc = {
        ...s,
        pct: Math.round((s.value / total) * 100),
        offset: offset + GAP / 2,
        length: Math.max(len - GAP, 0),
      };
      offset += len;
      return arc;
    });
  });
  protected readonly summary = computed(
    () => `${this.total()} ${this.unit()}: ` + this.arcs().map((a) => `${a.label} ${a.value}`).join(', '),
  );
}
