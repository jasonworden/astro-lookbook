// Runs the app around the stories (the StyleGuide component), where the sidebar and the content each scroll
// on their own and the page itself never does:
//
// - marks the section being read in the sidebar, keeps that entry in view, and names the section in
//   the toolbar;
// - scrolls smoothly to a section picked in the sidebar, skipping most of the way to a far one;
// - keeps the address on the section being read, because browsers don't restore the scroll position
//   of anything but the page itself on a reload;
// - sends scrolling keys to the content, which the browser would otherwise send to the page;
// - closes the sidebar's drawer, on narrow windows, when a link in it is followed;
// - runs the button that hides the sidebar on wide ones (sidebar.ts);
// - runs the buttons that draw a sample at a desktop's or a phone's width (sample-width.ts);
// - opens the search (search-dialog.ts), whose picks go the same way as the sidebar's;
// - draws no focus ring on a button that a pointer pressed, once what it opened closes (focus-return.ts);
// - shows the "Back to top" button once the page's title is out of view;
// - fills in the contrast badges and the hex values (contrast.ts).
//
// It runs from startLookbooklet until the function that returns is called, which leaves the page as it
// was drawn. Without JavaScript the sidebar is still a list of links, and the drawer is a native popover.
import { INTRODUCTION } from './contents';
import { fillContrastBadges, fillHexValues } from './contrast';
import { initFocusReturn } from './focus-return';
import { Run } from './lifecycle';
import { separateRadios } from './sample-radios';
import { initSampleTheme, type Shown } from './sample-theme';
import { initSampleWidths, type Widths } from './sample-width';
import { initSearch } from './search-dialog';
import { initSidebar } from './sidebar';

/**
 * The heading being read: the last one at or above `line`, or the first one. In page order. One that a
 * link leaves lower than the line, at `landing`, counts from there.
 */
export function currentHeading<T extends { top: number; landing?: number }>(
  headings: readonly T[],
  line: number,
): T | undefined {
  // A scroll can end part of a pixel short.
  return (
    headings.findLast(({ top, landing = 0 }) => top <= Math.max(line, landing + 1)) ?? headings[0]
  );
}

/** How far below the content's top edge a heading counts as reached, in pixels. */
const READING_LINE = 200;

/** The part of a long jump that's scrolled, as a share of the content's height. */
const GLIDE = 0.5;

/**
 * How far to skip before scrolling smoothly to something `distance` pixels away, in a view `height`
 * pixels tall. Chrome takes longer the further it goes, up to 1.5 seconds, and nothing on the way can
 * be read. So a jump to somewhere well out of view skips to just short of it, on the side it comes
 * from, and only the end is scrolled.
 */
export function skipDistance(distance: number, height: number): number {
  if (Math.abs(distance) <= height * 1.5) return 0;
  return distance - Math.sign(distance) * height * GLIDE;
}

/** What a reader does to a page. */
const READER_INPUT = ['wheel', 'touchstart', 'pointerdown', 'keydown'];

