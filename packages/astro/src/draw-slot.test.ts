import { expect, it } from 'vitest';
import { drawSlot } from './draw-slot';

/** What Astro's `slots` are to the function, with one slot. Astro gives nothing for one that isn't there. */
const slots = (html: string | undefined) =>
  ({ render: async () => html }) as unknown as Parameters<typeof drawSlot>[0];

it.each([
  ['<p>A note</p>', '<p>A note</p>'],
  ['<!-- Why --> Text', '<!-- Why --> Text'],
  ['<!-- One,\n and --> <!-- two -->\n', undefined],
  [' ', undefined],
  ['', undefined],
  [undefined, undefined],
])('%j is drawn as %j', async (html, drawn) => {
  expect(await drawSlot(slots(html), 'note')).toBe(drawn);
});
