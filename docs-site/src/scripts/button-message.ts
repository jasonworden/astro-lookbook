// What a copy button says once it's pressed. Around it is an element with the button's label
// (`data-label`) and a `role="status"` for screen readers. `data-copied` shows the tick (theme.css).

/** Returns what shows a message for a moment, then the label again. */
export function messageIn(element: HTMLElement): (message: string, isCopied?: boolean) => void {
  let timer = 0;
  let usual: string | null | undefined;
  return (message, isCopied = false) => {
    const label = element.querySelector('[data-label]');
    const status = element.querySelector('[role="status"]');
    if (!label || !status) return;
    usual ??= label.textContent;
    label.textContent = message;
    status.textContent = message;
    element.toggleAttribute('data-copied', isCopied);
    clearTimeout(timer);
    timer = window.setTimeout(
      () => {
        label.textContent = usual ?? '';
        status.textContent = '';
        element.removeAttribute('data-copied');
      },
      // Longer for one that asks for something.
      isCopied ? 2000 : 6000,
    );
  };
}
