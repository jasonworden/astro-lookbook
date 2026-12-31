import { expect, type Page, test } from '@playwright/test';
import { DEMOS } from '../scripts/demos.mjs';
import {
  boxOf,
  DESKTOP,
  expectFits,
  expectNoStuckHover,
  expectSmallPictures,
  openPage,
  PHONE,
  WIDTHS,
} from './helpers';

// The pages with no sidebar, apart from the home page: /agents/, /theme-authors/ and /examples/.

const PAGES = [
  { path: '/agents/', title: 'Have your agent write it' },
  { path: '/theme-authors/', title: 'Show your whole theme on one page' },
  { path: '/examples/', title: 'Examples' },
];

const main = (page: Page) => page.getByRole('main');

for (const { path, title } of PAGES) {
  test(`${path} has one heading of its own, the site's header and footer, and no sidebar`, async ({
    page,
  }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page).toHaveTitle(`${title} | lookbooklet`);
    await expect(page.locator('nav.sidebar')).toHaveCount(0);
    await expect(page.locator('.site-footer')).toBeVisible();
    // One idea in a section, each on a color of its own.
    expect(await main(page).locator('.band').count()).toBeGreaterThan(2);
  });

  for (const width of WIDTHS) {
    test(`${path} fits, with no heading that ends in a lone word, at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await openPage(page, path);
      await expectFits(page);
    });
  }

  test(`nothing on ${path} keeps a hover style once the pointer has left`, async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await openPage(page, path);
    const controls = main(page).locator('a, button').filter({ visible: true });
    await expectNoStuckHover(page, await controls.all());
  });

  test(`everything on ${path} that takes focus from the keyboard shows it`, async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await openPage(page, path);
    const controls = main(page).locator('a, button').filter({ visible: true });
    await controls.first().focus();
    await page.keyboard.press('Shift+Tab');
    for (const control of await controls.all()) {
      await page.keyboard.press('Tab');
      await expect(control).toBeFocused();
      expect(await control.evaluate((element) => getComputedStyle(element).outlineStyle)).toBe(
        'solid',
      );
    }
  });
}

test('the first screen of /agents/ has the commands to install, on a desktop and a phone', async ({
  page,
}) => {
  for (const viewport of [DESKTOP, PHONE]) {
    await page.setViewportSize(viewport);
    await page.goto('/agents/');
    for (const command of [
      '/plugin marketplace add jasonworden/lookbooklet',
      '/plugin install lookbooklet@lookbooklet',
    ]) {
      const own = main(page).locator('copy-command').filter({ hasText: command });
      expect((await boxOf(own)).bottom).toBeLessThanOrEqual(viewport.height);
    }
  }
});

for (const width of [320, 390, 768, 1280, 1920]) {
  test(`each command's button is an icon that's easy to see and press at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const [path, count] of [
      ['/', 6],
      ['/agents/', 6],
      ['/theme-authors/', 2],
    ] as const) {
      await page.goto(path);
      const buttons = main(page).locator('copy-command button');
      await expect(buttons).toHaveCount(count);
      for (const button of await buttons.all()) {
        await expect(button).toHaveText('');
        await expect(button).toHaveAccessibleName(/^Copy ./);
        const { width: across, height } = await boxOf(button);
        expect([across, height]).toEqual([44, 44]);
        expect((await boxOf(button.locator('svg:visible'))).width).toBe(20);
      }
    }
  });
}

test.describe('Copy', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  for (const [file, title] of [
    ['/skill.md', '# Build a lookbooklet style guide for'],
    ['/fix-gaps.md', '# Fix the known gaps'],
  ] as const) {
    test(`gives another agent a line that names ${file}`, async ({ page }) => {
      await page.goto('/agents/');
      const line = main(page).locator('copy-command').filter({ hasText: file });
      await line.getByRole('button').click();
      await expect(line.getByRole('status')).toHaveText('Copied');
      const copied = await page.evaluate(() => navigator.clipboard.readText());
      expect(copied).toMatch(/^Follow https:\S+\.md to [^\n]+\.$/);
      const address = /https:\S+\.md/.exec(copied)?.[0] ?? '';
      const answer = await page.request.get(new URL(address).pathname);
      expect(await answer.text()).toContain(title);
    });
  }
});

