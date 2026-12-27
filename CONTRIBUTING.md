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
| `pnpm test:e2e`    | Builds both examples and tests them in Chromium (Playwright and axe).                 |
| `pnpm test:packed` | Installs the packed package into copies of the examples, outside this repo, with npm. |
| `pnpm check`       | Types, in TypeScript and Astro files.                                                 |
| `pnpm lint`        | ESLint (with the Baseline target), spelling, unused code and the workflows.           |
| `pnpm format`      | Prettier. `pnpm format:check` only reports.                                           |

To see a change, run `pnpm dev` in `examples/basic` or `examples/starlight`.

## Layout

- `src/`: the package, which ships as source. `src/starlight/` is the part for Starlight sites, and
  the only part that may use Starlight or PostCSS.
- `src/starlight/index.js` and `panel-tokens.js` are JavaScript because Node loads them from a site's
  `astro.config`, and it doesn't strip types from packages in `node_modules`.
- `examples/`: two sites that use the package. Their `e2e/` folders hold the browser tests.
  In `examples/basic`, `/stress/` styles bare elements as heavily as it can, to check that the kit
  ignores it, and `/minimal/` has the least a style guide can have, plus a theme toggle. Neither is for
  show, and nothing links to them.

Pull request titles follow [Conventional Commits](https://www.conventionalcommits.org).

## Releases

`release.yml` publishes the version in `package.json` when it isn't on npm yet, after CI passes on
`main`. It's off until all of these are done:

1. Publish the first version by hand, because npm sets up a trusted publisher on a package that exists.
2. On npmjs.com, add a trusted publisher: this repository, `release.yml`, and the environment `npm`.
3. In the repository's settings, create the environment `npm` and let only `main` deploy to it.
4. Set the repository variable `NPM_RELEASE_ENABLED` to `true`.
