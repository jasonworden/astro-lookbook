/** The command that adds a style guide to a site. */
export const INIT_COMMAND = 'npx lookbooklet init';

/** The commands for Claude Code that install the skill. It takes one at a time. */
export const SKILL_COMMANDS = [
  '/plugin marketplace add jasonworden/lookbooklet',
  '/plugin install lookbooklet@lookbooklet',
];
