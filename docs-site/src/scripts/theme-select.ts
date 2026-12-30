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
    });
  }

  disconnectedCallback() {
    this.#observer?.disconnect();
  }
}
customElements.define('theme-toggle', ThemeToggle);
