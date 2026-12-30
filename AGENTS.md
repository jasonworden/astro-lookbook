# lookbooklet

Packages that add a style guide page to an Astro or VitePress site, with the site's own colors, type and
buttons. A pnpm workspace: `packages/` has what is published, `core/` what both kits share, `examples/` the
sites that the tests use, and `docs-site/` the project's site.

[CONTRIBUTING.md](CONTRIBUTING.md) has everything about working here. Read its section on what you are
about to change first.

## Commands

```bash
pnpm install
pnpm verify      # every check that CI runs, which takes minutes
pnpm test        # unit tests
pnpm test:e2e    # browser tests of the kits
pnpm lint
pnpm check       # types
pnpm format
pnpm site:build && pnpm site:test && pnpm site:test:e2e   # the docs site
```

## Easy to miss

- A change to one kit usually needs the same change in the other, and in its README and `docs/`.
- The docs on the site are the packages' own Markdown. Change them in `packages/`.
- On the site, a link to another host opens in a new tab. Markdown does it by itself. A link in a
  component needs `{...NEW_TAB}`.
- Pull request titles follow Conventional Commits.

## After a merge to `main`

Cloudflare deploys https://lookbooklet.jasonworden.com on every push to `main`. Confirm it before you call
the work done: "How it's deployed" in CONTRIBUTING.md has the two commands. If the version in `packages/`
changed, check that `release.yml` published it too.
