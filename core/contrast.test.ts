import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  contrastHint,
  contrastRatio,
  fillContrastBadges,
  fillHexValues,
  parseAlpha,
  parseRgb,
  toHex,
} from './contrast';
import { Run } from './lifecycle';

describe('parseRgb', () => {
  it('reads rgb(), rgba() and hex', () => {
    expect(parseRgb('rgb(0, 229, 197)')).toEqual([0, 229, 197]);
    expect(parseRgb('rgba(255, 80, 150, 0.5)')).toEqual([255, 80, 150]);
    expect(parseRgb('#007a66')).toEqual([0, 122, 102]);
    expect(parseRgb('#fff')).toEqual([255, 255, 255]);
  });

  it('reads what color-mix() computes to', () => {
    expect(parseRgb('color(srgb 0 0.4 1 / 0.14)')).toEqual([0, 102, 255]);
    expect(parseRgb('color(srgb 1 1 1)')).toEqual([255, 255, 255]);
    expect(parseRgb('color(srgb none 1e-7 1)')?.map(Math.round)).toEqual([0, 0, 255]);
  });

  it('returns undefined for anything else', () => {
    expect(parseRgb('oklch(50% 0.1 180)')).toBeUndefined();
  });
});

describe('parseAlpha', () => {
  it('reads alpha from every form', () => {
    expect(parseAlpha('color(srgb 0 0.4 1 / 0.14)')).toBe(0.14);
    expect(parseAlpha('rgba(1, 2, 3, 0.5)')).toBe(0.5);
    expect(parseAlpha('rgb(1 2 3 / 50%)')).toBe(0.5);
    expect(parseAlpha('rgb(1, 2, 3)')).toBe(1);
  });
});

