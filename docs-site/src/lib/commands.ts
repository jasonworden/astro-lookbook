import { SITE } from '../site';

/** The command that adds a style guide to a site. */
export const INIT_COMMAND = 'npx lookbooklet init';

/** What a site needs for it. test/home-copy.test.ts compares it with the packages. */
export const NEEDS = 'Needs Astro 7, Starlight 0.43 or VitePress 1.6.';

/** The commands for Claude Code that install the skills. It takes one at a time. */
export const INSTALL_COMMANDS = [
  '/plugin marketplace add jasonworden/lookbooklet',
  '/plugin install lookbooklet@lookbooklet',
];

// Each is the plugin's name, then the skill's. test/home-copy.test.ts looks for both.
/** Runs the skill that writes a style guide. */
export const STYLE_GUIDE_COMMAND = '/lookbooklet:style-guide';
/** Runs the skill that fixes what the style guide lists. */
export const FIX_GAPS_COMMAND = '/lookbooklet:fix-gaps';

/** From nothing to a style guide with its list worked through, in Claude Code. */
export const SKILL_STEPS = [
  { label: 'Install the skills in Claude Code', commands: INSTALL_COMMANDS },
  { label: 'Document your site as it is', commands: [STYLE_GUIDE_COMMAND] },
  { label: 'Fix what’s on the list, if you like', commands: [FIX_GAPS_COMMAND] },
];

/** What to say to any other agent, for each skill. */
export const AGENT_PROMPT = `Follow ${SITE}/skill.md to write this site's style guide.`;
export const FIX_GAPS_PROMPT = `Follow ${SITE}/fix-gaps.md to fix this site's known gaps.`;
