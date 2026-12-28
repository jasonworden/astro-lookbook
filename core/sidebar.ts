// The toolbar's button that hides the sidebar, and brings it back, where it's beside the content. In a
// narrower window it's a drawer with a button of its own, and CSS shows one of the two. Without
// JavaScript this one stays hidden, and the sidebar stays.
import type { Run } from './lifecycle';

/** It starts fast, because it answers a press. kit.css moves the button's icon in the same time. */
const SLIDE = { duration: 250, easing: 'cubic-bezier(0.2, 0, 0, 1)' };

/** What moves with the sidebar: the content, and what's over it. Only this app's own, because a sample
 * may hold another. */
const MOVING = [
  '.sg-main > .sg-content',
  '.sg-main > .sg-footer > .sg-footer-content',
  '.sg-toolbar > .sg-toolbar-content > *',
]
  .map((selector) => `:scope > ${selector}`)
  .join();

/**
 * Runs `update`, which shows or hides the sidebar at once, then slides everything there from where it
 * was. The text wraps only once, so the reader's place holds. `stop` ends a slide that's still going:
 * the next one starts from where that had got to.
 */
function slide(app: HTMLElement, update: () => void, stop: () => void): Animation[] {
  const sidebar = app.querySelector<HTMLElement>(':scope > .sg-sidebar')!;
  const list = sidebar.querySelector('.sg-nav');
  const listTop = list?.scrollTop;
  const parts = [...app.querySelectorAll<HTMLElement>(MOVING)];
  const from = parts.map((part) => part.getBoundingClientRect());
  const sidebarFrom = sidebar.getBoundingClientRect();
  stop();
  update();

  const slides: Animation[] = [];
  const move = (element: Element, start: Keyframe, end: Keyframe) =>
    slides.push(element.animate([start, end], SLIDE));
  /** The same all the way. */
  const hold = (element: Element, style: Keyframe) => move(element, style, style);

  parts.forEach((part, i) => {
    const to = part.getBoundingClientRect();
    if (!to.width) return;
    // The search's button, which is only there without the sidebar.
    if (!from[i]!.width) move(part, { opacity: 0 }, { opacity: 1 });
    else if (Math.abs(from[i]!.left - to.left) >= 1) {
      move(part, { transform: `translateX(${from[i]!.left - to.left}px)` }, { transform: 'none' });
    }
  });

  const shown = sidebar.getBoundingClientRect();
  const width = shown.width || sidebarFrom.width;
  const { left, right } = app.getBoundingClientRect();
  const isRightToLeft = getComputedStyle(app).direction === 'rtl';
  /** Where it's all out of view, from where it belongs. */
  const away = isRightToLeft ? width : -width;
  const home = isRightToLeft ? right - width : left;
  const start = `translateX(${sidebarFrom.width ? sidebarFrom.left - home : away}px)`;
  if (shown.width) {
    move(sidebar, { transform: start, zIndex: 1 }, { transform: 'none', zIndex: 1 });
    // The content starts out under it, where these would cut it off.
    for (const box of app.querySelectorAll(':scope > :is(.sg-main, .sg-toolbar)')) {
      hold(box, { marginInlineStart: `${-width}px`, paddingInlineStart: `${width}px` });
    }
  } else {
    // It has left the layout, so it's drawn over it on its way out.
    const over = {
      display: 'flex',
      position: 'absolute',
      zIndex: 1,
      insetBlock: '0',
      insetInlineStart: '0',
      width: `${width}px`,
    };
    hold(app, { position: 'relative' });
    move(sidebar, { ...over, transform: start }, { ...over, transform: `translateX(${away}px)` });
    // Some browsers forget it when a list stops being drawn.
    if (list) list.scrollTop = listTop!;
  }
  return slides;
}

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
  let slides: Animation[] = [];
  const stop = () => {
    for (const animation of slides.splice(0)) animation.cancel();
  };
  run.onStop(stop);
  button.addEventListener(
    'click',
    () => {
      isHidden = !isHidden;
      const update = () => change(apply);
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) update();
      else slides = slide(app, update, stop);
    },
    { signal: run.signal },
  );
  apply();
  button.hidden = false;
  return () => isHidden;
}
