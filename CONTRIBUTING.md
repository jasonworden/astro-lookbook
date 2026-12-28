# Contributing

You need Node 22.12 or later (`.nvmrc` has the version CI uses) and pnpm 10.

```bash
pnpm install
pnpm exec playwright install chromium
brew bundle # typos, actionlint and zizmor, which aren't on npm
```

`pnpm verify` runs every check that CI does.

| Script             | What it does                                                                          |
| ------------------ | ------------------------------------------------------------------------------------- |
| `pnpm test`        | Unit tests, and tests that draw the components (Vitest).                              |
| `pnpm test:e2e`    | Builds the examples and tests them in Chromium (Playwright and axe).                  |
| `pnpm test:packed` | Installs the packed package into copies of the examples, outside this repo, with npm. |
| `pnpm check`       | Types, in TypeScript and Astro files.                                                 |
| `pnpm lint`        | ESLint (with the Baseline target), spelling, unused code and the workflows.           |
| `pnpm format`      | Prettier. `pnpm format:check` only reports.                                           |

To see a change, run `pnpm dev` in `examples/basic` or `examples/starlight`.

The browser tests serve the examples on ports 4331 and up. If something else is using one, give the
first port in `E2E_PORT`, such as `E2E_PORT=4431 pnpm verify`.

## Layout

- `core/`: the styles and browser code that don't depend on a framework, with their unit tests. It
  imports only from itself.
- `packages/astro/`: the `astro-lookbook` package, which ships as source. Its `src/starlight/` is the
  part for Starlight sites, and the only part that may use Starlight or PostCSS.
- `src/starlight/index.js` and `panel-tokens.js` there are JavaScript because Node loads them from a
  site's `astro.config`, and it doesn't strip types from packages in `node_modules`.
- `examples/`: two sites that use the package. Their `e2e/` folders hold their own browser tests.
  In `examples/basic`, `/stress/` styles bare elements as heavily as it can, to check that the kit
  ignores it, and `/minimal/` has the least a style guide can have, plus a theme toggle. Neither is for
  show, and nothing links to them.
- `e2e/`: browser tests of the kit itself. `playwright.config.ts` lists the examples they run against.

Each package's `src/core` is a symlink to `core/`, so an edit there shows at once in every example. npm
and pnpm leave symlinks out of a tarball, so `scripts/core-link.mjs` puts a real copy there while a
package is packed. If a pack fails, the copy stays, and Git shows it. Run
`node ../../scripts/core-link.mjs link` in the package's folder to get the link back.

Pull request titles follow [Conventional Commits](https://www.conventionalcommits.org).

## Releases

To release, change `version` in every `packages/*/package.json` in a pull request and merge it. The
packages always have the same version. When CI passes on `main`, `release.yml` publishes each package
whose version isn't on npm yet, leaving out any marked `private`. It then tags the version, and creates a
GitHub Release that lists the merged pull requests. A merge that doesn't change the version publishes
nothing.

There is no npm token. npm trusts this repository's `release.yml` instead
([how that works](https://jasonworden.com/blog/publishing-without-tokens/)). It needs all of these:

1. The GitHub environment `npm`, which only `main` can deploy to (_Settings → Environments_).
2. A trusted publisher on npmjs.com for each package. A new one expires if nothing publishes through it for two days, so add it
   just before a release. It can't be edited, only replaced.

   ```bash
   npm trust github astro-lookbook --file release.yml --repo jasonworden/astro-lookbook --env npm --allow-publish
   ```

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
