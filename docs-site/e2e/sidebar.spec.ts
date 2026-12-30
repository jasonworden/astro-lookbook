import { expect, test } from '@playwright/test';
import { DESKTOP } from './helpers';

// The list beside the docs. The phone's menu, which is the same list, is in mobile-menu.spec.ts.

for (const kit of ['astro', 'vitepress']) {
  test(`stays as it is behind each link to a page of the ${kit} docs`, async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto(`/docs/${kit}/`);
    const list = page.locator('nav.sidebar .page-list');
    const names = await list.getByRole('link').allInnerTexts();
    const inDocs = list.locator('a[href^="/docs/"]');
    const count = await inDocs.count();
    expect(count).toBeGreaterThan(5);
    for (let i = 0; i < count; i++) {
      const name = await inDocs.nth(i).innerText();
      await inDocs.nth(i).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
      await expect(list, name).toBeVisible();
      expect(await list.getByRole('link').allInnerTexts(), name).toEqual(names);
      await expect(list.locator('[aria-current]')).toHaveText(name);
    }
  });

  test(`marks the links that leave the ${kit} docs, and no others`, async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto(`/docs/${kit}/`);
    for (const link of await page.locator('.page-list a').all()) {
      const leaves = !(await link.getAttribute('href'))?.startsWith('/docs/');
      await expect(link.locator('svg')).toHaveCount(leaves ? 1 : 0);
    }
  });
}
