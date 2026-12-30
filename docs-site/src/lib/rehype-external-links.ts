// From mermaidlint.com's docs (jasonworden/mermaid-lint).
import { NEW_TAB } from '../site';

/** The part of a hast node that this plugin reads. */
interface HastNode {
  type: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

/**
 * Opens each link to another site in a new tab. It sees the pages' text only. The components' links have
 * `NEW_TAB` (src/site.ts).
 */
export function rehypeExternalLinks({ site }: { site: string }) {
  const { host } = new URL(site);
  const visit = (node: HastNode): void => {
    const href = node.properties?.['href'];
    if (
      node.tagName === 'a' &&
      typeof href === 'string' &&
      /^https?:/i.test(href) &&
      new URL(href).host !== host
    ) {
      node.properties = { ...node.properties, ...NEW_TAB };
    }
    node.children?.forEach(visit);
  };
  return visit;
}
