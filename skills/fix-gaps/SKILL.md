---
name: fix-gaps
description: Use when an Astro, Starlight or VitePress site or theme has a lookbooklet style guide and its owner wants the problems fixed. Also for "fix the known gaps", "fix the contrast", "make our components accessible", "clean up our design", or an accessibility check of a site that has a style guide.
---

# Fix the known gaps

A lookbooklet style guide ends in a story called "Known gaps": what's wrong with the design today, under "To
fix", and what the owner has to choose, under "To decide". Check the site's accessibility, add what's
missing to that list, and fix the lines that the owner picks.

**Two rules hold all the way through:**

- **The owner picks.** Until they do, you change the list and nothing else.
- **Each fix is the smallest one that works.** It keeps the look that the site has. A new look, a new
  component or a tidy-up of the code around it is other work.

## 1. Find the list

Look for the guide's address in `AGENTS.md` or `CLAUDE.md`, then for a page that imports
`astro-lookbooklet` or `vitepress-lookbooklet`.

- **No guide:** stop, and offer to write one first with the `style-guide` skill, beside this one. Without
  it, nobody has said what the design is, so there's nothing to fix it to.
- **A guide with no "Known gaps":** add that story, last, in a group called "Status".

If the site uses Git, start from a clean tree, on a branch if the project works that way. Build the site,
and keep a screenshot of each kind of page and of the guide, in each theme, at a phone's width and a
desktop's. Put them, and any scripts, outside the repository.

**The guide scrolls inside a box of its own,** `.sg-main`. For a screenshot of it, and for axe, make the window
as tall as what's in that box. In a normal window, axe skips everything below the first screen, and reports nothing wrong.

## 2. Check accessibility

Check the guide, which has every component, and one of each kind of page, in each theme:

- **axe**, through Playwright or a browser extension. It finds about half, so do the rest too.
- **The keyboard:** Tab through. Everything that you can click takes focus, shows it, and works.
- **Contrast** of what axe skips: hover, focus and disabled states, placeholders, and the edges of fields
  and icons, which need 3:1.
- **Names:** each field has a label that stays, each icon button and image says what it is.
- **Not only color:** an error or a warning has a word or an icon too.
- **Width:** at 320 pixels, nothing scrolls sideways: not the page, and not the guide's box.

Then go through the list. Check each line under "To fix" against the site, and delete one that's no longer
true. Add what you found, in the list's own form: what's wrong, where it is, and what the fix needs. A line
that's part clear fix and part decision becomes two. A problem in the kit's own menu or toolbar isn't the
site's, so leave it off the list, and tell the owner about it.

## 3. Ask which to fix

**If the request already names what to fix**, or says all of it, that's the owner's pick. Go to step 4 with
those lines. What needs a decision still waits for one: see the third part below.

**If not, send this and stop.** Try the fixes first in a copy of the site outside the repository, so that the
values you give are measured. The message has three parts, numbered straight through, so that the owner can
answer "1, 2 and 5":

1. **People can't use or read something.** The worst first.
2. **The design disagrees with itself:** a copy of a component, a stray value, dead code.
3. **Needs your decision.** Each fix that would:
   - add a prop, a token or a setting that other people can use
   - take out something that they can use now
   - need something that you don't know, such as where a form sends
   - have two good answers that look different

Then one sentence that names the questions already under "To decide", with no numbers and no answers. They
wait in the guide. Only one that a fix above depends on gets a number.

Keep it to what fits on two screens. Put small fixes that belong together on one line, such as every name
that a component is missing. If one fix needs another, say so: "Needs 4". Whoever picks it gets both.

Each line has what's wrong, the exact change with its values before and after, and what people will notice:

```text
1. Muted text is too pale in the light theme.
   --muted: #a3a99c → #6b7165, which is 2.3:1 → 4.8:1. Small print gets darker on every page.
```

End with what you changed in the list, any problem in the kit, and the ones that you'd do first. Then ask for
the numbers. For a decision, say which answer you'd
choose and why, and name any prop or token that it adds.

## 4. Fix those

Take them one at a time. For each one:

- **Fix it at its source:** the token or the component, and not each page that shows it. Then look at
  everything else that uses it, in each theme.
- **For a color,** use a token that the site already has, if one passes. If not, keep the hue and move only as
  far as the ratio needs. Where each theme needs a value of its own, and the site sets `color-scheme`,
  `light-dark()` does it without a new token.
- **Replace a copy with the real component,** then delete the copy's CSS.
- **If the fix turns out to need a decision,** leave it, and add the question to "To decide".
- **If you commit,** make it a commit of its own, so that the owner can take one and leave another. A fix
  that needs another shares its commit.

**For a theme or a package,** a fix changes the sites of everyone who installs it. Say in its changelog, if it
has one, what they'll notice and what to check if they set their own colors. Put that under "Unreleased", and
leave the version number to the owner. A new prop or setting goes in its README too.

## 5. Update the guide

In the same change as the fix:

- Delete the line from Known gaps. Take a decision that the owner made out of "To decide" too, and put it
  in the note of the story that it's about, because now it's a rule.
- Update that component's note, its states and its values. Take out anything that the guide did to draw the
  broken version.
- If a list is empty, delete its heading. If both are, delete the story.

## 6. Check it

- [ ] The site's build and its own checks pass.
- [ ] axe finds nothing that you were asked to fix, and nothing new. You tried each fix by hand as well:
      Tab to it, hover over it, measure it.
- [ ] Every page matches its screenshot from step 1, except where you meant it to change. Compare the guide
      story by story, because a longer note moves everything below it.
- [ ] Every line that you fixed is gone from the list, and every other line is still true.
- [ ] Nothing under "To decide" was decided by you.

## Your report

- Each fix, with its values before and after, and what people will notice.
- A page of pictures, before beside after, for each fix that shows. Keep it outside the repository, and
  give its path. If you have no browser, say so, and list what the owner has to look at.
- What's still on the list, and the questions that wait for an answer, with the numbers that they had.
- What you didn't check, such as a screen reader or another browser.

## Common mistakes

| Mistake                                          | Instead                                                      |
| ------------------------------------------------ | ------------------------------------------------------------ |
| "They're all clearly wrong, so I fixed them all" | Send the list, and wait for the numbers.                     |
| A fix that adds a prop or a token on the way     | That's a decision. Ask first.                                |
| "Fix them all", so "To decide" is settled too    | All means "To fix". A question needs an answer, not a guess. |
| Fixing the page that shows it                    | Fix the token or the component.                              |
| Turning off a check, or hiding a part from axe   | Fix it, or leave it on the list.                             |
| A line deleted because the fix is "mostly" there | Rewrite the line to say what's left.                         |
