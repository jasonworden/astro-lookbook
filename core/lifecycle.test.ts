import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { startLookbooklet } from './app';

const badge = `
  <button class="sg-badge" data-contrast data-fg="--fg" data-bg="panel" data-min="4.5">–</button>
  <span class="sg-tip" role="tooltip" popover="manual"></span>`;

const panel = (theme: string) => `
  <div class="sg-panel sg-theme" data-sg-panel="${theme}">
    <div class="sg-sample"><div class="sg-canvas">A ${theme} sample</div></div>
  </div>`;

/** The least of StyleGuide.astro's HTML that has every part the core runs. */
const page = `
  <div class="sg-app sg-theme" style="--fg: #000000">
    <header class="sg-sidebar" id="sg-sidebar" popover>
      <button type="button" data-sg-search-open hidden>Search <kbd data-sg-search-key></kbd></button>
      <nav class="sg-nav">
        <a class="sg-nav-link" href="#colors" data-sg-group="Basics">Colors</a>
        <a class="sg-nav-link" href="#card" data-sg-group="Basics">Card</a>
      </nav>
    </header>
    <div class="sg-toolbar">
      <button class="sg-menu" type="button">Sections</button>
      <button class="sg-collapse" type="button" aria-expanded="true" title="Hide sidebar" data-sg-collapse hidden>
        Sidebar
      </button>
      <span data-sg-crumb-group></span><span data-sg-crumb-title>Colors</span>
      <div class="sg-samples" data-sg-samples hidden>
        <button type="button" data-sg-choose="light" aria-pressed="false">Light</button>
        <button type="button" data-sg-choose="dark" aria-pressed="false">Dark</button>
        <button type="button" data-sg-choose="both" aria-pressed="false">Both</button>
        <button type="button" role="switch" aria-checked="false" data-sg-switch>Dark</button>
      </div>
    </div>
    <main class="sg-main" id="main" tabindex="-1">
      <h1>Style guide</h1>
      <section class="sg-story" data-sg-story="Colors" data-sg-id="colors">
        <h3 class="sg-title" id="colors">Colors</h3>
        ${badge}${badge}
        <button class="sg-hex" data-hex="--fg" type="button" hidden></button>
      </section>
      <section class="sg-story" data-sg-story="Card" data-sg-id="card" data-sg-width="mobile">
        <h3 class="sg-title" id="card">Card</h3>
        <div class="sg-widths" data-sg-widths hidden>
          <button type="button" data-sg-choose-width="desktop" aria-pressed="false">Desktop</button>
          <button type="button" data-sg-choose-width="mobile" aria-pressed="true">Mobile</button>
        </div>
        <div class="sg-panels">${panel('light')}${panel('dark')}</div>
      </section>
      <button class="sg-top" type="button" data-sg-top hidden>Back to top</button>
    </main>
    <dialog class="sg-search" data-sg-search>
      <input class="sg-search-input" type="text" aria-expanded="false" />
      <button class="sg-search-close" type="button">Close search</button>
      <p class="sg-search-status" role="status"></p>
      <div class="sg-search-list" role="listbox"></div>
    </dialog>
  </div>`;

/** Every listener that's on, by its target and type, and the observers that are watching. */
let listeners: string[] = [];
let observers = new Set<RecordedObserver>();
let frames: (() => void)[] = [];
let fontsReady: () => void;
let copied: () => void;
let writeText: ReturnType<typeof vi.fn>;

const targetNames = new Map<EventTarget, string>();

function nameOf(target: EventTarget): string {
  if (target instanceof Element) return target.className || target.localName;
  return targetNames.get(target) ?? 'something else';
}

/** Where happy-dom defines `addEventListener` for everything but the window, which has its own. */
function listenerPrototype(): EventTarget {
  let prototype = EventTarget.prototype;
  while (!Object.hasOwn(prototype, 'addEventListener')) {
    prototype = Object.getPrototypeOf(prototype) as EventTarget;
  }
  return prototype;
}

