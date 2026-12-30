<img src="https://raw.githubusercontent.com/jasonworden/lookbooklet/main/logo/mark.svg" alt="" width="64" height="64">

# lookbooklet

One command that sets up a [lookbooklet](https://github.com/jasonworden/lookbooklet#readme) style guide
in an Astro, Starlight or VitePress site. A lookbooklet is a style guide page drawn from your site's
real components, with each example in your light theme and your dark theme.

```bash
npx lookbooklet init
```

Run it in your site's folder. It:

1. reads your `package.json` to tell what kind of site it is;
2. writes the style guide page, with a few sample stories to replace with your own;
3. installs the kit, with the package manager that your lockfile names;
4. prints the lines to add to your config, on a Starlight or VitePress site.

It asks nothing, and it never changes a file that's there already. Your config is yours: it prints the
lines, and you add them. It has no dependencies, and needs Node 22.12 or later.

## What it writes

| Site      | Kit                                                                                                          | Files                                                                                                              | Left for you                               |
| --------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------ |
| Astro     | [`astro-lookbooklet`](https://github.com/jasonworden/lookbooklet/blob/main/packages/astro/README.md)         | `src/pages/style-guide.astro`                                                                                      | Nothing                                    |
| Starlight | [`astro-lookbooklet`](https://github.com/jasonworden/lookbooklet/blob/main/packages/astro/README.md)         | `src/pages/style-guide.astro`, with `StarlightHead`                                                                | The plugin, in `astro.config.*`            |
| VitePress | [`vitepress-lookbooklet`](https://github.com/jasonworden/lookbooklet/blob/main/packages/vitepress/README.md) | `style-guide.md` and `.vitepress/theme/StyleGuidePage.vue`. Also a config and a theme file, if your site has none. | The plugin, in your config, if you had one |

A file that's there already is kept, and it says so. Then start your site and open `/style-guide/`.

## Options

| Option                                  | What it does                                                                               |
| --------------------------------------- | ------------------------------------------------------------------------------------------ |
| `--astro`, `--starlight`, `--vitepress` | Says what kind of site it is. It stops and asks for one of these when it can't tell.       |
| `--root <dir>`                          | VitePress: the folder that your pages are in. It looks in the current folder, then `docs`. |
| `--no-install`                          | Writes the files, and prints the install command for you to run.                           |
| `--dry-run`                             | Prints what it would do, and does nothing.                                                 |
| `--help`, `--version`                   |                                                                                            |

It exits with 0 when it's done, 1 when it stops or the install fails, and 2 for an option it doesn't
know.

Its output is colored in a terminal, and plain text in a file, a pipe or CI. `NO_COLOR` turns the color
off, and `FORCE_COLOR` turns it on.

## What it doesn't do

- It doesn't create a site. Make one with Astro's or VitePress's own command first.
- It doesn't check your site's versions. The kits need Astro 7, Starlight 0.43 or VitePress 1.6, and
  your package manager says so if yours is older. The alpha of VitePress 2 works too.
- It doesn't read your config. On VitePress, if yours sets `srcDir`, move `style-guide.md` there, as the
  last lines of its output say.

## A site that's designed already

`init` starts you with a few samples. To have a coding agent assess the design that your site has, and
write the whole guide from it, use
[the skill](https://github.com/jasonworden/lookbooklet#let-an-agent-build-it).

## Contributing

See [CONTRIBUTING.md](https://github.com/jasonworden/lookbooklet/blob/main/CONTRIBUTING.md). MIT license.
