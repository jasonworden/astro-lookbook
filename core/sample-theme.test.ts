import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Run } from './lifecycle';
import { initSampleTheme, shownPanels } from './sample-theme';
import type { Theme } from './themes';

const WIDE = '(min-width: 70rem)';
const DARK = '(prefers-color-scheme: dark)';

let wide = true;
let pageTheme: Theme = 'light';
let listeners: Record<string, () => void> = {};
let run: Run;

const sameTurn = (update: () => void) => update();
const getPageTheme = () => pageTheme;

function makeApp(): HTMLElement {
  document.body.innerHTML = `
    <div class="sg-app">
      <div data-sg-samples hidden>
        <button data-sg-choose="light" aria-pressed="false">Light</button>
        <button data-sg-choose="dark" aria-pressed="false">Dark</button>
        <button data-sg-choose="both" aria-pressed="false">Both</button>
        <button data-sg-switch role="switch" aria-checked="false">Light Dark</button>
      </div>
    </div>`;
  return document.querySelector<HTMLElement>('.sg-app')!;
}

const getSwitch = (app: HTMLElement) => app.querySelector<HTMLElement>('[data-sg-switch]')!;
const checked = (app: HTMLElement) => getSwitch(app).getAttribute('aria-checked');
const pressed = (app: HTMLElement) =>
  [...app.querySelectorAll<HTMLElement>('[aria-pressed="true"]')].map((b) => b.dataset.sgChoose);

beforeEach(() => {
  wide = true;
  pageTheme = 'light';
  listeners = {};
  run = new Run();
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return wide;
    },
    addEventListener: (_: string, listener: () => void) => (listeners[query] = listener),
  }));
});

afterEach(() => {
  run.stop();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
  document.documentElement.removeAttribute('class');
});

describe('shownPanels', () => {
  it('shows both where they fit, and the page theme where they do not', () => {
    expect(shownPanels('both', true, 'dark')).toBe('both');
    expect(shownPanels('both', false, 'dark')).toBe('dark');
    expect(shownPanels('both', false, 'light')).toBe('light');
  });

  it('keeps a theme that was picked, whatever the width', () => {
    expect(shownPanels('light', true, 'dark')).toBe('light');
    expect(shownPanels('light', false, 'dark')).toBe('light');
  });
});

describe('initSampleTheme', () => {
  it('starts on both and unhides the control', () => {
    const app = makeApp();
    initSampleTheme(app, run, sameTurn, getPageTheme);
    expect(app.dataset.sgShow).toBe('both');
    expect(pressed(app)).toEqual(['both']);
    expect(app.querySelector<HTMLElement>('[data-sg-samples]')!.hidden).toBe(false);
  });

  it('shows the picked theme, through the function it is given', () => {
    const app = makeApp();
    const change = vi.fn(sameTurn);
    initSampleTheme(app, run, change, getPageTheme);
    app.querySelector<HTMLElement>('[data-sg-choose="dark"]')!.click();
    expect(app.dataset.sgShow).toBe('dark');
    expect(pressed(app)).toEqual(['dark']);
    expect(change).toHaveBeenCalledTimes(2);
  });

  it('falls back to the page theme when the window narrows', () => {
    pageTheme = 'dark';
    const app = makeApp();
    initSampleTheme(app, run, sameTurn, getPageTheme);
    wide = false;
    listeners[WIDE]!();
    expect(app.dataset.sgShow).toBe('dark');

    wide = true;
    listeners[WIDE]!();
    expect(app.dataset.sgShow).toBe('both');
  });

  it('changes to the other theme each time the switch is pressed, starting from the page theme', () => {
    wide = false;
    pageTheme = 'dark';
    const app = makeApp();
    const change = vi.fn(sameTurn);
    initSampleTheme(app, run, change, getPageTheme);
    expect(checked(app)).toBe('true');

    getSwitch(app).click();
    expect(app.dataset.sgShow).toBe('light');
    expect(checked(app)).toBe('false');
    getSwitch(app).click();
    expect(app.dataset.sgShow).toBe('dark');
    expect(checked(app)).toBe('true');
    expect(change).toHaveBeenCalledTimes(3);
  });

  it('keeps a theme picked with the switch when the window widens', () => {
    wide = false;
    const app = makeApp();
    initSampleTheme(app, run, sameTurn, getPageTheme);
    getSwitch(app).click();
    wide = true;
    listeners[WIDE]!();
    expect(pressed(app)).toEqual(['dark']);
  });

  it('follows the page theme, whichever attribute sets it', async () => {
    wide = false;
    const app = makeApp();
    initSampleTheme(app, run, sameTurn, getPageTheme);
    expect(app.dataset.sgShow).toBe('light');

    pageTheme = 'dark';
    document.documentElement.className = 'dark';
    await vi.waitFor(() => expect(app.dataset.sgShow).toBe('dark'));
  });

  it("follows the system's theme, which changes no attribute", () => {
    wide = false;
    const app = makeApp();
    initSampleTheme(app, run, sameTurn, getPageTheme);

    pageTheme = 'dark';
    listeners[DARK]!();
    expect(app.dataset.sgShow).toBe('dark');
  });
});