/** On the prototype, so that a listener on any element counts too. */
function recordListeners(): void {
  const live: { target: EventTarget; type: string; listener: unknown }[] = [];
  const update = () => {
    listeners = live
      // How the recording itself, and happy-dom, hear that a run stops.
      .filter(({ target }) => !(target instanceof AbortSignal))
      .map(({ target, type }) => `${nameOf(target)} ${type}`);
  };
  const drop = (target: EventTarget, type: string, listener: unknown) => {
    const at = live.findIndex(
      (entry) => entry.target === target && entry.type === type && entry.listener === listener,
    );
    if (at >= 0) live.splice(at, 1);
    update();
  };
  for (const owner of [listenerPrototype(), window]) {
    const { addEventListener, removeEventListener } = owner;
    vi.spyOn(owner, 'addEventListener').mockImplementation(function (
      // A bare `addEventListener(…)`, which is the window's, has no `this`.
      this: EventTarget | undefined,
      type,
      listener,
      options,
    ) {
      const target = this ?? window;
      live.push({ target, type, listener });
      update();
      addEventListener.call(target, type, listener, options);
      if (typeof options !== 'object') return;
      options.signal?.addEventListener('abort', () => drop(target, type, listener));
    });
    vi.spyOn(owner, 'removeEventListener').mockImplementation(function (
      this: EventTarget | undefined,
      type,
      listener,
      options,
    ) {
      const target = this ?? window;
      drop(target, type, listener);
      removeEventListener.call(target, type, listener, options);
    });
  }
}

abstract class RecordedObserver {
  abstract readonly kind: string;
  constructor(readonly report: (changes: object[]) => void) {}
  observe() {
    observers.add(this);
  }
  disconnect() {
    observers.delete(this);
  }
}

const recordedTarget = <T extends object>(name: string, values: T) => {
  const target = Object.assign(new EventTarget(), values);
  targetNames.set(target, name);
  return target;
};

const find = (selector: string) => document.querySelector<HTMLElement>(selector)!;
const findAll = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];

/** What the browser shows, which happy-dom doesn't know: `data-open` stands in for a popover's state. */
function fakePopovers(): void {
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
}

function setReadyState(value: DocumentReadyState): void {
  Object.defineProperty(document, 'readyState', { value, configurable: true });
}

beforeEach(() => {
  vi.useFakeTimers();
  listeners = [];
  observers = new Set();
  frames = [];
  writeText = vi.fn(() => new Promise<void>((resolve) => (copied = resolve)));

  document.body.innerHTML = page;
  fakePopovers();
  setReadyState('complete');
  const ready = new Promise<void>((resolve) => (fontsReady = resolve));
  Object.defineProperty(document, 'fonts', { value: { ready }, configurable: true });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    clearRect: () => {},
    fillRect: () => {},
    getImageData: () => ({ data: [0, 0, 0, 255] }),
  } as unknown as RenderingContext);

  targetNames.clear();
  targetNames.set(document, 'document').set(window, 'window');
  recordListeners();
  vi.stubGlobal('matchMedia', (query: string) => recordedTarget(query, { matches: true }));
  vi.stubGlobal('visualViewport', recordedTarget('viewport', { scale: 1, height: 600 }));
  for (const name of ['ResizeObserver', 'IntersectionObserver', 'MutationObserver']) {
    vi.stubGlobal(
      name,
      class extends RecordedObserver {
        readonly kind = name;
      },
    );
  }
  vi.stubGlobal('requestAnimationFrame', (frame: () => void) => frames.push(frame));
  vi.stubGlobal('navigator', { platform: 'MacIntel', clipboard: { writeText } });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Reflect.deleteProperty(document, 'readyState');
  Reflect.deleteProperty(document, 'fonts');
  document.body.innerHTML = '';
});

/** Uses every part of the app, and leaves the drawer, the search and a tip open. */
async function useEverything(): Promise<void> {
  fontsReady();
  await vi.advanceTimersByTimeAsync(0);
  find('[data-sg-choose="dark"]').click();
  find('[data-sg-choose-width="desktop"]').click();
  find('[data-sg-collapse]').click();
  find('.sg-nav-link[href="#card"]').click();
  find('[data-hex]').click();
  await vi.advanceTimersByTimeAsync(0);
  copied();
  await vi.advanceTimersByTimeAsync(0);
  find('[data-contrast]').click();
  find('.sg-sidebar').showPopover();
  find('[data-sg-search-open]').click();
  const input = document.querySelector<HTMLInputElement>('.sg-search-input')!;
  input.value = 'nothing like this';
  input.dispatchEvent(new Event('input'));
}

