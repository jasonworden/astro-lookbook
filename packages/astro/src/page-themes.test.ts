import { describe, expect, it } from 'vitest';
import { DEFAULT_THEMES } from './core/themes';
import { provideThemes, themesOf } from './page-themes';

describe('themesOf', () => {
  it('gives the themes provided for the page', () => {
    const locals = {};
    provideThemes(locals, DEFAULT_THEMES);

    expect(themesOf(locals)).toBe(DEFAULT_THEMES);
  });

  it('says a Story needs a StyleGuide around it', () => {
    expect(() => themesOf({})).toThrow(/Story.*StyleGuide/);
  });
});
