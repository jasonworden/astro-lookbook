import type { PageTheme } from './core/themes';

// `Astro.locals` lasts for one page, so a StyleGuide can hand its themes down to each Story.
const THEMES = Symbol.for('lookbooklet.themes');
type Locals = { [THEMES]?: PageTheme[] };

export function provideThemes(locals: object, themes: PageTheme[]): void {
  (locals as Locals)[THEMES] = themes;
}

export function themesOf(locals: object): PageTheme[] {
  const themes = (locals as Locals)[THEMES];
  if (!themes) throw new Error('A Story can only be used inside a StyleGuide.');
  return themes;
}
