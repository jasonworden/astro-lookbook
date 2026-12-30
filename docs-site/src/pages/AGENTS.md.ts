import type { APIRoute } from 'astro';
import { INIT_COMMAND } from '../lib/commands';
import { DOCS_LIST, SITE_PAGES_LIST } from '../lib/page-list';
import { REPO, SITE } from '../site';

const text = `# lookbooklet, for agents

lookbooklet adds a style guide page to an Astro, Starlight or VitePress site. The page shows the site's
own colors, type and buttons, in its light theme and its dark theme.

## Add it to a site

Run this in the site's folder. It installs the kit, writes the page with samples to replace, and prints
any lines to add to the config:

\`\`\`bash
${INIT_COMMAND}
\`\`\`

To write the whole style guide of a site that's designed already, follow [skill.md](${SITE}/skill.md).
[recipes.md](${SITE}/recipes.md) is part of it. To fix what that style guide lists under "Known gaps", follow
[fix-gaps.md](${SITE}/fix-gaps.md).

## Read the docs

Each page of the docs has a Markdown version, at its address with \`.md\` for the last slash. Read those of
the site's own kit.

${DOCS_LIST}

## The other pages

${SITE_PAGES_LIST}

The source is at <${REPO}>.
`;

// How an agent should use this site. In a file named AGENTS.md, an agent that works in this repository
// would take it for its own rules.
export const GET: APIRoute = () =>
  new Response(text, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
