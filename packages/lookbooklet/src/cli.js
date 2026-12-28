#!/usr/bin/env node
// What `npx lookbooklet` runs. All of the work is in run.js, which a test can call without a terminal.
import { spawn } from 'node:child_process';
import { colorFor } from './paint.js';
import { run } from './run.js';

/**
 * Runs a package manager in the site's folder, with its output passed through.
 *
 * @param {string} command
 * @param {string[]} args
 * @param {string} cwd
 * @returns {Promise<number>} Its exit code.
 */
function install(command, args, cwd) {
  return new Promise((resolve) => {
    // On Windows a package manager is a .cmd file, which only a shell can start.
    const child = spawn(command, args, {
      cwd,
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
    child.on('error', () => resolve(1));
    child.on('close', (code) => resolve(code ?? 1));
  });
}

process.exitCode = await run(process.argv.slice(2), {
  cwd: process.cwd(),
  env: process.env,
  out: (text) => process.stdout.write(text),
  err: (text) => process.stderr.write(text),
  outColor: colorFor(process.stdout, process.env),
  errColor: colorFor(process.stderr, process.env),
  install,
});
