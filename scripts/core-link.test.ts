// @vitest-environment node
// Runs core-link.mjs on a made-up repository in a temporary folder, laid out as this one is.
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = fileURLToPath(new URL('./core-link.mjs', import.meta.url));

let repo: string;
let pkg: string;
let link: string;

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'core-link-'));
  pkg = join(repo, 'packages/astro');
  link = join(pkg, 'src/core');
  mkdirSync(join(repo, 'core'));
  mkdirSync(join(pkg, 'src'), { recursive: true });
  writeFileSync(join(repo, 'core/kit.css'), '');
  writeFileSync(join(repo, 'core/app.ts'), '');
  writeFileSync(join(repo, 'core/app.test.ts'), '');
  symlinkSync('../../../core', link);
});

afterEach(() => rmSync(repo, { recursive: true, force: true }));

const run = (...args: string[]) =>
  execFileSync(process.execPath, [script, ...args], { cwd: pkg, stdio: 'pipe' });

function expectCopy() {
  expect(lstatSync(link).isDirectory()).toBe(true);
  expect(readdirSync(link).sort()).toEqual(['app.ts', 'kit.css']);
}

function expectLink() {
  expect(readlinkSync(link)).toBe('../../../core');
}

/** Neither command may take anything out of core/ itself. */
afterEach(() => {
  if (existsSync(repo)) {
    expect(readdirSync(join(repo, 'core')).sort()).toEqual(['app.test.ts', 'app.ts', 'kit.css']);
  }
});

describe('core-link.mjs', () => {
  it('copies core/ over the link, without its tests', () => {
    run('copy');
    expectCopy();
  });

  it('puts the link back', () => {
    run('copy');
    run('link');
    expectLink();
  });

  it('can run twice, from either state', () => {
    run('link');
    run('link');
    expectLink();

    run('copy');
    run('copy');
    expectCopy();

    run('link');
    run('link');
    expectLink();
  });

  // As a failed pack leaves it.
  it('replaces an older copy', () => {
    run('copy');
    writeFileSync(join(link, 'gone.ts'), '');
    run('copy');
    expectCopy();
  });

  it('changes nothing without a core/ to take from', () => {
    expect(() =>
      execFileSync(process.execPath, [script, 'copy'], { cwd: repo, stdio: 'pipe' }),
    ).toThrow(/No core/);
    expectLink();
  });

  it('refuses any other command', () => {
    expect(() => run('move')).toThrow(/copy\|link/);
    expectLink();
  });
});
