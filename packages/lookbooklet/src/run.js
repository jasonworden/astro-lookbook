// The command itself: it reads the flags, makes a plan, carries it out and reports. What it prints
// to, and what runs the package manager, are passed in, so a test needs no terminal and no network.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { paint } from './paint.js';
import { plan } from './plan.js';
import { KINDS, Stop } from './site.js';

/** @returns {string} This package's version. */
const ownVersion = () =>
  JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf-8')).version;

/** The part of the README that says how to get the skill for coding agents. */
const SKILL = 'https://github.com/jasonworden/lookbooklet#let-an-agent-build-it';

const HELP = `Usage: lookbooklet init [options]

Sets up a style guide in the site that it's run in. It installs astro-lookbooklet or
vitepress-lookbooklet, writes the page, and prints any line that's left for you to add to your config.
It asks nothing, and never changes a file that's there already.

Options:
  --astro, --starlight, --vitepress   Say what kind of site it is, when it can't tell.
  --root <dir>                        VitePress: the folder that your pages are in, such as docs.
  --no-install                        Write the files, and print the install command.
  --dry-run                           Print what it would do, and do nothing.
  -h, --help                          Print this.
  -v, --version                       Print the version.

For a site that's designed already, there's a skill that has a coding agent write the guide from it:
${SKILL}
`;

const OPTIONS = /** @type {const} */ ({
  astro: { type: 'boolean' },
  starlight: { type: 'boolean' },
  vitepress: { type: 'boolean' },
  root: { type: 'string' },
  install: { type: 'boolean', default: true },
  'dry-run': { type: 'boolean' },
  help: { type: 'boolean', short: 'h' },
  version: { type: 'boolean', short: 'v' },
});

/** A mistake in how the command was called. */
class Usage extends Error {}

/**
 * @param {string[]} argv
 */
function readArgs(argv) {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      options: OPTIONS,
      allowPositionals: true,
      allowNegative: true,
    });
  } catch (error) {
    throw new Usage(/** @type {Error} */ (error).message);
  }
  const { values, positionals } = parsed;
  const kinds = /** @type {const} */ (['astro', 'starlight', 'vitepress']).filter(
    (kind) => values[kind],
  );
  if (kinds.length > 1)
    throw new Usage(`Pass one of --${kinds.join(', --')}, not ${kinds.length}.`);
  return { values, positionals, kind: kinds[0] };
}

/**
 * @typedef {object} Io
 * @property {string} cwd The site's folder.
 * @property {Record<string, string | undefined>} env
 * @property {(text: string) => void} out
 * @property {(text: string) => void} err
 * @property {import('./paint.js').Color} [outColor]
 * @property {import('./paint.js').Color} [errColor]
 * @property {(command: string, args: string[], cwd: string) => Promise<number>} install Runs a
 *   package manager, and resolves to its exit code.
 */

/**
 * @param {string[]} argv The arguments after `lookbooklet`.
 * @param {Io} io
 * @returns {Promise<number>} The exit code: 0, 1 for a stop or a failed install, 2 for a wrong call.
 */
export async function run(argv, io) {
  const red = paint(io.errColor ?? 'off');
  /** @type {(message: string) => void} */
  const fail = (message) => io.err(`${red.bold(red.red('error'))} ${message}\n`);

  try {
    const { values, positionals, kind } = readArgs(argv);
    if (values.version) {
      io.out(`${ownVersion()}\n`);
      return 0;
    }
    if (values.help || positionals.length === 0) {
      io.out(HELP);
      return 0;
    }
    if (positionals.length > 1 || positionals[0] !== 'init') {
      throw new Usage(`There’s no command "${positionals.join(' ')}". The one command is init.`);
    }
    return await init(io, {
      ...(kind && { kind }),
      ...(values.root !== undefined && { root: values.root }),
      install: values.install,
      dryRun: values['dry-run'] ?? false,
    });
  } catch (error) {
    if (error instanceof Usage) {
      fail(error.message);
      io.err(`\n${HELP}`);
      return 2;
    }
    if (error instanceof Stop) {
      fail(error.message);
      return 1;
    }
    throw error;
  }
}

/**
 * @param {Io} io
 * @param {{ kind?: import('./site.js').Kind, root?: string, install: boolean, dryRun: boolean }} options
 * @returns {Promise<number>}
 */
async function init(io, { kind, root, install, dryRun }) {
  const version = ownVersion();
  const todo = plan(io.cwd, {
    ...(kind && { kind }),
    ...(root !== undefined && { root }),
    version,
    env: io.env,
  });
  const c = paint(io.outColor ?? 'off');
  /** @type {(text?: string) => void} */
  const say = (text = '') => io.out(`${text}\n`);
  /** One step: a word for what happened, in a column, and what it happened to. */
  /** @type {(style: import('./paint.js').Style, word: string, what: string, why?: string) => void} */
  const step = (style, word, what, why) =>
    say(`  ${style(word.padEnd(dryRun ? 11 : 5))}  ${what}${why ? c.dim(`  ${why}`) : ''}`);

  say(
    `${c.bold(c.brand('lookbooklet'))} ${c.dim(`${version}: ${KINDS[todo.kind].label}, with ${todo.manager}`)}`,
  );
  say();

  for (const file of todo.files) {
    if (file.exists) {
      step(c.yellow, 'kept', file.path, 'it’s there already');
    } else if (dryRun) {
      step(c.green, 'would write', file.path);
    } else {
      mkdirSync(dirname(join(io.cwd, file.path)), { recursive: true });
      // `wx` fails on a file that appeared since the plan was made, so nothing is ever overwritten.
      writeFileSync(join(io.cwd, file.path), file.content, { flag: 'wx' });
      step(c.green, 'wrote', file.path);
    }
  }

  const [command, args] = todo.command;
  const shown = [command, ...args].join(' ');
  let failed = false;
  if (todo.installed) {
    step(c.yellow, 'kept', todo.kit, 'it’s in package.json already');
  } else if (dryRun) {
    step(c.green, 'would run', shown);
  } else if (install) {
    failed = (await io.install(command, args, io.cwd)) !== 0;
    if (!failed) step(c.green, 'ran', shown);
  }

  /** @type {(lines: string[]) => void} */
  const block = (lines) => {
    say();
    for (const text of lines) say(`  ${c.dim('│')} ${text}`.trimEnd());
    say();
  };

  if (failed) {
    say();
    const red = paint(io.errColor ?? 'off');
    io.err(`${red.bold(red.red('error'))} The install failed. Run it yourself:\n`);
    block([c.cyan(shown)]);
  } else if (!todo.installed && !install && !dryRun) {
    say();
    say(`${c.bold('Install the kit')}:`);
    block([c.cyan(shown)]);
  } else {
    say();
  }

  if (todo.change) {
    say(`${c.bold('One change is left')}, in ${c.bold(todo.change.file)}:`);
    block(
      todo.change.lines.map(
        ({ text, comment }) => `${text && c.cyan(text)}${comment ? c.dim(` // ${comment}`) : ''}`,
      ),
    );
  }
  for (const note of todo.notes) say(c.dim(note));
  if (todo.notes.length > 0) say();

  say(`${c.dim('Then start the site and open')} ${c.underline(todo.address)}`);
  if (!failed) {
    say();
    say(c.dim('Site designed already? A coding agent can write the guide from it:'));
    say(c.underline(SKILL));
  }
  return failed ? 1 : 0;
}
