/**
 * One run of the app, from its start to its stop. A site may change pages without a reload, or change
 * the stories on an open one, so everything a run does has to end with it.
 */
export class Run {
  readonly #controller = new AbortController();
  readonly #undos: (() => void)[] = [];

  /** Every listener takes it, so that they all go at once. After a wait, it tells whether to go on. */
  readonly signal = this.#controller.signal;

  /** Calls `undo` when the run stops. What was done last is undone first. */
  onStop(undo: () => void): void {
    this.#undos.push(undo);
  }

  /** Puts these attributes back as they are now when the run stops. */
  keepAttributes(element: Element, ...names: string[]): void {
    const values = names.map((name) => [name, element.getAttribute(name)] as const);
    this.onStop(() => {
      for (const [name, value] of values) {
        if (value === null) element.removeAttribute(name);
        else element.setAttribute(name, value);
      }
    });
  }

  /**
   * Puts an element's content back when the run stops. The same nodes, not a copy, because a framework
   * that drew them may still hold on to them.
   */
  keepContent(element: Element): void {
    const nodes = [...element.childNodes];
    this.onStop(() => element.replaceChildren(...nodes));
  }

  /** Ends the run. Once it has, this does nothing. */
  stop(): void {
    // First, so that no listener hears what the undoing does, such as moving focus.
    this.#controller.abort();
    for (const undo of this.#undos.splice(0).reverse()) undo();
  }
}
