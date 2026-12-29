// What the components do on an open page. The core is a stand-in here, which records when it runs and
// what it finds.
import { type App, type Component, createApp, createSSRApp, h, nextTick, reactive } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Reader, startLookbooklet } from './core/app';
import type { PaletteGroup } from './core/palette';
import Filled from './fixtures/Filled.vue';
import Live, { type LivePage } from './fixtures/Live.vue';
import Samples from './fixtures/Samples.vue';
import { Story } from './index';

vi.mock('./stylesheet', () => ({ default: '/kit.css' }));
vi.mock('./core/app');

const find = (selector: string) => document.querySelector<HTMLElement>(selector)!;
const findAll = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const listed = () => findAll('.sg-nav-link').map((link) => link.textContent);
const reader = (id = 'one'): Reader => ({
  choice: 'dark',
  widths: new Map(),
  sidebarHidden: false,
  place: { scrollTop: 9, sections: [{ id, top: 1 }], moving: false, pastTitle: false },
});

/** What happened to the core, and what the page's stories and sidebar were at the time. */
let log: string[];
let app: App | undefined;
let warn: ReturnType<typeof vi.spyOn>;

/** Set while a test says that the stylesheet has loaded, or failed to. */
let answering = false;
// happy-dom says that it has loaded at once.
const notYet = (event: Event) => {
  if (!answering && event.target instanceof HTMLLinkElement) event.stopImmediatePropagation();
};

beforeEach(() => {
  document.addEventListener('load', notYet, true);
  document.body.innerHTML = '<div id="page"></div>';
  history.replaceState(null, '', '/style-guide/');
  log = [];
  const stories = () => findAll('[data-sg-story]').map((story) => story.dataset.sgStory);
  vi.mocked(startLookbooklet).mockImplementation(() => {
    log.push(`start: ${listed()} | ${stories()}`);
    let stopped = false;
    return () => {
      if (!stopped) log.push(`stop: ${stories()}`);
      stopped = true;
      return reader(new URL(location.href).hash.slice(1) || 'one');
    };
  });
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  // For the copy of the stylesheet. What that does is for the browser specs to show.
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 404 }));
});

afterEach(() => {
  document.removeEventListener('load', notYet, true);
  app?.unmount();
  app = undefined;
  expect(warn.mock.calls).toEqual([]);
  vi.restoreAllMocks();
});

/** Lets Vue draw, the page's observer report, and the core start. */
const settle = async () => {
  for (let turn = 0; turn < 20; turn++) await nextTick();
};

/** A page that the site's build drew. */
async function load(page: Component, props = {}): Promise<string> {
  const html = await renderToString(createSSRApp(page, props));
  find('#page').innerHTML = html;
  app = createSSRApp(page, props);
  app.mount('#page');
  return html;
}

/** A page that the reader comes to from another. */
async function arrive(page: Component, props = {}): Promise<void> {
  app = createApp(page, props);
  app.mount('#page');
  await settle();
}
const stylesheetLoads = async (event = 'load', link = find('link')) => {
  answering = true;
  link.dispatchEvent(new Event(event));
  answering = false;
  await settle();
};

const live = (): LivePage =>
  reactive({
    intro: false,
    fg: '--one',
    groups: [
      { title: 'First', stories: [{ title: 'One' }, { title: 'Two' }] },
      { title: 'Second', stories: [{ title: 'Three' }] },
    ],
  });

describe('a page drawn as the site was built', () => {
  it.each([
    ['slots', Filled],
    ['samples', Samples],
  ])('is taken over as it is: %s', async (_, page) => {
    const template = document.createElement('template');
    template.innerHTML = await load(page);
    // As the DOM writes it, with `hidden=""` for `hidden`.
    const html = template.innerHTML;
    // Before Vue draws anything more. A mismatch would also warn.
    expect(find('#page').innerHTML).toBe(html);
    expect(find('.sg-app').hidden).toBe(false);
    await settle();
    expect(find('#page').innerHTML).toBe(html);
    expect(log).toHaveLength(1);
  });
});

it('two style guides side by side each start with their own list', async () => {
  const { Group, StyleGuide } = await import('./index');
  const guide = (title: string) =>
    h(StyleGuide, { title }, () =>
      h(Group, { title }, () => h(Story, { title: `${title} story` })),
    );
  // A mismatch between the two lists and what the build drew would warn.
  await load(() => h('div', [guide('One'), guide('Two')]));
  const lists = () =>
    findAll('.sg-app').map((app) =>
      [...app.querySelectorAll('.sg-nav-link')].map((link) => link.textContent),
    );
  expect(lists()).toEqual([['One story'], ['Two story']]);
  await settle();
  expect(lists()).toEqual([['One story'], ['Two story']]);
});

