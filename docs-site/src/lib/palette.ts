// The site's own colors, read from theme.css, for the drawings on the home page. So they show what
// the site has, and the contrast beside a color is worked out from it.
import { contrastRatio, parseRgb } from '../../../core/contrast';
import css from '../styles/theme.css?raw';

export type ThemeName = 'light' | 'dark';

/** The colors that a rule of theme.css sets, by name. */
function colorsIn(selector: string): Record<string, string> {
  const [, rule = ''] = css.split(`\n${selector} {`);
  const [body = ''] = rule.split('\n}');
  return Object.fromEntries(
    [...body.matchAll(/--lb-([\w-]+): (#[\da-f]{6});/g)].map(([, name = '', color = '']) => [
      name,
      color,
    ]),
  );
}

const dark = colorsIn(':root');
const PALETTE: Record<ThemeName, Record<string, string>> = {
  dark,
  light: { ...dark, ...colorsIn(":root[data-theme='light']") },
};

export function colorOf(theme: ThemeName, name: string): string {
  const color = PALETTE[theme][name];
  if (!color) throw new Error(`theme.css sets no --lb-${name} as a hex color`);
  return color;
}

/** For the `style` of an element that shows one theme, whichever the page is in. */
export const themeStyle = (theme: ThemeName): string =>
  ['bg', 'fg', 'mute', 'line', 'accent', 'on-accent']
    .map((name) => `--lb-${name}: ${colorOf(theme, name)}`)
    .join('; ');

/** With one decimal, as the kit's own badges have it. */
export function contrastOf(text: string, ground: string): string {
  const [one, other] = [parseRgb(text), parseRgb(ground)];
  if (!one || !other) throw new Error(`${text} on ${ground}: not two colors`);
  return contrastRatio(one, other).toFixed(1);
}
