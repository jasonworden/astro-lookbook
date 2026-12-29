import { type Page, test } from '@playwright/test';

type Theme = 'light' | 'dark';

interface Example {
  /** What the package calls itself. */
  kit: string;
  /** Turns a theme on, as each of the site's pages does. It runs in the page. */
  setTheme: (theme: Theme) => void;
  /** Takes off whatever says which theme the page has. */
  clearTheme: () => void;
}

const vitepress: Example = {
  kit: 'VitePress Lookbooklet',
  // VitePress itself has no class for light, but /stress/ does.
  setTheme: (theme) => (document.documentElement.className = theme),
  clearTheme: () => document.documentElement.classList.remove('dark'),
};

/** What the tests in this folder need to know of each example, by the project that runs them on it. */
const EXAMPLES: Record<string, Example> = {
  'basic-shared': {
    kit: 'Astro Lookbooklet',
    // /stress/ goes by the class, and the other pages by the attribute.
    setTheme: (theme) => {
      document.documentElement.className = theme;
      document.documentElement.dataset.theme = theme;
    },
    clearTheme: () => document.documentElement.removeAttribute('data-theme'),
  },
  'vitepress-shared': vitepress,
  'vitepress-2-shared': vitepress,
};

/** The example that the running test is about. */
export function example(): Example {
  const { name } = test.info().project;
  const found = EXAMPLES[name];
  if (!found) throw new Error(`e2e/example.ts has nothing about the project ${name}`);
  return found;
}

/** Shows the page in a theme. */
export async function setTheme(page: Page, theme: Theme): Promise<void> {
  await page.evaluate(example().setTheme, theme);
}
