import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

// The demo: a small shop, and its style guide as someone would really write one.

async function open(page: Page, path = '/style-guide/'): Promise<void> {
  await page.goto(path);
  await expect(page.locator('[data-contrast]:not([data-pass])')).toHaveCount(0);
}

test("the sidebar ends with the site's main links, on one line, and each one works", async ({
  page,
}) => {
  await open(page);
  const links = page.getByRole('navigation', { name: 'Site', exact: true }).getByRole('link');
  await expect(links).toHaveText(['Home', 'Shop', 'FAQ']);
  const tops = await links.evaluateAll((all) => all.map((a) => a.getBoundingClientRect().top));
  expect(new Set(tops).size).toBe(1);
  // The kit's own look, because the site has no rule for them.
  await expect(links.first()).toHaveCSS('text-decoration-line', 'none');
  await expect(links.first()).toHaveCSS('font-size', '14px');
  for (const href of await links.evaluateAll((all) => all.map((a) => a.getAttribute('href')!)))
    expect((await page.request.get(href)).status(), href).toBe(200);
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

test('each theme control has its name under it, and the two line up', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page);
  const box = async (selector: string) => (await page.locator(selector).boundingBox())!;
  const [pageName, samplesName] = [await box('.page-theme > span'), await box('.sg-samples-name')];
  const [toggle, choices] = [await box('.page-theme button'), await box('.sg-choices')];
  expect(pageName.y).toBeGreaterThanOrEqual(toggle.y + toggle.height);
  expect(pageName.x + pageName.width / 2).toBeCloseTo(toggle.x + toggle.width / 2, 0);
  expect(pageName.y).toBeCloseTo(samplesName.y, 0);
  expect(toggle.y).toBeCloseTo(choices.y, 0);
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