describe('importing the core', () => {
  it('does nothing to the page', async () => {
    const drawn = document.body.innerHTML;
    vi.resetModules();
    const modules = import.meta.glob(['./*.ts', '!./*.test.ts']);
    expect(Object.keys(modules)).toContain('./app.ts');
    await Promise.all(Object.values(modules).map((load) => load()));

    expect(document.body.innerHTML).toBe(drawn);
    expect(listeners).toEqual([]);
    expect(observers.size).toBe(0);
  });
});

describe('startLookbooklet', () => {
  it('leaves no listener or observer behind, however often it starts', async () => {
    for (let round = 0; round < 3; round++) {
      const stop = startLookbooklet(find('.sg-app'));
      expect(listeners).toContain('document keydown');
      expect(listeners).toContain('window keydown');
      expect(listeners).toContain('(prefers-color-scheme: dark) change');
      expect(listeners).toContain('viewport resize');
      expect(listeners).toContain('sg-main scroll');
      expect(listeners).toContain('sg-badge click');
      // The content's size, two samples' sizes, the page's title and the page's theme.
      expect(observers.size).toBe(5);
      if (round === 1) await useEverything();
      stop();
      expect(listeners).toEqual([]);
      expect(observers.size).toBe(0);
    }
  });

  it('stops waiting for the page to load', () => {
    setReadyState('interactive');
    const stop = startLookbooklet(find('.sg-app'));
    expect(listeners).toContain('window load');
    stop();
    expect(listeners).toEqual([]);
  });

  it('puts the page back as it was drawn, and can stop twice', async () => {
    const app = find('.sg-app');
    const drawn = app.outerHTML;
    const stop = startLookbooklet(app);
    await useEverything();
    // So that the comparison below is worth something.
    expect(app.dataset.sgShow).toBe('dark');
    expect(app.hasAttribute('data-sg-smooth')).toBe(true);
    expect(app.dataset.sgSidebar).toBe('hidden');
    expect(find('[data-sg-width]').dataset.sgWidth).toBe('desktop');
    expect(find('[data-hex]').textContent).toBe('copied');
    expect(find('dialog').hasAttribute('open')).toBe(true);
    expect(findAll('.sg-sidebar[data-open], .sg-tip[data-open]')).toHaveLength(2);
    expect(find('.sg-search-status').textContent).toContain('nothing like this');

    stop();
    expect(app.outerHTML).toBe(drawn);
    expect(document.querySelector<HTMLInputElement>('.sg-search-input')!.value).toBe('');

    // What changes after that isn't the core's to undo.
    app.dataset.sgShow = 'light';
    stop();
    expect(app.dataset.sgShow).toBe('light');
  });

  it('puts back the same text nodes, which a framework may hold on to', async () => {
    const nodes = () =>
      findAll('.sg-badge, .sg-tip, .sg-hex, [data-sg-crumb-title]').map((el) => [...el.childNodes]);
    find('.sg-tip').append('Measuring');
    find('.sg-hex').append('#');
    const before = nodes();
    const stop = startLookbooklet(find('.sg-app'));
    await useEverything();
    stop();
    nodes().forEach((after, i) => {
      expect(after).toHaveLength(before[i]!.length);
      after.forEach((node, j) => expect(node).toBe(before[i]![j]));
    });
  });

  it('works the same after a second start', async () => {
    startLookbooklet(find('.sg-app'))();
    startLookbooklet(find('.sg-app'));

    find('[data-hex]').click();
    await vi.advanceTimersByTimeAsync(0);
    expect(writeText).toHaveBeenCalledTimes(1);

    const badges = findAll('[data-contrast]');
    const tips = badges.map((el) => el.getAttribute('aria-describedby'));
    expect(tips).toEqual(findAll('.sg-tip').map((tip) => tip.id));
    expect(new Set(tips).size).toBe(2);
    for (const [i, trigger] of badges.entries()) {
      // Wired twice, a click would open the tip and close it again.
      trigger.click();
      expect(findAll('.sg-tip').map((tip) => 'open' in tip.dataset)).toEqual([i === 0, i === 1]);
    }
  });
});

