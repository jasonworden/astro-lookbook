import { expect, type Locator, type Page } from '@playwright/test';

/** A docs page, which has a sidebar and a list of its headings. */
export const DOCS = '/docs/astro/components/';
/** A page with no sidebar. */
export const HOME = '/';

export const DESKTOP = { width: 1280, height: 800 };
export const PHONE = { width: 390, height: 844 };
/** For `expectFits`. */
export const WIDTHS = [320, 390, 480, 700, 768, 1024, 1280, 1440];

export async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error(`${locator.toString()} isn't drawn`);
  return { ...box, right: box.x + box.width, bottom: box.y + box.height };
}

/** The radius of the disc in the theme switch's icon, once it has stopped moving. */
export const DISC = { sun: '6px', moon: '9px' };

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

/** Nothing on the page is wider than what it's in, and no heading ends in a lone word. */
export async function expectFits(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await expectNoSidewaysScroll(page);
  const main = page.getByRole('main');
  const cut = await main.evaluate((element) =>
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
  const alone = await main.evaluate((element) =>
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
}

/** Each of the controls looks as it did once the pointer has left it. */
export async function expectNoStuckHover(page: Page, controls: Locator[]) {
  for (const control of controls) {
    await control.scrollIntoViewIfNeeded();
    await restPointer(page);
    const before = await styleOf(control);
    await control.hover();
    await restPointer(page);
    // The button of a code block fades out.
    await expect.poll(() => styleOf(control)).toEqual(before);
  }
}

/** Each picture is a small file of a new type, and nothing moves as it loads. */
export async function expectSmallPictures(page: Page, pictures: Locator[]) {
  for (const picture of pictures) {
    await expect(picture).toHaveAttribute('width', /^\d+$/);
    await expect(picture).toHaveAttribute('height', /^\d+$/);
    const before = await boxOf(picture);
    await picture.scrollIntoViewIfNeeded();
    await expect
      .poll(() => picture.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
      .toBeTruthy();
    const { width, height } = await boxOf(picture);
    expect([width, height]).toEqual([before.width, before.height]);
    const source = await picture.evaluate((img: HTMLImageElement) => img.currentSrc);
    const response = await page.request.get(source);
    expect(response.headers()['content-type']).toMatch(/^image\/(avif|webp)$/);
    expect((await response.body()).length).toBeLessThan(80_000);
  }
}
