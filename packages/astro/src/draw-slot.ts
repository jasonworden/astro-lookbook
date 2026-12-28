import type { AstroGlobal } from 'astro';

/**
 * A slot's HTML, or nothing if there's nothing in it to see. `slots.has` is also true for a slot that a
 * layout passes on and nobody filled, so it's drawn to find out.
 */
export async function drawSlot(
  slots: AstroGlobal['slots'],
  name: string,
): Promise<string | undefined> {
  const html = await slots.render(name);
  return html?.replace(/<!--.*?-->/gs, '').trim() ? html : undefined;
}
