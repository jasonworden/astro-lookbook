import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { Run } from './lifecycle';
import { initSampleWidths } from './sample-width';

const story = `
  <section data-sg-width="mobile">
    <div data-sg-widths hidden>
      <button data-sg-choose-width="desktop" aria-pressed="false"><b>Desktop</b></button>
      <button data-sg-choose-width="mobile" aria-pressed="true">Mobile</button>
    </div>
  </section>`;

let run: Run;
beforeEach(() => (run = new Run()));
afterEach(() => {
  run.stop();
  document.body.innerHTML = '';
});

describe('initSampleWidths', () => {
  it('unhides the buttons, and changes only the story they are in', () => {
    document.body.innerHTML = `<div class="sg-app">${story}${story}</div>`;
    initSampleWidths(document.querySelector<HTMLElement>('.sg-app')!, run);
    const [first, second] = [...document.querySelectorAll<HTMLElement>('section')];
    const pressed = () => first!.querySelector('[aria-pressed="true"]')!.textContent;

    expect(document.querySelectorAll('[hidden]')).toHaveLength(0);
    first!.querySelector('b')!.click();
    expect(first!.dataset.sgWidth).toBe('desktop');
    expect(pressed()).toBe('Desktop');
    expect(second!.dataset.sgWidth).toBe('mobile');

    first!.querySelector<HTMLElement>('[data-sg-choose-width="mobile"]')!.click();
    expect(first!.dataset.sgWidth).toBe('mobile');
    expect(pressed()).toBe('Mobile');
  });
});
