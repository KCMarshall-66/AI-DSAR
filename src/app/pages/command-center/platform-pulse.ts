import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { UiButton, UiDialogClose, UiDialogTrigger, UiDrawer, UiIcon, UiStatus } from '@ui';
import {
  PULSE_CHANNELS,
  PULSE_OUTPUTS,
  PULSE_STAGES,
  type RequestType,
  STAGE_DETAILS,
  type TypeShare,
  type VerifyFix,
} from '../../data/command-center';
import { StageDetails, VerifyDetails } from './stage-details';

// Layout of the flow, in SVG units. Channels on the left merge into the stage line at MERGE_X;
// after Delivered the line fans out to the delivery methods.
const LINE_Y = 90;
const MERGE_X = 200;
const STAGE_X = [240, 370, 500, 630, 760];
const DELIVER_X = STAGE_X[STAGE_X.length - 1];
const CHANNEL_Y = [30, 70, 110, 150];
const OUTPUT_Y = [60, 120];
const OUTPUT_END_X = 830;
const channelPath = (y: number) => `M120 ${y} C160 ${y} 170 ${LINE_Y} ${MERGE_X} ${LINE_Y}`;
const outputPath = (y: number) => `M${DELIVER_X} ${LINE_Y} C795 ${LINE_Y} 800 ${y} ${OUTPUT_END_X} ${y}`;
const VIEW = { x: 8, y: 4, w: 930, h: 176 };

// Motion: dots move at SPEED px/s; a new request every 1.6–3s; some stall at Verify identity.
const SPEED = 150;
const SPAWN_MIN = 1600;
const SPAWN_MAX = 3000;
const MAX_DOTS = 14;
const STALL_CHANCE = 0.3;
const STALL_MS = 1600;
const VERIFY = 1;
const VERIFY_X = STAGE_X[VERIFY];
const LOG_SIZE = 5;

// Clickable areas over each stage, as percentages of the drawing.
const HIT_W = 116;
const HIT_TOP = LINE_Y - 42;
const HIT_H = 104;
const pct = (v: number, of: number) => `${((v / of) * 100).toFixed(2)}%`;

interface Dot {
  el: SVGCircleElement;
  halo: SVGCircleElement;
  type: RequestType;
  channel: number;
  output: number;
  /** Distance travelled along the dot's whole path. */
  d: number;
  stall: boolean;
  stallLeft: number;
  nextStage: number;
}

interface LogEntry {
  id: number;
  time: string;
  text: string;
  color: string;
}

function pickWeighted(weights: readonly number[]): number {
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r <= 0) return i;
  }
  return weights.length - 1;
}

const clock = (d: Date) => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

/**
 * Live view of requests flowing from intake channels through each stage to delivery. Dots are
 * coloured by request type; stage counts tick up as dots pass; Latest events logs arrivals and
 * deliveries. Clicking a stage opens its details drawer. Reduced motion leaves it paused.
 */
