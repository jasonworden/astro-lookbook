import type { APIRoute } from 'astro';
import text from '../../../skills/style-guide/SKILL.md?raw';

// The skill that writes a style guide, as it is. Its link to recipes.md works here too.
export const GET: APIRoute = () =>
  new Response(text, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
