import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

// The kit on a Starlight site, whose colors are on :root and so belong to the page's one theme.

const THEMES = ['light', 'dark'] as const;

async function open(page: Page, theme: (typeof THEMES)[number], path = '/style-guide/') {
  await page.addInitScript((t) => localStorage.setItem('starlight-theme', t), theme);
  await page.goto(path);
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
}

/** Tokens that differ by theme, or that only one theme sets, and the text's look, inside an element. */
const look = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => {
      // Drawn, because the built stylesheet writes a color another way than its source.
      const probe = el.appendChild(document.createElement('i'));
      const drawn = (token: string) => {
        probe.style.color = `var(${token}, transparent)`;
        return `${token}: ${getComputedStyle(probe).color}`;
      };
      const tokens = [
        '--sl-color-white',
        '--sl-color-bg',
        '--sl-color-accent-high',
        '--blood',
        '--only-light',
      ].map(drawn);
      probe.remove();
      const { color, backgroundColor, fontFamily } = getComputedStyle(el);
      return [...tokens, color, backgroundColor, fontFamily];
    });

/** The look of a badge, a label, a code block's parts and a note's, inside an element. */
const sampleLook = (page: Page, selector: string) =>
  page.evaluate((within) => {
    const look = (part: string, pseudo?: string) => {
      const found = document.querySelector(`${within} ${part}`);
      if (!found) throw new Error(`no ${part} in ${within}`);
      const style = getComputedStyle(found, pseudo);
      return [
        part + (pseudo ?? ''),
        style.color,
        style.backgroundColor,
        style.borderTopColor,
        style.borderInlineStartColor,
        style.borderInlineStartStyle,
        style.fontFamily,
        style.fontSize,
        style.display,
        // The built stylesheet writes a color another way than its source, so a mix can differ a little.
      ].map((value) => value.replace(/0\.\d+/g, (part) => Number(part).toFixed(2)));
    };
    return [
      look('.sl-badge'),
      look('.seal'),
      ...['', ' .header', ' .title', ' pre', ' code', ' .copy button'].map((part) =>
        look(`.expressive-code${part}`),
      ),
      ...[1, 2, 3].map((n) => look(`.ec-line .code > span:nth-child(${n})`)),
      look('.expressive-code .header', '::before'),
      look('.expressive-code .header', '::after'),
      look('.starlight-aside--note'),
      ...['title', 'icon', 'content'].map((part) =>
        look(`.starlight-aside--note .starlight-aside__${part}`),
      ),
    ];
  }, selector);

for (const theme of THEMES) {
  test(`each panel looks as a page of its theme does, on a ${theme} page`, async ({ page }) => {
    await open(page, theme);
    const panels = {
      light: await look(page, '.sg-panel[data-theme="light"]'),
      dark: await look(page, '.sg-panel[data-theme="dark"]'),
    };
    expect(panels.light).not.toEqual(panels.dark);
    for (const name of THEMES) {
      // A docs page, which the kit isn't on.
      await page.goto('/');
      await page.evaluate((t) => (document.documentElement.dataset['theme'] = t), name);
      expect(panels[name], name).toEqual(await look(page, 'body'));
    }
  });

  test(`axe finds nothing, ${theme} page`, async ({ page }) => {
    await open(page, theme);
    await expect(page.locator('[data-contrast]:not([data-pass])')).toHaveCount(0);
    const { violations } = await new AxeBuilder({ page }).analyze();
    // The note is a landmark, and it's drawn once for each theme with one name: see the kit's known
    // limits.
    const faults = violations.flatMap(({ id, nodes }) => nodes.map(({ html }) => `${id}: ${html}`));
    expect(
      faults.filter((fault) => !/^landmark-unique: <aside [^>]*starlight-aside/.test(fault)),
    ).toEqual([]);
  });

  test(`Starlight's components and the site's own look in each panel as on a page of its theme, on a ${theme} page`, async ({
    page,
  }) => {
    await open(page, theme);
    const panels = {
      light: await sampleLook(page, '.sg-panel[data-theme="light"]'),
      dark: await sampleLook(page, '.sg-panel[data-theme="dark"]'),
    };
    for (const name of THEMES) {
      await open(page, name, '/applying/');
      expect(panels[name], name).toEqual(await sampleLook(page, 'main'));
    }
    expect(panels.light).not.toEqual(panels.dark);
  });
}

test("the kit takes Starlight's colors, and a site's own .sg-theme wins", async ({ page }) => {
  await open(page, 'dark');
  const accent = () =>
    page
      .locator('.sg-app')
      .evaluate((el) => getComputedStyle(el).getPropertyValue('--sg-accent').trim());
  expect(await accent()).toBe('#ffb3be');
  await page.addStyleTag({ content: '.sg-theme { --sg-accent: #00ff00 }' });
  expect(await accent()).toBe('#00ff00');
});

test("the sidebar has a link to the site, and a toggle that Starlight's pages follow", async ({
  page,
}) => {
  // Not open(), which sets the theme again on every page.
  await page.goto('/style-guide/');
  const links = page.getByRole('navigation', { name: 'Site', exact: true }).getByRole('link');
  await expect(links).toHaveText(['Manual']);

  const toggle = page.getByRole('switch', { name: 'Page dark theme' });
  await expect(toggle).not.toBeChecked();
  await toggle.click();
  await expect(toggle).toBeChecked();
  await links.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test("the Examples control moves in the same time as the page's own toggle", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, 'light');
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

test('"Back to top" goes to the very top with no introduction', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 500 });
  await open(page, 'light');
  await expect(page.locator('.sg-app')).toHaveAttribute('data-sg-smooth', '');
  const main = page.locator('.sg-main');
  await main.evaluate((el) => el.scrollTo({ top: 1e6, behavior: 'instant' }));
  const button = page.getByRole('button', { name: 'Back to top', exact: true });
  await button.click();
  await expect.poll(() => main.evaluate((el) => el.scrollTop)).toBe(0);
  await expect(button).toBeHidden();
});
