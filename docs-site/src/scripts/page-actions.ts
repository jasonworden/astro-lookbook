// "Copy page", for src/components/PageActions.astro.

const LABEL = 'Copy page';

/**
 * Copies text that is still loading. Safari allows it only in the click itself, so it's given the
 * promise. A browser without `ClipboardItem` allows it once the text is there.
 */
async function write(text: Promise<string>) {
  if (!('ClipboardItem' in window)) return navigator.clipboard.writeText(await text);
  const blob = text.then((value) => new Blob([value], { type: 'text/plain' }));
  // eslint-disable-next-line baseline-js/use-baseline -- Checked above.
  await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })]);
}

class PageActions extends HTMLElement {
  #timer = 0;

  connectedCallback() {
    this.querySelector('button')?.addEventListener('click', () => void this.#copy());
  }

  async #copy() {
    try {
      await write(this.#text());
      this.#say('Copied', true);
    } catch {
      this.#say('Copy failed');
    }
  }

  async #text() {
    const response = await fetch(this.dataset['href'] ?? '');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.text();
  }

  /** Shows a message in the button for two seconds, and tells screen readers. */
  #say(message: string, isCopied = false) {
    const label = this.querySelector('[data-label]');
    const status = this.querySelector('[role="status"]');
    if (!label || !status) return;
    label.textContent = message;
    status.textContent = message;
    this.toggleAttribute('data-copied', isCopied);
    clearTimeout(this.#timer);
    this.#timer = window.setTimeout(() => {
      label.textContent = LABEL;
      status.textContent = '';
      this.removeAttribute('data-copied');
    }, 2000);
  }
}
customElements.define('page-actions', PageActions);
