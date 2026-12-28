import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Run } from './lifecycle';
import { initTips } from './tip';

let run: Run;
let attachTip: ReturnType<typeof initTips>;

beforeEach(() => {
  run = new Run();
  attachTip = initTips(run);
  // happy-dom has no popovers, so a tip's `data-open` stands in for the browser's own state.
  const matches = HTMLElement.prototype.matches;
  Object.assign(HTMLElement.prototype, {
    showPopover(this: HTMLElement) {
      this.dataset.open = '';
    },
    hidePopover(this: HTMLElement) {
      delete this.dataset.open;
    },
  });
  vi.spyOn(HTMLElement.prototype, 'matches').mockImplementation(function (
    this: HTMLElement,
    selector: string,
  ) {
    return selector === ':popover-open' ? 'open' in this.dataset : matches.call(this, selector);
  });
});

afterEach(() => {
  run.stop();
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

function makeTip(): { trigger: HTMLElement; tip: HTMLElement } {
  const trigger = document.createElement('button');
  const tip = document.createElement('span');
  tip.popover = 'manual';
  document.body.append(trigger, tip);
  attachTip(trigger, tip);
  return { trigger, tip };
}

const isOpen = (tip: HTMLElement) => 'open' in tip.dataset;

describe('attachTip', () => {
  it('opens on a click, stays open when the pointer leaves, and closes on a second click', () => {
    vi.useFakeTimers();
    const { trigger, tip } = makeTip();

    trigger.click();
    trigger.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
    vi.runAllTimers();
    expect(isOpen(tip)).toBe(true);

    trigger.click();
    expect(isOpen(tip)).toBe(false);
    vi.useRealTimers();
  });

  it('closes on Escape, and the next click opens it again', () => {
    const { trigger, tip } = makeTip();

    trigger.click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(isOpen(tip)).toBe(false);

    trigger.click();
    expect(isOpen(tip)).toBe(true);
  });

  it('closes the open tip when another opens', () => {
    const first = makeTip();
    const second = makeTip();

    first.trigger.click();
    second.trigger.click();

    expect(isOpen(first.tip)).toBe(false);
    expect(isOpen(second.tip)).toBe(true);
  });

  it('points each tip at its own trigger', () => {
    const { trigger, tip } = makeTip();
    const other = makeTip();

    trigger.click();

    const anchor = trigger.style.getPropertyValue('anchor-name');
    expect(anchor).toMatch(/^--/);
    expect(tip.style.getPropertyValue('position-anchor')).toBe(anchor);
    expect(other.trigger.style.getPropertyValue('anchor-name')).not.toBe(anchor);
  });
});
