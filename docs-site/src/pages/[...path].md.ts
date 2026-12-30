import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection, type CollectionEntry } from 'astro:content';
import { markdownPath, pageMarkdown } from '../lib/page-markdown';

// Each page's Markdown version, at the address that markdownPath gives it.
export const getStaticPaths = (async () =>
  (await getCollection('docs')).flatMap((page) => {
    const path = markdownPath(page.id);
    return path ? { params: { path: path.slice(1, -'.md'.length) }, props: { page } } : [];
  })) satisfies GetStaticPaths;

export const GET: APIRoute<{ page: CollectionEntry<'docs'> }> = ({ props }) =>
  new Response(pageMarkdown(props.page), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
