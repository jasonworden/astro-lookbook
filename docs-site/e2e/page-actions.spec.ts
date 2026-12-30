import { expect, type Page, test } from '@playwright/test';
import { boxOf, DESKTOP, DOCS, HOME, PHONE } from './helpers';

// "Copy page" and "View Markdown", under a docs page's title, and what follows the text.

const MARKDOWN = DOCS.replace(/\/$/, '.md');
const copy = (page: Page) => page.locator('page-actions button');

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

test('Copy page copies the Markdown version and says so', async ({ page }) => {
  await page.goto(DOCS);
  await expect(copy(page)).toHaveText('Copy page');
  const next = page.getByRole('link', { name: 'View Markdown' });
  const { x } = await boxOf(next);
  await copy(page).click();
  await expect(copy(page)).toHaveText('Copied');
  await expect(page.locator('page-actions [role="status"]')).toHaveText('Copied');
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

for (const viewport of [DESKTOP, PHONE, { width: 320, height: 700 }]) {
  test(`they stand in one row, tall enough for a thumb, at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto(DOCS);
    const button = await boxOf(copy(page));
    const link = await boxOf(page.getByRole('link', { name: 'View Markdown' }));
    expect(link.y).toBe(button.y);
    expect(link.x).toBeGreaterThan(button.right);
    expect(link.right).toBeLessThanOrEqual(viewport.width);
    for (const { height } of [button, link]) expect(height).toBeGreaterThanOrEqual(44);
  });
}

test('the copy command copies, and says so', async ({ page }) => {
  await page.goto(HOME);
  const command = page.locator('copy-command').first();
  const button = command.getByRole('button', { name: 'Copy npx lookbooklet init' });
  const { width } = await boxOf(button);
  await button.click();
  await expect(button).toContainText('Copied');
  await expect(command.getByRole('status')).toHaveText('Copied');
  expect((await boxOf(button)).width).toBe(width);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('npx lookbooklet init');
});

test('a copy command that fails selects its text', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('Blocked'));
  });
  await page.goto(HOME);
  const command = page.locator('copy-command').first();
  await command.getByRole('button').click();
  await expect(command.getByRole('status')).toHaveText(/^Press (⌘C|Ctrl C)$/);
  expect(await page.evaluate(() => getSelection()?.toString())).toBe('npx lookbooklet init');
});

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

test('a table that is wider than the page scrolls by itself, from the keyboard too', async ({
  page,
}) => {
  await page.setViewportSize(PHONE);
  await page.goto(DOCS);
  const tables = page.locator('.sl-markdown-content table');
  const wide = await tables.evaluateAll((all) =>
    all.map((table) => [table.scrollWidth > table.clientWidth, (table as HTMLElement).tabIndex]),
  );
  expect(wide.some(([isWide]) => isWide)).toBe(true);
  for (const [isWide, tabIndex] of wide) expect(tabIndex).toBe(isWide ? 0 : -1);
});
