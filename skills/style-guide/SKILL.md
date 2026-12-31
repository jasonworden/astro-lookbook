---
name: style-guide
description: Use when an existing Astro, Starlight or VitePress site or theme needs a style guide, design system page or design docs, or has a missing, stale or thin one. Also for "document our components", "audit our design", "show every part of my theme", "set up lookbooklet", or a design doc that disagrees with the code.
---

# Build a lookbooklet style guide for an existing site or theme

Find out what the site's design really is, then document it with lookbooklet: one page that draws the
site's real components in each of its themes. The code that ships is the truth. Existing docs are claims to
check against it.

**Two rules hold all the way through:**

- **The site looks the same afterward.** You're documenting a design, not changing it. A design problem
  goes in the guide as a known gap. The owner decides whether to fix it. The `fix-gaps` skill, beside this
  one, is for that.
- **The guide says only what the site shows.** Your own ideas go in it as questions for the owner.

The finished work has five parts:

1. The style guide page, with every token and component in the inventory accounted for.
2. A "Known gaps" story in it, with what's wrong today and what the owner has to decide.
3. Old design docs corrected, and the old style guide's address still working.
4. An `AGENTS.md` entry, so that the next person or agent finds and updates the guide.
5. Proof that the site's own pages didn't change.

## 1. Check that it fits

lookbooklet draws Astro 6, Starlight 0.38 and VitePress 1.6 sites, or later. Read `package.json`.

- **An older version:** stop, and say which upgrade it needs. Don't upgrade a site as a side effect.
- **Any other framework, such as a WordPress theme or Next.js:** stop, and say so. A site with its content
  in WordPress or another CMS, and an Astro front end, is an Astro site.

If the site uses Git, start from a clean tree, on a branch if the project works that way. Build the site
before you change anything, and keep a screenshot of each kind of page, in each theme, at a phone's width
and a desktop's. Keep a copy of the build too. Step 6 compares with both. Put them, and any scripts for
checking, outside the repository.

### If it's a theme

A theme is a package that other people install, or a template that they copy. Its repository usually has a
demo site too, in a folder such as `demo/`, `docs/` or `playground/`. If it has none, ask the owner where
the guide should go. In the steps below:

| Where it says      | For a theme, that's                                                                                                                                                                                                                                                                             |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The site's folder  | The demo's. The page, the kit and its config go there, and none of them in the package.                                                                                                                                                                                                         |
| The site's design  | What the theme ships. A part that only the demo has, such as its header, is the demo's: say so in its note.                                                                                                                                                                                     |
| Used, or unused    | Exported by name, or in the theme's docs. A part like that is Current, and has a story, even if the demo never uses it: its note says "Not on the demo yet". A part that only a wildcard such as `"./components/*"` lets people import is Unused, and its line says that someone may import it. |
| What visitors meet | What people who use the theme meet too: a setting that does nothing, or a token that can't be changed the way the README says. Try each one that it lists, in a copy outside the repository.                                                                                                    |
| Stays the same     | The files that people install, too. The guide needs nothing from them. See "A theme that's a package" in recipes.md.                                                                                                                                                                            |

A template has no package, so its guide is in every copy that people make. Say so in your report, and that
they can delete it.

## 2. Take an inventory

Read the code before the docs, so that a stale doc doesn't shape what you look for. List:

| What          | Where to look                                                                                                                |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Tokens        | Custom properties, a Tailwind theme, Sass variables. For each: its value in each theme, and what uses it.                    |
| Loose values  | Colors, sizes, radii and fonts typed straight into components, pages and `style` attributes. Group the near-duplicates.      |
| Components    | Every one, its props and variants, and the pages that use it. Count the uses: 0 is a finding.                                |
| Copies        | The same thing built twice, such as a hand-styled `<button>` beside a `Button` component.                                    |
| States        | Hover, focus, disabled, error, empty, loading, very long text. Note the ones that nobody designed.                           |
| Plain content | How bare headings, lists, tables, quotes and images look. With a CMS or Markdown this is most of the site.                   |
| Themes        | What turns dark on: an attribute, a class or only `prefers-color-scheme`. Is a choice remembered? A site can have one theme. |
| Voice         | Words on buttons, errors and headings: case, length, punctuation.                                                            |
| Old docs      | READMEs, `docs/`, `AGENTS.md`, `CLAUDE.md`, an old style guide page, Storybook. Mark each claim true, stale or unfounded.    |

