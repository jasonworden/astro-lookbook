import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import {
  boxOf,
  DESKTOP,
  expectNoSidewaysScroll,
  openPage,
  PHONE,
  restPointer,
  styleOf,
} from './helpers';

// The pages with no sidebar, apart from the home page: /agents/, /theme-authors/ and /examples/.

const PAGES = [
  { path: '/agents/', title: 'Have your agent write it' },
  { path: '/theme-authors/', title: 'Show your whole theme on one page' },
  { path: '/examples/', title: 'Examples' },
];
const WIDTHS = [320, 390, 480, 700, 768, 1024, 1280, 1440];
const DEMOS = ['astro', 'starlight', 'vitepress', 'one-theme'];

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

  test(`every link on ${path} leads somewhere`, async ({ page }) => {
    await page.goto(path);
    const links = await main(page)
      .locator('a')
      .evaluateAll((all) => (all as HTMLAnchorElement[]).map(({ href }) => href));
    expect(links.length).toBeGreaterThan(1);
    const { origin } = new URL(page.url());
    for (const href of new Set(links.filter((href) => href.startsWith(origin)))) {
      expect((await page.request.get(href)).status(), href).toBe(200);
    }
  });

  for (const width of WIDTHS) {
    test(`${path} fits, with no heading that ends in a lone word, at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await openPage(page, path);
      await page.evaluate(() => document.fonts.ready);
      await expectNoSidewaysScroll(page);
      const cut = await main(page).evaluate((element) =>
        [...element.querySelectorAll<HTMLElement>('*')]
          .filter(
            (part) =>
              part.clientWidth > 1 &&
              // A long line of code scrolls.
              !part.closest('.expressive-code') &&
              getComputedStyle(part).display !== 'inline' &&
              part.scrollWidth > part.clientWidth + 1,
          )
          .map((part) => `${part.tagName}.${part.className}`),
      );
      expect(cut).toEqual([]);
      const alone = await main(page).evaluate((element) =>
        [...element.querySelectorAll('h1, h2, h3')]
          .filter((heading) => {
            const text = heading.firstChild;
            const words = text?.textContent?.trim() ?? '';
            if (!text || !words.includes(' ')) return false;
            const range = document.createRange();
            const start = text.textContent?.trimEnd().lastIndexOf(' ') ?? 0;
            range.setStart(text, start - 1);
            range.setEnd(text, start);
            const before = range.getBoundingClientRect().top;
            range.setStart(text, start + 1);
            range.setEnd(text, start + 2);
            return Math.abs(range.getBoundingClientRect().top - before) > 4;
          })
          .map(({ textContent }) => textContent),
      );
      expect(alone).toEqual([]);
    });
  }

  for (const colorScheme of ['light', 'dark'] as const) {
    for (const { width } of [DESKTOP, { width: 768 }, PHONE]) {
      test(`axe finds nothing on ${path} at ${width}px, ${colorScheme} theme`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.emulateMedia({ colorScheme });
        await openPage(page, path);
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations).toEqual([]);
      });
    }
  }

  test(`nothing on ${path} keeps a hover style once the pointer has left`, async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await openPage(page, path);
    for (const control of await main(page).locator('a, button').filter({ visible: true }).all()) {
      await control.scrollIntoViewIfNeeded();
      await restPointer(page);
      const before = await styleOf(control);
      await control.hover();
      await restPointer(page);
      // The button of a code block fades out.
      await expect.poll(() => styleOf(control)).toEqual(before);
    }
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

test('the first screen of /agents/ has both commands, on a desktop and a phone', async ({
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

test('the buttons on /agents/ say Copy on a phone', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto('/agents/');
  const buttons = main(page).locator('copy-command button');
  await expect(buttons).toHaveCount(3);
  for (const button of await buttons.all()) {
    expect((await boxOf(button.getByText('Copy', { exact: true }))).width).toBeGreaterThan(20);
  }
});

test.describe('Copy', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  test('gives another agent a line that names the skill', async ({ page }) => {
    await page.goto('/agents/');
    const line = main(page).locator('copy-command').filter({ hasText: '/skill.md' });
    await line.getByRole('button').click();
    await expect(line.getByRole('status')).toHaveText('Copied');
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    const address = /https:\S+\/skill\.md/.exec(copied)?.[0] ?? '';
    const answer = await page.request.get(new URL(address).pathname);
    expect(await answer.text()).toContain('# Build a lookbooklet style guide');
  });
});

test('/theme-authors/ has the command, and a demo for each kind of theme', async ({ page }) => {
  await page.goto('/theme-authors/');
  await expect(main(page).locator('copy-command code')).toHaveText('npx lookbooklet init');
  for (const name of DEMOS) {
    await expect(main(page).locator(`a[href="/examples/${name}/style-guide/"]`)).not.toHaveCount(0);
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
  const folders = { astro: 'basic' } as Record<string, string>;
  for (const [index, name] of DEMOS.entries()) {
    const links = demos.getByRole('listitem').nth(index).getByRole('link');
    expect(await links.evaluateAll((all) => all.map((link) => link.getAttribute('href')))).toEqual([
      `/examples/${name}/`,
      `/examples/${name}/style-guide/`,
      `https://github.com/jasonworden/lookbooklet/tree/main/examples/${folders[name] ?? name}`,
    ]);
    await expect(links).toContainText(['Open', 'Style guide', 'Code']);
  }
});

test('the pictures are small, load late and have room kept for them', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto('/examples/');
  const pictures = main(page).locator('img');
  await expect(pictures).toHaveCount(7);
  for (const picture of await pictures.all()) {
    await expect(picture).toHaveAttribute('loading', 'lazy');
    await expect(picture).toHaveAttribute('alt', /^The style guide of /);
    const before = await boxOf(picture);
    await picture.scrollIntoViewIfNeeded();
    await expect
      .poll(() => picture.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
      .toBeTruthy();
    const { width, height } = await boxOf(picture);
    expect([width, height]).toEqual([before.width, before.height]);
    const source = await picture.evaluate((img: HTMLImageElement) => img.currentSrc);
    const answer = await page.request.get(source);
    expect(answer.headers()['content-type']).toMatch(/^image\/(avif|webp)$/);
    expect((await answer.body()).length).toBeLessThan(80_000);
  }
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
