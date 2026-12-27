import { describe, expect, it } from 'vitest';

import { markWords, queryWords, searchEntries } from './search';

const entries = [
  { title: 'Introduction', group: '', text: 'Every part of the site.' },
  { title: 'Text link', group: 'Components', text: 'A link in a post.' },
  { title: 'Link tip', group: 'Components', text: 'Says where it goes.' },
  { title: 'Hyperlinks', group: 'Patterns', text: 'Old ones.' },
  { title: 'Café menu', group: 'Patterns', text: 'Uses --brand-pink for the price.' },
];
const titles = (query: string) => searchEntries(entries, query).map(({ entry }) => entry.title);
const snippet = (text: string, query: string) =>
  searchEntries([{ title: 'T', group: '', text }], query)[0]?.snippet;

describe('searchEntries', () => {
  it('has every section, in order, with nothing to search for', () => {
    expect(titles('  ')).toEqual(entries.map(({ title }) => title));
  });

  it('puts a title that starts with the query first, then words, then parts of words', () => {
    expect(titles('link')).toEqual(['Link tip', 'Text link', 'Hyperlinks']);
  });

  it('needs every word, in any order, and in any of the names or the text', () => {
    expect(titles('link text')).toEqual(['Text link']);
    expect(titles('patterns pink')).toEqual(['Café menu']);
    expect(titles('link pizza')).toEqual([]);
  });

  it('finds a group by its name', () => {
    expect(titles('patterns')).toEqual(['Hyperlinks', 'Café menu']);
  });

  it('ignores case and accents', () => {
    expect(titles('CAFE')).toEqual(['Café menu']);
    expect(titles('cafe\u0301')).toEqual(['Café menu']);
  });

  it('looks for a single letter only in the names', () => {
    expect(titles('y')).toEqual(['Hyperlinks']);
  });

  it('has a snippet only for a match in the text', () => {
    expect(searchEntries(entries, 'café')[0]!.snippet).toBeUndefined();
    expect(searchEntries(entries, 'pink')[0]!.snippet).toBe('Uses --brand-pink for the price.');
  });
});

describe('a snippet', () => {
  it('starts at a word shortly before the match', () => {
    expect(snippet('One two three four five six seven target eight', 'target')).toBe(
      '…four five six seven target eight',
    );
  });

  it('starts at the match when the word before it is very long', () => {
    expect(snippet(`${'x'.repeat(60)}target end`, 'target')).toBe('…target end');
  });

  it('is cut short in a long text', () => {
    const cut = snippet(`target ${'word '.repeat(100)}`, 'target')!;
    expect(cut).toMatch(/^target .*…$/);
    expect(cut.length).toBeLessThan(170);
  });
});

describe('markWords', () => {
  const marked = (text: string, query: string) =>
    markWords(text, queryWords(query))
      .map((piece) => (piece.match ? `[${piece.text}]` : piece.text))
      .join('');

  it('marks each place a word is', () => {
    expect(marked('Tag links and tags', 'tag')).toBe('[Tag] links and [tag]s');
  });

  it('joins words that overlap', () => {
    expect(marked('banner', 'bann anne')).toBe('[banne]r');
  });

  it('marks the right letters after ones that change length without case or accents', () => {
    expect(marked('İß ﬁ 한 Café', 'cafe')).toBe('İß ﬁ 한 [Café]');
  });

  it('leaves text with no match whole', () => {
    expect(marked('Wave', 'x')).toBe('Wave');
    expect(marked('', 'x')).toBe('');
  });
});