describe('two runs at once', () => {
  it('starts again on an app that is still running, by stopping the first run', async () => {
    const app = find('.sg-app');
    const drawn = app.outerHTML;
    const stopFirst = startLookbooklet(app);
    const once = listeners.toSorted();
    const stopSecond = startLookbooklet(app);
    expect(listeners.toSorted()).toEqual(once);
    expect(observers.size).toBe(5);

    // The first run is over, so this must not end the second.
    stopFirst();
    expect(listeners.toSorted()).toEqual(once);
    await useEverything();
    expect(writeText).toHaveBeenCalledTimes(1);

    stopSecond();
    expect(app.outerHTML).toBe(drawn);
    expect(listeners).toEqual([]);
    expect(observers.size).toBe(0);
  });

  it('gives the tips of two apps different ids and anchors', () => {
    document.body.insertAdjacentHTML('beforeend', page);
    const stops = findAll('.sg-app').map((app) => startLookbooklet(app));
    const tips = findAll('.sg-tip');
    expect(tips).toHaveLength(4);
    expect(new Set(tips.map((tip) => tip.id)).size).toBe(4);
    const anchors = tips.map((tip) => tip.style.getPropertyValue('position-anchor'));
    expect(new Set(anchors).size).toBe(4);
    for (const stop of stops) stop();
  });
});

describe('what ends after a stop changes nothing', () => {
  let app: HTMLElement;
  let drawn: string;
  let stop: () => void;
  beforeEach(() => {
    app = find('.sg-app');
    drawn = app.outerHTML;
    stop = startLookbooklet(app);
  });

  it('the wait for fonts', async () => {
    vi.stubGlobal('location', { pathname: '/', search: '', hash: '#card' });
    const scroll = vi.spyOn(HTMLElement.prototype, 'scrollIntoView');
    stop();
    fontsReady();
    await vi.advanceTimersByTimeAsync(0);
    expect(app.outerHTML).toBe(drawn);
    expect(scroll).not.toHaveBeenCalled();
  });

  it('a copy, and the moment that "copied" shows', async () => {
    const hex = find('[data-hex]');
    hex.click();
    await vi.advanceTimersByTimeAsync(0);
    copied();
    await vi.advanceTimersByTimeAsync(0);
    expect(hex.textContent).toBe('copied');
    // Not finished when the core stops.
    hex.click();
    await vi.advanceTimersByTimeAsync(0);
    stop();
    copied();
    await vi.runAllTimersAsync();
    expect(app.outerHTML).toBe(drawn);
  });

  it('the delay before a tip opens', async () => {
    find('[data-contrast]').dispatchEvent(
      new PointerEvent('pointerenter', { pointerType: 'mouse' }),
    );
    stop();
    await vi.runAllTimersAsync();
    expect(app.outerHTML).toBe(drawn);
  });

  // Only this kind can have one waiting when it's disconnected.
  it("an IntersectionObserver's report", () => {
    const watching = [...observers].filter(({ kind }) => kind === 'IntersectionObserver');
    expect(watching).toHaveLength(1);
    stop();
    watching[0]!.report([{ isIntersecting: false }]);
    expect(app.outerHTML).toBe(drawn);
  });

  it('the next frame after a scroll', () => {
    find('.sg-main').dispatchEvent(new Event('scroll'));
    expect(frames).toHaveLength(1);
    stop();
    frames.forEach((frame) => frame());
    expect(app.outerHTML).toBe(drawn);
  });
});

