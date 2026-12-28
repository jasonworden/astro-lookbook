// A package's `src/core` is a symlink to core/, and npm and pnpm leave symlinks out of a tarball. So
// its `prepack` swaps the link for a real copy, and `postpack` puts the link back. Run in the
// package's folder. It uses only Node, so a package can be packed with nothing installed.
import { cpSync, existsSync, rmSync, symlinkSync } from 'node:fs';
import { resolve } from 'node:path';

const TARGET = '../../../core';
const link = resolve('src/core');
const core = resolve('src', TARGET);

const commands = {
  copy: () => cpSync(core, link, { recursive: true, filter: (path) => !path.endsWith('.test.ts') }),
  link: () => symlinkSync(TARGET, link, 'dir'),
};

const command = commands[process.argv[2]];
if (!command) throw new Error('Usage: node core-link.mjs copy|link');
// Checked before anything is removed, in case this runs in the wrong folder.
if (!existsSync(core)) throw new Error(`No core/ at ${core}. Run this in a package's folder.`);
// On a symlink, this removes the link and leaves what it points to.
rmSync(link, { recursive: true, force: true });
command();
