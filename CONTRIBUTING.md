# Contributing

You need Node 22.12 or later (`.nvmrc` has the version CI uses) and pnpm 10.

```bash
pnpm install
pnpm exec playwright install chromium
brew bundle # typos, actionlint and zizmor, which aren't on npm
```

`pnpm verify` runs every check that CI does. [CI](#ci) says which of them a pull request can skip.

| Script             | What it does                                                                           |
| ------------------ | -------------------------------------------------------------------------------------- |
| `pnpm test`        | Unit tests, and tests that draw the components (Vitest).                               |
| `pnpm test:e2e`    | Builds the examples and tests them in Chromium (Playwright and axe).                   |
| `pnpm test:packed` | Installs the packed packages into copies of the examples, outside this repo, with npm. |
| `pnpm test:fail`   | Builds VitePress sites whose style guides have a mistake, and checks each one stops.   |
| `pnpm check`       | Types, in TypeScript, Astro and Vue files.                                             |
| `pnpm lint`        | ESLint (with the Baseline target), spelling, unused code and the workflows.            |
| `pnpm format`      | Prettier. `pnpm format:check` only reports.                                            |

The scripts for the docs site start with `site:`. See [Docs site](#docs-site).

`test:packed` also builds the Astro examples on the [oldest Astro and Starlight](#astro-versions) that the
package allows. And it runs `lookbooklet init` from its tarball in a new Astro site, a new Starlight site
and a new site of each VitePress, 1 and 2, and builds each. The files that `init` writes are the "A
complete page" samples of the two READMEs, and a unit test fails when they differ. So change a sample in
both places: the README, and `packages/lookbooklet/templates/`.

To see a change, run `pnpm dev` in one of the folders in `examples/`.

The browser tests serve the examples on ports 4331 and up, and the docs site on port 4491. If something
else is using one, give the first port in `E2E_PORT`, such as `E2E_PORT=4431 pnpm verify`. The docs site
then takes the tenth port after it, such as 4441.

## Layout

- `core/`: the styles and browser code that don't depend on a framework, with their unit tests. It
  imports only from itself.
- `packages/astro/`: the `astro-lookbooklet` package, which ships as source. Its `src/starlight/` is the
  part for Starlight sites, and the only part of it that may use Starlight or PostCSS.
- `src/starlight/index.js`, `panel-tokens.js` and `panel-rules.js` there are JavaScript because Node loads
  them from a site's `astro.config`, and it doesn't strip types from packages in `node_modules`.
- `packages/vitepress/`: the `vitepress-lookbooklet` package, which ships as source too. Its
  `src/plugin/` is the Vite plugin. It's JavaScript for the same reason, because Node loads it from a
  site's config.
- `packages/lookbooklet/`: the `lookbooklet` package, which is the command `npx lookbooklet init`. It's
  JavaScript with no dependencies, because people run it through `npx` without pinning a version. It
  never changes a file that a site has already: it prints the lines for the user to add.
  `templates/` holds the files that it writes, one folder for each kind of site.
- `skills/`: two skills for coding agents. `style-guide` assesses an existing site or theme and builds its
  style guide, and changes nothing about how the site looks. `fix-gaps` changes what that guide lists as
  known gaps. Keep them apart, so that nobody's design changes while they document it. `style-guide`
  tells the agent to read the kit's guides at the installed version, so keep props and options in those,
  and only what they don't say in the skill. `scripts/skill.test.ts` checks the names that both use.
  `.claude-plugin/` makes this repository a Claude Code plugin with the skills in it. The plugin has no
  version, so each commit on `main` counts as a new one, and a release isn't needed.
- `examples/`: six sites that use the packages. Their `e2e/` folders hold their own browser tests.
  In `examples/basic` and `examples/vitepress`, `/stress/` styles bare elements as heavily as it can, to
  check that the kit ignores it, `/minimal/` has the least a style guide can have, plus a theme toggle,
  `/props/` has the combinations of props that no other page uses, and `/nested/` has a style guide in a
  sample of another. They aren't for show, and nothing links to them. `examples/vitepress/test/` holds
  more pages for its browser tests. `examples/vitepress-2` is the same site on VitePress 2: see
  [VitePress 1 and 2](#vitepress-1-and-2). `examples/one-theme` and `examples/vitepress-one-theme` are one
  site, in each kit, that has only a dark theme. `e2e/one-theme.spec.ts` has the tests of both.
- `e2e/`: browser tests of the kit itself. `playwright.config.ts` lists the examples they run against.
- `docs-site/`: the site, https://lookbooklet.jasonworden.com. See [Docs site](#docs-site).
- `scripts/`: what packing and the tests above need.
- `packages/*/docs/`: each package's guides. Its README is the short version that npm shows: what it
  is, one complete page, and links to the guides. Put detail in a guide, and link to it by its full
  GitHub address, because npm shows the README too.
- `logo/`: the project's logo, which is one drawing. The right page is higher than the left on purpose,
  like a raised eyebrow, and the arches are level at both ends, because a slope there looks angry or
  worried. Use it on violet first, with the book in yellow and the name in white. Elsewhere it's in one
  color: violet on light, yellow on dark and black on yellow. `lockup.svg` has the name beside it, and
  `mark-mono.svg` takes the color of the text around it. `mark.svg` is the same drawing in yellow and
  violet, for the menu in the kits and the icon. `icon.svg` is that icon, on cream or, in dark mode, on
  black, and `icon-16.svg` is its version for 16 pixels, where round eyes blur. The packages' READMEs load
  their picture from GitHub, because npm shows them too. READMEs that npm already has load `mark.svg`, so
  keep that file. The paths are also in `core/kit.css`, both `SwatchMark`s and the site's `Logo.astro`.

The two packages have the same features and the same look. A change to one usually needs the same change
in the other, and in its README and `docs/`.

Each package's `src/core` is a symlink to `core/`, so an edit there shows at once in every example. npm
and pnpm leave symlinks out of a tarball, so `scripts/core-link.mjs` puts a real copy there while a
package is packed. If a pack fails, the copy stays, and Git shows it. Run
`node ../../scripts/core-link.mjs link` in the package's folder to get the link back.

## Browser support

The kit targets [Baseline 2026](https://web.dev/baseline), and `BASELINE` in `eslint.config.mjs` holds
lint to it. It's 2026 because CSS anchor positioning places the tips and the menu under the title, and
it became Baseline that year. The plan is to stay on 2026: don't use a newer feature unless the page
works without it, and don't raise the year for one. "Browser support" in each package's
`docs/limits.md` says the same to users.

Pull request titles follow [Conventional Commits](https://www.conventionalcommits.org).

## CI

`ci.yml` has six jobs. A pull request skips `test`, `e2e`, and the checks of the docs site, which are
`site` and the last steps of `quality`, when it can't affect them:

| A pull request that changes only                                                                      | Docs site | `test` | `e2e` |
| ----------------------------------------------------------------------------------------------------- | --------- | ------ | ----- |
| Markdown in the root but the README, or the root `LICENSE` and `THIRD-PARTY-LICENSES`                 | No        | No     | No    |
| Those, `docs-site/`, `wrangler.jsonc` or `logo/`                                                      | Yes       | No     | No    |
| `.claude-plugin/`                                                                                     | No        | Yes    | No    |
| Those, the root README, a package's README, `docs/` or licenses, `packages/lookbooklet/` or `skills/` | Yes       | Yes    | No    |
| `version` in `packages/*/package.json`, which is a release                                            | No        | Yes    | No    |
| `e2e/`, `examples/vitepress-2/` or `examples/vitepress-one-theme/`                                    | No        | Yes    | Yes   |
| Anything else: `core/`, a kit's code, the other examples, `scripts/`, a config, the lockfile          | Yes       | Yes    | Yes   |

- `changes` reads the changed files and decides. The rules are in `scripts/ci-scope.mjs`, with the
  reason for each, and `scripts/ci-scope.test.ts` tests them. A path that the rules don't name runs
  everything, and so does a pull request that changes no file.
- `quality` always runs. It formats and spell-checks the files that the other checks are skipped for.
- `e2e` and `site` run the browser tests, each on two runners with half of them. They set how long a run
  takes, and they're short of CPU, so more workers on one runner don't help. Before you add a job, count
  what a few pull requests pushed together would start: the account runs 20 jobs at once, and the rest
  wait. A full run has 10, of which 8 run together.
- A push to `main` runs everything, whatever it changes, because a release waits for that run. The
  release itself is the exception: it's on top of a commit whose pull request passed what it needed, so it
  runs only `quality` and `test`, there and on its pull request. With any other change in it, even in the
  same files, it runs everything.
- `main` takes a pull request only when it's up to date, so what CI checked is what gets merged.
- `ci` always runs, and fails unless every other job succeeded, or was skipped because `changes`
  succeeded and said to skip it. It's the one check to require on `main`.
  `scripts/ci-workflow.test.ts` runs its script on made-up results.

Before you add a rule that skips a job, find what that job reads. A README isn't only prose, so each
one runs `test`: a unit test looks for a heading in the root's, and the unit tests and the packed
install build the "A complete page" sample in a package's. `core/` is in both kits through a link, and
`e2e/parity.spec.ts` compares the two kits, so a change to either kit runs all of the browser tests.

## Docs site

`docs-site/` is an Astro site with Starlight. Cloudflare serves it at https://lookbooklet.jasonworden.com.

| Script                   | What it does                                                                         |
| ------------------------ | ------------------------------------------------------------------------------------ |
| `pnpm site:dev`          | Serves the site while you work on it. Search and the demos need a build.             |
| `pnpm site:build`        | Builds the site into `docs-site/dist/`, with a demo of four of the examples.         |
| `pnpm site:check`        | Types. `pnpm check` leaves the site out, because Astro makes types from its content. |
| `pnpm site:test:unit`    | Its unit tests, in `docs-site/test/`. `pnpm test` runs them too.                     |
| `pnpm site:deploy:check` | Checks what wrangler would deploy, without deploying it. Build first.                |
| `pnpm site:test`         | Reads the built pages: links, headings, the demos and the headers. Build first.      |
| `pnpm site:test:e2e`     | Tests the built site in Chromium. Build first.                                       |

### Where its text comes from

- **The docs** are the packages' own READMEs and `docs/`, so change them there. The build copies them to
  `docs-site/src/content/docs/docs/`, which Git ignores, and points their links at the site.
  `docs-site/src/content-sync/manifest.ts` lists the pages, with their titles and their order. A new guide
  needs an entry there, and a test fails without one.
- **The other pages** are in `docs-site/src/content/docs/` and `docs-site/src/pages/`.
- **The demos** under `/examples/` are built from `examples/basic`, `starlight`, `vitepress` and
  `one-theme`, by `docs-site/scripts/demos.mjs`.
- **The icons** are made from `logo/`. After a change there, run
  `pnpm --filter lookbooklet-site icons`.

### Links to other sites

Each one opens in a new tab, so a reader keeps their place, and tells a screen reader that it does. Links to
this site stay in the same tab. `docs-site/test/built/links.test.ts` checks every link on every built page.

- **In Markdown,** `docs-site/src/lib/rehype-external-links.ts` does it.
- **In a component,** add `{...NEW_TAB}` from `docs-site/src/site.ts`. `theme.css` adds the words for a screen
  reader. A link with an `aria-label` needs "(opens in a new tab)" in the label.

### Its address

`docs-site/src/site.ts` holds the site's address, and everything but `wrangler.jsonc` takes it from there.
A test compares the two.

### How it's deployed

The site is a Cloudflare Worker with no code, only files. `wrangler.jsonc` configures it, and
`docs-site/public/_headers` and `_redirects` hold its headers and redirects. Workers Builds, Cloudflare's
own CI, deploys every push to `main`. It doesn't wait for `ci`: what keeps a broken change off the site is
that `main` requires `ci`. In the Cloudflare dashboard, the Worker has the name in `wrangler.jsonc`, and its
_Settings → Build_ has:

| Setting                   | Value                       |
| ------------------------- | --------------------------- |
| Repository                | This one                    |
| Production branch         | `main`                      |
| Builds for other branches | Off                         |
| Root directory            | `/`                         |
| Build command             | `pnpm site:build`           |
| Deploy command            | `pnpm exec wrangler deploy` |

Workers Builds takes Node's version from `.nvmrc` and pnpm's from `packageManager` in `package.json`. To
check the configuration without deploying, as CI does, build the site, then run `pnpm site:deploy:check`.
`pnpm exec wrangler dev` serves the build with its headers and redirects. wrangler needs Node 22.19 or
later, and so does `pnpm verify`.

After a merge to `main`, check that the deploy went through:

1. The commit has a check from Cloudflare, and it says `success`. It says `null` while the build runs.

   ```bash
   gh api repos/jasonworden/lookbooklet/commits/main/check-runs \
     --jq '.check_runs[] | select(.app.slug == "cloudflare-workers-and-pages") | "\(.name): \(.conclusion)"'
   ```

2. The site answers, and shows the change:

   ```bash
   curl -sI https://lookbooklet.jasonworden.com/ | head -1
   ```

To undo a bad deploy, open the Worker's _Deployments_, find the last good one, and choose _Rollback_ in
its menu. Then revert the commit on `main`, or the next push deploys it again.

### Moving to lookbooklet.dev

1. Write a small Worker that answers every path with a permanent redirect to the same path on the new
   address, and have it ready to deploy, with no address yet.
2. Change `SITE` in `docs-site/src/site.ts` and the `pattern` in `wrangler.jsonc`, and the address in this
   file and `AGENTS.md`.
3. As soon as that is deployed and the site's Worker has let go of the old address, give it to the
   redirect's Worker, so that old links keep working. An address can belong to only one Worker.
4. Update the website field of the GitHub repository, `homepage` in each package's `package.json` and in
   `.claude-plugin/plugin.json`, and the READMEs. `docs-site/test/site-links.test.ts` fails until the files
   have the new address.

## Astro versions

`astro-lookbooklet` works on the current major of Astro and the one before it, as Astro itself gives
security fixes to those two only. Its oldest Starlight is the first one for the older Astro. Neither needs
code of its own: the kit uses slots, `Astro.locals` and a script, which are the same in both. Astro 6 keeps
some white space that Astro 7 drops, so a few words have a space more beside them there.

The examples, the docs site and the checks of a pull request are on the newest. For the older ones:

- `pnpm test:packed` builds the examples on the oldest Astro and Starlight in `peerDependencies`.
- Each Monday the `astro` workflow runs the types, and the Astro kit's unit and browser tests, on that pair
  and on two more. It leaves out `e2e/parity.spec.ts`, because of that white space. If it fails, a change here broke the kit on one of them. You can also start it by hand:

```bash
gh workflow run astro.yml
```

To see a failure here, move the examples to those versions, and undo that with Git when you're done:

```bash
node scripts/use-astro.mjs 6.0.0 0.38.0
pnpm install --no-frozen-lockfile
pnpm test:e2e --project=basic --project=basic-shared --project=starlight --project=one-theme
```

When a new major of Astro comes out, move the ranges in `packages/astro/package.json`, the versions in
`astro.yml`, and the docs that name the oldest. `scripts/astro-versions.test.ts` fails until they agree.

## VitePress 1 and 2

One package, `vitepress-lookbooklet`, works on both VitePress 1 and the alpha of VitePress 2, so a site
that moves up keeps its style guide and changes nothing. There's no package, branch or npm tag for
VitePress 2. What the package does for one of them only, such as in `src/plugin/slots.js`, says so in a
comment.

`examples/vitepress` runs on VitePress 1, and `examples/vitepress-2` on VitePress 2. They're the same
site. Most of the second one's theme is links to the first one's, so change it there. Its pages and its
config are copies, because VitePress 2 takes a page's address from where the file really is. A unit test,
`scripts/examples.test.ts`, fails when they differ.

The checks run on both: `pnpm check`, `test:packed`, `test:fail`, and `test:e2e`, where the second example
has the first one's tests. `e2e/parity.spec.ts` holds both to the Astro example's look. The plugin's unit
tests run on the Vite of each. `examples/vitepress-one-theme` runs on VitePress 1 only.

Both versions are pinned, VitePress 2 to one alpha, because the next one can change anything. To move to
the newest of each, in the `package.json` files and in the docs that name one:

```bash
pnpm vitepress:update
```

Then run `pnpm install`, `pnpm dedupe` and the checks. A new VitePress can ask for a newer Vite, and
without `pnpm dedupe` the old one stays beside it.

Dependabot is told to skip version updates of `vitepress`, because it puts one version in both examples.
`scripts/vite-versions.test.ts` fails if anything does, or if the places that name a version differ.

A site can install a newer VitePress before this repository moves to it. So each Monday the `vitepress`
workflow does the same update, then runs the type checks and every test, without changing anything here.
If it fails, a new VitePress broke the kit, and GitHub emails you. GitHub turns a schedule off after 60
days without a commit to the repository. You can also start it by hand:

```bash
gh workflow run vitepress.yml
```

Once VitePress 2 has a stable release, the same command moves to it, and no longer to a prerelease. The
docs then need new words by hand. After that, it leaves the oldest version that the package allows alone.

## Vite versions

There are two Vites in this repository, and they don't have to match.

- **The root's `vite`** is the one that Vitest, Astro and VitePress 2 run on. It follows what they need.
  `vite-8` in `packages/vitepress/package.json` is the same one, for the plugin's unit tests. Keep those
  two ranges the same.
- **`vite` in `packages/vitepress/package.json`** is the one that VitePress 1 runs on here, so the
  plugin's unit tests and its types are checked against it. An override in `pnpm-workspace.yaml`,
  `vitepress@1>vite`, makes VitePress 1 use it. Keep those two ranges the same too.

A unit test, `scripts/vite-versions.test.ts`, fails when either pair differs.

VitePress 1 asks for Vite 5, which gets no more security fixes, and its development server has known
holes. So VitePress 1 runs on Vite 6 here, which it doesn't ask for but works on: every test passes.
People's own sites still get Vite 5 with VitePress 1. `pnpm test:packed` is the check for that: it
installs from npm, outside this workspace, where the override doesn't apply, and builds the
VitePress example and the README's page on Vite 5.

When the kit drops VitePress 1, delete the override and `vite-8`, and give `packages/vitepress` the Vite
that VitePress 2 asks for.

Dependabot treats `vite` as one dependency, and puts one version in both `package.json` files. That
is wrong here: it once lowered the root's from 8 to 6 to raise the other from 5 to 6. Put the
root's back by hand, change the override to match `packages/vitepress`, and run `pnpm install`.

## Releases

To release, change `version` in every `packages/*/package.json` in a pull request and merge it. With
nothing else in it, [CI is short](#ci). The packages always have the same version. When CI passes on `main`, `release.yml` publishes each package
whose version isn't on npm yet, leaving out any marked `private`. It then tags the version, and creates a
GitHub Release that lists the merged pull requests. A merge that doesn't change the version publishes
nothing.

There is no npm token. npm trusts this repository's `release.yml` instead
([how that works](https://jasonworden.com/blog/publishing-without-tokens/)). It needs all of these:

1. The GitHub environment `npm`, which only `main` can deploy to (_Settings → Environments_).
2. A trusted publisher on npmjs.com for each package. A new one expires if nothing publishes through it for two days, so add it
   just before a release. It can't be edited, only replaced.

   ```bash
   npm trust github astro-lookbooklet --file release.yml --repo jasonworden/lookbooklet --env npm --allow-publish
   ```

   ```bash
   npm trust github vitepress-lookbooklet --file release.yml --repo jasonworden/lookbooklet --env npm --allow-publish
   ```

   ```bash
   npm trust github lookbooklet --file release.yml --repo jasonworden/lookbooklet --env npm --allow-publish
   ```

   npm can't trust a package that doesn't exist yet, so publish a new one's first version by hand.
   `lookbooklet` installs the kit at its own version, so never publish it ahead of the other two.

3. The repository variable `NPM_RELEASE_ENABLED` set to `true`. Any other value turns releases off.
4. On npmjs.com, for each package, _Publishing access_ set to "Require two-factor authentication and disallow bypass 2fa
   tokens", so a stolen token can't publish either.

### When a release fails

- **`E404` or `ENEEDAUTH` from `npm publish`** almost always means the trusted publisher: it expired, or its
  repository, workflow file or environment doesn't match exactly. Replace it, then use _Re-run failed
  jobs_. Turn on debug logging there to see npm's side of it.
- **One package published and another failed:** fix the cause, then _Re-run failed jobs_. It skips what
  npm already has. Do it before you merge anything else, or the second package ships from a newer commit
  than the first. Do it within a day too, because the packed files are deleted after that.
- **Published, but no tag or GitHub Release:** _Re-run failed jobs_ adds them and doesn't publish again.
- **GitHub Actions is down:** publish by hand from a clean, up-to-date `main` with `npm login`, then
  `npm publish` in each package's folder. Then tag the commit and create the release.
