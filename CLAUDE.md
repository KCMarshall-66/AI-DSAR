# AI-assisted DSAR prototype (portfolio version)

Angular 21 prototype (standalone components, zoneless, SCSS, Vitest) for AI-assisted Data Subject
Access Request (DSAR) handling, branded as the generic product "Privacy Hub". This is a standalone
portfolio copy: it has no proprietary dependencies and installs from public npm only. Screens use
the small in-repo UI kit in `src/app/ui/` (see "UI kit" below).

The starting point is an earlier prototype made in v0 (React/Next.js). Its screens are rebuilt here
with the UI kit; its code is a reference, not something to copy in.

## Run

- `npm start -- --port 4300` → http://localhost:4300. The `.claude/launch.json` entry `ai-dsar`
  does this.
- `npm run build`, `npm test`
- Install with `npm ci` (or `npm install`). The repo's `.npmrc` pins the public registry
  (https://registry.npmjs.org/) so a company registry in `~/.npmrc` is not used, and every
  `resolved` URL in `package-lock.json` must point there.

## Deploy

`npm run deploy:preview` or `npm run deploy` (production) run `vercel build` locally, then upload
with `vercel deploy --prebuilt`. `vercel.json` sets `npm ci` and `npm run build`, so a Vercel-side
build from GitHub also works now that nothing comes from a private registry; connect a Vercel
project of your own if you want one.
- `vercel.json` rewrites every path to `index.html` so deep links work.
- `.vercel/` and `.env*` are git-ignored.

## Brand

- Name and module label: `src/app/brand.ts` (`BRAND`). The sidebar wordmark is a shield mark plus
  `BRAND.name`; the browser tab title is in `src/index.html`; the favicon is `public/favicon.svg`.
- Colours: `--ui-primary` and the `--ui-accent` pair in `src/styles/_tokens.scss`. The sidebar
  gradient is `--app-nav-gradient` in `src/app/shell/app-shell.scss`.
- The mock tenant, Meridian Brands, and its people are fictional.

## Screens

The v0 demo is mapped step by step in `docs/v0-reference.md` (copy, mock data, port decisions).
Mock tenant data lives in `src/app/data/meridian.ts`. Built so far:

- Shell (`src/app/shell/`): left navigation from the DSR 2026 Figma file
  (https://www.figma.com/design/TsBLUuUoHuzy2DyMuN7NuY/DSR-2026?node-id=464-15550), with the
  groups "Privacy Rights: DSAR" and "Workspaces", a user block, and a collapse toggle; plus the
  tenant top bar. Setup opens `/setup` and expands its sub-pages beneath it (`SETUP_LINKS`: Web
  forms, Workflows, Integrations, Response templates, Subtask templates, Redaction preferences, all
  placeholders under `/setup/…`); it stays expanded on any `/setup` page. The sidebar sets `data-mode="dark"`, so it uses dark-mode `--ui-*` tokens. Its
  links are in `shell/nav.ts`. Chat opens the Chat workspace menu (Figma node 467:17316: back,
  New chat, All chats, and the recent chats): the two menus sit on a track that
  slides left, while the header and user block stay put. Clicking Chat (or New chat) opens `/chat`. Any
  `/chat` or `/chats` URL opens the Chat menu, as does any link with router state
  `{ chatMenu: true }` (Setup's "Start with privacy agent" uses it, so `/setup/agent` opens with the
  Chat menu; the state survives reload). The menu lists pinned chats, then the three most recent,
  from `CHAT_THREADS` in `src/app/data/chats.ts`; the pinned Privacy Agent setup chat links to
  `/setup/agent`. Figma assets with no UI kit icon (chat glyph, activity dots, user chevron) are
  in `public/nav/`. Routes without a page render `pages/placeholder.ts`.
- `/setup`: Setup landing (agent-led or manual setup, program overview, configurations).
- `/setup/agent`: Privacy Agent setup, laid out as a page header, then a narrow chat (30%) beside a wide workflow draft artifact (70%, `workflow-draft.ts`).
  - The agent's turns are scripted in `STAGES` and streamed with `[uiStream]`.
  - Each stage asks one question in a card docked above the composer: regulations in scope,
    documents, playbook rules, intake agents, systems. Every option starts selected. Typing a
    message accepts the current choices.
  - Each answer fills one of the draft's five sections (scope and deadlines, sources, playbook
    rules, intake channels, request paths). The section shows as updating for 1.2s and scrolls into
    view.
  - Request paths are one lane per request type, built from the chosen rules and systems; a type
    with no system shows "No system selected".
  - The artifact header toggles between **Workflow draft** (the sections) and **Flow chart**
    (`flow-chart.ts`, from the DSR 2026 Figma frame "workflow for vercel", node 187:3734).
    - The flow chart is laid out in code from the same answers: Intake → Verify identity →
      opt-out / access / deletion / correction branches (system groups, then the rule steps) →
      Generate response → Deliver.
    - Nodes from the latest answer get an accent outline and an "Updated" tag, and the canvas
      pans to them.
    - While an answer is applied (1.2s) its nodes wait as faint ghosts; when it's confirmed they
      spring in one after another, left to right (`spring-in`, 110ms stagger), and the connectors
      feeding them draw in first. Confirming scope springs the "In scope" pill. Reduced motion
      turns all of this off.
    - Zoom and pan icons are in `public/flow/`.
    - Request-type colours follow the Figma legend (`FLOW_TYPE_COLORS`).
  - When done, the draft is "Ready for review". There's no footer button.
  - Workflow data is in `src/app/data/workflow-draft.ts`, with steps that match the v0 flow chart.
- `/setup/workflows`: Setup › Workflows, laid out like a typical enterprise DSAR workflows list:
  - header with Create workflow and a "…" menu (Import)
  - two dismissible `ui-alert` notices: a Privacy Agent one (before setup it links to `/setup/agent`;
    once the agent has drafted workflows it says so and filters to them) and new workflow templates
  - an `ui-data-grid` with a view menu (My workflows / Privacy Agent drafts / Drafts / Activated),
    search, column menu, header filters on Status and the people columns, and 20 rows a page
  The regulation templates are in `src/app/data/workflows.ts`. When the agent setup finishes it
  publishes one draft workflow per request type through `AgentWorkflows`
  (`src/app/data/agent-workflows.ts`, kept in localStorage); they're listed first, tagged Privacy
  Agent, and open `/setup/agent`. The setup chat then shows a "View workflows" card.
- `/chat`: Chat home, the Privacy Agent's start screen, opened by Chat in the main menu. Its layout
  follows a common AI assistant home screen:
  - greeting
  - composer (the scope bar under it, with All requests, All sources and Prompt library, was removed
    on 2026-11-24; its options are still in `chat-home.ts` data)
  - shortcuts
  - tabs: High priority tasks / You left open / Privacy Agent handled
  Content is in `src/app/data/chat-home.ts`. The main action is finishing the Privacy Agent setup.
  The first shortcut, "Set up the Privacy Agent", fills the composer with `SETUP_PROMPT` (a
  simulated request naming the regulations, documents, rules, intake agents and systems the demo
  builds the workflow from); sending it opens `/setup/agent` with router state
  `{ chatMenu: true, prompt }`, where the prompt is the first message and the agent's first reply
  answers it. `ui-assistant-suggestion` always shows its `suggestion` as the chip label, so that
  chip keeps the short label and `openShortcut()` writes the prompt into the textarea. The first
  task card links straight to `/setup/agent`. Any other prompt opens `/chats/new`, a placeholder.

- `/chats`: All chats, laid out like a common AI assistant chats list:
  - breadcrumb and title, with a count of chats and new replies
  - search, an All / New replies / Pinned filter, and a sort menu
  - one row per DSAR chat, showing its opening question, artifact and last activity
  - a row menu with Pin and Delete, which change only the local list

  Chats live in `src/app/data/chats.ts`. Rows open `/chats/<id>` (a placeholder); the pinned
  setup chat opens `/setup/agent`.
- `/command-center`: the Request Queue home, matched to the earlier version of this prototype
  (layout and behaviour only; rebuilt with the UI kit and palette):
  - a dismissible SLA warning with View all, and a page header
  - four KPI cards; each card or its "Ask Privacy Agent" opens a `ui-dialog` with a scripted
    Privacy Agent chat (`kpi-chat.ts`): an intro, then suggested actions as chips, each used once
  - Request Types (`donut-chart.ts`), SLA Performance, and Jurisdiction & Regulations with
    Quick Actions (the quick actions do nothing yet)
  - Platform pulse (`platform-pulse.ts`): dots coloured by request type flow from the intake
    channels through Intake → Verify identity → Collect data → Review & respond → Delivered and
    out to the delivery methods; stage counts tick up and Latest events logs arrivals and
    deliveries. Pause/Resume; reduced motion leaves it paused. Clicking a stage opens a
    `ui-drawer` (`stage-details.ts`); Verify identity is the slow stage, and its "See why" drawer
    filters waiting requests by cause and runs suggested fixes, which log to Latest events.
  - the Request Queue `ui-data-grid`: saved views (by type, Assigned to me, Due within 5 days,
    Urgent), Add filter (Jurisdiction, Status, Assignee, with counts and chips), search, column
    menu (Assignee hidden at first), refresh, CSV download, row selection with bulk Assign, a row
    menu (Open request, Assign to me), sorted by SLA, 10 rows a page. Assignments change only the
    local list; request links go to `/requests/<n>` (not built).

  The data is in `src/app/data/command-center.ts`. Request-type colours are fixed (`TYPE_COLORS`:
  Access blue, Erasure pink, Portability yellow, Rectification purple, from `--ui-supportive-*`).

Not built yet: `/setup/flow`, `/intake`, `/requests/4207` (+ `/subtask`,
`/redaction`), `/report` (page images are in `public/report-pages/`). The v0 `/dashboard` is now `/command-center`.

## UI kit

`src/app/ui/` holds the app's own components (it replaced a proprietary design system that this
copy cannot install). Import everything from `@ui` (a path alias in `tsconfig.json`).
- Components: `ui-button` / `ui-icon-button` (variants primary, secondary, tertiary, accent,
  destructive), `ui-icon`, `ui-badge`, `ui-tag`, `ui-status`, `ui-avatar`, `ui-progress`,
  `ui-skeleton`, `ui-alert`, `ui-card` (+ header, title, description, content, footer),
  `ui-breadcrumbs`, `ui-tabs`, `ui-toggle-button-group`, `button[ui-checkbox]`, `ui-input`,
  `textarea[ui-textarea]`, menus (`[uiMenuTrigger]`, `ui-menu`, `ui-menu-item`, radio and checkbox
  items, built on `@angular/cdk/menu`), `ui-data-grid` with `createGrid()` (sort, search, select
  filters, column visibility, paging, row selection with `ui-data-grid-bulk-bar`,
  `ui-data-grid-filter-bar`, CSV download), dialogs and drawers (`[uiDialogTrigger]` with a
  template holding `ui-dialog` or `ui-drawer`, built on `@angular/cdk/dialog`), the
  `ui-assistant-*` conversation pieces and `[uiStream]`.
- Icons are Lucide (`lucide` package). Map a name to a Lucide icon in `ICONS` in `ui/icon.ts`
  before using it; an unknown name renders nothing and logs an error in dev. In buttons, put the
  icon in `slot="leading"` or `slot="trailing"`.
- Tokens: style with `--ui-*` custom properties only (`src/styles/_tokens.scss`), including font
  weights (`--ui-font-weight-emphasis`, not `500`). `[data-mode="dark"]` switches a subtree to
  the dark values. `--ui-muted` is dark; for light surfaces use `--ui-secondary` or
  `--ui-secondary-light-hover`.
- Font: Inter, self-hosted from `@fontsource-variable/inter` (loaded in `angular.json` styles).

## Git

Kevin pushes from GitHub Desktop; command-line git has no GitHub credentials. Confirm before any
push, and after each commit remind him to Push origin.
