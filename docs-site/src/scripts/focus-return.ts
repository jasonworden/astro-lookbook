// Dialogs and menus give focus back when they close. A browser shows it with a ring if a key was
// pressed last, so Escape would leave a ring on a button that a pointer pressed. This keeps the ring
// for those who had one before.

/** Set on an element that has focus and shouldn't show it (src/styles/theme.css). */
const QUIET = 'quietFocus';

/**
 * Call it just before something opens, with the control that opens it, or with none for a keyboard
 * shortcut. Call what it returns once that has closed.
 */
export function rememberFocus(opener?: HTMLElement): () => void {
  const from = opener ?? document.activeElement;
  if (!(from instanceof HTMLElement) || from === document.body) return () => {};
  const isQuiet = QUIET in from.dataset || !from.matches(':focus-visible');
  // Safari leaves focus where it was when a button is pressed.
  if (isQuiet && from !== document.activeElement) from.focus({ preventScroll: true });
  // From now on, because the browser gives focus back before it says that it closed.
  if (isQuiet) from.dataset[QUIET] = '';

  return () => {
    const { activeElement } = document;
    // Focus went elsewhere: a click on another control closed it.
    if (activeElement !== from && activeElement !== document.body) {
      delete from.dataset[QUIET];
      return;
    }
    if (!isQuiet) {
      from.focus({ preventScroll: true });
      return;
    }
    from.dataset[QUIET] = '';
    from.blur();
    // `focusVisible` tells browsers that know it. The attribute is for the rest.
    from.focus({ preventScroll: true, focusVisible: false });
    const listeners = new AbortController();
    for (const type of ['blur', 'keydown'])
      from.addEventListener(
        type,
        () => {
          delete from.dataset[QUIET];
          listeners.abort();
        },
        { signal: listeners.signal },
      );
  };
}
