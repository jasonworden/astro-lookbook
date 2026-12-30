// Draws the site's icons and its share card from logo/, into public/. Run `pnpm icons` after a change
// to the logo, the card's words or the brand's colors, and commit what it writes. It draws in the
// browser that the tests use, because the card's font is a web font.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const root = new URL('../../', import.meta.url);
const pub = new URL('../public/', import.meta.url);
const logo = (file) => readFileSync(new URL(`logo/${file}.svg`, root), 'utf8');
const dataUrl = (url) =>
  `url(data:font/woff2;base64,${readFileSync(new URL(url)).toString('base64')})`;
const GABARITO = dataUrl(
  import.meta.resolve('@fontsource-variable/gabarito/files/gabarito-latin-wght-normal.woff2'),
);
const MONO = dataUrl(
  import.meta
    .resolve('@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2'),
);

const HEADLINE = 'A style guide<br>for your Astro or<br>VitePress site.';
const CREAM = '#f5f1e8';

const browser = await chromium.launch();

/** A PNG of a page's `<body>`, which is `width` by `height` pixels. */
async function draw(width, height, css, body) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(
    `<!doctype html><style>*{margin:0;box-sizing:border-box}svg{display:block}${css}</style>${body}`,
  );
  await page.evaluate(() => document.fonts.ready);
  const png = await page.screenshot({ omitBackground: true });
  await page.close();
  return png;
}

/**
 * The icon, whose ground has round corners with nothing around them. A PNG can't follow the theme as
 * favicon.svg does, so it has the light one.
 */
const icon = (size, file = 'icon') =>
  draw(size, size, `svg{width:${size}px;height:${size}px}`, logo(file));

/**
 * The logo on a square, taking `share` of its side: for home screens, which cut an icon to a shape of
 * their own and make a clear ground black.
 */
const tile = (size, share) =>
  draw(
    size,
    size,
    `body{display:grid;place-items:center;height:${size}px;background:${CREAM}}svg{width:${size * share}px}`,
    logo('mark'),
  );

/** Packs PNG images into one .ico file, as they are, which every current browser reads. */
function ico(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(1, 2); // An icon.
  header.writeUInt16LE(images.length, 4);
  let offset = 6 + 16 * images.length;
  const entries = images.map(({ size, png }) => {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size, 0);
    entry.writeUInt8(size, 1);
    entry.writeUInt16LE(1, 4); // Color planes.
    entry.writeUInt16LE(32, 6); // Bits per pixel.
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += png.length;
    return entry;
  });
  return Buffer.concat([header, ...entries, ...images.map(({ png }) => png)]);
}

const card = await draw(
  1200,
  630,
  `
  @font-face{font-family:Gabarito;font-weight:400 900;src:${GABARITO}}
  @font-face{font-family:Mono;font-weight:100 800;src:${MONO}}
  body{position:relative;overflow:hidden;width:1200px;height:630px;background:linear-gradient(90deg,#ffd02e 50%,#7a3ee0 50%)}
  .mark{position:absolute;left:58px;top:46px;width:76px;color:#1c1a17}
  h1{position:absolute;left:64px;top:154px;width:530px;font:800 66px/1.04 Gabarito;letter-spacing:-.015em;color:#1c1a17}
  code{position:absolute;left:656px;top:166px;width:480px;padding:26px 30px;border-radius:18px;background:#1c1a17;color:${CREAM};font:500 30px/1.3 Mono}
  i{position:absolute;top:470px;width:270px;height:270px;border-radius:50%;background:#fff}
  i::after{content:"";position:absolute;inset:26%;border-radius:50%;background:#1c1a17;transform:translate(16px,-30px)}
  `,
  `<div class="mark">${logo('mark-mono')}</div><h1>${HEADLINE}</h1><code>npx lookbooklet init</code>
  <i style="left:250px"></i><i style="left:680px"></i>`,
);

const small = await Promise.all([
  // Round eyes blur at this size, so it has a drawing of its own.
  icon(16, 'icon-16').then((png) => ({ size: 16, png })),
  ...[32, 48].map(async (size) => ({ size, png: await icon(size) })),
]);
const files = {
  'favicon.ico': ico(small),
  'apple-touch-icon.png': await tile(180, 0.72),
  'icon-192.png': await icon(192),
  'icon-512.png': await icon(512),
  'icon-512-maskable.png': await tile(512, 0.58),
  'og-card.png': card,
};
await browser.close();

copyFileSync(new URL('logo/icon.svg', root), new URL('favicon.svg', pub));
for (const [file, data] of Object.entries(files)) writeFileSync(new URL(file, pub), data);
console.log(`Wrote favicon.svg, ${Object.keys(files).join(', ')} to public/`);
