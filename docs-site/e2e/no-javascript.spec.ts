import { expect, test } from '@playwright/test';
import { DESKTOP, DOCS, expectNoSidewaysScroll, HOME, PHONE } from './helpers';

test.use({ javaScriptEnabled: false });

for (const path of [HOME, DOCS]) {
  for (const viewport of [DESKTOP, PHONE]) {
    test(`${path} at ${viewport.width}px has no button that does nothing`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(path);
      // All but the menu's, which opens without JavaScript.
      const buttons = page.locator('button:not([popovertarget])').filter({ visible: true });
      expect(await buttons.evaluateAll((all) => all.map((each) => each.outerHTML))).toEqual([]);
      await expect(page.locator('h1')).toBeVisible();
      await expectNoSidewaysScroll(page);
    });
  }
}

test("the phone's menu opens, and its links work", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto(DOCS);
  await page.getByRole('button', { name: 'Menu' }).click();
  const menu = page.locator('#starlight__sidebar');
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('link', { name: 'GitHub' })).toBeVisible();
  await menu.getByRole('link', { name: 'Themes' }).click();
  await expect(page).toHaveURL('/docs/astro/themes/');
});
