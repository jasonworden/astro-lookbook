import { describe, expect, it } from 'vitest';
import { checksOf, groupsOn, swatchStyle } from './palette';

describe('checksOf', () => {
  it('measures the text on a fill against the fill, as text of any size', () => {
    expect(checksOf({ name: 'Pink', token: '--pink', on: '--on-fill' })).toEqual({
      onIt: { fg: '--on-fill', bg: '--pink', level: 'AA', min: 4.5, what: 'Text on it' },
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
    expect(swatchStyle({ name: 'Page', token: '--page' })).toBe('--sg-swatch:var(--page)');
    expect(swatchStyle({ name: 'Pink', token: '--pink', on: '--on', ground: '--card' })).toBe(
      '--sg-swatch:var(--pink);--sg-swatch-on:var(--on);--sg-swatch-ground:var(--card)',
    );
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
