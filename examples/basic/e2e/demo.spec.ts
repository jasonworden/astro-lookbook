import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

// The demo: a small shop, and its style guide as someone would really write one.

async function open(page: Page, path = '/style-guide/'): Promise<void> {
  await page.goto(path);
  await expect(page.locator('[data-contrast]:not([data-pass])')).toHaveCount(0);
}

test('the sidebar ends with a link home and the page theme, on one line', async ({ page }) => {
  await open(page);
  const links = page.getByRole('navigation', { name: 'Site', exact: true }).getByRole('link');
  await expect(links).toHaveText(['Home']);
  // The kit's own look, because the site has no rule for it.
  await expect(links).toHaveCSS('text-decoration-line', 'none');
  await expect(links).toHaveCSS('font-size', '14px');

  const box = async (selector: string) => (await page.locator(selector).boundingBox())!;
  const middle = ({ y, height }: { y: number; height: number }) => y + height / 2;
  const [sidebar, link] = [await box('.sg-sidebar'), await box('.sg-links a')];
  const [word, toggle] = [await box('.page-theme > span'), await box('.page-theme button')];
  expect(middle(word)).toBeCloseTo(middle(link), 0);
  expect(middle(toggle)).toBeCloseTo(middle(link), 0);
  expect(word.x).toBeGreaterThan(link.x + link.width);
  expect(toggle.x).toBeGreaterThan(word.x + word.width);
  expect(toggle.y).toBeGreaterThan(sidebar.y + sidebar.height - 64);

  await links.click();
  await expect(page).toHaveURL('/');
});

test("the page's toggle changes the page, not the samples, and is kept", async ({ page }) => {
  await open(page);
  const toggle = page.getByRole('switch', { name: 'Page dark theme' });
  await expect(toggle).not.toBeChecked();
  const app = page.locator('.sg-app');
  const light = await app.evaluate((el) => getComputedStyle(el).backgroundColor);
  await toggle.click();
  await expect(toggle).toBeChecked();
  await expect(app).not.toHaveCSS('background-color', light);
  await expect(app).toHaveAttribute('data-sg-show', 'both');
  await page.goto('/shop/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(toggle).toBeChecked();
});

test("the Examples control moves in the same time as the page's own toggle", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page);
  /** How the fill or knob of a control moves, just after a press. */
  const timing = (control: string, press: string) =>
    page.locator(control).evaluate((element, target) => {
      document.querySelector<HTMLElement>(target)!.click();
      return element
        .getAnimations({ subtree: true })
        .map(({ effect }) => effect as KeyframeEffect)
        .filter(({ pseudoElement }) => pseudoElement === '::before')
        .map((effect) => effect.getTiming())
        .map(({ duration, easing }) => ({ duration, easing }));
    }, press);
  const toggle = await timing('.page-theme button', '.page-theme button');
  expect(toggle).toHaveLength(1);
  expect(await timing('.sg-choices', '[data-sg-choose="light"]')).toEqual(toggle);
});

test('a sample that is a function has something else to say in each theme', async ({ page }) => {
  await open(page);
  const samples = page.locator('[data-sg-id="uv-warning"] .uv');
  await expect(samples).toHaveText(['UV 11. Stay in the crypt.', 'UV 0. Go on out.']);
});

test("a group's banner has a square on its line only if a site asks for it", async ({ page }) => {
  await open(page);
  const square = () =>
    page
      .locator('.sg-group-title')
      .first()
      .evaluate((el) => getComputedStyle(el, '::before').display);
  expect(await square()).toBe('none');
  await page.addStyleTag({ content: '.sg-theme { --sg-band-handle: block }' });
  expect(await square()).toBe('block');
});

for (const theme of ['light', 'dark'] as const) {
  for (const path of ['/', '/shop/', '/faq/', '/style-guide/']) {
    for (const width of [1280, 320]) {
      test(`${path} fits and axe finds nothing, ${theme} page, ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
        await open(page, path);
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const extra = await page.evaluate(() => {
          const { scrollWidth, clientWidth } = document.documentElement;
          return scrollWidth - clientWidth;
        });
        expect(extra).toBe(0);
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(
          violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
        ).toEqual([]);
      });
    }
  }
}
