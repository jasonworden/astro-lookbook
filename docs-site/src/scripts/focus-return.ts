// Gives focus back after a dialog or a menu closes. A browser does it by itself, and then shows focus
// as if the keyboard had moved it, also to someone who opened it with a mouse or a finger. Here it
// shows only where it did before.

// Set while focus is back on something that shouldn't show it. theme.css hides the outline. The option
// `focusVisible` isn't enough: Chrome has it since 145 and Safari since 18.4, and without it every focus
// after a key press, like Escape, counts as the keyboard's. A browser can also decide again when its
// window or the page is back.
const QUIET = 'quietFocus';

export interface FocusReturn {
  /** For when it has closed. */
  giveBack: () => void;
  /** For when it closed because the reader went on to something else. */
  drop: () => void;
}

/** Takes the attribute away at the next key or once focus moves on. */
let listeners: AbortController | undefined;

/** Keys that start a switch to another window, and by themselves do nothing on the page. */
const SWITCHING = ['Alt', 'Control', 'Meta'];

/** For a button that is hidden from now on. Not every browser says that it lost focus. */
export function showFocusAgain(element: HTMLElement): void {
  delete element.dataset[QUIET];
}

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

  const drop = () => showFocusAgain(from);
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
        (event) => {
          // The window lost focus, and this has it again once the window does.
          if (type === 'blur' && document.activeElement === from) return;
          if (event instanceof KeyboardEvent && SWITCHING.includes(event.key)) return;
          drop();
          waiting.abort();
        },
        { signal: waiting.signal },
      );
    }
  };
  return { giveBack, drop };
}
