import { describe, expect, it } from 'vitest';
import { DEFAULT_THEMES, themeRules } from './themes';

describe('themeRules', () => {
  it('sets the color scheme of each theme by its attributes', () => {
    expect(themeRules(DEFAULT_THEMES)).toBe(
      'html[data-theme="light"] .sg-app:not(#sg-raise){color-scheme:light}' +
        'html[data-theme="dark"] .sg-app:not(#sg-raise){color-scheme:dark}',
    );
  });

  it('matches classes one by one, and skips empty ones', () => {
    expect(themeRules({ light: { class: '' }, dark: { class: 'dark mode:x' } })).toBe(
      'html .sg-app:not(#sg-raise){color-scheme:light}' +
        'html[class~="dark"][class~="mode:x"] .sg-app:not(#sg-raise){color-scheme:dark}',
    );
  });

  it('keeps a value inside its string and inside the style element', () => {
    const rules = themeRules({ light: {}, dark: { 'data-x': '"</style>\\' } });

    expect(rules).toContain('[data-x="\\"\\3C /style>\\\\"]');
    expect(rules).not.toMatch(/"""|<\/style>/);
  });
});
