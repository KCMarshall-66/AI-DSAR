import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  createGrid,
  UiAlert,
  UiButton,
  UiCard,
  UiCardContent,
  UiCardDescription,
  UiCardHeader,
  UiCardTitle,
  UiDataGrid,
  UiDataGridBulkBar,
  UiDataGridCellDef,
  UiDataGridColumnMenu,
  UiDataGridFilterBar,
  UiDataGridFooter,
  UiDataGridNoResultsDef,
  UiDataGridSearch,
  UiDataGridToolbar,
  UiDialogPanel,
  UiDialogTrigger,
  type UiGridColumn,
  UiIcon,
  UiIconButton,
  UiMenu,
  UiMenuItem,
  UiMenuItemRadio,
  UiMenuRadioGroup,
  UiMenuTrigger,
  UiProgress,
  UiStatus,
  type UiStatusIntent,
} from '@ui';
import {
  CURRENT_USER,
  JURISDICTIONS,
  KPIS,
  QUEUE_VIEWS,
  QUICK_ACTIONS,
  type QueueRequest,
  REQUEST_TYPES,
  REQUESTS,
  type RequestStatus,
  type RequestType,
  SLA,
  SLA_WARNING,
} from '../../data/command-center';
import { PageHeader } from '../../shell/page-header';
import { DonutChart } from './donut-chart';
import { KpiChat } from './kpi-chat';
import { PlatformPulse } from './platform-pulse';

/** Request-type colours, shared by the donut, the pulse dots and the queue. */
export const TYPE_COLORS: Record<RequestType, string> = {
  Access: 'var(--ui-supportive-blue)',
  Erasure: 'var(--ui-supportive-pink)',
  Portability: 'var(--ui-supportive-yellow)',
  Rectification: 'var(--ui-supportive-purple)',
};

const STATUS_INTENT: Record<RequestStatus, UiStatusIntent> = {
  New: 'info',
  'In Progress': 'neutral',
  Urgent: 'warning',
};

/** "05/13/2026 01:15 PM": the date received, with a time made up from the request number. */
function received(r: QueueRequest): string {
  const [y, m, d] = r.receivedOn.split('-');
  const n = Number(r.id.split('-')[1]);
  const hour = 8 + ((n * 7) % 10);
  const min = String((n * 13) % 60).padStart(2, '0');
  const h12 = String(((hour + 11) % 12) + 1).padStart(2, '0');
  return `${m}/${d}/${y} ${h12}:${min} ${hour < 12 ? 'AM' : 'PM'}`;
}

const COLUMNS: readonly UiGridColumn<QueueRequest>[] = [
  { id: 'actions', header: 'Actions', value: () => '', size: 44, sortable: false, searchable: false, headerHidden: true, hideable: false },
  { id: 'id', header: 'ID', value: (r) => r.id, size: 100 },
  { id: 'requester', header: 'Requester', value: (r) => r.requester, minSize: 180, size: 200, rowHeader: true },
  { id: 'type', header: 'Type', value: (r) => r.type, size: 120, searchable: false },
  { id: 'jurisdiction', header: 'Jurisdiction', value: (r) => r.jurisdiction, size: 120, searchable: false },
  { id: 'received', header: 'Received', value: (r) => r.receivedOn, size: 180, sort: 'basic', searchable: false },
  { id: 'sla', header: 'SLA', value: (r) => r.daysLeft, size: 110, sort: 'basic', searchable: false },
  { id: 'status', header: 'Status', value: (r) => r.status, size: 120, searchable: false },
  { id: 'assignee', header: 'Assignee', value: (r) => r.assignee, size: 160 },
];

/**
 * Command center: the privacy team's request queue home. An SLA warning, KPI cards that open a
 * Privacy Agent chat, breakdowns by type, SLA and jurisdiction, the live Platform pulse, and the
 * Request Queue grid with saved views, filters, bulk assign and CSV export.
 */
