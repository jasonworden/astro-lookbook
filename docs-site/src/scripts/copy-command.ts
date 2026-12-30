// The button of src/components/CopyCommand.astro.
import { messageIn } from './button-message';

const isApple = /Mac|iPhone|iPad/.test(navigator.userAgent);

class CopyCommand extends HTMLElement {
  #say = messageIn(this);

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
}
customElements.define('copy-command', CopyCommand);
