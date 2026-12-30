export type Theme = 'light' | 'dark';

/** The attributes that each theme puts on `<html>`, and on a panel that shows that theme. */
export type Themes = Record<Theme, Record<string, string>>;

export const DEFAULT_THEMES: Themes = {
  light: { 'data-theme': 'light' },
  dark: { 'data-theme': 'dark' },
};

/** A theme that a page shows, and the attributes that turn it on for a panel. */
export interface PageTheme {
  theme: Theme;
  attributes: Record<string, string>;
}

/** The themes that a page shows, in the order of its panels: both, or `only` the one that its site has. */
export function pageThemes(themes: Themes, only?: Theme): PageTheme[] {
  // The whole page is in that one, so a panel needs nothing to turn it on.
  if (only) return [{ theme: only, attributes: {} }];
  return [
    { theme: 'light', attributes: themes.light },
    { theme: 'dark', attributes: themes.dark },
  ];
}

// For a quoted CSS string inside a <style> element: `<` could otherwise close the element.
const escapeString = (value: string) => value.replace(/["\\]/g, '\\$&').replace(/</g, '\\3C ');

function selector(attributes: Record<string, string>): string {
  return Object.entries(attributes)
    .map(([name, value]) => {
      // Classes are matched one at a time, so that the element may hold others too.
      if (name === 'class') {
        return value
          .split(/\s+/)
          .filter(Boolean)
          .map((className) => `[class~="${escapeString(className)}"]`)
          .join('');
      }
      return `[${name}="${escapeString(value)}"]`;
    })
    .join('');
}

/** CSS that gives the style guide the color scheme of whichever theme `<html>` has. */
export function themeRules(themes: PageTheme[]): string {
  return themes
    .map(
      ({ theme, attributes }) =>
        // The id matches nothing. It lifts the rule above a site's element and state rules.
        `html${selector(attributes)} .sg-app:not(#sg-raise){color-scheme:${theme}}`,
    )
    .join('');
}
