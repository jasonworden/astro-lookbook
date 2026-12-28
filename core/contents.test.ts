import { afterEach, describe, expect, it } from 'vitest';
import { Contents, contentsOf, INTRODUCTION, readContents, slug } from './contents';

const group = (title: string, ...sections: string[]) =>
  `<div data-sg-group="${title}" class="sg-group">${sections.join('')}</div>`;
const story = (title: string, id: string, sample = '') =>
  `<section data-sg-story="${title}" data-sg-id="${id}" class="sg-story">${sample}</section>`;

describe('slug', () => {
  it('makes an id from a title, in any script', () => {
    expect(slug('Post card')).toBe('post-card');
    expect(slug('  A > B & "C"  ')).toBe('a-b-c');
    expect(slug('Añadir más')).toBe('añadir-más');
    expect(slug('हिन्दी')).toBe('हिन्दी');
  });

  it('makes one id from a title, however its accents are stored', () => {
    expect(slug('Añadir'.normalize('NFD'))).toBe(slug('Añadir'.normalize('NFC')));
  });

  it('leaves no trace of an emoji', () => {
    expect(slug('⚙️ Settings')).toBe('settings');
  });

  it('says which title it cannot make an id from', () => {
    expect(() => slug('→')).toThrow(/→.*id/s);
  });
});

describe('readContents', () => {
  it('lists the groups and stories, but not sample text that looks like one', () => {
    const html =
      group(
        'One &#38; only',
        story('A > B &#34;C&#34;', 'a-b-c', '<p>data-sg-story="not a section"</p>'),
      ) + group('Two', story('Last', 'last'));

    expect(readContents(html)).toEqual([
      { title: 'One & only', stories: [{ id: 'a-b-c', title: 'A > B "C"' }] },
      { title: 'Two', stories: [{ id: 'last', title: 'Last' }] },
    ]);
  });

  it('reads the named and hexadecimal entities too', () => {
    const html = group('&lt;a&gt; &amp;amp; &quot;b&quot; &#x27;c&apos;');

    expect(readContents(html)[0]?.title).toBe('<a> &amp; "b" \'c\'');
  });

  it('rejects two stories with one id', () => {
    const html = group('One', story('First', 'last'), story('Second', 'last'));

    expect(() => readContents(html)).toThrow(/Second/);
  });

  it('rejects a story that takes the id of the introduction', () => {
    const html = group('One', story('Preface', INTRODUCTION.id));

    expect(() => readContents(html)).toThrow(/Preface/);
  });

  it('rejects a story that takes the id the skip link uses', () => {
    const html = group('One', story('Main', 'main'));

    expect(() => readContents(html)).toThrow(/"Main".*"main"/);
  });

  it('rejects two groups whose titles are the same or make the same id', () => {
    expect(() => readContents(group('Colors') + group('Colors'))).toThrow(/"Colors"/);
    expect(() => readContents(group('Type') + group('Type!'))).toThrow(/"Type!"/);
  });

  it('rejects a story outside any group', () => {
    expect(() => readContents(story('Stray', 'stray'))).toThrow(/Stray/);
  });
});

describe('Contents', () => {
  it('gathers the groups and their stories in the order they are added', () => {
    const contents = new Contents();
    const one = contents.addGroup('One');
    const two = contents.addGroup('Two');
    contents.addStory(two, { id: 'b', title: 'B' });
    contents.addStory(one, { id: 'a', title: 'A' });

    expect(contents.groups).toEqual([
      { title: 'One', stories: [{ id: 'a', title: 'A' }] },
      { title: 'Two', stories: [{ id: 'b', title: 'B' }] },
    ]);
  });

  it('gives the messages that say what to change', () => {
    const contents = new Contents();
    const group = contents.addGroup('Type');
    contents.addStory(group, { id: 'body', title: 'Body' });

    expect(() => contents.addGroup('Type!')).toThrow(
      'The group "Type!" makes the id "type", which is already taken.',
    );
    expect(() => contents.addStory(group, { id: 'body', title: 'Body text' })).toThrow(
      'The story "Body text" has the id "body", which is already taken.',
    );
    expect(() => contents.addStory(undefined, { id: 'stray', title: 'Stray' })).toThrow(
      'The story "Stray" is not inside a group.',
    );
  });
});

describe('contentsOf', () => {
  afterEach(() => (document.body.innerHTML = ''));

  const read = (html: string) => {
    document.body.innerHTML = html;
    return contentsOf(document.body);
  };

  it('lists what readContents does', () => {
    const html =
      group('One &#38; only', story('A > B &#34;C&#34;', 'a-b-c'), story('D', 'd')) +
      group('Two', story('Last', 'last'));

    expect(read(html)).toEqual(readContents(html));
  });

  it('can be given the whole app, whose sidebar names the groups too', () => {
    const link = '<a class="sg-nav-link" href="#a" data-sg-group="One">A</a>';

    expect(read(link + group('One', story('A', 'a')))).toEqual([
      { title: 'One', stories: [{ id: 'a', title: 'A' }] },
    ]);
  });

  it("leaves out a sample's own groups and stories, in a panel or in a plain story", () => {
    const lookalikes = group('One', story('Inner', 'main')) + story('Stray', 'stray');
    const html = group(
      'One',
      story('Panels', 'panels', `<div data-sg-panel="light">${lookalikes}</div>`),
      story('Plain', 'plain', lookalikes),
    );

    expect(read(html)).toEqual([
      {
        title: 'One',
        stories: [
          { id: 'panels', title: 'Panels' },
          { id: 'plain', title: 'Plain' },
        ],
      },
    ]);
  });

  it('makes the same checks', () => {
    expect(() => read(group('Type') + group('Type!'))).toThrow(/"Type!".*"type"/);
    expect(() => read(group('One', story('Main', 'main')))).toThrow(/"Main".*"main"/);
    expect(() => read(group('One') + story('Stray', 'stray'))).toThrow(/"Stray".*group/);
  });
});
