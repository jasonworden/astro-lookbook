// Which of ci.yml's checks a change needs, from the files it changes.
//
// ci.yml's `changes` job pipes in the changed paths, one per line (a moved file under both its old
// path and its new one), and appends the answer to $GITHUB_OUTPUT as `name=value` lines:
//
//   test  Whether to run `test`: the unit tests, the packed install and the builds that should fail.
//   e2e   Whether to run `e2e`, the browser tests of the kit.
//   site  Whether to run `site`, the browser tests of docs-site/, and the last steps of `quality`, which
//         are its other checks.
//
// It only takes a check away for paths it recognizes. Any other path (core/, a package's code, an
// example, a root config, a workflow, the lockfile, this script), or no path at all, runs them all. A
// push to main (`--main`) runs them all whatever it changes, because a release waits for that run.
//
// `quality` always runs. It formats and spell-checks the files that this skips tests for.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/**
 * Text about the repository, which no test reads. The packages have their own copies of the licenses.
 * The root's README isn't here, because a test of the command reads it.
 */
const ABOUT_THE_REPOSITORY = /^((?!README\.md$)[^/]+\.md|LICENSE|THIRD-PARTY-LICENSES)$/;

/**
 * The site, how it's deployed, and the logo. The site's unit tests run in `test`, but also with the
 * site's checks, and no other test reads the logo: the packages' READMEs load it from GitHub.
 */
const THE_SITE = /^(docs-site|logo)\/|^wrangler\.jsonc$/;

/**
 * What the site neither shows nor tests. It does read the rest: the guides and READMEs of the packages,
 * the skill, the logo, the examples that it shows as demos, the code of both kits, and the root's
 * README, which has the same commands.
 */
const NOT_ON_THE_SITE = [
  ABOUT_THE_REPOSITORY,
  /^(\.claude-plugin|e2e)\//,
  /^examples\/(vitepress-2|vitepress-one-theme)\//,
];

/**
 * What the browser tests never load, but `test` does.
 *
 * - The root's README. The command's help sends people to a heading in it.
 * - A package's README, guides and licenses. They go into its tarball, which the packed install
 *   builds. The unit tests read the READMEs' "A complete page" samples, and the lines that
 *   packages/astro/docs/starlight.md tells people to add.
 * - The command, `lookbooklet`. No example depends on it. The packed install runs it.
 * - The skill, and the manifests that make this repository a Claude Code plugin. A unit test reads the
 *   skill.
 */
const NOT_IN_A_BROWSER = [
  /^README\.md$/,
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

  const skipsTests = (/** @type {string} */ path) =>
    ABOUT_THE_REPOSITORY.test(path) || THE_SITE.test(path);
  const skipsBrowser = (/** @type {string} */ path) =>
    skipsTests(path) || NOT_IN_A_BROWSER.some((known) => known.test(path));
  const skipsSite = (/** @type {string} */ path) =>
    NOT_ON_THE_SITE.some((known) => known.test(path));

  return { test: !only(skipsTests), e2e: !only(skipsBrowser), site: !only(skipsSite) };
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
