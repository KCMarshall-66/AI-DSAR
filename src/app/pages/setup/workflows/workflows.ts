import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  createGrid,
  UiDataGrid,
  UiDataGridCellDef,
  UiDataGridColumnMenu,
  UiDataGridFooter,
  UiDataGridNoResultsDef,
  UiDataGridSearch,
  UiDataGridToolbar,
  UiAlert,
  UiAvatar,
  UiButton,
  type UiGridColumn,
  UiIcon,
  UiIconButton,
  UiMenu,
  UiMenuItem,
  UiMenuItemRadio,
  UiMenuRadioGroup,
  UiMenuTrigger,
  UiTag,
  type UiTagColor,
} from '@ui';
import { AgentWorkflows } from '../../../data/agent-workflows';
import { FLOW_TYPE_COLORS } from '../../../data/workflow-draft';
import {
  formatWorkflowDate,
  type Workflow,
  WORKFLOW_VIEWS,
  WORKFLOWS,
  type WorkflowStatus,
  type WorkflowView,
} from '../../../data/workflows';
import { PageHeader } from '../../../shell/page-header';

const COLUMNS: readonly UiGridColumn<Workflow>[] = [
  { id: 'name', header: 'Workflow name', value: (w) => w.name, minSize: 240, size: 260, rowHeader: true },
  { id: 'status', header: 'Status', value: (w) => w.status, size: 100, filter: 'select', searchable: false },
  { id: 'organization', header: 'Organization', value: (w) => w.organization, size: 150, searchable: false },
  { id: 'updatedBy', header: 'Last updated by', value: (w) => w.updatedBy?.name ?? 'Template', size: 180, filter: 'select' },
  { id: 'updatedAt', header: 'Last updated date', value: (w) => w.updatedAt, size: 170, sort: 'basic', searchable: false },
  { id: 'createdBy', header: 'Created by', value: (w) => w.createdBy?.name ?? 'Template', size: 180, filter: 'select' },
];

const STATUS_COLOR: Record<WorkflowStatus, UiTagColor | undefined> = {
  Draft: undefined,
  Activated: 'green',
  Deactivated: 'gray',
};

// Setup › Workflows (/setup/workflows), laid out like a typical enterprise DSAR workflow list:
// page header with Create workflow, two notices, a view menu and
// search above the list, and a paged table. The Privacy Agent's drafts from setup (/setup/agent)
// are listed first, marked "Privacy Agent".
@Component({
  selector: 'app-workflows',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    PageHeader,
    UiAlert,
    UiAvatar,
    UiButton,
    UiDataGrid,
    UiDataGridCellDef,
    UiDataGridColumnMenu,
    UiDataGridFooter,
    UiDataGridNoResultsDef,
    UiDataGridSearch,
    UiDataGridToolbar,
    UiIcon,
    UiIconButton,
    UiMenu,
    UiMenuItem,
    UiMenuItemRadio,
    UiMenuRadioGroup,
    UiMenuTrigger,
    UiTag,
  ],
  templateUrl: './workflows.html',
  styleUrl: './workflows.scss',
})
export class Workflows {
  readonly #agent = inject(AgentWorkflows);
  protected readonly agentDrafts = this.#agent.workflows;

  protected readonly views = WORKFLOW_VIEWS;
  protected readonly view = signal<WorkflowView>('all');
  protected readonly viewLabel = computed(() => WORKFLOW_VIEWS.find((v) => v.id === this.view())!.label);

  /** The two notices above the list (reference: automation wizard, workflow templates). */
  protected readonly showAgentNotice = signal(true);
  protected readonly showTemplatesNotice = signal(true);

  protected statusColor(w: Workflow): UiTagColor | undefined {
    return STATUS_COLOR[w.status];
  }

  protected typeColor(w: Workflow): string | null {
    return w.requestType ? FLOW_TYPE_COLORS[w.requestType] : null;
  }

  protected readonly date = formatWorkflowDate;

  /** Agent drafts first, then everything else, narrowed by the chosen view. */
  protected readonly rows = computed(() => {
    const all = [...this.agentDrafts(), ...WORKFLOWS];
    switch (this.view()) {
      case 'agent':
        return all.filter((w) => w.agent);
      case 'draft':
        return all.filter((w) => w.status === 'Draft');
      case 'activated':
        return all.filter((w) => w.status === 'Activated');
      default:
        return all;
    }
  });

  protected readonly table = createGrid({
    columns: COLUMNS,
    data: () => this.rows(),
    rowId: (w) => w.id,
    pageSize: 20,
  });
}
