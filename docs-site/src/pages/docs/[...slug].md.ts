import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection, type CollectionEntry } from 'astro:content';
import { markdownPath, pageMarkdown } from '../../lib/page-markdown';

// Each docs page's Markdown version, at its address with `.md` for the last slash.
export const getStaticPaths = (async () => {
  const pages = await getCollection('docs', ({ id }) => markdownPath(id) !== undefined);
  return pages.map((page) => ({
    params: { slug: page.id.replace(/^docs\//, '') },
    props: { page },
  }));
}) satisfies GetStaticPaths;

export const GET: APIRoute<{ page: CollectionEntry<'docs'> }> = ({ props }) =>
  new Response(pageMarkdown(props.page), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
