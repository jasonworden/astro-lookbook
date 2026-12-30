import { expect, it } from 'vitest';
import { DEMOS } from '../scripts/demos.mjs';
import { DEMO_SITES } from '../src/lib/showcase';

it('shows the demos that are built, each with the folder that it is built from', () => {
  expect(DEMO_SITES.map(({ name, from }) => ({ name, from }))).toEqual(
    DEMOS.map(({ name, from }) => ({ name, from })),
  );
});
