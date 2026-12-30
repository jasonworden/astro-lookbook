// The theme switch (src/components/ThemeSelect.astro). It's on a docs page twice, in the header and in
// the phone's menu.
import { chooseTheme, currentTheme } from './theme';

class ThemeToggle extends HTMLElement {
  #observer: MutationObserver | undefined;

  connectedCallback() {
    const button = this.querySelector('button');
    if (!button) return;
    // However the theme changed: here, with the other switch, or with the system.
    const sync = () => button.setAttribute('aria-checked', String(currentTheme() === 'dark'));
    sync();
    this.#observer = new MutationObserver(sync);
    this.#observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    button.addEventListener('click', () => {
      chooseTheme(currentTheme() === 'dark' ? 'light' : 'dark');
      // The icon that shows is now the new theme's own. It stays until the pointer has left and come
      // back, or the click would look undone.
      delete button.dataset['preview'];
    });
    // Not for a touch, which has no hover: the icon would change during the tap.
    button.addEventListener('pointerenter', ({ pointerType }) => {
      if (pointerType !== 'touch') button.dataset['preview'] = '';
    });
    button.addEventListener('pointerleave', () => delete button.dataset['preview']);
  }

  disconnectedCallback() {
    this.#observer?.disconnect();
  }
}
customElements.define('theme-toggle', ThemeToggle);