it('each slot is looked at once a draw', async () => {
  const { StyleGuide } = await import('./index');
  const state = reactive({ hasIntro: false });
  const intro = vi.fn(() => (state.hasIntro ? [h('h1', 'Welcome')] : []));
  await arrive(() => h(StyleGuide, { title: 'Slots' }, { intro }));
  await stylesheetLoads();
  intro.mockClear();
  state.hasIntro = true;
  await settle();
  // Once to look, and once to draw it.
  expect(intro).toHaveBeenCalledTimes(2);
  expect(find('.sg-intro').textContent).toBe('Welcome');
  expect(listed()).toEqual(['Introduction']);
});

describe('a page that the reader comes to', () => {
  it('is hidden until its stylesheet has loaded, and then starts with its list', async () => {
    await arrive(Live, { page: live() });
    expect(find('.sg-app').hidden).toBe(true);
    expect(listed()).toEqual(['One', 'Two', 'Three']);
    expect(log).toEqual([]);

    await stylesheetLoads();
    expect(find('.sg-app').hidden).toBe(false);
    expect(log).toEqual(['start: One,Two,Three | One,Two,Three']);
  });

  it('shows without its stylesheet if that fails', async () => {
    await arrive(Live, { page: live() });
    await stylesheetLoads('error');
    expect(find('.sg-app').hidden).toBe(false);
    expect(log).toHaveLength(1);
  });

  it('starts nothing if the reader has left before the stylesheet loads', async () => {
    await arrive(Live, { page: live() });
    const link = find('link');
    app!.unmount();
    app = undefined;
    await stylesheetLoads('load', link);
    expect(log).toEqual([]);
  });

  it('stops when the reader leaves, before anything goes', async () => {
    await arrive(Live, { page: live() });
    await stylesheetLoads();
    app!.unmount();
    app = undefined;
    await settle();
    expect(log.slice(1)).toEqual(['stop: One,Two,Three']);
  });
});

describe('a change of the stories on an open page', () => {
  let page: LivePage;
  beforeEach(async () => {
    page = live();
    await load(Live, { page });
    await settle();
    expect(log).toEqual(['start: One,Two,Three | One,Two,Three']);
    log = [];
  });

  it.each<[string, (page: LivePage) => void, string, string?]>([
    ['added', ({ groups }) => groups[0]!.stories.push({ title: 'New' }), 'One,Two,New,Three'],
    [
      'added in a new group',
      ({ groups }) => groups.unshift({ title: 'Zero', stories: [{ title: 'New' }] }),
      'New,One,Two,Three',
    ],
    ['removed', ({ groups }) => groups[0]!.stories.shift(), 'Two,Three'],
    ['removed with its group', ({ groups }) => groups.pop(), 'One,Two'],
    ['renamed', ({ groups }) => (groups[1]!.stories[0]!.title = 'Other'), 'One,Two,Other'],
    ['given widths', ({ groups }) => (groups[0]!.stories[0]!.widths = true), 'One,Two,Three'],
    [
      'given an id',
      ({ groups }) => (groups[0]!.stories[1] = { title: 'Two', id: 'x' }),
      'One,Two,Three',
    ],
  ])('starts the core again, once, on a page with a story %s', async (_, change, after) => {
    change(page);
    await settle();
    // Stopped while the page was still as the core knew it.
    expect(log).toEqual(['stop: One,Two,Three', `start: ${after} | ${after}`]);
    expect(vi.mocked(startLookbooklet).mock.lastCall?.[1]).toMatchObject({ choice: 'dark' });
  });

  it('hears of a new order', async () => {
    page.groups[0]!.stories.reverse();
    await settle();
    expect(log).toEqual(['stop: Two,One,Three', 'start: Two,One,Three | Two,One,Three']);
    page.groups.reverse();
    await settle();
    expect(log.at(-1)).toBe('start: Three,Two,One | Three,Two,One');
  });

  it('hears of an introduction', async () => {
    page.intro = true;
    await settle();
    expect(log.at(-1)).toBe('start: Introduction,One,Two,Three | One,Two,Three');
    expect(find('[data-sg-crumb-title]').textContent).toBe('Introduction');
  });

  it('measures a badge again', async () => {
    page.fg = '--two';
    await settle();
    expect(log.map((entry) => entry.split(':')[0])).toEqual(['stop', 'start']);
    expect(find('[data-contrast]').dataset.fg).toBe('--two');
  });

  it('makes one start of several changes', async () => {
    page.groups[0]!.stories.push({ title: 'New' });
    await nextTick();
    page.groups[0]!.stories.push({ title: 'Newer' });
    await settle();
    expect(log).toHaveLength(2);
    expect(log[1]).toContain('One,Two,New,Newer,Three |');
  });

  it('that is a mistake leaves the rest working, and says what is wrong', async () => {
    const reasons: unknown[] = [];
    const listen = (reason: unknown) => void reasons.push(reason);
    // Vitest's own listeners would fail the test.
    const others = process.listeners('unhandledRejection');
    process.removeAllListeners('unhandledRejection').on('unhandledRejection', listen);
    try {
      page.groups[1]!.stories.push({ title: 'One' });
      await settle();
      await new Promise((resolve) => setTimeout(resolve));
    } finally {
      process.removeAllListeners('unhandledRejection');
      for (const other of others) process.on('unhandledRejection', other);
    }
    expect(String(reasons)).toContain('The story "One" has the id "one", which is already taken.');
    expect(log.at(-1)).toBe('start: One,Two,Three | One,Two,Three,One');
  });
});

