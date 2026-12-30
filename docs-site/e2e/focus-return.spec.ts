import { expect, type Locator, type Page, test } from '@playwright/test';
import { DESKTOP, DOCS, openPage, PHONE, searchButton, searchDialog, searchField } from './helpers';

// The button that opened something, after that has closed: src/scripts/focus-return.ts. A pointer
// leaves no ring on it, whatever comes next, and the keyboard does.

/** For a browser from before `focus()` had the option `focusVisible`, such as Chrome 144. */
const dropFocusVisible = (page: Page) =>
  page.addInitScript(() => {
    const { focus } = HTMLElement.prototype;
    HTMLElement.prototype.focus = function (options) {
      focus.call(this, { preventScroll: options?.preventScroll ?? false });
    };
  });

const OPENERS = {
  'the search button': { viewport: DESKTOP, button: searchButton, opens: searchDialog },
  "the menu's button": {
    viewport: PHONE,
    button: (page: Page) => page.getByRole('button', { name: 'Menu' }),
    opens: (page: Page) => page.locator('#starlight__sidebar'),
  },
};

/**
 * What a browser does as the window loses focus and gets it back: the element hears `blur`, but stays
 * the page's active one. The tests' window never loses focus.
 */
const switchWindows = (page: Page) =>
  page.evaluate(() => {
    for (const type of ['blur', 'focus']) {
      document.activeElement?.dispatchEvent(new FocusEvent(type));
    }
  });

/** Puts the page away as for "Back", then shows it again. The tests' browser doesn't keep it. */
const leaveAndReturn = (page: Page) =>
  page.evaluate(() => {
    for (const type of ['pagehide', 'pageshow']) {
      dispatchEvent(new PageTransitionEvent(type, { persisted: true }));
    }
  });

const MEANWHILE: Record<string, (page: Page) => Promise<void>> = {
  'a switch to another window': switchWindows,
  // How such a switch starts, with ⌘ and Tab.
  'a press of ⌘': (page) => page.keyboard.press('Meta'),
  'a return to the page': leaveAndReturn,
};

/** Without the attribute, a browser can draw the ring once the window or the page is back. */
async function expectNoRing(button: Locator) {
  await expect(button).toBeFocused();
  await expect(button).toHaveAttribute('data-quiet-focus');
  await expect(button).toHaveCSS('outline-style', 'none');
}

for (const isOld of [false, true]) {
  test.describe(isOld ? 'without the option focusVisible' : 'with the option focusVisible', () => {
    test.beforeEach(async ({ page }) => {
      if (isOld) await dropFocusVisible(page);
    });

    for (const [name, { viewport, button, opens }] of Object.entries(OPENERS)) {
      const openAndClose = async (page: Page, open: () => Promise<void>) => {
        await page.setViewportSize(viewport);
        await openPage(page, DOCS);
        await open();
        await expect(opens(page)).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(opens(page)).toBeHidden();
        await expect(button(page)).toBeFocused();
        // Both say that they closed a moment later.
        await page.waitForTimeout(100);
      };

      for (const [what, act] of Object.entries(MEANWHILE)) {
        test(`${name}, pressed with the pointer, has no ring after ${what}`, async ({ page }) => {
          await openAndClose(page, () => button(page).click());
          await act(page);
          await act(page);
          await expectNoRing(button(page));
          // The keyboard still gets one.
          await page.keyboard.press('Shift+Tab');
          await expect(button(page)).not.toHaveAttribute('data-quiet-focus');
          await page.keyboard.press('Tab');
          await expect(button(page)).toBeFocused();
          await expect(button(page)).not.toHaveCSS('outline-style', 'none');
        });
      }

      test(`${name}, pressed with the keyboard, keeps its ring`, async ({ page }) => {
        await openAndClose(page, async () => {
          await button(page).focus();
          await page.keyboard.press('Enter');
        });
        for (const act of Object.values(MEANWHILE)) await act(page);
        await expect(button(page)).toBeFocused();
        await expect(button(page)).not.toHaveCSS('outline-style', 'none');
      });
    }

    test('a page left through its open menu comes back with no ring', async ({ page }) => {
      const { viewport, button, opens } = OPENERS["the menu's button"];
      await page.setViewportSize(viewport);
      await openPage(page, DOCS);
      await button(page).click();
      await expect(opens(page)).toBeVisible();
      await leaveAndReturn(page);
      await expect(opens(page)).toBeHidden();
      await page.waitForTimeout(100);
      await expectNoRing(button(page));
    });

    test('a page left through a search result comes back with no ring', async ({ page }) => {
      await openPage(page, DOCS);
      // The page stays, as "Back" would find it.
      await page.evaluate(() => {
        Reflect.get(window, 'navigation').addEventListener('navigate', (event: Event) =>
          event.preventDefault(),
        );
      });
      await searchButton(page).click();
      await expect(searchField(page)).toBeFocused();
      await page.keyboard.type('starlight');
      const result = searchDialog(page).getByRole('option').first();
      await expect(result).toHaveAttribute('href', /^\/docs\/astro\/starlight\//);
      await result.click();
      await expect(searchDialog(page)).toBeHidden();
      await page.waitForTimeout(100);
      await expectNoRing(searchButton(page));
    });
  });
}
