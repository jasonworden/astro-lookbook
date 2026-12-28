// @vitest-environment node
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import postcss from 'postcss';
import { describe, expect, it } from 'vitest';
import { forSlots, isBaseStyle } from './slots.js';

const NOT_IN_SLOTS =
  ':where(:not(:is(.sg-logo, .sg-actions, .sg-links, .sg-intro, .sg-note, .sg-footer-site) *))';

describe('isBaseStyle', () => {
  it.each([
    ['/site/node_modules/vitepress/dist/client/theme-default/styles/base.css', true],
    ['/x/vitepress/dist/client/theme-default/styles/base.css?direct', true],
    ['/x/vitepress/dist/client/theme-default/styles/vars.css', false],
    ['/site/.vitepress/theme/styles/base.css', false],
  ])('%s: %s', (id, is) => expect(isBaseStyle(id)).toBe(is));
});

describe('forSlots', () => {
  it('keeps the reset of text away from the slots, at the weight it had', () => {
    const css = forSlots('h1,\nh2,\np { margin: 0; }\nol, ul { margin: 0; }');
    expect(css).toContain(
      `h1${NOT_IN_SLOTS},\nh2${NOT_IN_SLOTS},\np${NOT_IN_SLOTS} { margin: 0; }`,
    );
    expect(css).toContain(`ol${NOT_IN_SLOTS}, ul${NOT_IN_SLOTS} { margin: 0; }`);
  });

  it('keeps the reset of links away too', () => {
    expect(forSlots('a { color: inherit; text-decoration: inherit; }')).toContain(
      `a${NOT_IN_SLOTS} { color: inherit;`,
    );
  });

  it('says so when it finds nothing', () => {
    expect(forSlots('a, button { touch-action: manipulation; }')).toBeUndefined();
  });

  it('leaves the rest alone', () => {
    const css =
      'html.dark { color: red; }\nbutton, p a, .h1 { margin: 0; }\np { overflow-wrap: break-word; }';
    const reset = 'p { margin: 0; }\n';
    const changed = `p${NOT_IN_SLOTS} { margin: 0; }\n`;
    expect(forSlots(reset + css)!.startsWith(changed + css)).toBe(true);
  });

  // So that a new version of VitePress can't undo this without a test that fails.
  it("finds what it changes in VitePress's own file", () => {
    const vitepress = dirname(createRequire(import.meta.url).resolve('vitepress/package.json'));
    const file = join(vitepress, 'dist/client/theme-default/styles/base.css');
    expect(isBaseStyle(file)).toBe(true);
    const kept = new Set<string>();
    const reset = new Set<string>();
    postcss.parse(forSlots(readFileSync(file, 'utf-8'))!).walkRules((rule) => {
      for (const selector of rule.selectors) {
        if (selector.endsWith(NOT_IN_SLOTS)) kept.add(selector.slice(0, -NOT_IN_SLOTS.length));
        else if (/^(?:h[1-6]|p|ol|ul|a)$/.test(selector)) {
          rule.walkDecls(({ prop }) => void reset.add(prop));
        }
      }
    });
    expect([...reset]).toEqual(['touch-action', 'overflow-wrap']);
    expect([...kept].sort()).toEqual(['a', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ol', 'p', 'ul']);
  });
});
