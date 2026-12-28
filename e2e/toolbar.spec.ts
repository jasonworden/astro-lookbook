import { expect, test } from '@playwright/test';

// In its own file because it needs its own browser: Playwright hides scrollbars, and this is about
// the ones that take up space, as on Windows.
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

for (const scrollbar of [0, 15]) {
  test(`the toolbar lines up with the content beside a ${scrollbar}px scrollbar`, async ({
    page,
  }) => {
    // The sidebar goes at once, not in a slide.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/stress/');
    await expect(page.locator('.sg-app')).toHaveAttribute('data-sg-smooth', '');
    await page.addStyleTag({ content: `::-webkit-scrollbar { width: ${scrollbar}px }` });

    const button = page.getByRole('button', { name: 'Sidebar', exact: true });
    for (const width of [1920, 1280, 900, 375]) {
      await page.setViewportSize({ width, height: 800 });
      // Narrower than 960px there's no button for it, because the sidebar is a drawer.
      for (const sidebar of width < 960 ? ['a drawer'] : ['shown', 'hidden']) {
        if (sidebar === 'hidden') await button.click();
        const at = `at ${width}px, sidebar ${sidebar}`;
        const { content, toolbar, taken } = await page.evaluate(() => {
          const find = (selector: string) => document.querySelector<HTMLElement>(selector)!;
          const box = find('.sg-content').getBoundingClientRect();
          const { paddingLeft, paddingRight } = getComputedStyle(find('.sg-content'));
          const main = find('.sg-main');
          return {
            content: {
              left: box.left + parseFloat(paddingLeft),
              right: box.right - parseFloat(paddingRight),
            },
            toolbar: {
              left: find('.sg-crumbs').getBoundingClientRect().left,
              right: find('.sg-samples').getBoundingClientRect().right,
            },
            taken: main.offsetWidth - main.clientWidth,
          };
        });
        expect(taken, 'width of the scrollbar').toBe(scrollbar);
        expect(toolbar.right, `right edge ${at}`).toBeCloseTo(content.right, 0);
        // On a phone the menu button is at the left edge, and the title comes after it.
        if (width > 375) {
          expect(toolbar.left, `left edge ${at}`).toBeCloseTo(content.left, 0);
        }
        if (sidebar === 'hidden') await button.click();
      }
    }
  });

  test(`and all the way through a slide of the sidebar, beside a ${scrollbar}px scrollbar`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/stress/');
    await expect(page.locator('.sg-app')).toHaveAttribute('data-sg-smooth', '');
    await page.addStyleTag({ content: `::-webkit-scrollbar { width: ${scrollbar}px }` });
    for (const way of ['out', 'in']) {
      const gaps = await page.evaluate(() => {
        const find = (selector: string) => document.querySelector<HTMLElement>(selector)!;
        find('[data-sg-collapse]').click();
        const slides = document.getAnimations();
        const measured = [0, 60, 120, 240].map((time) => {
          for (const one of slides) {
            one.pause();
            one.currentTime = time;
          }
          const content = find('.sg-content');
          return (
            find('.sg-crumbs').getBoundingClientRect().left -
            content.getBoundingClientRect().left -
            parseFloat(getComputedStyle(content).paddingLeft)
          );
        });
        for (const one of slides) one.finish();
        return measured;
      });
      for (const gap of gaps) expect(gap, `on its way ${way}`).toBeCloseTo(0, 0);
    }
  });
}
