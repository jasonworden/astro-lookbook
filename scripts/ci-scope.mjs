// Which of ci.yml's jobs a change needs, from the files it changes.
//
// ci.yml's `changes` job pipes in the changed paths, one per line (a moved file under both its old
// path and its new one), and appends the answer to $GITHUB_OUTPUT as `name=value` lines:
//
//   test  Whether to run `test`: the unit tests, the packed install and the builds that should fail.
//   e2e   Whether to run `e2e`, the browser tests.
//
// It only takes a job away for paths it recognizes. Any other path (core/, a package's code, an
// example, a root config, a workflow, the lockfile, this script), or no path at all, runs both. A
// push to main (`--main`) runs both whatever it changes: a release waits for that run, and nothing
// makes a pull request catch up with main before it merges.
//
// `quality` always runs. It formats and spell-checks the files that this skips tests for.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/**
 * Text and pictures about the repository, which no test and no build reads. The packages have their
 * own copies of the licenses, and their READMEs load the logo from GitHub.
 */
const ABOUT_THE_REPOSITORY = /^([^/]+\.md|LICENSE|THIRD-PARTY-LICENSES)$|^logo\//;

/**
 * What the browser tests never load, but `test` does.
 *
 * - A package's README, guides and licenses. They go into its tarball, which the packed install
 *   builds. The unit tests read the READMEs' "A complete page" samples, and the lines that
 *   packages/astro/docs/starlight.md tells people to add.
 * - The command, `lookbooklet`. No example depends on it. The packed install runs it.
 * - The skill, and the manifests that make this repository a Claude Code plugin. A unit test reads the
 *   skill.
 */
const NOT_IN_A_BROWSER = [
  /^packages\/[^/]+\/(README\.md|LICENSE|THIRD-PARTY-LICENSES)$/,
  /^packages\/[^/]+\/docs\/.+\.md$/,
  /^packages\/lookbooklet\//,
  /^(skills|\.claude-plugin)\//,
];

/**
 * @param {string[]} paths Changed files, relative to the repository, with forward slashes.
 * @param {{ main?: boolean }} [options] `main` is for a push to main.
 */
export function scope(paths, { main = false } = {}) {
  const files = paths.map((path) => path.trim()).filter(Boolean);
  /** @param {(path: string) => boolean} test */
  const only = (test) => !main && files.length > 0 && files.every(test);

  const isAbout = (/** @type {string} */ path) => ABOUT_THE_REPOSITORY.test(path);
  const skipsBrowser = (/** @type {string} */ path) =>
    isAbout(path) || NOT_IN_A_BROWSER.some((known) => known.test(path));

  return { test: !only(isAbout), e2e: !only(skipsBrowser) };
}

/** @param {ReturnType<typeof scope>} result */
export function outputs(result) {
  return Object.entries(result)
    .map(([name, value]) => `${name}=${value}`)
    .join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const paths = readFileSync(0, 'utf8').split('\n');
  console.log(outputs(scope(paths, { main: process.argv[2] === '--main' })));
}