@Component({
  selector: 'app-platform-pulse',
  imports: [UiButton, UiDialogClose, UiDialogTrigger, UiDrawer, UiIcon, UiStatus, StageDetails, VerifyDetails],
  template: `
    <div class="bar">
      <ui-status intent="success" label="Operational" />
      <span class="warning">
        <ui-status intent="warning" label="Verify identity is slower than usual" />
        <button ui-button variant="tertiary" size="sm" [uiDialogTrigger]="drawer" uiDialogKind="drawer"
          uiDialogSize="lg" (click)="selected.set(verify)">See why</button>
      </span>
      <button ui-button variant="tertiary" size="sm" class="toggle" (click)="toggle()">
        <ui-icon slot="leading" [name]="running() ? 'circle-pause' : 'circle-play'" />
        {{ running() ? 'Pause' : 'Resume' }}
      </button>
    </div>

    <div class="flow">
      <svg #flow [attr.viewBox]="viewBox" role="img"
        aria-label="Requests flow from web forms, the Privacy Agent, email and the intake API through intake, identity verification, data collection and review, and are delivered by secure portal or email.">
        <g class="lines">
          @for (y of channelY; track $index) {
            <path [attr.d]="channelPath(y)" [attr.data-path]="'ch-' + $index" />
          }
          <path [attr.d]="'M' + mergeX + ' ' + lineY + ' L' + deliverX + ' ' + lineY" />
          @for (y of outputY; track $index) {
            <path [attr.d]="outputPath(y)" [attr.data-path]="'out-' + $index" />
          }
        </g>
        @for (c of channels; track c.id; let i = $index) {
          <circle class="port" cx="120" [attr.cy]="channelY[i]" r="3.5" />
          <text class="port-label" x="110" [attr.y]="channelY[i] + 4" text-anchor="end">{{ c.label }}</text>
        }
        @for (o of outputs; track o.id; let i = $index) {
          <circle class="port" [attr.cx]="outputEndX" [attr.cy]="outputY[i]" r="3.5" />
          <text class="port-label" [attr.x]="outputEndX + 10" [attr.y]="outputY[i] + 4">{{ o.label }}</text>
        }
        <g #pulseLayer></g>
        @for (s of stages; track s.id; let i = $index) {
          <g class="stage" [class.hover]="hovered() === i" [attr.data-stage]="i" [attr.data-health]="s.health">
            <circle class="ring" [attr.cx]="stageX[i]" [attr.cy]="lineY" r="11" />
            <circle class="core" [attr.cx]="stageX[i]" [attr.cy]="lineY" r="4" />
            <text class="stage-label" [attr.x]="stageX[i]" [attr.y]="lineY - 22" text-anchor="middle">{{ s.label }}</text>
            <text class="stage-count" [attr.x]="stageX[i]" [attr.y]="lineY + 30" text-anchor="middle">
              {{ counts()[i] }} today
            </text>
            <text class="more" [attr.x]="stageX[i]" [attr.y]="lineY + 50" text-anchor="middle" aria-hidden="true">
              {{ i === verify ? 'See why' : 'Details' }} ›
            </text>
          </g>
        }
      </svg>
      @for (s of stages; track s.id; let i = $index) {
        <button
          type="button"
          class="stage-hit"
          [style.left]="hits[i].left"
          [style.top]="hits[i].top"
          [style.width]="hits[i].width"
          [style.height]="hits[i].height"
          [attr.aria-label]="i === verify ? 'Verify identity is slower than usual. See why' : s.label + ': details'"
          [uiDialogTrigger]="drawer"
          uiDialogKind="drawer"
          uiDialogSize="lg"
          (click)="selected.set(i)"
          (mouseenter)="hovered.set(i)"
          (mouseleave)="hovered.set(null)"
          (focus)="hovered.set(i)"
          (blur)="hovered.set(null)"
        ></button>
      }
    </div>

    <ng-template #drawer>
      @if (selected() === verify) {
        <ui-drawer title="Why Verify identity is slower than usual"
          [description]="'Platform pulse · ' + counts()[verify] + ' requests verified today'">
          <app-verify-details [colors]="colors()" [done]="fixesDone()" (run)="runFix($event)" />
          <button slot="footer" ui-button variant="secondary" uiDialogClose>Close</button>
        </ui-drawer>
      } @else if (selectedDetails(); as details) {
        <ui-drawer [title]="details.title"
          [description]="'Platform pulse · Running normally · ' + counts()[selected()] + ' today'">
          <app-stage-details [stage]="details" [colors]="colors()" />
          <button slot="footer" ui-button variant="secondary" uiDialogClose>Close</button>
        </ui-drawer>
      }
    </ng-template>

    <section class="log" aria-label="Latest events">
      <div class="log-head">
        <h3>Latest events</h3>
        <strong>{{ perMinute() }} events in the last minute</strong>
      </div>
      <ul>
        @for (e of log(); track e.id) {
          <li>
            <span class="dot" [style.background]="e.color"></span>
            <span class="text">{{ e.text }}</span>
            <time>{{ e.time }}</time>
          </li>
        } @empty {
          <li class="muted">Waiting for activity…</li>
        }
      </ul>
    </section>
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: minmax(0, 7fr) minmax(0, 3fr);
      grid-template-areas: 'bar bar' 'flow log';
      align-items: center;
      gap: var(--ui-spacing-3) var(--ui-spacing-5);
    }
    .bar { grid-area: bar; display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-spacing-4); }
    .toggle { margin-left: auto; }
    .warning { display: inline-flex; align-items: center; gap: var(--ui-spacing-1); }
    .flow { grid-area: flow; position: relative; }
    svg { display: block; width: 100%; height: auto; overflow: visible; }
    .stage-hit {
      position: absolute;
      padding: 0;
      border: 0;
      border-radius: var(--ui-control-radius-md);
      background: none;
      cursor: pointer;
    }
    .stage-hit:focus-visible { outline: 2px solid var(--ui-ring); outline-offset: 2px; }
    .lines path { fill: none; stroke: var(--ui-border-strong); stroke-width: 2; }
    .port { fill: var(--ui-card); stroke: var(--ui-muted-foreground); stroke-width: 1.5; }
    .port-label, .stage-count { fill: var(--ui-muted-foreground); font-size: 15px; }
    .stage-label { fill: var(--ui-foreground); font-size: 15px; font-weight: var(--ui-font-weight-emphasis); }
    .more { fill: var(--ui-primary); font-size: 14px; font-weight: var(--ui-font-weight-emphasis); }
    .stage.hover .more { text-decoration: underline; }
    .stage .ring {
      fill: var(--ui-card);
      stroke: var(--ui-success);
      stroke-width: 2.5;
      transform-box: fill-box;
      transform-origin: center;
    }
    .stage.hover .ring { stroke-width: 4; }
    .stage .core { fill: var(--ui-success); }
    .stage[data-health='warning'] .ring { stroke: var(--ui-warning); }
    .stage[data-health='warning'] .core { fill: var(--ui-warning); }
    .stage.ping .ring { animation: ping 0.42s cubic-bezier(0.2, 0, 0, 1); }
    @keyframes ping { 40% { transform: scale(1.35); stroke-width: 3.5; } }
    .log {
      grid-area: log;
      align-self: stretch;
      padding-left: var(--ui-spacing-5);
      border-left: var(--ui-container-border-width) solid var(--ui-border);
    }
    .log-head {
      display: flex;
      flex-direction: column;
      gap: var(--ui-spacing-1);
      margin-bottom: var(--ui-spacing-3);
      font-size: var(--ui-font-size-xs);
    }
    .log-head strong { font-weight: var(--ui-font-weight-emphasis); }
    h3 { margin: 0; color: var(--ui-muted-foreground); font-size: var(--ui-font-size-xs); font-weight: var(--ui-font-weight-default); }
    ul { display: flex; flex-direction: column; gap: var(--ui-spacing-2); margin: 0; padding: 0; list-style: none; font-size: var(--ui-font-size-xs); }
    li { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; column-gap: var(--ui-spacing-2); }
    li time { grid-column: 2; }
    .dot { width: 8px; height: 8px; border-radius: 50%; }
    .text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    time, .muted { color: var(--ui-muted-foreground); }
    @media (max-width: 900px) {
      :host { grid-template-columns: minmax(0, 1fr); grid-template-areas: 'bar' 'flow' 'log'; }
      .log { padding-left: 0; border-left: 0; }
    }
    @media (prefers-reduced-motion: reduce) { .stage.ping .ring { animation: none; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlatformPulse {
  /** Dot colour for each request type. */
  readonly colors = input.required<Record<RequestType, string>>();
  /** Request types and their counts, which set how often each type appears. */
  readonly mix = input.required<readonly TypeShare[]>();

  protected readonly viewBox = `${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`;
  protected readonly lineY = LINE_Y;
  protected readonly mergeX = MERGE_X;
  protected readonly deliverX = DELIVER_X;
  protected readonly stageX = STAGE_X;
  protected readonly channelY = CHANNEL_Y;
  protected readonly outputY = OUTPUT_Y;
  protected readonly outputEndX = OUTPUT_END_X;
  protected readonly channelPath = channelPath;
  protected readonly outputPath = outputPath;
  protected readonly channels = PULSE_CHANNELS;
  protected readonly outputs = PULSE_OUTPUTS;
  protected readonly stages = PULSE_STAGES;
  protected readonly verify = VERIFY;
  protected readonly hits = STAGE_X.map((x) => ({
    left: pct(x - HIT_W / 2 - VIEW.x, VIEW.w),
    top: pct(HIT_TOP - VIEW.y, VIEW.h),
    width: pct(HIT_W, VIEW.w),
    height: pct(HIT_H, VIEW.h),
  }));

  protected readonly hovered = signal<number | null>(null);
  protected readonly selected = signal(VERIFY);
  protected readonly selectedDetails = computed(() =>
    STAGE_DETAILS.find((s) => s.id === PULSE_STAGES[this.selected()].id),
  );
  protected readonly fixesDone = signal<string[]>([]);
  protected readonly running = signal(false);
  protected readonly counts = signal(PULSE_STAGES.map((s) => s.today));
  protected readonly perMinute = signal(0);
  protected readonly log = signal<LogEntry[]>([]);

  private readonly flow = viewChild.required<ElementRef<SVGSVGElement>>('flow');
  private readonly pulseLayer = viewChild.required<ElementRef<SVGGElement>>('pulseLayer');

  #dots: Dot[] = [];
  #channelLen: number[] = [];
  #outputLen: number[] = [];
  #frame = 0;
  #last = 0;
  #untilSpawn = 400;
  /** Times of recent events, for the per-minute count. */
  #events: number[] = [];
  #sinceTick = 0;
  #logId = 0;

  constructor() {
    // Seed a minute of past events so the count doesn't start at zero.
    const now = performance.now();
    for (let t = 60_000; t > 0; t -= 1150 + Math.random() * 1100) this.#events.push(now - t);
    this.perMinute.set(this.#events.length);

    afterNextRender(() => {
      const svg = this.flow().nativeElement;
      const len = (sel: string) => svg.querySelector<SVGPathElement>(sel)!.getTotalLength();
      this.#channelLen = CHANNEL_Y.map((_, i) => len(`[data-path="ch-${i}"]`));
      this.#outputLen = OUTPUT_Y.map((_, i) => len(`[data-path="out-${i}"]`));
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) this.#start();
    });
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(this.#frame));
  }

  protected toggle(): void {
    if (this.running()) {
      cancelAnimationFrame(this.#frame);
      this.running.set(false);
    } else {
      this.#start();
    }
  }

  protected runFix(fix: VerifyFix): void {
    this.fixesDone.update((d) => [...d, fix.id]);
    this.#event(fix.logged, 'var(--ui-success)');
  }

  #start(): void {
    this.running.set(true);
    this.#last = performance.now();
    this.#frame = requestAnimationFrame((t) => this.#tick(t));
  }

  #tick(now: number): void {
    const dt = Math.min(now - this.#last, 100);
    this.#last = now;
    this.#untilSpawn -= dt;
    if (this.#untilSpawn <= 0) {
      this.#spawn();
      this.#untilSpawn = SPAWN_MIN + Math.random() * (SPAWN_MAX - SPAWN_MIN);
    }
    for (const dot of [...this.#dots]) this.#move(dot, dt);
    this.#sinceTick += dt;
    if (this.#sinceTick >= 1000) {
      this.#sinceTick = 0;
      this.#events = this.#events.filter((t) => now - t < 60_000);
      this.perMinute.set(this.#events.length);
    }
    this.#frame = requestAnimationFrame((t) => this.#tick(t));
  }

  #spawn(): void {
    if (this.#dots.length >= MAX_DOTS) return;
    const mix = this.mix();
    const type = mix[pickWeighted(mix.map((m) => m.count))].type;
    const channel = pickWeighted(PULSE_CHANNELS.map((c) => c.weight));
    const output = pickWeighted(PULSE_OUTPUTS.map((o) => o.weight));
    const color = this.colors()[type];
    const ns = 'http://www.w3.org/2000/svg';
    const halo = document.createElementNS(ns, 'circle');
    halo.setAttribute('r', '8');
    halo.style.fill = color;
    halo.style.opacity = '0.22';
    const el = document.createElementNS(ns, 'circle');
    el.setAttribute('r', '4.5');
    el.style.fill = color;
    el.style.stroke = 'var(--ui-card)';
    el.style.strokeWidth = '2';
    this.pulseLayer().nativeElement.append(halo, el);
    const dot: Dot = {
      el,
      halo,
      type,
      channel,
      output,
      d: 0,
      stall: Math.random() < STALL_CHANCE,
      stallLeft: STALL_MS,
      nextStage: 0,
    };
    this.#dots.push(dot);
    this.#place(dot);
    this.#event(`${PULSE_CHANNELS[channel].label}: new ${type.toLowerCase()} request`, color);
  }

  #move(dot: Dot, dt: number): void {
    const chLen = this.#channelLen[dot.channel];
    const verifyAt = chLen + (VERIFY_X - MERGE_X);
    let next = dot.d + (SPEED * dt) / 1000;
    if (dot.stall && dot.d < verifyAt && next >= verifyAt) {
      next = verifyAt;
      if (dot.stallLeft === STALL_MS) {
        this.#log('Verify identity: waiting on the data subject to confirm', 'var(--ui-warning)');
      }
      dot.stallLeft -= dt;
      if (dot.stallLeft <= 0) dot.stall = false;
    }
    dot.d = next;
    while (dot.nextStage < STAGE_X.length && dot.d >= chLen + (STAGE_X[dot.nextStage] - MERGE_X)) {
      this.#pass(dot.nextStage);
      dot.nextStage++;
    }
    const end = chLen + (DELIVER_X - MERGE_X) + this.#outputLen[dot.output];
    if (dot.d >= end) {
      dot.el.remove();
      dot.halo.remove();
      this.#dots = this.#dots.filter((x) => x !== dot);
      this.#event(
        `${PULSE_OUTPUTS[dot.output].label}: ${dot.type.toLowerCase()} response delivered`,
        this.colors()[dot.type],
      );
      return;
    }
    this.#place(dot);
  }

  #place(dot: Dot): void {
    const svg = this.flow().nativeElement;
    const chLen = this.#channelLen[dot.channel];
    const line = DELIVER_X - MERGE_X;
    let x: number;
    let y: number;
    if (dot.d < chLen) {
      ({ x, y } = svg.querySelector<SVGPathElement>(`[data-path="ch-${dot.channel}"]`)!.getPointAtLength(dot.d));
    } else if (dot.d < chLen + line) {
      x = MERGE_X + (dot.d - chLen);
      y = LINE_Y;
    } else {
      ({ x, y } = svg
        .querySelector<SVGPathElement>(`[data-path="out-${dot.output}"]`)!
        .getPointAtLength(dot.d - chLen - line));
    }
    for (const c of [dot.el, dot.halo]) {
      c.setAttribute('cx', x.toFixed(1));
      c.setAttribute('cy', y.toFixed(1));
    }
  }

  /** A dot passed a stage: count it and pulse the stage's ring. */
  #pass(stage: number): void {
    this.counts.update((c) => c.map((n, i) => (i === stage ? n + 1 : n)));
    const g = this.flow().nativeElement.querySelector<SVGGElement>(`[data-stage="${stage}"]`);
    if (g) {
      g.classList.remove('ping');
      g.getBBox(); // restart the animation
      g.classList.add('ping');
    }
  }

  /** Logs an event and counts it towards events per minute. */
  #event(text: string, color: string): void {
    this.#events.push(performance.now());
    this.#log(text, color);
  }

  #log(text: string, color: string): void {
    const entry = { id: this.#logId++, time: clock(new Date()), text, color };
    this.log.update((l) => [entry, ...l].slice(0, LOG_SIZE));
  }
}
