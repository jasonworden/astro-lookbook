import { describe, expect, it } from 'vitest';
import {
  blockStyle,
  captionsOf,
  checksOf,
  columnsOf,
  groupsOn,
  introOf,
  swatchStyle,
} from './palette';
import { DEFAULT_THEMES, pageThemes } from './themes';

describe('checksOf', () => {
  it('measures the text on a fill against the fill, as text of any size', () => {
    expect(checksOf({ name: 'Pink', token: '--pink', on: '--on-fill' })).toEqual({
      onIt: { fg: '--on-fill', bg: '--pink', level: 'AA', min: 4.5, what: 'As a fill' },
    });
  });

  it('measures a color that is drawn against the panel, at what its level needs', () => {
    const own = (level: 'AA' | 'AA large' | 'Graphics' | 'Decorative') =>
      checksOf({ name: 'Ink', token: '--ink', as: 'text', level }).own;

    expect(own('AA')).toEqual({ fg: '--ink', bg: 'panel', level: 'AA', min: 4.5, what: 'As text' });
    expect(own('AA large')).toMatchObject({ min: 3, what: 'As big text' });
    expect(own('Graphics')).toMatchObject({ min: 3, what: 'As an icon' });
    expect(own('Decorative')).toMatchObject({ min: 1, what: 'As decoration' });
  });

  it('gives a fill that is also drawn both checks', () => {
    const { onIt, own } = checksOf({ name: 'Teal', token: '--teal', on: '--on', level: 'AA' });

    expect(onIt).toMatchObject({ fg: '--on', bg: '--teal' });
    expect(own).toMatchObject({ fg: '--teal', bg: 'panel' });
  });

  it("takes a color's own minimum and ground", () => {
    const color = { name: 'Rule', token: '--rule', level: 'Graphics', min: 2, ground: '--card' };

    expect(checksOf({ ...color, level: 'Graphics' }).own).toMatchObject({ bg: '--card', min: 2 });
  });

  it('has nothing to measure for a bare fill, or on a text color', () => {
    expect(checksOf({ name: 'Page', token: '--page' })).toEqual({});
    expect(checksOf({ name: 'Ink', token: '--ink', as: 'text', on: '--page' })).toEqual({});
  });
});

describe('swatchStyle', () => {
  it('names the color, and its text and ground when it has them', () => {
    expect(swatchStyle({ name: 'Page', token: '--page' })).toBe('--sg-swatch:var(--page);');
    expect(swatchStyle({ name: 'Pink', token: '--pink', on: '--on', ground: '--card' })).toBe(
      '--sg-swatch:var(--pink);--sg-swatch-on:var(--on);--sg-swatch-ground:var(--card);',
    );
  });
});

const both = pageThemes(DEFAULT_THEMES);
const one = pageThemes(DEFAULT_THEMES, 'light');

describe('columnsOf', () => {
  const headings = (...columns: Parameters<typeof columnsOf>) =>
    columnsOf(...columns).map(({ theme, heading }) => [theme, heading]);

  it('is both themes, with what turns each on', () => {
    expect(columnsOf(both, undefined)).toEqual([
      { theme: 'light', heading: 'light', attributes: DEFAULT_THEMES.light },
      { theme: 'dark', heading: 'dark', attributes: DEFAULT_THEMES.dark },
    ]);
  });

  it('is one column, for colors that are the same in both', () => {
    expect(headings(both, 'dark')).toEqual([['dark', 'light and dark']]);
  });

  it("is the site's own theme if it has one, whatever the table asks for", () => {
    expect(headings(one, undefined)).toEqual([['light', 'value']]);
    expect(headings(one, 'dark')).toEqual([['light', 'value']]);
  });
});

describe('introOf', () => {
  const text = [{ colors: [{ name: 'Ink', token: '--ink', level: 'AA' as const }] }];
  const shapes = [{ colors: [{ name: 'Pink', token: '--pink' }] }];

  it('says what was measured, and whether the colors are the same in both themes', () => {
    expect(introOf(text, both, undefined)).toMatch(
      /^Every color is measured .* in light and in dark\. Hover/,
    );
    expect(introOf(text, both, 'dark')).toMatch(
      /^These colors are the same in light and in dark\. Each is/,
    );
  });

  it('says nothing of measuring when nothing was', () => {
    expect(introOf(shapes, both, undefined)).toBe('');
    expect(introOf(shapes, both, 'dark')).toBe('These colors are the same in light and in dark.');
  });

  it('says nothing of two themes on a site with one', () => {
    const measured = introOf(text, one, undefined);
    expect(measured).toMatch(/^Every color is measured .* that its job needs\. Hover/);
    expect(introOf(text, one, 'dark')).toBe(measured);
    expect(introOf(shapes, one, 'dark')).toBe('');
  });
});

describe('groupsOn', () => {
  it("puts the palette's ground on each color that names none", () => {
    const groups = [
      {
        title: 'Text',
        colors: [
          { name: 'Ink', token: '--ink' },
          { name: 'Banner', token: '--banner-text', ground: '--banner' },
        ],
      },
    ];

    expect(groupsOn(groups, '--card')[0]!.colors.map(({ ground }) => ground)).toEqual([
      '--card',
      '--banner',
    ]);
    expect(groupsOn(groups, undefined)).toBe(groups);
  });
});

describe('captionsOf', () => {
  it('has a caption under each sample that is measured, in the order of the samples', () => {
    const both = captionsOf({ name: 'Teal', token: '--teal', on: '--on', level: 'AA' });

    expect(both.map((check) => check?.what)).toEqual(['As a fill', 'As text']);
    expect(captionsOf({ name: 'Pink', token: '--pink', on: '--on' })).toHaveLength(1);
  });

  it('leaves a gap under a sample with nothing to measure', () => {
    const text = captionsOf({ name: 'Ink', token: '--ink', as: 'text', level: 'AA' });
    const fill = captionsOf({ name: 'Line', token: '--line', level: 'Decorative' });

    expect(text.map((check) => check?.what)).toEqual([undefined, 'As text']);
    expect(fill.map((check) => check?.what)).toEqual([undefined, 'As decoration']);
  });

  it('has none when nothing is measured', () => {
    expect(captionsOf({ name: 'Page', token: '--page' })).toEqual([]);
    expect(captionsOf({ name: 'Ink', token: '--ink', as: 'text' })).toEqual([]);
  });
});

describe('blockStyle', () => {
  it('draws a bare block of a color', () => {
    expect(blockStyle('--pink')).toBe('--sg-swatch:var(--pink)');
  });
});
