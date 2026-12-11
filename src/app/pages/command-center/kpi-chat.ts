import { ChangeDetectionStrategy, Component, computed, input, OnInit, signal } from '@angular/core';
import {
  type StreamState,
  UiAssistantActions,
  UiAssistantComposer,
  UiAssistantInput,
  UiAssistantMessage,
  UiAssistantScrollToBottom,
  UiAssistantSubmit,
  UiAssistantSuggestion,
  UiAssistantThinking,
  UiAssistantThread,
  UiAssistantViewport,
  UiAvatar,
  UiIcon,
  UiIconButton,
  UiStream,
  UiTextarea,
} from '@ui';
import type { Kpi } from '../../data/command-center';
import { SIGNED_IN_USER } from '../../data/meridian';

interface Turn {
  id: number;
  from: 'user' | 'assistant';
  text: string;
  source?: AsyncIterable<string>;
}

const THINK_MS = 900;
const WORD_MS = 24;

/** Streams a scripted reply word by word after a short "thinking" pause. */
async function* streamReply(text: string): AsyncIterable<string> {
  await new Promise((r) => setTimeout(r, THINK_MS));
  for (const token of text.split(/(\s+)/)) {
    if (!token) continue;
    yield token;
    if (token.trim()) await new Promise((r) => setTimeout(r, WORD_MS));
  }
}

/**
 * The Privacy Agent conversation behind a KPI card's "Ask Privacy Agent". It opens with the
 * KPI's intro and offers its scripted actions as chips; each chip is used once.
 */
@Component({
  selector: 'app-kpi-chat',
  imports: [
    UiAssistantThread,
    UiAssistantViewport,
    UiAssistantMessage,
    UiAssistantThinking,
    UiAssistantComposer,
    UiAssistantInput,
    UiAssistantSubmit,
    UiAssistantActions,
    UiAssistantSuggestion,
    UiAssistantScrollToBottom,
    UiAvatar,
    UiIcon,
    UiIconButton,
    UiStream,
    UiTextarea,
  ],
  template: `
    <ui-assistant-thread [label]="'Privacy Agent: ' + kpi().label">
      <div class="viewport" uiAssistantViewport #viewport="uiAssistantViewport" label="Conversation with the Privacy Agent">
        <div class="turns">
          @for (t of turns(); track t.id) {
            @if (t.from === 'user') {
              <ui-assistant-message from="user" author="You" [text]="t.text">
                <ui-avatar slot="avatar" size="sm" [initials]="user.initials" [label]="user.name" [showTooltip]="false" />
              </ui-assistant-message>
            } @else {
              <ui-assistant-message from="assistant" author="Privacy Agent">
                <ui-avatar slot="avatar" size="sm" label="Privacy Agent" [showTooltip]="false">
                  <ui-icon name="ai-sparkles" />
                </ui-avatar>
                @if (streamStates()[t.id] === 'pending') {
                  <ui-assistant-thinking label="The Privacy Agent is working on a reply" />
                }
                <span [uiStream]="t.source!" (streamState)="setStreamState(t.id, $event)"></span>
              </ui-assistant-message>
            }
          }
          @if (!busy() && remaining().length) {
            <div class="suggestions" role="group" aria-label="Suggested actions">
              @for (a of remaining(); track a.label) {
                <button ui-assistant-suggestion [suggestion]="a.label" [setPromptOnClick]="false" (click)="send(a.label)">
                  {{ a.label }}
                </button>
              }
            </div>
          }
        </div>
      </div>
      @if (!viewport.atBottom()) {
        <button ui-icon-button uiAssistantScrollToBottom variant="secondary" size="sm" label="Jump to latest" class="jump">
          <ui-icon name="chevron-down" />
        </button>
      }
      <ui-assistant-composer label="Message the Privacy Agent" (send)="send($event)">
        <textarea ui-textarea uiAssistantInput rows="1" aria-label="Message"
          [placeholder]="'Ask the Privacy Agent about ' + kpi().label + '…'"></textarea>
        <div ui-assistant-actions>
          <span slot="end">
            <button ui-icon-button uiAssistantSubmit variant="primary" size="sm" label="Send" [disabled]="busy()">
              <ui-icon name="paper-plane" />
            </button>
          </span>
        </div>
      </ui-assistant-composer>
    </ui-assistant-thread>
  `,
  styles: `
    :host { display: block; }
    ui-assistant-thread { position: relative; gap: var(--ui-spacing-3); }
    .viewport { height: min(52vh, 440px); overflow-y: auto; }
    .viewport:focus-visible { outline: 2px solid var(--ui-ring); outline-offset: 2px; }
    .turns { display: flex; flex-direction: column; gap: var(--ui-spacing-4); padding-bottom: var(--ui-spacing-2); }
    .suggestions { display: flex; flex-wrap: wrap; gap: var(--ui-spacing-2); padding-left: 32px; }
    .jump { position: absolute; right: var(--ui-spacing-3); bottom: 96px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KpiChat implements OnInit {
  readonly kpi = input.required<Kpi>();

  protected readonly user = SIGNED_IN_USER;
  protected readonly turns = signal<Turn[]>([]);
  protected readonly streamStates = signal<Record<number, StreamState>>({});
  readonly #used = signal<ReadonlySet<string>>(new Set());
  #nextId = 0;

  protected readonly remaining = computed(() =>
    this.kpi().chat.actions.filter((a) => !this.#used().has(a.label)),
  );
  protected readonly busy = computed(() => {
    const last = this.turns().at(-1);
    return !!last && last.from === 'assistant' && this.streamStates()[last.id] !== 'complete';
  });

  ngOnInit(): void {
    this.#reply(this.kpi().chat.intro);
  }

  protected setStreamState(id: number, state: StreamState): void {
    this.streamStates.update((s) => ({ ...s, [id]: state }));
  }

  protected send(text: string): void {
    if (!text.trim() || this.busy()) return;
    this.turns.update((t) => [...t, { id: this.#nextId++, from: 'user', text }]);
    const action = this.kpi().chat.actions.find((a) => a.label.toLowerCase() === text.trim().toLowerCase());
    if (action) {
      this.#used.update((u) => new Set(u).add(action.label));
      this.#reply(action.reply);
    } else {
      this.#reply(
        `I can help with that for ${this.kpi().label}. In this prototype I can act on the suggested actions below. Pick one, or rephrase your request as one of them.`,
      );
    }
  }

  #reply(text: string): void {
    this.turns.update((t) => [...t, { id: this.#nextId++, from: 'assistant', text, source: streamReply(text) }]);
  }
}
