// The focus ring of a button that opened something: the search, the drawer or the menu by the title. As
// that closes, the browser gives focus back to the button, and after a key press such as Escape it shows
// it as the keyboard's, also to a reader who pressed the button with a mouse or a finger. So such a
// button is marked while it's open and for as long as the button then has focus, and kit.css draws no
// ring on a marked one.
//
// A mark, and not only `focus({ focusVisible: false })`: Chrome has that since 145, and a browser can
// decide again when its window gets focus back.
import type { Run } from './lifecycle';

const MARK = 'data-sg-quiet';

/** Keys that start a switch to another window, and by themselves do nothing on the page. */
const SWITCHING = new Set(['Alt', 'Control', 'Meta']);

/** What takes the mark off a button that has focus again. */
const waits = new WeakMap<HTMLElement, AbortController>();

function unmark(button: HTMLElement): void {
  waits.get(button)?.abort();
  button.removeAttribute(MARK);
}

/** Whether a click is a pointer's. The keyboard and assistive technology make one with no count. */
export const isPointers = (click: MouseEvent): boolean => click.detail > 0;

/** For a button that a pointer pressed, before what it opens is open. It gets focus if it hasn't. */
export function quietFocus(button: HTMLElement): void {
  // Those of the last time would hear focus move into what opens now.
  waits.get(button)?.abort();
  button.setAttribute(MARK, '');
  // Safari doesn't focus a button that's pressed, and would have nowhere to give focus back to.
  if (document.activeElement !== button) button.focus({ preventScroll: true });
}

/** For that button, once what it opened has closed. The mark goes at the next key, or as focus moves on. */
export function settleFocus(button: HTMLElement, run: Run): void {
  if (!button.hasAttribute(MARK)) return;
  // The reader went on to something else, or the button is hidden by now.
  if (document.activeElement !== button) return unmark(button);
  const wait = new AbortController();
  waits.set(button, wait);
  const signal = AbortSignal.any([wait.signal, run.signal]);
  button.addEventListener(
    'blur',
    () => {
      // When it's still the page's active element, the window lost focus, and will bring it back here.
      if (document.activeElement !== button) unmark(button);
    },
    { signal },
  );
  button.addEventListener(
    'keydown',
    (event) => {
      if (!SWITCHING.has(event.key)) unmark(button);
    },
    { signal },
  );
}

/** Does both for the buttons of the kit's popovers: the drawer, and the menu by the title. */
export function initFocusReturn(app: HTMLElement, run: Run): void {
  const { signal } = run;
  for (const button of app.querySelectorAll<HTMLButtonElement>('.sg-menu, .sg-about-button')) {
    const popover = document.getElementById(button.getAttribute('popovertarget') ?? '');
    if (!popover) continue;
    run.keepAttributes(button, MARK);
    // This comes before the browser opens it.
    button.addEventListener(
      'click',
      (event) => {
        if (isPointers(event) && !popover.matches(':popover-open')) quietFocus(button);
      },
      { signal },
    );
    popover.addEventListener(
      'toggle',
      () => {
        if (!popover.matches(':popover-open')) settleFocus(button, run);
      },
      { signal },
    );
  }
}
