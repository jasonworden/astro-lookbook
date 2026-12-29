// @vitest-environment node
import { readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import postcss, { type AtRule, type Rule } from 'postcss';
import { describe, expect, it } from 'vitest';
import { forSlots, isBaseStyle } from './slots.js';

const NOT_IN_SLOTS =
  ':where(:not(:is(.sg-logo, .sg-actions, .sg-links, .sg-intro, .sg-note, .sg-footer-site) *))';

const SPACE_NOT_IN_SLOTS =
  '*:where(:not(:is(.sg-logo, .sg-actions, .sg-links, .sg-intro, .sg-note, .sg-footer-site) ' +
  ':is(h1, h2, h3, h4, h5, h6, p, ol, ul, dl, dd, pre, hr)))';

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
    expect(forSlots('p { margin: 0; }\na { color: inherit; text-decoration: inherit; }')).toContain(
      `a${NOT_IN_SLOTS} { color: inherit;`,
    );
  });

  it('keeps the space that a rule for everything takes, and leaves the rest of that rule', () => {
    const css = forSlots(
      '@layer base {\n  *, ::before { box-sizing: border-box; margin: 0; padding: 0; border: 0 solid; }\n}',
    )!;
    const [layer] = postcss.parse(css).nodes as [AtRule];
    const [all, space, lines] = layer.nodes as [Rule, Rule, Rule];
    expect(all.selectors).toEqual(['*', '::before']);
    expect(all.nodes.map(String)).toEqual(['box-sizing: border-box']);
    expect(space.selectors).toEqual([SPACE_NOT_IN_SLOTS, '::before']);
    expect(space.nodes.map(String)).toEqual(['margin: 0', 'padding: 0', 'border: 0 solid']);
    // In the layer too, or it would beat what a site has in layers of its own.
    expect(lines.nodes.map(String)).toEqual(['line-height: normal']);
  });

  it.each([
    'a, button { touch-action: manipulation; }',
    // VitePress 2's reset without the part that has the margins, which is what matters most.
    'a { color: inherit; text-decoration: inherit; }',
    '* { box-sizing: border-box; }',
  ])('says so when it finds no reset of margins: %s', (css) => {
    expect(forSlots(css)).toBeUndefined();
  });

  it('leaves the rest alone', () => {
    const css =
      'html.dark { color: red; }\nbutton, p a, .h1 { margin: 0; }\np { overflow-wrap: break-word; }';
    const reset = 'p { margin: 0; }\n';
    const changed = `p${NOT_IN_SLOTS} { margin: 0; }\n`;
    expect(forSlots(reset + css)!.startsWith(changed + css)).toBe(true);
  });

  // So that a new version of VitePress can't undo this without a test that fails.
  describe.each([
    ['1', 'vitepress'],
    ['2', 'vitepress-2'],
  ])("VitePress %s's own file", (major, name) => {
    const manifest = createRequire(import.meta.url).resolve(`${name}/package.json`);
    const { version } = JSON.parse(readFileSync(manifest, 'utf-8')) as { version: string };
    // An installed copy is always in a folder called `vitepress`, as pnpm's own copy is here.
    const file = join(realpathSync(dirname(manifest)), 'dist/client/theme-default/styles/base.css');
    const changed = postcss.parse(forSlots(readFileSync(file, 'utf-8'))!);

    it('is the one that this is about', () => {
      expect(version.split('.')[0]).toBe(major);
      expect(isBaseStyle(file)).toBe(true);
    });

    it('has nothing left that takes the look of text in slots away', () => {
      const text = /^(?:h[1-6]|p|ol|ul|a|hr)$/;
      const left = new Set<string>();
      const kept = new Set<string>();
      changed.walkRules((rule) => {
        for (const selector of rule.selectors) {
          if (selector.endsWith(NOT_IN_SLOTS)) kept.add(selector.slice(0, -NOT_IN_SLOTS.length));
          else if (text.test(selector) || selector === '*') {
            rule.walkDecls(({ prop, parent }) => {
              // For readers who want no motion.
              if ((parent?.parent as AtRule | undefined)?.name !== 'media') left.add(prop);
            });
          }
        }
      });
      expect([...left].sort()).toEqual(
        major === '1'
          ? ['box-sizing', 'overflow-wrap', 'touch-action']
          : ['box-sizing', 'overflow-wrap'],
      );
      const names = ['a', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ol', 'ul'];
      expect([...kept].sort()).toEqual([...names, major === '1' ? 'p' : 'hr'].sort());
    });
  });
});
