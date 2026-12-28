/** A part of the page that the contents can link to. */
export interface Section {
  id: string;
  title: string;
}

export interface SectionGroup {
  title: string;
  stories: Section[];
}

export const INTRODUCTION: Section = { id: 'introduction', title: 'Introduction' };

// The page's own id for its content, which the skip link goes to.
const MAIN_ID = 'main';

/** Turns a title into an id, keeping the letters and numbers of any script, with their marks. */
export function slug(title: string): string {
  // A mark counts only after a letter or number, because an emoji can end in one too.
  const words = title
    .toLowerCase()
    .normalize('NFC')
    .match(/(?:[\p{L}\p{N}]\p{M}*)+/gu);
  const id = words?.join('-');
  if (!id) throw new Error(`The title "${title}" has no letters or numbers to make an id from.`);
  return id;
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

// In one pass, so that an escaped entity such as `&amp;lt;` is decoded only once.
function decode(value: string): string {
  return value.replace(/&(?:#(\d+)|#x([\da-f]+)|([a-z]+));/gi, (entity, decimal, hex, name) => {
    if (decimal) return String.fromCodePoint(Number(decimal));
    if (hex) return String.fromCodePoint(parseInt(hex, 16));
    return NAMED_ENTITIES[name] ?? entity;
  });
}

// Only the opening tags of a group and a story, with these attributes first. Looking for the
// attributes anywhere would also read sample text, and a title may hold `>`.
const openingTag =
  /<div data-sg-group="([^"]*)"|<section data-sg-story="([^"]*)" data-sg-id="([^"]*)"/g;

/** The groups and stories of a page, as they're added. It refuses what the contents couldn't link to. */
export class Contents {
  readonly groups: SectionGroup[] = [];
  readonly #groupIds = new Set<string>();
  readonly #ids = new Set([INTRODUCTION.id, MAIN_ID]);

  addGroup(title: string): SectionGroup {
    const id = slug(title);
    if (this.#groupIds.has(id)) {
      throw new Error(`The group "${title}" makes the id "${id}", which is already taken.`);
    }
    this.#groupIds.add(id);
    const group: SectionGroup = { title, stories: [] };
    this.groups.push(group);
    return group;
  }

  addStory(group: SectionGroup | undefined, story: Section): void {
    if (!group) throw new Error(`The story "${story.title}" is not inside a group.`);
    if (this.#ids.has(story.id)) {
      throw new Error(
        `The story "${story.title}" has the id "${story.id}", which is already taken.`,
      );
    }
    this.#ids.add(story.id);
    group.stories.push(story);
  }
}

/** Reads the groups and stories from the rendered page, in order. */
export function readContents(html: string): SectionGroup[] {
  const contents = new Contents();
  for (const [, groupTitle, storyTitle = '', storyId = ''] of html.matchAll(openingTag)) {
    if (groupTitle !== undefined) contents.addGroup(decode(groupTitle));
    else {
      const story = { id: decode(storyId), title: decode(storyTitle) };
      contents.addStory(contents.groups.at(-1), story);
    }
  }
  return contents.groups;
}

/** Reads the groups and stories from a page in the browser, in order. */
export function contentsOf(root: ParentNode): SectionGroup[] {
  const contents = new Contents();
  const groups = new Map<Element, SectionGroup>();
  // By their tags too, because the sidebar's links have `data-sg-group` as well.
  const own = 'div[data-sg-group], section[data-sg-story]';
  for (const element of root.querySelectorAll<HTMLElement>(own)) {
    // A sample may hold a style guide of its own. Every sample is in a story, with or without panels.
    const around = element.parentElement?.closest('[data-sg-story]');
    if (around && root.contains(around)) continue;
    const { sgGroup, sgStory = '', sgId = '' } = element.dataset;
    if (sgGroup !== undefined) {
      groups.set(element, contents.addGroup(sgGroup));
    } else {
      const group = element.closest('[data-sg-group]');
      contents.addStory(group ? groups.get(group) : undefined, { id: sgId, title: sgStory });
    }
  }
  return contents.groups;
}
