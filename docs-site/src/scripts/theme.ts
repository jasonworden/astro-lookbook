// Keeps an open page in the reader's theme. ThemeProvider.astro sets it on load, and theme-select.ts
// has the switch.
import { THEME_KEY } from './theme-key';

export type Theme = 'dark' | 'light';

const root = document.documentElement;
const light = matchMedia('(prefers-color-scheme: light)');

export const currentTheme = (): Theme => (root.dataset['theme'] === 'light' ? 'light' : 'dark');

// Where the browser blocks storage, the choice lasts until the next page.
let isUnsaved = false;
function savedTheme(): string | null {
  try {
    return localStorage.getItem(THEME_KEY);
  } catch {
    return null;
  }
}

export function chooseTheme(theme: Theme): void {
  root.dataset['theme'] = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    isUnsaved = true;
  }
}

/** Only the switch saves a theme, so everyone else follows their system. */
function applyTheme(): void {
  if (isUnsaved) return;
  const theme = savedTheme() ?? (light.matches ? 'light' : 'dark');
  root.dataset['theme'] = theme === 'light' ? 'light' : 'dark';
}
light.addEventListener('change', applyTheme);
// Another tab. The key is null when all of the storage was cleared.
window.addEventListener('storage', ({ key }) => {
  if (key === THEME_KEY || key === null) applyTheme();
});
// A page that was kept for "Back" heard none of it.
window.addEventListener('pageshow', (event) => {
  if (event.persisted) applyTheme();
});
