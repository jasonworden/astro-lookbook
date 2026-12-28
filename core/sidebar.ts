// The toolbar's button that hides the sidebar, and brings it back, where it's beside the content. In a
// narrower window it's a drawer with a button of its own, and CSS shows one of the two. Without
// JavaScript this one stays hidden, and the sidebar stays.
import type { Run } from './lifecycle';

/**
 * Wires the button up. `change` is given each update to run, so the caller can hold the reader's place
 * while the content changes width. `isHidden` is what to start from. Returns what tells it now.
 */
export function initSidebar(
  app: HTMLElement,
  run: Run,
  change: (update: () => void) => void,
  isHidden = false,
): () => boolean {
  const button = app.querySelector<HTMLElement>('[data-sg-collapse]');
  if (!button) return () => isHidden;
  run.keepAttributes(app, 'data-sg-sidebar');
  run.keepAttributes(button, 'hidden', 'aria-expanded', 'title');

  const apply = () => {
    if (isHidden) app.dataset.sgSidebar = 'hidden';
    else delete app.dataset.sgSidebar;
    button.setAttribute('aria-expanded', String(!isHidden));
    button.title = isHidden ? 'Show sidebar' : 'Hide sidebar';
  };
  button.addEventListener(
    'click',
    () => {
      isHidden = !isHidden;
      change(apply);
    },
    { signal: run.signal },
  );
  apply();
  button.hidden = false;
  return () => isHidden;
}
