import type { APIRoute } from 'astro';
import { SITE } from '../site';

// Lets every crawler in, and points it at the sitemap that Starlight makes.
export const GET: APIRoute = () =>
  new Response(`User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap-index.xml\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
