import { describe, expect, it } from 'vitest';
import { DEFAULT_THEMES, pageThemes, themeRules, type Themes } from './themes';

const rulesOf = (themes: Themes) => themeRules(pageThemes(themes));

describe('pageThemes', () => {
  it('is both of them, light first', () => {
    const { light, dark } = DEFAULT_THEMES;
    expect(pageThemes({ dark, light })).toEqual([
      { theme: 'light', attributes: light },
      { theme: 'dark', attributes: dark },
    ]);
  });

  it('is the only one that the site has, which nothing turns on', () => {
    expect(pageThemes(DEFAULT_THEMES, 'dark')).toEqual([{ theme: 'dark', attributes: {} }]);
  });
});

describe('themeRules', () => {
  it('sets the color scheme of each theme by its attributes', () => {
    expect(rulesOf(DEFAULT_THEMES)).toBe(
      'html[data-theme="light"] .sg-app:not(#sg-raise){color-scheme:light}' +
        'html[data-theme="dark"] .sg-app:not(#sg-raise){color-scheme:dark}',
    );
  });

  it('matches classes one by one, and skips empty ones', () => {
    expect(rulesOf({ light: { class: '' }, dark: { class: 'dark mode:x' } })).toBe(
      'html .sg-app:not(#sg-raise){color-scheme:light}' +
        'html[class~="dark"][class~="mode:x"] .sg-app:not(#sg-raise){color-scheme:dark}',
    );
  });

  it('gives a site with one theme that color scheme, whatever is on the page', () => {
    expect(themeRules(pageThemes(DEFAULT_THEMES, 'dark'))).toBe(
      'html .sg-app:not(#sg-raise){color-scheme:dark}',
    );
  });

  it('keeps a value inside its string and inside the style element', () => {
    const rules = rulesOf({ light: {}, dark: { 'data-x': '"</style>\\' } });

    expect(rules).toContain('[data-x="\\"\\3C /style>\\\\"]');
    expect(rules).not.toMatch(/"""|<\/style>/);
  });
});