const SCROLL_KEYS = new Set(['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' ']);

/** Where the reader is in the content. */
interface Place {
  scrollTop: number;
  /** How far each section was below the content's top edge. The one being read is first, then the ones
   * before it, going up, and then the ones after it. */
  sections: { id: string; top: number }[];
  /** The content was still scrolling to the first of these. */
  moving: boolean;
  /** The "Back to top" button showed. */
  pastTitle: boolean;
}

/** What a run leaves for one that goes on from it, as when the stories change on an open page. */
export interface Reader {
  choice: Shown;
  widths: Widths;
  sidebarHidden: boolean;
  /** Only once the page has settled. Until then it may still have to go to the address's section. */
  place: Place | undefined;
}

/** The run of each app that has started. */
const runs = new WeakMap<HTMLElement, Run>();

/**
 * Runs the app in `app`, and returns a function that takes out every listener and observer, and undoes
 * what the app did to the page, so that it can start there again. An app that's still running is
 * stopped first, because a second run on top of it would take its changes for the page's own.
 *
 * The function also returns what the reader had. Given that as `earlier`, a new run goes on from there:
 * the same choice, the same widths, and the same section in the same place.
 */
export function startLookbooklet(app: HTMLElement, earlier?: Reader): () => Reader {
  runs.get(app)?.stop();
  const run = new Run();
  runs.set(app, run);
  separateRadios(app);
  fillContrastBadges(app, run);
  fillHexValues(app, run);
  const readerNow = initApp(app, run, earlier);
  let reader: Reader | undefined;
  return () => {
    // Before the page is put back.
    reader ??= readerNow();
    run.stop();
    return reader;
  };
}

/** The element that the address's hash names. As browsers do, it tries the hash as written first. */
function hashTarget(): HTMLElement | null {
  const hash = location.hash.slice(1);
  const written = document.getElementById(hash);
  if (written) return written;
  try {
    return document.getElementById(decodeURIComponent(hash));
  } catch {
    // A `%` that starts no escape. No section has such a hash.
    return null;
  }
}

function initApp(app: HTMLElement, run: Run, earlier?: Reader): () => Reader {
  const main = app.querySelector<HTMLElement>('.sg-main');
  const sidebar = app.querySelector<HTMLElement>('.sg-sidebar');
  const list = app.querySelector<HTMLElement>('.sg-nav');
  if (!main || !sidebar || !list) {
    return () =>
      earlier ?? { choice: 'both', widths: new Map(), sidebarHidden: false, place: undefined };
  }
  const { signal } = run;

  const crumbGroup = app.querySelector<HTMLElement>('[data-sg-crumb-group]');
  const crumbTitle = app.querySelector<HTMLElement>('[data-sg-crumb-title]');
  // Not the groups' links, which go to the same place as their first section's.
  const entries = [...list.querySelectorAll<HTMLAnchorElement>('.sg-nav-link')].flatMap((link) => {
    // Not `link.hash`, which writes any letter outside ASCII as an escape.
    const heading = document.getElementById(link.getAttribute('href')!.slice(1));
    return heading ? [{ link, heading }] : [];
  });

  for (const { link } of entries) run.keepAttributes(link, 'aria-current');
  for (const crumb of [crumbGroup, crumbTitle]) if (crumb) run.keepContent(crumb);

  let current: (typeof entries)[number] | undefined;
  // The entry just clicked. It's marked at once and stays marked while the content scrolls to it,
  // so the highlight doesn't run through every section on the way.
  let target: (typeof entries)[number] | undefined;
  const headingTops = () => {
    const edge = main.getBoundingClientRect().top;
    return entries.map((entry) => ({
      entry,
      top: entry.heading.getBoundingClientRect().top - edge,
      // The first of a group lands under its banner, which a site can make taller.
      landing: parseFloat(getComputedStyle(entry.heading).scrollMarginTop) || 0,
    }));
  };
  const reading = () => currentHeading(headingTops(), READING_LINE)?.entry;

  const mark = () => {
    const read = reading();
    if (read === target) target = undefined;
    const next = target ?? read;
    if (!next || next === current) return;
    current?.link.removeAttribute('aria-current');
    next.link.setAttribute('aria-current', 'true');
    current = next;
    if (crumbGroup) crumbGroup.textContent = next.link.dataset.sgGroup ?? '';
    if (crumbTitle) crumbTitle.textContent = next.link.textContent.trim();
    revealInList(list, next.link);
  };

  let queued = false;
  const queueMark = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (!signal.aborted) mark();
    });
  };
  main.addEventListener('scroll', queueMark, { passive: true, signal });
  const size = new ResizeObserver(queueMark);
  size.observe(main);
  run.onStop(() => size.disconnect());

  main.addEventListener(
    'scrollend',
    () => {
      mark();
      // Not there yet, so this is the end of a long jump's skip, or of the scroll before this one. The
      // link has already set the address.
      if (target) return;
      // The introduction is the top of the page, so it needs no hash.
      const hash = current?.heading.id === INTRODUCTION.id ? '' : (current?.link.hash ?? '');
      if (hash !== location.hash) {
        history.replaceState(history.state, '', `${location.pathname}${location.search}${hash}`);
      }
    },
    { signal },
  );
  // The reader took over before the scroll finished, or there was nothing to scroll.
  for (const type of READER_INPUT) {
    main.addEventListener(type, () => (target = undefined), { passive: true, signal });
  }

  const closeDrawer = () => {
    if (sidebar.matches(':popover-open')) sidebar.hidePopover();
  };

  // The whole sidebar, because the name above the list can link to the top of the page.
  sidebar.addEventListener(
    'click',
    (event) => {
      const link = (event.target as Element).closest('a');
      if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
      const entry = entries.find((candidate) => candidate.link.hash === link.hash);
      if (entry) {
        target = entry;
        mark();
        // The browser then follows the link, and scrolls the rest of the way.
        const distance =
          entry.heading.getBoundingClientRect().top - main.getBoundingClientRect().top;
        main.scrollBy({ top: skipDistance(distance, main.clientHeight), behavior: 'instant' });
      }
      closeDrawer();
    },
    { signal },
  );

  // A closed drawer has no size, so its list can't be scrolled until it opens.
  sidebar.addEventListener(
    'toggle',
    () => {
      if (current && sidebar.matches(':popover-open')) revealInList(list, current.link);
    },
    { signal },
  );

  // With focus nowhere in particular, these keys would scroll the page, which can't move.
  document.addEventListener(
    'keydown',
    (event) => {
      if (document.activeElement !== document.body || !SCROLL_KEYS.has(event.key)) return;
      main.focus({ preventScroll: true });
    },
    { signal },
  );

  // A window made wide enough for the sidebar while its drawer is open.
  matchMedia('(min-width: 60rem)').addEventListener('change', closeDrawer, { signal });
  run.onStop(closeDrawer);

  // Showing or hiding panels or the sidebar changes the height of everything above the section being
  // read, so put its heading back where it was. That would stop a jump half way, so finish one instead.
  const holdPlace = (update: () => void) => {
    if (target) {
      update();
      target.heading.scrollIntoView({ behavior: 'instant' });
      return;
    }
    const held = reading()?.heading;
    const before = held?.getBoundingClientRect().top ?? 0;
    update();
    const moved = (held?.getBoundingClientRect().top ?? 0) - before;
    if (main.scrollTop > 0) main.scrollBy({ top: moved, behavior: 'instant' });
  };

  const choice = initSampleTheme(app, run, holdPlace, undefined, earlier?.choice);
  // Only what's below its buttons moves, so there's no place to hold.
  const widths = initSampleWidths(app, run, earlier?.widths);
  const sidebarHidden = initSidebar(
    app,
    run,
    (update) => {
      holdPlace(update);
      // Its list can't be scrolled while it's hidden.
      if (current) revealInList(list, current.link);
    },
    earlier?.sidebarHidden,
  );
  initFocusReturn(app, run);
  initSearch(app, run, entries, ({ link }) => {
    // As if picked in the sidebar.
    link.click();
    // So that scrolling keys work, and Tab goes on from the section.
    main.focus({ preventScroll: true });
  });
  const topButton = main.querySelector<HTMLElement>('[data-sg-top]');
  const pageTitle = main.querySelector('.sg-intro h1') ?? entries[0]?.heading;
  if (topButton && pageTitle) {
    run.keepAttributes(topButton, 'hidden', 'data-sg-shown');
    topButton.addEventListener(
      'click',
      () => {
        // Not the first section's link, which can stop a little short of the top.
        target = entries[0];
        mark();
        main.scrollBy({
          top: skipDistance(-main.scrollTop, main.clientHeight),
          behavior: 'instant',
        });
        main.scrollTo({ top: 0 });
        // The button is about to hide, so scrolling keys and Tab go on from the content.
        main.focus({ preventScroll: true });
      },
      { signal },
    );
    const titleInView = new IntersectionObserver((changes) => {
      if (signal.aborted) return;
      topButton.toggleAttribute('data-sg-shown', !changes.at(-1)!.isIntersecting);
    });
    titleInView.observe(pageTitle);
    run.onStop(() => titleInView.disconnect());
    // The observer says so too, but a frame later.
    if (earlier?.place?.pastTitle) topButton.dataset.sgShown = '';
    topButton.hidden = false;
  }

  /** Puts the content back where it was for the reader, whatever has changed above it. */
  const goBackTo = ({ scrollTop, sections, moving }: Place) => {
    const tops = headingTops();
    for (const [index, { id, top }] of sections.entries()) {
      const now = tops.find(({ entry }) => entry.heading.id === id);
      if (!now) continue;
      if (moving && index === 0) {
        target = now.entry;
        target.heading.scrollIntoView({ behavior: 'instant' });
      } else if (scrollTop > 0) {
        main.scrollBy({ top: now.top - top, behavior: 'instant' });
      }
      return;
    }
  };
  if (earlier?.place) goBackTo(earlier.place);
  mark();

  // Only once the page and its fonts have settled, so a page opened at a section jumps there and
  // isn't left short of it when a font changes the height of the text above. A reader who has done
  // something in the meantime is left where they are.
  let readerActed = false;
  let settled = false;
  const listening = new AbortController();
  run.onStop(() => listening.abort());
  run.keepAttributes(app, 'data-sg-smooth');
  for (const type of READER_INPUT) {
    addEventListener(type, () => (readerActed = true), {
      capture: true,
      passive: true,
      signal: listening.signal,
    });
  }
  const finishSettling = () => {
    listening.abort();
    settled = true;
    app.dataset.sgSmooth = '';
  };
  const settle = async () => {
    await document.fonts.ready;
    if (signal.aborted) return;
    if (location.hash && !readerActed) hashTarget()?.scrollIntoView({ behavior: 'instant' });
    finishSettling();
  };
  if (earlier?.place) finishSettling();
  else if (document.readyState === 'complete') void settle();
  else addEventListener('load', settle, { once: true, signal });

  const placeNow = (): Place => {
    const tops = headingTops();
    const first = target ?? currentHeading(tops, READING_LINE)?.entry;
    const at = tops.findIndex(({ entry }) => entry === first);
    const nearest = [...tops.slice(0, at + 1).reverse(), ...tops.slice(at + 1)];
    return {
      scrollTop: main.scrollTop,
      sections: nearest.map(({ entry, top }) => ({ id: entry.heading.id, top })),
      moving: target !== undefined,
      pastTitle: topButton?.dataset.sgShown !== undefined,
    };
  };
  return () => ({
    choice: choice(),
    widths: widths(),
    sidebarHidden: sidebarHidden(),
    place: settled || readerActed ? placeNow() : undefined,
  });
}

/** Scrolls the sidebar's list, and nothing around it, just enough to show a link. */
function revealInList(list: HTMLElement, link: HTMLElement): void {
  const margin = 48;
  const box = list.getBoundingClientRect();
  const item = link.getBoundingClientRect();
  if (item.top < box.top + margin) list.scrollTop -= box.top + margin - item.top;
  else if (item.bottom > box.bottom - margin) list.scrollTop += item.bottom - box.bottom + margin;
}
