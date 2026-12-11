import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
  input,
  booleanAttribute,
  output,
  signal,
} from '@angular/core';

// Building blocks for an AI conversation:
//   ui-assistant-thread       region holding the conversation (provides context to the rest)
//   [uiAssistantViewport]     scrolling message list; sticks to the bottom as messages grow
//   ui-assistant-message      one turn (user or assistant), with an avatar slot
//   ui-assistant-thinking     "working on a reply" indicator
//   ui-assistant-composer     message box; emits (send) with the text
//   textarea[uiAssistantInput], [uiAssistantSubmit], [ui-assistant-actions]
//   button[ui-assistant-suggestion]  prompt chip that fills the composer
//   [uiAssistantScrollToBottom]      jumps the viewport to the latest message

@Component({
  selector: 'ui-assistant-thread',
  template: `<ng-content />`,
  host: { role: 'region', '[attr.aria-label]': 'label()' },
  styles: `:host { display: flex; flex-direction: column; min-height: 0; }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAssistantThread {
  readonly label = input.required<string>();
  viewport?: UiAssistantViewport;
  composer?: UiAssistantComposer;
}

@Directive({
  selector: '[uiAssistantViewport]',
  exportAs: 'uiAssistantViewport',
  host: {
    role: 'log',
    'aria-live': 'polite',
    '[attr.aria-label]': 'label()',
    tabindex: '0',
    '(scroll)': 'onScroll()',
  },
})
export class UiAssistantViewport {
  readonly label = input<string>();
  readonly atBottom = signal(true);
  readonly #el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  readonly #destroy = inject(DestroyRef);

  constructor() {
    const thread = inject(UiAssistantThread, { optional: true });
    if (thread) thread.viewport = this;
    // Follow new content while the reader is at the bottom.
    afterNextRender(() => {
      const observer = new MutationObserver(() => {
        if (this.atBottom()) this.scrollToBottom('auto');
      });
      observer.observe(this.#el, { childList: true, subtree: true, characterData: true });
      this.#destroy.onDestroy(() => observer.disconnect());
    });
  }

  protected onScroll(): void {
    const el = this.#el;
    this.atBottom.set(el.scrollHeight - el.scrollTop - el.clientHeight < 24);
  }

  scrollToBottom(behavior: ScrollBehavior = 'smooth'): void {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.#el.scrollTo({ top: this.#el.scrollHeight, behavior: reduce ? 'auto' : behavior });
  }
}

@Directive({
  selector: '[uiAssistantScrollToBottom]',
  host: { '(click)': 'thread?.viewport?.scrollToBottom()' },
})
export class UiAssistantScrollToBottom {
  protected readonly thread = inject(UiAssistantThread, { optional: true });
}

@Component({
  selector: 'ui-assistant-message',
  template: `
    <div class="avatar"><ng-content select="[slot=avatar]" /></div>
    <div class="body">
      <span class="author">{{ author() }}</span>
      <div class="content">
        @if (text()) {
          <p>{{ text() }}</p>
        }
        <ng-content />
      </div>
    </div>
  `,
  host: { '[attr.data-from]': 'from()' },
  styles: `
    :host { display: flex; gap: var(--ui-spacing-2); align-items: flex-start; }
    .body { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .author { font-size: var(--ui-font-size-xs); font-weight: var(--ui-font-weight-emphasis); color: var(--ui-muted-foreground); }
    .content { font-size: var(--ui-font-size-md); line-height: var(--ui-line-height-relaxed); white-space: pre-wrap; overflow-wrap: anywhere; }
    p { margin: 0; }
    :host([data-from='user']) { flex-direction: row-reverse; }
    :host([data-from='user']) .body { align-items: flex-end; }
    :host([data-from='user']) .content {
      padding: var(--ui-spacing-2) var(--ui-spacing-3);
      border-radius: var(--ui-containers-radius-level-2);
      background: var(--ui-secondary);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAssistantMessage {
  readonly from = input<'user' | 'assistant'>('assistant');
  readonly author = input('');
  readonly text = input<string>();
}

@Component({
  selector: 'ui-assistant-thinking',
  template: `<span class="dot"></span><span class="dot"></span><span class="dot"></span>`,
  host: { role: 'status', '[attr.aria-label]': 'label()' },
  styles: `
    :host { display: inline-flex; gap: 4px; padding: 6px 0; }
    .dot { width: 6px; height: 6px; border-radius: 50%; background: var(--ui-muted-foreground); animation: pulse 1.2s infinite ease-in-out; }
    .dot:nth-child(2) { animation-delay: 0.15s; }
    .dot:nth-child(3) { animation-delay: 0.3s; }
    @keyframes pulse { 0%, 80%, 100% { opacity: 0.25; } 40% { opacity: 1; } }
    @media (prefers-reduced-motion: reduce) { .dot { animation: none; opacity: 0.6; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAssistantThinking {
  readonly label = input('Working on a reply');
}

@Component({
  selector: 'ui-assistant-composer',
  template: `<form (submit)="$event.preventDefault(); submit()"><ng-content /></form>`,
  host: { '[attr.aria-label]': 'label()', role: 'group' },
  styles: `
    :host {
      display: block;
      border: var(--ui-container-border-width) solid var(--ui-border-strong);
      border-radius: var(--ui-containers-radius-level-2);
      background: var(--ui-background);
    }
    :host(:focus-within) { border-color: var(--ui-ring); box-shadow: 0 0 0 3px color-mix(in srgb, var(--ui-ring) 20%, transparent); }
    form { display: flex; flex-direction: column; gap: 4px; padding: var(--ui-spacing-2) var(--ui-spacing-2) var(--ui-spacing-2) var(--ui-spacing-3); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAssistantComposer {
  readonly label = input.required<string>();
  readonly send = output<string>();
  input?: HTMLTextAreaElement;

  constructor() {
    const thread = inject(UiAssistantThread, { optional: true });
    if (thread) thread.composer = this;
  }

  submit(): void {
    const el = this.input;
    if (!el) return;
    const text = el.value;
    if (!text.trim()) return;
    this.send.emit(text);
    el.value = '';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }

  setPrompt(text: string): void {
    if (!this.input) return;
    this.input.value = text;
    this.input.dispatchEvent(new Event('input', { bubbles: true }));
    this.input.focus();
  }
}

/** The composer's text box. Enter sends; Shift+Enter adds a line. */
@Directive({
  selector: 'textarea[uiAssistantInput]',
  host: { class: 'ui-assistant-input', '(keydown.enter)': 'onEnter($event)' },
})
export class UiAssistantInput {
  readonly #composer = inject(UiAssistantComposer);

  constructor() {
    this.#composer.input = inject<ElementRef<HTMLTextAreaElement>>(ElementRef).nativeElement;
  }

  protected onEnter(e: Event): void {
    const k = e as KeyboardEvent;
    if (k.shiftKey || k.isComposing) return;
    e.preventDefault();
    this.#composer.submit();
  }
}

@Directive({
  selector: '[uiAssistantSubmit]',
  host: { type: 'submit' },
})
export class UiAssistantSubmit {}

/** The composer's action row; put end-aligned controls in [slot=end]. */
@Component({
  selector: '[ui-assistant-actions]',
  template: `<ng-content /><span class="spacer"></span><ng-content select="[slot=end]" />`,
  styles: `:host { display: flex; align-items: center; gap: 4px; } .spacer { flex: 1; }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAssistantActions {}

/** A prompt chip. With setPromptOnClick it writes its suggestion into the thread's composer. */
@Component({
  selector: 'button[ui-assistant-suggestion]',
  template: `<ng-content />`,
  host: { type: 'button', '(click)': 'onClick()' },
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 32px;
      padding: 0 12px;
      border: var(--ui-container-border-width) solid var(--ui-border-strong);
      border-radius: var(--ui-control-radius-full);
      background: var(--ui-background);
      color: var(--ui-foreground);
      font: inherit;
      font-size: var(--ui-font-size-sm);
      cursor: pointer;
    }
    :host(:hover) { background: var(--ui-secondary); }
    :host(:focus-visible) { outline: 2px solid var(--ui-ring); outline-offset: 2px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiAssistantSuggestion {
  readonly suggestion = input.required<string>();
  readonly setPromptOnClick = input(true, { transform: booleanAttribute });
  readonly #thread = inject(UiAssistantThread, { optional: true });

  protected onClick(): void {
    if (this.setPromptOnClick()) this.#thread?.composer?.setPrompt(this.suggestion());
  }
}
