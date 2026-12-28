// Runs the core on a StyleGuide in the browser. VitePress changes pages without a reload, and Vue can
// change the stories on an open one, so the core starts and stops here more than once.
import {
  nextTick,
  onActivated,
  onBeforeUnmount,
  onDeactivated,
  onMounted,
  type ShallowRef,
} from 'vue';
import { type Reader, startLookbooklet } from './core/app';
import { contentsOf } from './core/contents';
import type { Page } from './page';
import { LINK_CHANGES, leaveChangesToBrowser, leaveToBrowser } from './router-links';

/** What the core looks for as it starts, in page order. */
const PARTS = '.sg-intro, [data-sg-top], div[data-sg-group], section[data-sg-story]';

/** What the reader had on a page whose StyleGuide has just gone, in case it's drawn again at once. */
let left: { page: string; reader: Reader } | undefined;

const thisPage = () => location.pathname + location.search;

/**
 * `vitepress dev` replaces a whole component when its script is edited, and so does VitePress when the
 * reader goes back to the page's first entry in the history. The reader's place stays, unless the
 * address names another section. With no section in it, a browser leaves the content where it is.
 */
function readerBefore(): Reader | undefined {
  if (left?.page !== thisPage()) return undefined;
  const { reader } = left;
  const read = reader.place?.sections[0]?.id;
  const isThere =
    location.hash === '' ||
    (read !== undefined && new URL(`#${read}`, location.href).hash === location.hash);
  return isThere ? reader : { ...reader, place: undefined };
}

/**
 * Starts the core in `app` once `styled()` settles, and keeps it and the sidebar's list right for as long as
 * the StyleGuide is there. Called in its setup.
 */
export function runCore(
  app: Readonly<ShallowRef<HTMLElement | null>>,
  page: Page,
  styled: () => Promise<void>,
): void {
  // In the server's setup there's no address to read, and no page to run on.
  if (page.report) return;

  let reader = readerBefore();
  const address = thisPage();
  let stop: (() => Reader) | undefined;
  let changed = false;
  /** Goes up as the app starts, and as it goes. */
  let turn = 0;
  let isAway = false;
  let parts: Element[] = [];
  let links: MutationObserver | undefined;

  /** Until nothing has changed in the meantime. All in one turn, so that the reader sees only the end. */
  async function start(root: HTMLElement): Promise<void> {
    const own = ++turn;
    let problem: unknown;
    do {
      changed = false;
      problem = undefined;
      // Until Vue has drawn the change.
      await nextTick();
      if (own !== turn) return;
      parts = [...root.querySelectorAll(PARTS)];
      try {
        page.groups.value = contentsOf(root);
      } catch (error) {
        // Such as a title used twice. The rest of the page goes on working.
        problem = error;
      }
      await styled();
      // Until Vue has drawn the list.
      await nextTick();
      if (own !== turn) return;
    } while (changed);
    stop = startLookbooklet(root, reader);
    if (problem) throw problem;
  }

  page.changing = () => {
    changed = true;
    if (!stop) return;
    reader = stop();
    stop = undefined;
    void start(app.value!);
  };

  function arrive(): void {
    const root = app.value!;
    leaveToBrowser(root);
    links = new MutationObserver((changes) => {
      leaveChangesToBrowser(changes);
      // What no component of the kit's hears about, such as a new order. A class can't be one, and an
      // animated sample may change those all the time.
      if (changes.every(({ type }) => type !== 'childList')) return;
      const now = root.querySelectorAll(PARTS);
      if (now.length !== parts.length || parts.some((part, i) => part !== now[i])) page.changing();
    });
    links.observe(root, LINK_CHANGES);
    void start(root);
  }

  function leave(): void {
    turn++;
    links?.disconnect();
    if (stop) reader = stop();
    stop = undefined;
  }

  onMounted(arrive);

  // In a `<KeepAlive>`, which takes the app out of the page and puts it back.
  onDeactivated(() => {
    isAway = true;
    leave();
    // It's out already, so nothing in it has a place. The reader comes back as to any page.
    if (reader) reader = { ...reader, place: undefined };
  });
  onActivated(() => {
    // Vue calls this the first time too.
    if (isAway) arrive();
    isAway = false;
  });

  onBeforeUnmount(() => {
    leave();
    if (!reader) return;
    const leaving = { page: address, reader };
    left = leaving;
    // Vue draws the next page in this same turn.
    void nextTick(() => {
      if (left === leaving) left = undefined;
    });
  });
}
