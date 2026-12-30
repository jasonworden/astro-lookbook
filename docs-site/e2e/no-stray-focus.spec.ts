import { expect, type Page, test } from '@playwright/test';
import { DESKTOP, DOCS, HOME, openPage, PHONE, restPointer, showsFocus, styleOf } from './helpers';

// What frames each page: the header, the sidebar, the page's own buttons and the footer.
// search-dialog.spec.ts and mobile-menu.spec.ts have what opens and closes, and home.spec.ts and
// pages.spec.ts have the rest of their pages.

const FRAME = 'header.header, nav.sidebar, .right-sidebar, page-actions, .page-end, .site-footer';

const controlsIn = async (page: Page, selector: string) =>
  page.locator(selector).locator('a, button, summary').filter({ visible: true }).all();

for (const { path, viewport } of [
  { path: HOME, viewport: DESKTOP },
  { path: HOME, viewport: PHONE },
  { path: DOCS, viewport: DESKTOP },
  { path: DOCS, viewport: PHONE },
  { path: '/no-such-page/', viewport: DESKTOP },
]) {
  test.describe(`${path} at ${viewport.width}px`, () => {
    test.use({ viewport });

    test('nothing around the text keeps a hover style', async ({ page }) => {
      await openPage(page, path);
      const controls = await controlsIn(page, FRAME);
      expect(controls.length).toBeGreaterThan(5);
      for (const control of controls) {
        await control.scrollIntoViewIfNeeded();
        await restPointer(page);
        const before = await styleOf(control);
        await control.hover();
        await restPointer(page);
        await expect.poll(() => styleOf(control)).toEqual(before);
      }
    });

    test('a button pressed with the pointer shows no focus', async ({ page }) => {
      await openPage(page, path);
      const buttons = page
        .locator('body')
        .locator('button:not(dialog *, [data-open-modal], [popovertarget])')
        .filter({ visible: true });
      expect(await buttons.count()).toBeGreaterThan(0);
      for (const button of await buttons.all()) {
        await button.click();
        expect(await showsFocus(page), await button.innerText()).toBe(false);
      }
    });

    test('each stop of the Tab key is in view and shows its focus', async ({ page }) => {
      await openPage(page, path);
      let stops = 0;
      for (;;) {
        await page.keyboard.press('Tab');
        const stop = await page.evaluate(() => {
          const element = document.activeElement;
          if (!element || element === document.body) return undefined;
          const { top, bottom, left, right } = element.getBoundingClientRect();
          const { outlineStyle, outlineWidth } = getComputedStyle(element);
          return {
            element: element.outerHTML.slice(0, 200),
            isInView: bottom > 0 && top < innerHeight && right > 0 && left < innerWidth,
            isShown: outlineStyle !== 'none' && outlineWidth !== '0px',
          };
        });
        if (!stop) break;
        expect(stop).toEqual({ element: stop.element, isInView: true, isShown: true });
        stops += 1;
      }
      expect(stops).toBeGreaterThan(10);
    });
  });
}
