// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { contrastRatio, parseRgb } from '../../core/contrast';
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

const contrast = (...pair: [text: string, ground: string]) => {
  const [one, other] = pair.map(parseRgb);
  if (!one || !other) throw new Error(`${pair.join(' on ')}: not two colors`);
  return contrastRatio(one, other);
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
    ['fg', 'raised'],
    ['mute', 'raised'],
    ['accent', 'raised'],
    ['on-mark', 'raised-mark'],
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

it('has a search dialog that stands out from the dimmed page', () => {
  const search = readFileSync(join(import.meta.dirname, '../src/styles/search.css'), 'utf8');
  const [, r, g, b, share] =
    /\[data-theme='dark'\] site-search dialog::backdrop \{\s*background-color: rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)/.exec(
      search,
    ) ?? [];
  const dim = `#${[r, g, b].map((part) => Number(part).toString(16).padStart(2, '0')).join('')}`;
  for (const ground of ['bg', 'panel', 'code']) {
    const page = mix(dim, dark[ground] ?? '', Number(share));
    expect(contrast(dark['raised-edge'] ?? '', page), ground).toBeGreaterThanOrEqual(3);
  }
  expect(contrast(dark['raised-mark'] ?? '', dark['raised'] ?? '')).toBeGreaterThanOrEqual(2);
});

it('has white text that reads well on violet, also in the search box', () => {
  expect(contrast('#ffffff', dark['violet'] ?? '')).toBeGreaterThanOrEqual(4.5);
  expect(tint).toBeGreaterThan(0);
  const box = mix('#ffffff', dark['violet'] ?? '', tint);
  expect(contrast('#ffffff', box)).toBeGreaterThanOrEqual(4.5);
});

it('has a yellow that stands out on violet, for the book in the header', () => {
  expect(contrast(dark['yellow'] ?? '', dark['violet'] ?? '')).toBeGreaterThanOrEqual(3);
});
