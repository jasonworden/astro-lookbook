import { describe, expect, it } from 'vitest';
import { DEFAULT_THEMES, pageThemes } from './core/themes';
import { provideThemes, themesOf } from './page-themes';

describe('themesOf', () => {
  it('gives the themes provided for the page', () => {
    const locals = {};
    const themes = pageThemes(DEFAULT_THEMES);
    provideThemes(locals, themes);

    expect(themesOf(locals)).toBe(themes);
  });

  it('says a Story needs a StyleGuide around it', () => {
    expect(() => themesOf({})).toThrow(/Story.*StyleGuide/);
  });
});
