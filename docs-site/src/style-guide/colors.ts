import type { PaletteGroup } from 'astro-lookbooklet';

// White is `--lb-bg` in the light theme, which is where the table of these is drawn.
export const BRAND: PaletteGroup[] = [
  {
    title: 'Brand',
    colors: [
      {
        name: 'Yellow',
        token: '--lb-yellow',
        on: '--lb-ink',
        use: 'The logo’s book on violet, and the logo on dark. Half of the footer.',
      },
      {
        name: 'Violet',
        token: '--lb-violet',
        on: '--lb-bg',
        use: 'The header and the first screen. The logo on light. Half of the footer.',
      },
      {
        name: 'Ink',
        token: '--lb-ink',
        on: '--lb-bg',
        use: 'Text on every light color, and the button.',
      },
    ],
  },
  {
    title: 'Beside them',
    colors: [
      { name: 'Lilac', token: '--lb-lilac', on: '--lb-ink', use: 'Bands.' },
      { name: 'Pale', token: '--lb-pale', on: '--lb-ink', use: 'Bands.' },
      {
        name: 'Cream',
        token: '--lb-cream',
        on: '--lb-ink',
        use: 'Text on dark, and in code.',
      },
    ],
  },
];

export const BY_THEME: PaletteGroup[] = [
  {
    title: 'Text',
    colors: [
      { name: 'Text', token: '--lb-fg', as: 'text', level: 'AA' },
      {
        name: 'Quiet',
        token: '--lb-mute',
        as: 'text',
        level: 'AA',
        use: 'What you can skip, such as the sidebar’s other pages.',
      },
    ],
  },
  {
    title: 'To click',
    colors: [
      {
        name: 'Accent',
        token: '--lb-accent',
        on: '--lb-on-accent',
        level: 'AA',
        use: 'Links, the chosen half of a switch, and the keyboard’s ring.',
      },
      {
        name: 'Mark',
        token: '--lb-mark',
        on: '--lb-on-mark',
        use: 'Behind notes, and the page you’re on in the sidebar.',
      },
    ],
  },
  {
    title: 'Surfaces',
    colors: [
      { name: 'Page', token: '--lb-bg', on: '--lb-fg' },
      { name: 'Panel', token: '--lb-panel', on: '--lb-fg', use: 'The sidebar, and quiet bands.' },
      { name: 'Raised', token: '--lb-raised', on: '--lb-fg', use: 'The search dialog.' },
      { name: 'Code', token: '--lb-code', on: '--lb-cream', use: 'Dark in both themes.' },
      { name: 'Line', token: '--lb-line', as: 'text', level: 'Decorative' },
      {
        name: 'Shade',
        token: '--lb-shade',
        as: 'text',
        level: 'Decorative',
        use: 'At the edge of a table that goes on.',
      },
    ],
  },
];
