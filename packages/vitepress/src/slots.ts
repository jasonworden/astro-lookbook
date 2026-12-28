import { Comment, Fragment, isVNode, Text } from 'vue';

function hasContent(nodes: unknown): boolean {
  if (Array.isArray(nodes)) return nodes.some(hasContent);
  if (!isVNode(nodes)) return nodes != null && typeof nodes !== 'boolean' && !!String(nodes).trim();
  if (nodes.type === Comment) return false;
  if (nodes.type === Text || nodes.type === Fragment) return hasContent(nodes.children);
  return true;
}

/**
 * Whether a slot has anything in it. Vue counts one as there when a layout passes it on and nobody
 * filled it, or when it holds only comments. Call it while drawing, so that Vue sees what it depends on.
 */
export function isFilled(slot: (() => unknown) | undefined): boolean {
  return hasContent(slot?.());
}
