// Gives focus back after a dialog or a menu closes. A browser does it by itself, and then shows focus
// as if the keyboard had moved it, also to someone who opened it with a mouse or a finger. Here it
// shows only where it did before.

// Set while focus is back on something that shouldn't show it. Chrome has no `focusVisible` option,
// and takes every focus after a key press, like Escape, as the keyboard's. theme.css hides the outline.
const QUIET = 'quietFocus';

export interface FocusReturn {
  /** For when it has closed. */
  giveBack: () => void;
  /** For when it closed because the reader went on to something else. */
  drop: () => void;
}

/** Takes the attribute away at the next key or once focus moves on. */
let listeners: AbortController | undefined;

/**
 * Call it before the dialog or menu opens. `opener` is the button that opens it, for a browser that
 * doesn't focus a button when it's pressed. Without it, it's what has focus now.
 */
export function rememberFocus(opener?: HTMLElement): FocusReturn {
  const from = opener ?? document.activeElement;
  if (!(from instanceof HTMLElement) || from === document.body) {
    return { giveBack: () => {}, drop: () => {} };
  }
  const isQuiet = QUIET in from.dataset || !from.matches(':focus-visible');
  // Safari leaves focus where it was when a button is pressed.
  if (isQuiet && from !== document.activeElement) from.focus({ preventScroll: true });
  // Those of the last return would hear focus move into what opens now, and show it too early.
  listeners?.abort();
  // From now on, because the browser gives focus back before it says that it closed.
  if (isQuiet) from.dataset[QUIET] = '';

  const drop = () => {
    delete from.dataset[QUIET];
  };
  const giveBack = () => {
    const { activeElement } = document;
    // Focus went elsewhere: a click on another control closed it.
    if (activeElement !== from && activeElement !== document.body) return drop();
    if (!isQuiet) return from.focus({ preventScroll: true });
    from.dataset[QUIET] = '';
    from.blur();
    from.focus({ preventScroll: true, focusVisible: false });
    // It's gone from the page, or hidden.
    if (document.activeElement !== from) return drop();
    const waiting = new AbortController();
    listeners = waiting;
    for (const type of ['blur', 'keydown']) {
      from.addEventListener(
        type,
        () => {
          drop();
          waiting.abort();
        },
        { signal: waiting.signal },
      );
    }
  };
  return { giveBack, drop };
}