test('/theme-authors/ has both ways to start, and a demo for each kind of theme', async ({
  page,
}) => {
  await page.goto('/theme-authors/');
  await expect(main(page).locator('copy-command code')).toHaveText([
    '/lookbooklet:style-guide',
    'npx lookbooklet init',
  ]);
  for (const { name } of DEMOS) {
    await expect(main(page).locator(`a[href="/examples/${name}/style-guide/"]`)).not.toHaveCount(0);
  }
  for (const name of [
    'Astro Blogs, portfolios, marketing sites',
    'Starlight Docs sites, built on Astro (like this one!)',
    'VitePress Docs sites, built on Vue',
  ]) {
    await expect(main(page).getByRole('link', { name, exact: true })).toBeVisible();
  }
  await expect(
    main(page).locator('a[href="/docs/astro/themes/#a-site-with-one-theme"]'),
  ).toHaveCount(1);
});

test('/examples/ has the real sites first, then the four demos with their code', async ({
  page,
}) => {
  await page.goto('/examples/');
  const lists = main(page).locator('.band').getByRole('list');
  const [real, demos] = [lists.nth(0), lists.nth(1)];
  await expect(real.getByRole('link')).toHaveCount(3);
  for (const [name, href] of [
    ['jasonworden.com', 'https://jasonworden.com/style-guide/'],
    ['mermaidlint.com', 'https://mermaidlint.com/style-guide/'],
    ['Mermaid Scenes', 'https://merfolk-scenes.jasonworden.com/style-guide'],
  ] as const) {
    await expect(real.getByRole('link', { name })).toHaveAttribute('href', href);
  }

  await expect(demos.getByRole('listitem')).toHaveCount(4);
  for (const [index, { name, from }] of DEMOS.entries()) {
    const links = demos.getByRole('listitem').nth(index).getByRole('link');
    expect(await links.evaluateAll((all) => all.map((link) => link.getAttribute('href')))).toEqual([
      `/examples/${name}/`,
      `/examples/${name}/style-guide/`,
      `https://github.com/jasonworden/lookbooklet/tree/main/examples/${from}`,
    ]);
    await expect(links).toContainText(['Open', 'Style guide', 'Code']);
  }
});

test('the pictures are small and have room kept for them, and all but the first load late', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP);
  await page.goto('/examples/');
  const pictures = main(page).locator('img');
  await expect(pictures).toHaveCount(7);
  const isLate = await pictures.evaluateAll((all) =>
    (all as HTMLImageElement[]).map(({ loading }) => loading === 'lazy'),
  );
  // The first is the largest thing on a phone's first screen.
  expect(isLate).toEqual([false, true, true, true, true, true, true]);
  await expect(pictures.first()).toHaveAttribute('fetchpriority', 'high');
  for (const picture of await pictures.all()) {
    await expect(picture).toHaveAttribute('alt', /^The style guide of /);
  }
  await expectSmallPictures(page, await pictures.all());
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  for (const { path, title } of PAGES) {
    test(`${path} reads in full`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
      for (const text of await main(page).locator('.band :is(h2, p, li, code)').all()) {
        await expect(text).toBeVisible();
      }
    });
  }
});

for (const width of [390, 1440]) {
  test(`each example is one card, in line with its heading, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/examples/');
    for (const [title, cards] of [
      ['Real sites', page.locator('.live-site')],
      ['Demo sites', page.locator('.demo-cards > li')],
    ] as const) {
      const heading = await boxOf(page.getByRole('heading', { name: title }));
      expect((await boxOf(cards.first())).x).toBeCloseTo(heading.x, 0);
      for (const card of await cards.all()) {
        const box = await boxOf(card);
        const picture = await boxOf(card.locator('img'));
        // The picture fills the top, inside the card's line.
        expect(picture.y - box.y).toBeCloseTo(1, 0);
        expect(box.width - picture.width).toBeCloseTo(2, 0);
        // The text is below it, with room to the card's edges.
        for (const part of await card.locator('.live-name, .live-kind, h3, p, .demo-links').all()) {
          const text = await boxOf(part);
          expect(text.y).toBeGreaterThan(picture.y + picture.height + 2);
          expect(text.y + text.height).toBeLessThan(box.y + box.height);
        }
        await expect(card).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      }
    }
  });
}