@Component({
  selector: 'app-command-center',
  imports: [
    RouterLink,
    PageHeader,
    DonutChart,
    KpiChat,
    PlatformPulse,
    UiAlert,
    UiButton,
    UiCard,
    UiCardContent,
    UiCardDescription,
    UiCardHeader,
    UiCardTitle,
    UiDataGrid,
    UiDataGridBulkBar,
    UiDataGridCellDef,
    UiDataGridColumnMenu,
    UiDataGridFilterBar,
    UiDataGridFooter,
    UiDataGridNoResultsDef,
    UiDataGridSearch,
    UiDataGridToolbar,
    UiDialogPanel,
    UiDialogTrigger,
    UiIcon,
    UiIconButton,
    UiMenu,
    UiMenuItem,
    UiMenuItemRadio,
    UiMenuRadioGroup,
    UiMenuTrigger,
    UiProgress,
    UiStatus,
  ],
  templateUrl: './command-center.html',
  styleUrl: './command-center.scss',
})
export class CommandCenter {
  protected readonly warning = SLA_WARNING;
  protected readonly showWarning = signal(true);
  protected readonly kpis = KPIS;

  protected readonly typeColors = TYPE_COLORS;
  protected readonly requestTypes = REQUEST_TYPES.map((t) => ({ ...t, color: TYPE_COLORS[t.type] }));
  protected readonly typeSlices = this.requestTypes.map((t) => ({ label: t.label, value: t.count, color: t.color }));
  protected readonly sla = SLA;
  protected readonly jurisdictions = JURISDICTIONS;
  protected readonly quickActions = QUICK_ACTIONS;

  // ---- Request Queue

  protected readonly typeViews = QUEUE_VIEWS.filter((v) => v.group === 'type');
  protected readonly workViews = QUEUE_VIEWS.filter((v) => v.group === 'work');
  protected readonly view = signal('all');
  protected readonly viewLabel = computed(() => QUEUE_VIEWS.find((v) => v.id === this.view())!.label);
  protected readonly filterColumns = [
    { id: 'jurisdiction', label: 'Jurisdiction' },
    { id: 'status', label: 'Status' },
    { id: 'assignee', label: 'Assignee' },
  ];
  protected readonly currentUser = CURRENT_USER;
  protected readonly assignees = [...new Set(REQUESTS.map((r) => r.assignee))].sort();
  protected typeColor(r: QueueRequest): string {
    return TYPE_COLORS[r.type];
  }
  protected intentOf(r: QueueRequest): UiStatusIntent {
    return STATUS_INTENT[r.status];
  }
  protected readonly received = received;
  protected readonly loading = signal(false);

  readonly #requests = signal<QueueRequest[]>(REQUESTS);
  protected readonly rows = computed(() => {
    const all = this.#requests();
    switch (this.view()) {
      case 'all':
        return all;
      case 'mine':
        return all.filter((r) => r.assignee === CURRENT_USER);
      case 'due':
        return all.filter((r) => r.daysLeft <= 5);
      case 'urgent':
        return all.filter((r) => r.status === 'Urgent');
      default:
        return all.filter((r) => r.type === this.view());
    }
  });

  protected readonly queue = createGrid({
    columns: COLUMNS,
    data: () => this.rows(),
    rowId: (r) => r.id,
    pageSize: 10,
    selectable: true,
    sort: { id: 'sla', desc: false },
    hidden: ['assignee'],
  });

  protected setView(id: string): void {
    this.view.set(id);
    this.queue.pageIndex.set(0);
    this.queue.clearSelection();
  }

  /** Opens a KPI's chat when the card itself, not its button, is clicked. */
  protected openFromCard(event: MouseEvent, ask: UiDialogTrigger): void {
    if (!(event.target as Element).closest('.kpi-ask')) ask.open();
  }

  protected refresh(): void {
    this.loading.set(true);
    setTimeout(() => this.loading.set(false), 800);
  }

  protected download(): void {
    this.queue.downloadCsv('request-queue.csv');
  }

  protected assignOne(id: string, assignee: string): void {
    this.#requests.update((all) => all.map((r) => (r.id === id ? { ...r, assignee } : r)));
  }

  /** Assigns every selected request. */
  protected assignSelected(assignee: string): void {
    const ids = new Set(this.queue.selectedIds());
    this.#requests.update((all) => all.map((r) => (ids.has(r.id) ? { ...r, assignee } : r)));
    this.queue.clearSelection();
  }

  /** "/requests/4215" for DSR-4215. */
  protected requestLink(id: string): string[] {
    return ['/requests', id.split('-')[1]];
  }

  readonly #router = inject(Router);
  protected openRequest(id: string): void {
    void this.#router.navigate(this.requestLink(id));
  }
}
