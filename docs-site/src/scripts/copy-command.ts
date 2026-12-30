// The button of src/components/CopyCommand.astro.
import { isApple } from './apple';
import { messageIn } from './button-message';

/** What's left to do once the text is selected. A phone has no keys for it, but a menu of its own. */
const nextStep = () => {
  if (matchMedia('(pointer: coarse)').matches) return 'Selected';
  return isApple ? 'Press ⌘C' : 'Press Ctrl C';
};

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
      // The browser doesn't allow it, so the reader's own way to copy is one step away.
      getSelection()?.selectAllChildren(code);
      this.#say(nextStep());
    }
  }
}
customElements.define('copy-command', CopyCommand);