describe('contrastRatio', () => {
  it('matches WCAG for black on white, either order', () => {
    expect(contrastRatio([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 5);
    expect(contrastRatio([255, 255, 255], [0, 0, 0])).toBeCloseTo(21, 5);
  });

  it('keeps the light-theme brand pairs at AA', () => {
    const white: [number, number, number] = [255, 255, 255];
    expect(contrastRatio(parseRgb('#007a66')!, white)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(parseRgb('#d10060')!, white)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(parseRgb('#00a088')!, parseRgb('#fafafa')!)).toBeGreaterThanOrEqual(3);
  });
});

describe('fillContrastBadges', () => {
  let run: Run;
  beforeEach(() => (run = new Run()));
  afterEach(() => run.stop());

  it('writes the ratio and whether it passes', () => {
    document.body.innerHTML = `
      <div class="sg-theme" style="background-color: #ffffff; --fg: #000000">
        <span data-contrast data-fg="--fg" data-bg="panel" data-min="4.5"></span>
      </div>`;
    fillContrastBadges(document, run);
    const badge = document.querySelector<HTMLElement>('[data-contrast]')!;
    expect(badge.textContent).toBe('AA 21.0:1');
    expect(badge.dataset.pass).toBe('true');
  });

  it('writes only the number when it is short, as in a palette', () => {
    document.body.innerHTML = `
      <div class="sg-theme" style="background-color: #ffffff; --fg: #000000; --faint: #cccccc">
        <button data-contrast data-short data-fg="--fg" data-bg="panel" data-min="4.5"></button>
        <button data-contrast data-short data-fg="--faint" data-bg="panel" data-min="4.5"></button>
      </div>`;
    fillContrastBadges(document, run);
    const badges = [...document.querySelectorAll<HTMLElement>('[data-contrast]')];
    expect(badges.map((badge) => badge.textContent)).toEqual(['21.0', '1.6']);
    expect(badges.map((badge) => badge.dataset.pass)).toEqual(['true', 'false']);
  });

  it('explains the badge in the tip beside it', () => {
    document.body.innerHTML = `
      <div class="sg-theme" style="background-color: #ffffff; --fg: #000000">
        <button data-contrast data-fg="--fg" data-bg="panel" data-min="4.5"></button>
        <span class="sg-tip" popover="manual"></span>
      </div>`;
    fillContrastBadges(document, run);
    expect(document.querySelector('.sg-tip')!.textContent).toBe(
      "AA: Readable at any size. Measured 21.0:1, above the 4.5:1 normal text needs, so it's safe for body copy and small labels. AA is WCAG's standard pass mark, the level most sites and accessibility laws require.",
    );
  });

  it('describes each badge by its own tip', () => {
    const badge =
      '<button data-contrast data-fg="--fg" data-min="4.5"></button><span class="sg-tip" popover="manual"></span>';
    document.body.innerHTML = `
      <div class="sg-theme" style="background-color: #ffffff; --fg: #000000">${badge}${badge}</div>`;
    fillContrastBadges(document, run);
    const tips = [...document.querySelectorAll('[data-contrast]')].map((el) =>
      document.getElementById(el.getAttribute('aria-describedby')!),
    );
    expect(tips).toEqual([...document.querySelectorAll('.sg-tip')]);
  });

  it('keeps the whole sentence when the ratio matches the minimum it names', () => {
    // #767676 on white is 4.54:1, which reads "4.5:1", the same as the minimum in the sentence.
    document.body.innerHTML = `
      <div class="sg-theme" style="background-color: #ffffff; --fg: #767676">
        <button data-contrast data-fg="--fg" data-bg="panel" data-min="4.5"></button>
        <span class="sg-tip" popover="manual"></span>
      </div>`;
    fillContrastBadges(document, run);
    expect(document.querySelector('.sg-tip')!.textContent).toContain(
      "Measured 4.5:1, above the 4.5:1 normal text needs, so it's safe for body copy and small labels.",
    );
  });
});

describe('reading the colors', () => {
  it('changes nothing on the page between the first read and the last', () => {
    // A change there has the browser work out every style on the page again, once for each color.
    const run = new Run();
    document.body.innerHTML =
      '<div class="sg-theme">' +
      '<span><button data-contrast data-fg="--a" data-bg="--b">–</button></span>'.repeat(3) +
      '<span><span data-hex-text="--a" hidden></span></span>'.repeat(3) +
      '</div>';
    const pages: string[] = [];
    const read = window.getComputedStyle.bind(window);
    const spy = vi.spyOn(window, 'getComputedStyle').mockImplementation((el) => {
      pages.push(document.body.innerHTML);
      return read(el);
    });
    try {
      fillContrastBadges(document, run);
      expect(pages).toHaveLength(9);
      expect(new Set(pages).size).toBe(1);
      pages.length = 0;
      fillHexValues(document, run);
      expect(pages).toHaveLength(3);
      expect(new Set(pages).size).toBe(1);
    } finally {
      spy.mockRestore();
      run.stop();
    }
    // The probes are gone.
    expect(document.querySelectorAll('.sg-theme > span > *')).toHaveLength(6);
  });
});

describe('contrastHint', () => {
  it('names the level and the ratio for each use', () => {
    expect(contrastHint(5.1, 4.5, 'AA')).toMatchObject({ pass: true, badge: 'AA 5.1:1' });
    expect(contrastHint(3.4, 3, 'AA large')).toMatchObject({
      pass: true,
      badge: 'AA large 3.4:1',
      label: 'AA large',
      title: 'Big text only',
    });
    expect(contrastHint(3.6, 3, 'Graphics')).toMatchObject({
      pass: true,
      badge: 'Graphics 3.6:1',
      title: 'Passes for logos and icons',
    });
  });

  it('shows only the ratio when a pair fails, and says why', () => {
    const text = contrastHint(2.1, 4.5, 'AA');
    expect(text).toMatchObject({
      pass: false,
      badge: '2.1:1',
      label: 'Fails',
      title: 'Too faint for text',
    });
    expect(text.body).toContain('4.5:1');
    expect(contrastHint(2.1, 3, 'Graphics').title).toBe('Too faint for a graphic');
  });

  it('gives decoration its ratio, with no minimum to fail', () => {
    const hint = contrastHint(1.3, 4.5, 'Decorative');
    expect(hint).toMatchObject({ pass: true, badge: 'Decorative 1.3:1', title: 'Not for text' });
    expect(hint.body).toContain(hint.ratio);
  });

  it("doesn't round a failing ratio up to the minimum", () => {
    expect(contrastHint(4.47, 4.5, 'AA')).toMatchObject({
      pass: false,
      badge: '4.47:1',
      ratio: '4.47:1',
    });
    expect(contrastHint(2.96, 3, 'Graphics').badge).toBe('2.96:1');
  });
});

describe('toHex', () => {
  it('writes six digits, or eight when see-through', () => {
    expect(toHex([0, 122, 102])).toBe('#007a66');
    expect(toHex([10, 69, 64], 191)).toBe('#0a4540bf');
  });

  it("writes the hex of Chrome's computed string for a see-through color-mix", () => {
    const tint = 'color(srgb 0 0.478431 0.4 / 0.08)';
    expect(toHex(parseRgb(tint)!, parseAlpha(tint) * 255)).toBe('#007a6614');
  });
});
