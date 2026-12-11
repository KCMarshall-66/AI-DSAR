import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, input } from '@angular/core';
import {
  AppWindow,
  ArrowRight,
  ArrowUp,
  ArrowUpWideNarrow,
  Bell,
  Book,
  Building2,
  CalendarDays,
  ChartArea,
  ChartColumn,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  CircleHelp,
  CirclePause,
  CirclePlay,
  CircleX,
  ClipboardList,
  Clock9,
  Columns3,
  Copy,
  Database,
  Download,
  Earth,
  Ellipsis,
  Eraser,
  FileInput,
  FileText,
  FileType,
  Flag,
  Funnel,
  IdCard,
  type IconNode,
  Inbox,
  Info,
  Link2,
  List,
  ListChecks,
  Mail,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Paperclip,
  Pin,
  Plus,
  Search,
  Send,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  SquarePen,
  Ticket,
  Trash2,
  TriangleAlert,
  User,
  X,
} from 'lucide';

// Icons come from Lucide (ISC licence, https://lucide.dev). Add a name here to use it anywhere;
// the import list keeps the bundle to the icons the app renders.
const ICONS = {
  'ai-sparkles': Sparkles,
  'area-chart': ChartArea,
  'arrow-right': ArrowRight,
  'arrow-up': ArrowUp,
  'arrow-up-wide-short': ArrowUpWideNarrow,
  bell: Bell,
  book: Book,
  buildings: Building2,
  'calendar-days': CalendarDays,
  'caret-left': ChevronLeft,
  'caret-right': ChevronRight,
  chain: Link2,
  'chart-column': ChartColumn,
  check: Check,
  'chevron-down': ChevronDown,
  'circle-alert': CircleAlert,
  'circle-check': CircleCheck,
  'circle-x': CircleX,
  'shield-check': ShieldCheck,
  'clipboard-list': ClipboardList,
  'clock-nine': Clock9,
  clone: Copy,
  'circle-pause': CirclePause,
  'circle-play': CirclePlay,
  close: X,
  columns3: Columns3,
  database: Database,
  download: Download,
  'earth-americas': Earth,
  ellipsis: Ellipsis,
  envelope: Mail,
  eraser: Eraser,
  'file-import': FileInput,
  'file-lines': FileText,
  'file-pdf': FileType,
  filter: Funnel,
  flag: Flag,
  gear: Settings,
  'id-card': IdCard,
  inbox: Inbox,
  info: Info,
  list: List,
  'list-check': ListChecks,
  'magnifying-glass': Search,
  'paper-plane': Send,
  paperclip: Paperclip,
  'pen-to-square': SquarePen,
  plus: Plus,
  refresh: RefreshCw,
  'question-circle': CircleHelp,
  'sidebar-left': PanelLeftOpen,
  'sidebar-right': PanelLeftClose,
  sitemap: Network,
  sliders: SlidersHorizontal,
  thumbtack: Pin,
  ticket: Ticket,
  'trash-can': Trash2,
  'triangle-exclamation': TriangleAlert,
  user: User,
  window: AppWindow,
} satisfies Record<string, IconNode>;

export type UiIconName = keyof typeof ICONS;
export type UiIconSize = 'xs' | 'sm' | 'md' | 'lg';

const SIZE: Record<UiIconSize, number> = { xs: 12, sm: 14, md: 16, lg: 20 };

const SVG_NS = 'http://www.w3.org/2000/svg';

function build(node: IconNode, px: number): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  const attrs: Record<string, string> = {
    viewBox: '0 0 24 24',
    width: String(px),
    height: String(px),
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  };
  for (const [k, v] of Object.entries(attrs)) svg.setAttribute(k, v);
  for (const [tag, a] of node) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(a)) if (v !== undefined) el.setAttribute(k, String(v));
    svg.appendChild(el);
  }
  return svg;
}

/** A decorative icon. Give its button a label; the icon itself is hidden from screen readers. */
@Component({
  selector: 'ui-icon',
  template: '',
  host: { 'aria-hidden': 'true', '[style.--ui-icon-size.px]': 'px()' },
  styles: `
    :host {
      display: inline-flex;
      flex-shrink: 0;
      align-items: center;
      justify-content: center;
      width: var(--ui-icon-size);
      height: var(--ui-icon-size);
      line-height: 0;
    }
    svg {
      display: block;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiIcon {
  readonly name = input.required<UiIconName>();
  readonly size = input<UiIconSize>('md');
  /** Kept for template compatibility; Lucide icons are outline only. */
  readonly variant = input<'outline' | 'solid'>('outline');

  protected readonly px = computed(() => SIZE[this.size()]);

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    effect(() => {
      const node = ICONS[this.name()];
      if (!node && typeof ngDevMode !== 'undefined' && ngDevMode) {
        console.error(`ui-icon: no icon named "${this.name()}". Add it to src/app/ui/icon.ts.`);
      }
      host.replaceChildren(...(node ? [build(node, this.px())] : []));
    });
  }
}

declare const ngDevMode: unknown;