describe('what the reader had', () => {
  /** Draws the page anew, as an edit of its script does in dev. */
  async function drawAgain(hash: string, path = '/style-guide/'): Promise<Reader | undefined> {
    history.replaceState(null, '', '/style-guide/#one');
    const draws = reactive({ count: 0 });
    const Page = () => h(Live, { key: draws.count, page: live() });
    await arrive(Page);
    await stylesheetLoads();
    draws.count++;
    // The router changes the address first.
    history.replaceState(null, '', path + hash);
    await settle();
    await stylesheetLoads();
    return vi.mocked(startLookbooklet).mock.lastCall?.[1];
  }

  beforeEach(() => {
    const start = vi.mocked(startLookbooklet).getMockImplementation()!;
    vi.mocked(startLookbooklet).mockImplementation((...args) => {
      const stop = start(...args);
      return () => ({ ...stop(), ...reader('one') });
    });
  });

  it('stays when the page is drawn anew', async () => {
    expect(await drawAgain('#one')).toEqual(reader('one'));
  });

  it('stays when the address names no section, as on the way back to the first entry', async () => {
    expect(await drawAgain('')).toEqual(reader('one'));
  });

  it('gives way to an address that names another section', async () => {
    expect(await drawAgain('#two')).toEqual({ ...reader('one'), place: undefined });
  });

  it('is not for another page', async () => {
    expect(await drawAgain('#one', '/stress/')).toBeUndefined();
  });
});

describe("links to the page's own sections", () => {
  const links = reactive({ to: '#there', class: 'a', more: false });
  const Page = () =>
    h(Story, { title: 'x' }, () => [
      h('a', { id: 'changes', href: links.to, class: links.class }, 'There'),
      ...(links.more ? [h('p', h('a', { id: 'late', href: '/style-guide/#there' }))] : []),
      h('a', { id: 'own', href: '/style-guide/', class: 'vp-raw' }),
      ...['/', '/style-guide/', '/style-guide/?q#x', 'https://example.com/style-guide/#x', '#'].map(
        (href) => h('a', { class: 'other', href }),
      ),
    ]);
  const isLeft = (selector: string) =>
    findAll(selector).map((link) => link.classList.contains('vp-raw'));

  it('are left to the browser, also the ones that come or change later', async () => {
    const { Group, StyleGuide } = await import('./index');
    await arrive(() =>
      h(StyleGuide, { title: 'Links' }, () => h(Group, { title: 'x' }, () => h(Page))),
    );
    expect(isLeft('#changes')).toEqual([true, true]);
    expect(isLeft('.other')).toEqual(Array(10).fill(false));
    expect(isLeft('.sg-skip, .sg-nav-link, .sg-nav-group-link, .sg-title-link')).not.toContain(
      false,
    );

    // Vue writes the whole attribute.
    links.class = 'b';
    links.more = true;
    await settle();
    expect(find('#changes').className).toBe('b vp-raw');
    expect(isLeft('#late')).toEqual([true, true]);

    links.to = '/other/#there';
    await settle();
    expect(isLeft('#changes')).toEqual([false, false]);
    expect(isLeft('#own')).toEqual([true, true]);
  });
});

describe('a Palette on an open page', () => {
  const groups = (name: string, token: string): PaletteGroup[] => [{ colors: [{ name, token }] }];

  it.each<[string, (props: { groups: PaletteGroup[]; hex: boolean }) => void]>([
    ['its colors change', (props) => (props.groups = groups('Two', '--two'))],
    ['its values are turned on', (props) => (props.hex = true)],
  ])('has its values filled in again when %s', async (_, change) => {
    const { Group, Palette, StyleGuide } = await import('./index');
    const props = reactive({ groups: groups('One', '--one'), hex: false });
    const palette = () => h(Palette, { groups: props.groups, hex: props.hex });
    await load(() =>
      h(StyleGuide, { title: 'Guide' }, () =>
        h(Group, { title: 'Group' }, () => h(Story, { title: 'Palette', plain: true }, palette)),
      ),
    );
    await settle();
    log = [];
    change(props);
    await settle();
    expect(log.map((entry) => entry.split(':')[0])).toEqual(['stop', 'start']);
  });
});
