import { expect, test } from '@playwright/test';
import { twin } from '../src/content-sync/manifest';
import { boxOf, DESKTOP, PHONE } from './helpers';

// At the top of the sidebar: two links, between the docs for Astro and the ones for VitePress.

for (const [slug, own, other] of [
  ['docs/astro', 'Astro', 'VitePress'],
  ['docs/astro/themes', 'Astro', 'VitePress'],
  ['docs/vitepress/init', 'VitePress', 'Astro'],
  // It has no page like it in the other docs.
  ['docs/astro/starlight', 'Astro', 'VitePress'],
  ['docs/vitepress/styling', 'VitePress', 'Astro'],
] as const) {
  test(`leads from /${slug}/ to the same page for ${other}`, async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto(`/${slug}/`);
    const kits = page.getByRole('group', { name: 'Docs for' });
    await expect(kits.getByRole('link')).toHaveCount(2);
    await expect(kits.locator('[aria-current]')).toHaveText(own);
    const link = kits.getByRole('link', { name: other });
    const address = twin(slug, other === 'Astro' ? 'astro' : 'vitepress');
    await expect(link).toHaveAttribute('href', address);
    const before = await boxOf(kits);
    await link.click();
    await expect(page).toHaveURL(address);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(kits.locator('[aria-current]')).toHaveText(other);
    // It stays under the pointer.
    expect(await boxOf(kits)).toEqual(before);
  });
}

// The switch is in the menu there.
test('on a phone, the name of the kit is over the title', async ({ page }) => {
  for (const [path, kit] of [
    ['/docs/astro/themes/', 'Astro'],
    ['/docs/vitepress/themes/', 'VitePress'],
  ] as const) {
    await page.setViewportSize(PHONE);
    await page.goto(path);
    const name = page.getByRole('main').locator('.page-kit');
    const title = page.getByRole('heading', { level: 1, name: 'Themes', exact: true });
    await expect(name).toHaveText(kit);
    await expect(name).toBeInViewport({ ratio: 1 });
    expect((await boxOf(name)).bottom).toBeLessThanOrEqual((await boxOf(title)).y);
    // Search would have it in the page's text.
    await expect(name).toHaveAttribute('data-pagefind-ignore');
    await page.setViewportSize(DESKTOP);
    await expect(name).toBeHidden();
  }
});

for (const width of [800, 1024, 1280]) {
  test(`both names have the same room at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/docs/astro/');
    const rooms = await page
      .getByRole('group', { name: 'Docs for' })
      .getByRole('link')
      .evaluateAll((links) =>
        links.flatMap((link) => {
          const range = document.createRange();
          range.selectNodeContents(link);
          const [box, text] = [link.getBoundingClientRect(), range.getBoundingClientRect()];
          return [text.left - box.left, box.right - text.right];
        }),
      );
    expect(rooms).toHaveLength(4);
    // 13px on a Mac. Linux draws the names wider, which leaves 9.5px. In two equal halves, "VitePress"
    // had 6px on a Mac.
    expect(Math.min(...rooms)).toBeGreaterThanOrEqual(8);
    expect(Math.max(...rooms) - Math.min(...rooms)).toBeLessThan(1);
  });
}
