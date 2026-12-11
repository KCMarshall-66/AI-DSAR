import { Directive, effect, ElementRef, inject, input, output } from '@angular/core';

export type StreamState = 'pending' | 'streaming' | 'complete';

/**
 * Reveals text from an async source token by token: `<span [uiStream]="source"></span>`.
 * Emits streamState as it goes and complete at the end. With reduced motion the whole text
 * appears at once when the source finishes.
 */
@Directive({ selector: '[uiStream]' })
export class UiStream {
  readonly source = input.required<AsyncIterable<string>>({ alias: 'uiStream' });
  readonly streamState = output<StreamState>();
  readonly complete = output<void>();

  readonly #el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  #run = 0;

  constructor() {
    effect(() => {
      const source = this.source();
      void this.#consume(source, ++this.#run);
    });
  }

  async #consume(source: AsyncIterable<string>, run: number): Promise<void> {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.#el.textContent = '';
    this.streamState.emit('pending');
    let text = '';
    let started = false;
    for await (const token of source) {
      if (run !== this.#run) return;
      text += token;
      if (!started) {
        started = true;
        this.streamState.emit('streaming');
      }
      if (!reduce) this.#el.textContent = text;
    }
    if (run !== this.#run) return;
    this.#el.textContent = text;
    this.streamState.emit('complete');
    this.complete.emit();
  }
}
