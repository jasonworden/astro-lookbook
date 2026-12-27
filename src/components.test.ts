// Draws the kit's real components, as a page does. The pages are in fixtures/.
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';
import Blank from './fixtures/Blank.astro';
import Filled from './fixtures/Filled.astro';
import Layout from './fixtures/Layout.astro';
import Samples from './fixtures/Samples.astro';
import Scripts from './fixtures/Scripts.astro';
import type { Theme } from './themes';

type Page = Parameters<AstroContainer['renderToString']>[0];

async function draw(page: Page, props = {}): Promise<string> {
  const container = await AstroContainer.create({ resolve: async (path) => path });
  return container.renderToString(page, { props });
}

describe('a sample', () => {
  let html = '';
  const drawn: Theme[] = [];

  beforeAll(async () => {
    html = await draw(Samples, { onDraw: (theme: Theme) => drawn.push(theme) });
  });

  /** What a story draws in its light and its dark panel. */
  const samples = (id: string) => {
    const story = html.split('<section ').find((part) => part.includes(`data-sg-id="${id}"`))!;
    return story
      .split('<div class="sg-sample">')
      .slice(1)
      .map((panel) => panel.slice(0, panel.indexOf('</div>')).replace(/\s+/g, ' ').trim());
  };
  const both = (sample: string) => [sample, sample];

  it('keeps the element around its only expression', () => {
    expect(samples('button')).toEqual(both('<button class="button">Hi</button>'));
  });

  it('keeps the text around its only expression', () => {
    expect(samples('paragraph')).toEqual(both('<p>Hello Hi there</p>'));
  });

  it('can be markup with no expression', () => {
    expect(samples('markup')).toEqual(both('<p>Plain <b>markup</b></p>'));
  });

  it('can be a function, which is given each theme and drawn once for it', () => {
    expect(samples('function')).toEqual([
      '<p id="sample-light">light</p>',
      '<p id="sample-dark">dark</p>',
    ]);
    expect(drawn.toSorted()).toEqual(['dark', 'light']);
  });

  it('can be a component', () => {
    expect(samples('component')).toEqual(
      both('<article class="card"> <h3>Card</h3> Inside </article>'),
    );
  });

  // Both are written once a page, the first time the component is drawn.
  it.each([
    'alone',
    'in markup',
    'beside a component',
    'in a component that draws its slot',
    'from a function',
  ])('keeps the script and stylesheet of a component %s', async (sample) => {
    const page = await draw(Scripts, { sample });

    expect(page.match(/<script[^>]*Scripted\.astro/g)).toHaveLength(1);
    expect(page.match(/<link[^>]*scripted\.css/g)).toHaveLength(1);
    expect(page.match(/class="scripted"/g)?.length).toBeGreaterThanOrEqual(2);
  });
});

describe('the logo', () => {
  it("is part of the title's link to the top without an address of its own", async () => {
    const html = await draw(Filled);

    expect(html).toMatch(/<a class="sg-brand-link"[^>]*>\s*<span class="sg-logo">/);
    expect(html).not.toContain('sg-logo-link');
  });

  it("links to its own address, beside the title's link", async () => {
    const html = await draw(Filled, { logoHref: '/' });

    expect(html).toMatch(
      /<a class="sg-logo sg-logo-link" href="\/" aria-label="Home">\s*<b>Logo<\/b>\s*<\/a>\s*<a class="sg-brand-link" href="#introduction"/,
    );
  });
});

describe('the slots around the stories', () => {
  const parts = [
    'class="sg-logo"',
    'class="sg-actions"',
    'class="sg-links"',
    'id="introduction"',
    'class="sg-footer"',
  ];
  const shown = (html: string) => parts.filter((part) => html.includes(part));

  it('are drawn when a layout passes them on filled', async () => {
    const html = await draw(Filled);

    expect(shown(html)).toEqual(parts);
    expect(html.match(/<h1[^>]*>.*?<\/h1>/g)).toEqual(['<h1>Welcome</h1>']);
    expect(html).toContain('href="#introduction"');
  });

  it.each([
    ['nobody filled', Layout],
    ['hold only spaces and comments', Blank],
  ])('are left out when a layout passes on ones that %s', async (_, page) => {
    const html = await draw(page);

    expect(shown(html)).toEqual([]);
    expect(html).not.toContain('#introduction');
    expect(html).toContain('class="sg-brand-link" href="#only-story"');
    expect(html).toContain('<h1 class="sg-sr">Forwarded</h1>');
  });
});