Then look at the running site. Code doesn't show you which variant matters, what's on every page, or what
looks broken. Use its menus, forms and theme button too. One that doesn't work is a known gap.

Then decide where each item goes. More than one row can fit, such as a button that's in use and has no focus
style:

| What you found                                                              | Where it goes                                                                |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| **Current:** the way this site does this                                    | Its own story, or a row in the colors.                                       |
| **Loose, with nothing to use instead:** every size is typed in, say         | The story that covers it, as it is. "Should these be tokens?" is a question. |
| **Off-path:** a copy of something Current, or a value that's nearly a token | Known gaps, with what to use instead.                                        |
| **Unused:** nothing uses it                                                 | Known gaps, so that nobody builds on it. Don't delete it.                    |
| **Broken:** it has a defect                                                 | Its story draws it as it really is. The defect goes in Known gaps.           |
| **Unclear:** two answers are in equal use                                   | Draw both. The choice is a question in Known gaps. Don't pick one.           |

## 3. Set up the kit

Run `npx lookbooklet init` in the site's folder: in a workspace, the one with the site's own
`package.json`. It writes a sample page and installs the kit. It
leaves your own files alone, and prints any config lines for you to add. The install changes `package.json`
and the lockfile, and npm can reformat all of `package.json`. Look at that diff, and put the formatting back.

Then read the guides for the version it installed. They aren't in the npm package. In these addresses,
`<kit>` is `astro` (Starlight too) or `vitepress`, and `<version>` is the installed one, such as `0.11.0`:

```text
https://raw.githubusercontent.com/jasonworden/lookbooklet/v<version>/packages/<kit>/README.md
https://raw.githubusercontent.com/jasonworden/lookbooklet/v<version>/packages/<kit>/docs/components.md
```

`docs/themes.md`, `docs/styling.md` and `docs/limits.md` are beside `components.md`, and
`docs/starlight.md` too for `astro`. Read all of them. The props aren't guessable.

**Read [recipes.md](recipes.md) before you write the page.** It has what goes wrong on a real site: a theme
that won't turn on inside a panel, fixed headers, hover states, repeated ids, inputs that change color, CMS
content, one theme only.

## 4. Write the page

Replace every sample story. Import the site's own stylesheet and components: a copy of a component's markup
goes stale. Give the kit the site's colors and fonts through `--sg-*`.

Use these groups in this order, and leave out what the site doesn't have:

1. **Foundations**: Palette, Color tokens (with contrast), Type, Spacing, Corners and shadows, Icons.
2. **Components**: the most used first. Site-wide parts, such as the header, last.
3. **Patterns**: what components make together, such as a form, a card grid or a page layout.
4. **Guidelines**: writing, and how to start a new page.
5. **Status**: one story, "Known gaps".

Each component's story has:

- **The example:** every variant and state that the site has a style for, with "not used yet" on one that no
  page uses. Take the words from the site, and say so where they're yours.
- **A note:** what it's for and where it's used now, then how to call it (the props that matter), then what
  to use instead when it's the wrong choice.

A note needs evidence. "Outline is the second action beside a solid button, as on the home page" is
something you saw. "Use one solid button on each page" is a rule that nobody made, unless a doc or the owner
says so. Write it as a question in Known gaps.

### Known gaps

A `plain` story that lists what to fix, then what to decide. If the first list gets long, split it: what
visitors run into, what not to copy, and what's unused. Everything Off-path, Unused, Broken and Unclear is in it, including what you
would otherwise only put in your final message. That message is gone tomorrow, and the guide isn't.