describe('a run that goes on from the one before it', () => {
  /** Where each section's heading is, in pixels below the top of the content. */
  let tops: Record<string, number>;
  let app: HTMLElement;
  let main: HTMLElement;
  let intoView: string[];

  beforeEach(() => {
    app = find('.sg-app');
    main = find('.sg-main');
    tops = { colors: 0, card: 900 };
    intoView = [];
    vi.stubGlobal('location', { pathname: '/', search: '', hash: '#card' });
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const top = this.id in tops ? tops[this.id]! - main.scrollTop : 0;
      return { top, bottom: top } as DOMRect;
    });
    vi.spyOn(main, 'scrollBy').mockImplementation(((by: ScrollToOptions) => {
      main.scrollTop += by.top!;
    }) as typeof main.scrollBy);
    vi.spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(function (
      this: HTMLElement,
    ) {
      intoView.push(this.id);
      main.scrollTop = tops[this.id]!;
    });
  });

  const settle = async () => {
    fontsReady();
    await vi.advanceTimersByTimeAsync(0);
  };

  it('keeps the theme and the widths that the reader picked', async () => {
    const stop = startLookbooklet(app);
    await settle();
    find('[data-sg-choose="dark"]').click();
    find('[data-sg-choose-width="desktop"]').click();
    const drawn = stop();
    expect(app.hasAttribute('data-sg-show')).toBe(false);

    startLookbooklet(app, drawn);
    expect(app.dataset.sgShow).toBe('dark');
    expect(find('[data-sg-choose="dark"]').getAttribute('aria-pressed')).toBe('true');
    expect(find('[data-sg-width]').dataset.sgWidth).toBe('desktop');
    expect(find('[data-sg-choose-width="desktop"]').getAttribute('aria-pressed')).toBe('true');
    expect(find('[data-sg-choose-width="mobile"]').getAttribute('aria-pressed')).toBe('false');
  });

  it('keeps the sidebar hidden', async () => {
    const button = find('[data-sg-collapse]');
    const stop = startLookbooklet(app);
    await settle();
    button.click();
    const reader = stop();
    expect(app.hasAttribute('data-sg-sidebar')).toBe(false);

    startLookbooklet(app, reader);
    expect(app.dataset.sgSidebar).toBe('hidden');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    button.click();
    expect(app.hasAttribute('data-sg-sidebar')).toBe(false);
    expect(button.getAttribute('aria-expanded')).toBe('true');
  });

  it('leaves the page as it was drawn when it stops, too', async () => {
    const drawn = app.outerHTML;
    const stop = startLookbooklet(app);
    await useEverything();
    startLookbooklet(app, stop())();
    expect(app.outerHTML).toBe(drawn);
  });

  it('keeps the section being read where it was, and does not go to the address again', async () => {
    const stop = startLookbooklet(app);
    await settle();
    expect(intoView).toEqual(['card']);
    main.scrollTop = 950;
    const reader = stop();

    // A story was added above it.
    tops.card = 1500;
    startLookbooklet(app, reader);
    expect(main.scrollTop).toBe(1550);
    expect(app.hasAttribute('data-sg-smooth')).toBe(true);
    expect(find('.sg-nav-link[href="#card"]').getAttribute('aria-current')).toBe('true');
    await settle();
    expect(intoView).toEqual(['card']);
  });

  it('holds the section before it when the one being read is gone', async () => {
    const stop = startLookbooklet(app);
    await settle();
    main.scrollTop = 950;
    const reader = stop();
    find('.sg-nav-link[href="#card"]').remove();
    find('#card').remove();
    tops.colors = 40;
    startLookbooklet(app, reader);
    expect(main.scrollTop).toBe(990);
  });

  it('stays at the top of the page', async () => {
    const stop = startLookbooklet(app);
    await settle();
    main.scrollTop = 0;
    const reader = stop();
    tops.colors = 300;
    startLookbooklet(app, reader);
    expect(main.scrollTop).toBe(0);
  });

  it('finishes a jump that was on its way', async () => {
    vi.stubGlobal('location', { pathname: '/', search: '', hash: '' });
    const stop = startLookbooklet(app);
    await settle();
    find('.sg-nav-link[href="#card"]').click();
    main.scrollTop = 500;
    const reader = stop();
    tops.card = 1500;
    startLookbooklet(app, reader);
    expect(intoView).toEqual(['card']);
    expect(main.scrollTop).toBe(1500);
  });

  it('keeps the "Back to top" button in view', async () => {
    const stop = startLookbooklet(app);
    await settle();
    find('[data-sg-top]').dataset.sgShown = '';
    startLookbooklet(app, stop());
    expect(find('[data-sg-top]').dataset.sgShown).toBe('');
  });

  it('still goes to the address if the page had not settled', async () => {
    const reader = startLookbooklet(app)();
    startLookbooklet(app, reader);
    expect(app.hasAttribute('data-sg-smooth')).toBe(false);
    await settle();
    expect(intoView).toEqual(['card']);
    expect(app.hasAttribute('data-sg-smooth')).toBe(true);
  });

  it('leaves a reader who scrolled before the page settled where they are', async () => {
    const stop = startLookbooklet(app);
    window.dispatchEvent(new Event('wheel'));
    main.scrollTop = 200;
    startLookbooklet(app, stop());
    await settle();
    expect(intoView).toEqual([]);
    expect(main.scrollTop).toBe(200);
  });

  it('says the same about the reader however often it is stopped', async () => {
    const stop = startLookbooklet(app);
    await settle();
    find('[data-sg-choose="light"]').click();
    expect(stop()).toBe(stop());
  });
});
