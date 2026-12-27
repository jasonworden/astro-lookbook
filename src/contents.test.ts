import { describe, expect, it } from 'vitest';
import { INTRODUCTION, readContents, slug } from './contents';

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
