import { expect, type Page, test } from '@playwright/test';
import { boxOf, DOCS, HOME, PHONE } from './helpers';

// "Copy page" and "View Markdown", in the column beside a docs page or under its title, and what
// follows the text.

const MARKDOWN = DOCS.replace(/\/$/, '.md');
const copy = (page: Page) => page.locator('page-actions button:visible');

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

test('Copy page copies the Markdown version and says so', async ({ page }) => {
  await page.goto(DOCS);
  await expect(copy(page)).toHaveText('Copy page');
  const next = page.getByRole('link', { name: 'View Markdown' });
  const { x } = await boxOf(next);
  await copy(page).click();
  await expect(copy(page)).toHaveText('Copied');
  await expect(page.locator('page-actions:visible [role="status"]')).toHaveText('Copied');
  expect((await boxOf(next)).x).toBe(x);
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toBe(await (await page.request.get(MARKDOWN)).text());
  await expect(copy(page)).toHaveText('Copy page');
});

test('Copy page works without ClipboardItem', async ({ page }) => {
  await page.addInitScript(() => Reflect.deleteProperty(window, 'ClipboardItem'));
  await page.goto(DOCS);
  await copy(page).click();
  await expect(copy(page)).toHaveText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^# /);
});

test('Copy page says when it failed', async ({ page }) => {
  await page.route(`**${MARKDOWN}`, (route) => route.fulfill({ status: 500 }));
  await page.goto(DOCS);
  await copy(page).click();
  await expect(copy(page)).toHaveText('Copy failed');
});

test('View Markdown leads to the Markdown version', async ({ page }) => {
  await page.goto(DOCS);
  const link = page.getByRole('link', { name: 'View Markdown' });
  await expect(link).toHaveAttribute('href', MARKDOWN);
  expect((await page.request.get(MARKDOWN)).status()).toBe(200);
});

test("a page that isn't docs has neither", async ({ page }) => {
  await page.goto(HOME);
  await expect(page.locator('page-actions')).toHaveCount(0);
});

for (const viewport of [{ width: 1151, height: 800 }, PHONE, { width: 320, height: 700 }]) {
  test(`they stand in one row at the right, tall enough for a thumb, at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto(DOCS);
    const button = await boxOf(copy(page));
    const link = await boxOf(page.getByRole('link', { name: 'View Markdown' }));
    expect(link.y).toBe(button.y);
    expect(link.x).toBeGreaterThan(button.right);
    const text = await boxOf(page.locator('.sl-markdown-content'));
    expect(link.right).toBeCloseTo(text.x + text.width, 0);
    for (const { height } of [button, link]) expect(height).toBeGreaterThanOrEqual(44);
  });
}

for (const width of [1152, 1440]) {
  test(`they're beside the text at ${width}px, below the list of headings`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(DOCS);
    await expect(copy(page)).toHaveCount(1);
    const text = await boxOf(page.locator('.sl-markdown-content'));
    const list = await boxOf(page.locator('.right-sidebar-panel starlight-toc'));
    const button = await boxOf(copy(page));
    const link = await boxOf(page.getByRole('link', { name: 'View Markdown' }));
    expect(button.x).toBeGreaterThan(text.right);
    expect(button.y).toBeGreaterThan(list.bottom);
    expect(link.y).toBeGreaterThanOrEqual(button.bottom);
    expect(link.x).toBe(button.x);
    // The title leads on to the text.
    const title = await boxOf(page.getByRole('heading', { level: 1 }));
    expect(text.y - title.bottom).toBeGreaterThan(20);
    expect(text.y - title.bottom).toBeLessThan(48);
  });
}

test('Back to top shows once the title is out of view', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(DOCS);
  const back = page.getByRole('button', { name: 'Back to top' });
  await expect(back).toBeHidden();
  await page.evaluate(() => scrollTo({ top: 2000, behavior: 'instant' }));
  await expect(back).toBeVisible();
  await back.click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(back).toBeHidden();
});
