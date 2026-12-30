import type { APIRoute } from 'astro';
import text from '../../../skills/fix-gaps/SKILL.md?raw';

// The skill that fixes what the style guide lists, as it is.
export const GET: APIRoute = () =>
  new Response(text, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
