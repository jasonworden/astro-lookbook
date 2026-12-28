// @vitest-environment node
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('has no nested block that a build moves above the reset', () => {
  const css = readFileSync(new URL('./kit.css', import.meta.url), 'utf-8');
  // Comments may name it, as the one that explains this does.
  expect(css.replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(/&\s*\{/);
});
