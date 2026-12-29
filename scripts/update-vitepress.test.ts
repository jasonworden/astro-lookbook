// @vitest-environment node
import { expect, it } from 'vitest';
import { newest } from './update-vitepress.mjs';

const published = {
  created: '2026-01-01T00:00:00.000Z',
  '1.6.4': '2026-01-01T00:00:00.000Z',
  '2.0.0-alpha.9': '2026-02-01T00:00:00.000Z',
  '2.0.0-alpha.10': '2026-03-01T00:00:00.000Z',
  '1.6.5-beta.1': '2026-04-01T00:00:00.000Z',
};
const later = Date.parse('2026-12-01');

it('takes the last release of VitePress 1, and the last alpha of VitePress 2', () => {
  expect(newest(published, '1', later)).toBe('1.6.4');
  expect(newest(published, '2', later)).toBe('2.0.0-alpha.10');
});

it('takes the release of VitePress 2 once there is one', () => {
  const stable = {
    ...published,
    '2.0.0': '2026-05-01T00:00:00.000Z',
    '2.1.0-beta.1': '2026-06-01T00:00:00.000Z',
  };
  expect(newest(stable, '2', later)).toBe('2.0.0');
});

it('leaves out a version that pnpm would call too new', () => {
  expect(newest(published, '2', Date.parse('2026-02-15'))).toBe('2.0.0-alpha.9');
});