```astro
<Group title="Status">
  <Story title="Known gaps" plain>
    <p slot="note">
      What the site does today that this guide doesn't recommend. Delete a line when it's fixed.
    </p>
    <h4>To fix</h4>
    <ul>
      <li>
        <strong>Muted text is too pale in the light theme.</strong>{" "}
        <code>--muted</code> is 2.7:1 on the page, and text needs 4.5:1. The home page's hours use it.
      </li>
      <li>
        <strong>"Send a copy" is a hand-made button.</strong>{" "}
        It's in <code>src/pages/contact.astro</code>. Use <code>Button</code>.
      </li>
      <li><strong>Nothing uses <code>Carousel</code>.</strong> Don't build on it.</li>
    </ul>
    <h4>To decide</h4>
    <ul>
      <li>Should a page have only one solid button? Every page has at most one now.</li>
    </ul>
  </Story>
</Group>
```

The `{" "}` matters: Astro drops a line break beside a tag, and the words run together. A `<code>` at the
start of a line needs one before it too. A story's title is an
`h3`, so headings inside one start at `h4`.

Each line says what's wrong, where it is, and what to use instead or what the fix needs. Measure a contrast
before you write it down. For a color with no token, see recipes.md.

## 5. Fix the docs around it

- **Old design docs:** correct them, or cut them down to a link to the guide. Two sources drift apart again.
  Keep anything true that the guide has no room for, such as brand history.
- **A README that npm shows:** correct it, and keep the rest. People read it there.
- **An old style guide page:** put the new one at its address, and delete the page that `init` wrote. If you
  can't use that address, redirect it to the new one.
- **`AGENTS.md`:** add the entry from "Tell your agents" in the kit's README, with this site's paths. If the
  project has only a `CLAUDE.md`, put it there. If it has neither, create `AGENTS.md`.
- **The guide is a public page.** It goes live with the site. Give it `noindex`, unless the owner wants it
  found, and leave it out of a hand-kept sitemap. Don't write secrets or private addresses in Known gaps.

## 6. Check it

Don't say that it's done until each of these is true:

- [ ] The site's production build passes, and its own checks do too.
- [ ] The site's other pages match their screenshots from step 1, in each theme. If you changed any shared
      CSS, compare computed styles with the build that you kept, because a changed selector can lose to a
      rule that it used to beat.
- [ ] For a theme that's a package: `git diff` shows no change in what it publishes, apart from its README.
- [ ] You looked at the whole guide in a browser (it scrolls inside a box of its own, so take its
      screenshots story by story), at a phone's width and a desktop's, in each theme that
      the site has. No words run together, nothing spills out of its box, and the console has no errors
      that the site didn't have before.
- [ ] A component in the guide looks the same as on its real page, in each theme.
- [ ] Every contrast badge shows a ratio, and each one that fails is in Known gaps.
- [ ] Every item in the inventory is in a story or in Known gaps. Go down the list and check.
- [ ] No sample story from `init` is left, and the old guide's address works.

If you have no browser, say so in your report, and list what the owner has to look at.

## Your report

Keep it short: the guide's address, the files that you changed and why, the few gaps that matter most, the
questions for the owner, and what you didn't check.

## Common mistakes

| Mistake                                               | Instead                                                             |
| ----------------------------------------------------- | ------------------------------------------------------------------- |
| Fixing a color or a button because it's clearly wrong | Draw it as it is, and list it. A design fix is a change of its own. |
| Leaving out what's unused, or a stray copy            | List it in Known gaps. Silence looks like an oversight.             |
| Copying the old doc's rules into the guide            | Check each against the code first.                                  |
| Pasting a component's HTML into a story               | Import the component. If it's only in a page, see recipes.md.       |
| Only the resting state of a button or a field         | Hover and focus are half of the design. See recipes.md.             |
| Adding tokens to the site for loose values            | List the loose values. New tokens are the owner's decision.         |
| Deleting the old page                                 | Someone has the link. Reuse its address, or redirect it.            |
