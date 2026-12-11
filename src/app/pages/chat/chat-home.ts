import { Component, computed, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  UiAssistantActions,
  UiAssistantComposer,
  UiAssistantInput,
  UiAssistantSubmit,
  UiAssistantSuggestion,
  UiAssistantThread,
  UiBadge,
  type UiBadgeColor,
  UiButton,
  UiIcon,
  UiIconButton,
  UiProgress,
  UiTabButton,
  UiTabList,
  UiTabPanel,
  UiTabs,
  UiTextarea,
} from '@ui';
import {
  AGENT_NAME,
  HANDLED_EVENTS,
  OPEN_ITEMS,
  type OpenItemState,
  PLACEHOLDER_PROMPTS,
  PRIORITY_TASKS,
  SHORTCUTS,
  type Shortcut,
} from '../../data/chat-home';
import { SIGNED_IN_USER } from '../../data/meridian';

const VISIBLE_TASKS = 3;

const OPEN_STATE: Record<OpenItemState, { label: string; color: UiBadgeColor }> = {
  'new-reply': { label: 'New reply', color: 'info' },
  'needs-you': { label: 'Needs you', color: 'warning' },
  'in-progress': { label: 'In progress', color: 'purple' },
};

// Chat home (/chat, opened by Chat in the main menu): the Privacy Agent's start screen. Layout follows a common AI assistant
// home: greeting, composer, shortcuts, then tabs of work waiting on the user.
// The main action, here and in the first task card, is finishing the Privacy Agent setup.
@Component({
  selector: 'app-chat-home',
  imports: [
    RouterLink,
    UiAssistantThread,
    UiAssistantComposer,
    UiAssistantInput,
    UiAssistantActions,
    UiAssistantSubmit,
    UiAssistantSuggestion,
    UiBadge,
    UiButton,
    UiIcon,
    UiIconButton,
    UiProgress,
    UiTabs,
    UiTabList,
    UiTabButton,
    UiTabPanel,
    UiTextarea,
  ],
  templateUrl: './chat-home.html',
  styleUrl: './chat-home.scss',
})
export class ChatHome {
  private readonly router = inject(Router);

  protected readonly agentName = AGENT_NAME;
  protected readonly greeting = `${greetingFor(new Date())}, ${SIGNED_IN_USER.firstName}`;
  protected readonly shortcuts = SHORTCUTS;
  protected readonly openItems = OPEN_ITEMS;
  protected readonly openState = OPEN_STATE;
  protected readonly handled = HANDLED_EVENTS;

  protected readonly tab = signal('priority');

  protected readonly showAllTasks = signal(false);
  protected readonly tasks = computed(() =>
    this.showAllTasks() ? PRIORITY_TASKS : PRIORITY_TASKS.slice(0, VISIBLE_TASKS),
  );
  protected readonly taskTotal = PRIORITY_TASKS.length;

  /** The composer's placeholder cycles through example prompts. */
  private readonly promptIndex = signal(0);
  protected readonly placeholder = computed(() => PLACEHOLDER_PROMPTS[this.promptIndex()]);

  constructor() {
    const timer = setInterval(
      () => this.promptIndex.update((i) => (i + 1) % PLACEHOLDER_PROMPTS.length),
      4000,
    );
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  /** The shortcut whose prompt is in the composer, if sending it should open its own page. */
  private readonly armed = signal<Shortcut | null>(null);

  private readonly promptInput = viewChild.required('promptInput', { read: ElementRef<HTMLTextAreaElement> });

  protected openShortcut(s: Shortcut): void {
    if (s.link) this.router.navigateByUrl(s.link);
    this.armed.set(s.launch ? s : null);
    // A shortcut with its own prompt fills the composer with it. (ui-assistant-suggestion shows its
    // suggestion as the chip label, so the chip keeps the short label and the prompt is set here.)
    if (s.prompt) {
      const input = this.promptInput().nativeElement;
      input.value = s.prompt;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.focus();
      input.setSelectionRange(s.prompt.length, s.prompt.length);
    }
  }

  // A prompt from a launching shortcut (Set up the Privacy Agent) opens that page with the prompt
  // as the first message, even if the user edited it. Other conversations aren't built yet: they
  // open a new chat.
  protected onSend(text: string): void {
    const launch = this.armed()?.launch;
    if (launch && text.trim()) {
      this.router.navigateByUrl(launch, { state: { chatMenu: true, prompt: text.trim() } });
    } else {
      this.router.navigateByUrl('/chats/new');
    }
  }
}

function greetingFor(now: Date): string {
  const h = now.getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

