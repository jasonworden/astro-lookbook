import { expect, type Page, test } from '@playwright/test';
import { INIT_COMMAND, SKILL_STEPS } from '../src/lib/commands';

// The commands in their windows (src/components/CommandWindow.astro). home.spec.ts copies them.

const sign = (page: Page, window: string) =>
  page
    .locator(`${window} pre`)
    .first()
    .evaluate((pre) => getComputedStyle(pre, '::before').content.replaceAll('"', ''));

for (const path of ['/', '/agents/'])
  for (const width of [1100, 1280, 1440, 1920])
    test(`each of the skills' commands on ${path} is on one line at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const heights = await page.locator('.agent-block code').evaluateAll((all) =>
        all.map((code) => {
          const lines = code.getBoundingClientRect().height;
          return Math.round(lines / Number.parseFloat(getComputedStyle(code).lineHeight));
        }),
      );
      expect(heights).toEqual(SKILL_STEPS.flatMap(({ commands }) => commands.map(() => 1)));
    });

test('a terminal command has a $ and an agent command a >, each in a window that says which', async ({
  page,
}) => {
  await page.goto('/theme-authors/');
  await expect(page.locator('.in-terminal .command-bar')).toHaveText('Terminal');
  await expect(page.locator('.in-agent .command-bar')).toHaveText('Claude Code');
  expect(await sign(page, '.in-terminal')).toBe('$');
  expect(await sign(page, '.in-agent')).toBe('>');
  // The sign is drawn. It isn't in the text that Copy takes.
  await expect(page.locator('.in-terminal code')).toHaveText(INIT_COMMAND, { useInnerText: false });
});

// A pseudo-element inside `:is()` is left out without an error, which once kept the signs at one size.
for (const path of ['/', '/theme-authors/'])
  for (const width of [340, 390, 1100, 1280])
    test(`each command's sign on ${path} is as big as the command at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      const sizes = await page.locator('.command-window pre').evaluateAll((all) =>
        all.map((pre) => ({
          sign: getComputedStyle(pre, '::before').fontSize,
          command: getComputedStyle(pre.querySelector('code')!).fontSize,
        })),
      );
      expect(sizes).not.toEqual([]);
      expect(sizes.map(({ sign }) => sign)).toEqual(sizes.map(({ command }) => command));
    });

test('a terminal command in the docs has a $ too', async ({ page }) => {
  await page.goto('/docs/astro/');
  const line = page.locator("pre[data-language='bash'] .code").first();
  await expect(line).toHaveText(INIT_COMMAND);
  expect(await line.evaluate((code) => getComputedStyle(code, '::before').content)).toBe('"$ "');
});
