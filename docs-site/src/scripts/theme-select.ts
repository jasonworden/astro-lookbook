// The theme switch (src/components/ThemeSelect.astro). It's on a docs page twice, in the header and in
// the phone's menu.
import { THEME_KEY } from './theme-key';

type Theme = 'dark' | 'light';

const root = document.documentElement;

const currentTheme = (): Theme => (root.dataset['theme'] === 'light' ? 'light' : 'dark');

// Where the browser blocks storage, the choice lasts until the next page.
function savedTheme(): string | null {
  try {
    return localStorage.getItem(THEME_KEY);
  } catch {
    return null;
  }
}
function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Not saved.
  }
}

let isPressed = false;
// Only the button saves a theme, so everyone else follows their system.
matchMedia('(prefers-color-scheme: light)').addEventListener('change', (event) => {
  if (!isPressed && !savedTheme()) root.dataset['theme'] = event.matches ? 'light' : 'dark';
});

class ThemeToggle extends HTMLElement {
  #observer: MutationObserver | undefined;

  connectedCallback() {
    const button = this.querySelector('button');
    if (!button) return;
    // However the theme changed: here, with the other switch, or with the system.
    const sync = () => button.setAttribute('aria-checked', String(currentTheme() === 'dark'));
    sync();
    this.#observer = new MutationObserver(sync);
    this.#observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    button.addEventListener('click', () => {
      const theme = currentTheme() === 'dark' ? 'light' : 'dark';
      isPressed = true;
      root.dataset['theme'] = theme;
      saveTheme(theme);
    });
  }

  disconnectedCallback() {
    this.#observer?.disconnect();
  }
}
customElements.define('theme-toggle', ThemeToggle);
