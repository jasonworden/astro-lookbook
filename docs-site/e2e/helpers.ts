import { expect, type Locator, type Page } from '@playwright/test';

/** A docs page, which has a sidebar and a list of its headings. */
export const DOCS = '/docs/astro/components/';
/** A page with no sidebar. */
export const HOME = '/';

export const DESKTOP = { width: 1280, height: 800 };
export const PHONE = { width: 390, height: 844 };

export async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error(`${locator.toString()} isn't drawn`);
  return { ...box, right: box.x + box.width, bottom: box.y + box.height };
}

/** Everything about how an element looks, to compare before and after. */
export const styleOf = (locator: Locator): Promise<Record<string, string>> =>
  locator.evaluate((element) => {
    const style = getComputedStyle(element);
    return Object.fromEntries([...style].map((name) => [name, style.getPropertyValue(name)]));
  });

/** Whether the element that has focus shows it as it does for the keyboard. */
export const showsFocus = (page: Page): Promise<boolean> =>
  page.evaluate(() => document.activeElement?.matches(':focus-visible') ?? false);

/** Moves the pointer to a place where nothing reacts to it. */
export const restPointer = (page: Page) => page.mouse.move(2, 400);

export const searchButton = (page: Page) => page.locator('button[data-open-modal]');
export const searchDialog = (page: Page) => page.locator('site-search dialog');
export const searchField = (page: Page) => page.locator('.pagefind-ui__search-input');

/** Once the page's scripts have run: Starlight turns the button on, and search-open.ts names it. */
export async function openPage(page: Page, path: string) {
  await page.goto(path);
  await expect(searchButton(page)).toBeEnabled();
  await expect(searchButton(page)).toHaveAttribute('aria-label', /K$/);
}

/** The page doesn't scroll sideways. */
export async function expectNoSidewaysScroll(page: Page) {
  const { scroll, client } = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
  expect(scroll).toBeLessThanOrEqual(client);
}
