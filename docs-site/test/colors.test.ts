// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CODE } from '../src/lib/code-theme';

const css = readFileSync(join(import.meta.dirname, '../src/styles/theme.css'), 'utf8');

/** The colors that a rule of theme.css sets, by name. */
const colors = (selector: string) => {
  const [, rule = ''] = css.split(`\n${selector} {`);
  const [body = ''] = rule.split('\n}');
  return Object.fromEntries(
    [...body.matchAll(/--lb-([\w-]+): (#[\da-f]{6});/g)].map(([, name, color]) => [name, color]),
  ) as Record<string, string>;
};
const dark = colors(':root');
const light = { ...dark, ...colors(":root[data-theme='light']") };

const luminance = (color: string) => {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((at) => {
    const part = parseInt(color.slice(at, at + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};
const contrast = (one: string, other: string) => {
  const [dim = 0, bright = 0] = [luminance(one), luminance(other)].sort((a, b) => a - b);
  return (bright + 0.05) / (dim + 0.05);
};

/** `top` over `ground`, where `top` lets through all but `share` of it. */
const mix = (top: string, ground: string, share: number) =>
  [1, 3, 5].reduce((color, at) => {
    const [over = 0, under = 0] = [top, ground].map((each) => parseInt(each.slice(at, at + 2), 16));
    const part = Math.round(over * share + under * (1 - share));
    return color + part.toString(16).padStart(2, '0');
  }, '#');

/** How much white is in the search box, from its rule in header.css. */
const tint = Number(
  /\.bar\[data-layout='docs'\] button\[data-open-modal\] \{[^}]*background-color: rgb\(255 255 255 \/ ([\d.]+)\)/.exec(
    readFileSync(join(import.meta.dirname, '../src/styles/header.css'), 'utf8'),
  )?.[1] ?? 0,
);

describe.each(Object.entries({ light, dark }))('the %s theme', (_, theme) => {
  it.each([
    ['fg', 'bg'],
    ['fg', 'panel'],
    ['mute', 'bg'],
    ['mute', 'panel'],
    ['accent', 'bg'],
    ['accent', 'panel'],
    ['fg', 'shade'],
    ['accent', 'shade'],
    ['on-accent', 'accent'],
    ['on-mark', 'mark'],
    ['ink', 'yellow'],
    ['ink', 'lilac'],
    ['ink', 'pale'],
    ['ink', 'cream'],
    ['cream', 'code'],
  ])('has text in %s that reads well on %s', (text, ground) => {
    expect(contrast(theme[text] ?? '', theme[ground] ?? '')).toBeGreaterThanOrEqual(4.5);
  });

  it('has code that reads well', () => {
    for (const [name, ink] of Object.entries(CODE)) {
      if (name === 'background') continue;
      expect(contrast(ink, theme['code'] ?? ''), name).toBeGreaterThanOrEqual(4.5);
    }
  });
});

it('has white text that reads well on violet, also in the search box', () => {
  expect(contrast('#ffffff', dark['violet'] ?? '')).toBeGreaterThanOrEqual(4.5);
  expect(tint).toBeGreaterThan(0);
  const box = mix('#ffffff', dark['violet'] ?? '', tint);
  expect(contrast('#ffffff', box)).toBeGreaterThanOrEqual(4.5);
});
