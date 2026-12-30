# <img src="logo/lockup.svg" alt="lookbooklet" height="48">

Components that draw a style guide page from your site's real components, with each example in your
light theme and your dark theme, or once if your site has one theme. There are two packages, with the same features and the same look, and a command that sets them up.

| Package                                                 | For                       |
| ------------------------------------------------------- | ------------------------- |
| [`astro-lookbooklet`](packages/astro/README.md)         | Astro and Starlight sites |
| [`vitepress-lookbooklet`](packages/vitepress/README.md) | VitePress sites           |

[`lookbooklet`](packages/lookbooklet/README.md) sets up either one. Run it in your site's folder:

```bash
npx lookbooklet init
```

The docs, with a search and live demos, are at [lookbooklet.jasonworden.com](https://lookbooklet.jasonworden.com/).

The Astro package was called `astro-lookbook` before 0.4.0. See
[Moving from astro-lookbook](packages/astro/docs/migrating.md).

## Let an agent build it

For a site that's designed but not documented, there's a skill for coding agents. It takes stock of the
colors, type and components that your site really uses, checks any old design docs against the code, and
builds the style guide from that. What's inconsistent or broken goes in the guide as a list of known gaps,
and your site's own pages stay as they are.

In Claude Code:

```text
/plugin marketplace add jasonworden/lookbooklet
/plugin install lookbooklet@lookbooklet
```

Then ask for a style guide in your site's folder, or run `/lookbooklet:lookbooklet-style-guide`. For
another agent, copy [`skills/lookbooklet-style-guide`](skills/lookbooklet-style-guide/SKILL.md) to where it
keeps its skills.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). MIT license.
