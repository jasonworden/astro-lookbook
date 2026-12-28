// What a site says about each color in a Palette, and the contrast checks that follow from it.

/** How a color is used where it's drawn, which sets the contrast it needs there. */
export type PaletteLevel = 'AA' | 'AA large' | 'Graphics' | 'Decorative';

export interface PaletteColor {
  name: string;
  /** The color's custom property, such as `--accent`. */
  token: string;
  /** For a color that's only ever text, an icon or a line. It has no block of its own. */
  as?: 'text' | undefined;
  /** The token of the text that sits on this color. It's drawn on the block and measured there. */
  on?: string | undefined;
  /** Set when the color is itself drawn on the page: "AA" (any text), "AA large", "Graphics" (an
   * icon) or "Decorative", which has no minimum. */
  level?: PaletteLevel | undefined;
  /** The ratio it needs, when that isn't the level's own. */
  min?: number | undefined;
  /** The token of what it's drawn on, when that isn't the page, such as a card. */
  ground?: string | undefined;
  /** A sentence on where it's used. */
  use?: string | undefined;
}

export interface PaletteGroup {
  title?: string | undefined;
  colors: PaletteColor[];
}

/** One measurement, with what a screen reader says before its number. */
export interface PaletteCheck {
  fg: string;
  bg: string;
  level: PaletteLevel;
  min: number;
  what: string;
}

const MIN: Record<PaletteLevel, number> = { AA: 4.5, 'AA large': 3, Graphics: 3, Decorative: 1 };

const WHAT: Record<PaletteLevel, string> = {
  AA: 'As text',
  'AA large': 'As big text',
  Graphics: 'As an icon',
  Decorative: 'As decoration',
};

/** The check of the text on a color, and the check of the color itself where it's drawn. */
export function checksOf(color: PaletteColor): { onIt?: PaletteCheck; own?: PaletteCheck } {
  const checks: { onIt?: PaletteCheck; own?: PaletteCheck } = {};
  if (color.on && color.as !== 'text') {
    checks.onIt = { fg: color.on, bg: color.token, level: 'AA', min: MIN.AA, what: 'As a fill' };
  }
  if (color.level) {
    checks.own = {
      fg: color.token,
      bg: color.ground ?? 'panel',
      level: color.level,
      min: color.min ?? MIN[color.level],
      what: WHAT[color.level],
    };
  }
  return checks;
}

/** What's written under a color's samples: for each sample its check, or nothing. Empty when
 * neither sample is measured. */
export function captionsOf(color: PaletteColor): (PaletteCheck | undefined)[] {
  const { onIt, own } = checksOf(color);
  if (!onIt && !own) return [];
  return own || color.as === 'text' ? [onIt, own] : [onIt];
}

/** The custom property that a bare block of a color is drawn with. */
export function blockStyle(token: string): string {
  return `--sg-swatch:var(${token})`;
}

/** The custom properties that a color's samples are drawn with. Each ends with a semicolon, as Vue
 * writes the style of a component's own element, so that both packages draw the same HTML. */
export function swatchStyle(color: PaletteColor): string {
  return [
    blockStyle(color.token),
    color.on && `--sg-swatch-on:var(${color.on})`,
    color.ground && `--sg-swatch-ground:var(${color.ground})`,
  ]
    .filter(Boolean)
    .map((declaration) => `${declaration};`)
    .join('');
}

/** The groups, with the palette's own ground on each color that names none. */
export function groupsOn(groups: PaletteGroup[], ground: string | undefined): PaletteGroup[] {
  if (!ground) return groups;
  return groups.map((group) => ({
    ...group,
    colors: group.colors.map((color) => ({ ground, ...color })),
  }));
}
