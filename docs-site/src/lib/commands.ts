import { SITE } from '../site';

/** The command that adds a style guide to a site. */
export const INIT_COMMAND = 'npx lookbooklet init';

/** What a site needs for it. test/home-copy.test.ts compares it with the packages. */
export const NEEDS = 'Needs Astro 7, Starlight 0.43 or VitePress 1.6.';

/** The commands for Claude Code that install the skill. It takes one at a time. */
export const SKILL_COMMANDS = [
  '/plugin marketplace add jasonworden/lookbooklet',
  '/plugin install lookbooklet@lookbooklet',
];

/** What to say to any other agent. */
export const AGENT_PROMPT = `Follow ${SITE}/skill.md to write this site's style guide.`;
