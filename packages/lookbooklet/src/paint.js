// Color for the terminal, with no dependency. A style is a function that wraps text in escape codes,
// or returns it as it is when color is off, so the words are the same either way.

/** A tint of the logo's purple (#7a3ee0) that can be read on a dark terminal, in 24-bit color. */
const LOGO = '38;2;154;107;240';

const CODES = {
  bold: ['1', '22'],
  dim: ['2', '22'],
  underline: ['4', '24'],
  red: ['31', '39'],
  green: ['32', '39'],
  yellow: ['33', '39'],
  magenta: ['35', '39'],
  cyan: ['36', '39'],
  logo: [LOGO, '39'],
};

/**
 * @typedef {'off' | 'basic' | 'full'} Color `full` is 24-bit color.
 * @typedef {(text: string) => string} Style
 * @typedef {Record<'bold' | 'dim' | 'underline' | 'red' | 'green' | 'yellow' | 'cyan' | 'brand', Style>} Paint
 */

/**
 * Whether to color what's written to a stream. NO_COLOR and FORCE_COLOR are the usual switches:
 * https://no-color.org and https://force-color.org.
 *
 * @param {{ isTTY?: boolean }} stream
 * @param {Record<string, string | undefined>} env
 * @returns {Color}
 */
export function colorFor(stream, env) {
  const forced = env['FORCE_COLOR'] !== undefined && env['FORCE_COLOR'] !== '0';
  if (!forced) {
    if (env['NO_COLOR'] || env['FORCE_COLOR'] === '0') return 'off';
    if (!stream.isTTY || env['TERM'] === 'dumb') return 'off';
  }
  return /^(truecolor|24bit)$/.test(env['COLORTERM'] ?? '') ? 'full' : 'basic';
}

/**
 * @param {Color} color
 * @returns {Paint}
 */
export function paint(color) {
  /** @type {(name: keyof typeof CODES) => Style} */
  const style = (name) => (text) =>
    color === 'off' ? text : `\u001B[${CODES[name][0]}m${text}\u001B[${CODES[name][1]}m`;
  return {
    bold: style('bold'),
    dim: style('dim'),
    underline: style('underline'),
    red: style('red'),
    green: style('green'),
    yellow: style('yellow'),
    cyan: style('cyan'),
    brand: style(color === 'full' ? 'logo' : 'magenta'),
  };
}
