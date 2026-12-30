import type { APIRoute } from 'astro';
import text from '../../../skills/lookbooklet-style-guide/recipes.md?raw';

// The skill's other file. A link to SKILL.md would lead nowhere here, where it's skill.md.
export const GET: APIRoute = () =>
  new Response(text.replaceAll('](SKILL.md', '](skill.md'), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
