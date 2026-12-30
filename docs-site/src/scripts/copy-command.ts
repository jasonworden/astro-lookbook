// The button of src/components/CopyCommand.astro.

const isApple = /Mac|iPhone|iPad/.test(navigator.userAgent);

class CopyCommand extends HTMLElement {
  #timer = 0;

  connectedCallback() {
    this.querySelector('button')?.addEventListener('click', () => void this.#copy());
  }

  async #copy() {
    const code = this.querySelector('code');
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code.textContent);
      this.#say('Copied', true);
    } catch {
      // The browser doesn't allow it, so the reader's own shortcut is one step away.
      getSelection()?.selectAllChildren(code);
      this.#say(isApple ? 'Press ⌘C' : 'Press Ctrl C');
    }
  }

  /** Shows a message in the button for a moment, and tells screen readers. */
  #say(message: string, isCopied = false) {
    const label = this.querySelector('[data-label]');
    const status = this.querySelector('[role="status"]');
    if (!label || !status) return;
    label.textContent = message;
    status.textContent = message;
    this.toggleAttribute('data-copied', isCopied);
    clearTimeout(this.#timer);
    this.#timer = window.setTimeout(
      () => {
        label.textContent = 'Copy';
        status.textContent = '';
        this.removeAttribute('data-copied');
      },
      isCopied ? 2000 : 6000,
    );
  }
}
customElements.define('copy-command', CopyCommand);
