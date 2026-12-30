// What a StyleGuide shares with the groups, the stories and the values inside it, at any depth.
import {
  type ComponentInternalInstance,
  getCurrentInstance,
  inject,
  type InjectionKey,
  onActivated,
  onBeforeMount,
  onBeforeUnmount,
  onDeactivated,
  provide,
  type ShallowRef,
  shallowRef,
  ssrContextKey,
  watch,
  type WatchSource,
} from 'vue';
import { Contents, type Section, type SectionGroup } from './core/contents';
import type { PageTheme } from './core/themes';

export interface Page {
  /** The themes that its panels show. */
  readonly themes: () => PageTheme[];
  /** The groups and stories that the sidebar lists. */
  readonly groups: ShallowRef<SectionGroup[]>;
  /** What the stories report to while the site is built. In a browser, they're read from the page. */
  readonly report: Report | undefined;
  /**
   * Called just before Vue changes something that the core uses, in a browser. The core puts the page back
   * as it was drawn, so doing that any later would undo Vue's change.
   */
  changing: () => void;
}

// By name, in case a site ends up with two copies of the package.
const PAGE: InjectionKey<Page> = Symbol.for('lookbooklet.page');
const GROUP: InjectionKey<SectionGroup | undefined> = Symbol.for('lookbooklet.group');
const SAMPLE: InjectionKey<boolean> = Symbol.for('lookbooklet.sample');

/** Whether the page is being drawn to HTML, as the site is built. */
const isServer = () => inject(ssrContextKey, undefined) !== undefined;

/** Vue only logs an error on a page that it draws as the site is built. This makes one stop the build. */
export function stopBuildOnError(): void {
  if (!isServer()) return;
  const { config } = (getCurrentInstance() as ComponentInternalInstance).appContext;
  config.throwUnhandledErrorInProduction = true;
}

/**
 * The groups and stories of a page, as each reports itself while the site is built. The sidebar comes
 * before them in the page, so it waits until all have.
 */
class Report {
  readonly #contents = new Contents();
  #finish!: () => void;
  #finished = false;
  /** Settles when the whole page has been drawn, apart from what loads asynchronously. */
  readonly all = new Promise<void>((resolve) => (this.#finish = resolve));
  readonly #groups: ShallowRef<SectionGroup[]>;

  constructor(groups: ShallowRef<SectionGroup[]>) {
    this.#groups = groups;
  }

  addGroup(title: string): SectionGroup {
    // Too late for the sidebar. Its stories say so, because an error should name one.
    if (this.#finished) return { title, stories: [] };
    return this.#contents.addGroup(title);
  }

  addStory(group: SectionGroup | undefined, story: Section): void {
    if (this.#finished) {
      throw new Error(
        `The story "${story.title}" is in a component that loads asynchronously, so the sidebar can't ` +
          'list it. Import that component directly, and use no top-level `await` and no ' +
          '`onServerPrefetch` in it.',
      );
    }
    this.#contents.addStory(group, story);
  }

  finish(): void {
    this.#finished = true;
    this.#groups.value = this.#contents.groups;
    this.#finish();
  }
}

/** Called by a StyleGuide, for what's inside it. */
export function providePage(themes: () => PageTheme[]): Page {
  const groups = shallowRef<SectionGroup[]>([]);
  const report = isServer() ? new Report(groups) : undefined;
  const page: Page = { themes, groups, report, changing: () => {} };
  provide(PAGE, page);
  provide(GROUP, undefined);
  provide(SAMPLE, false);
  return page;
}

/** The StyleGuide around a component. `what` names the component in the error for when there's none. */
export function usePage(what: string): Page {
  const page = inject(PAGE, undefined);
  if (!page) {
    stopBuildOnError();
    throw new Error(`${what} is not inside a StyleGuide.`);
  }
  return page;
}

/** Called by a Group. */
export function reportGroup({ report }: Page, title: string): void {
  // A sample's own aren't in the sidebar (contentsOf in core/contents.ts).
  if (!inject(SAMPLE, false)) provide(GROUP, report?.addGroup(title));
}

/** Called by a Story. */
export function reportStory({ report }: Page, story: () => Section): void {
  if (report && !inject(SAMPLE, false)) report.addStory(inject(GROUP, undefined), story());
  provide(SAMPLE, true);
}

/**
 * For a component that the core finds on the page: the core stops before the component comes, goes, or
 * changes in what `watched` reads, and then starts again.
 */
export function restartOnChange(watched: WatchSource, page = inject(PAGE, undefined)): void {
  if (!page || page.report) return;
  const changing = () => page.changing();
  onBeforeMount(changing);
  onBeforeUnmount(changing);
  // In a `<KeepAlive>`, it goes and comes without either.
  onActivated(changing);
  onDeactivated(changing);
  // Runs before the component is drawn again.
  watch(watched, changing);
}
