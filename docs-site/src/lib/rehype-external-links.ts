// From mermaidlint.com's docs (jasonworden/mermaid-lint).

/** The part of a hast node that this plugin reads. */
interface HastNode {
  type: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

/**
 * Opens each link to another site in a new tab. It sees the pages' text only: the header's links and
 * "Edit page" are Starlight's.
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
      node.properties = { ...node.properties, target: '_blank', rel: ['noopener'] };
    }
    node.children?.forEach(visit);
  };
  return visit;
}
