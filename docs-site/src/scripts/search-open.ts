// What happens around Starlight's search dialog as it opens and closes.
import { rememberFocus } from './focus-return';

const FIELD = '.pagefind-ui__search-input';

const dialog = document.querySelector<HTMLDialogElement>('site-search dialog');
const button = document.querySelector<HTMLElement>('button[data-open-modal]');
let giveBack: (() => void) | undefined;

// Starlight names the button "Search". Its name should have all that it shows.
const shortcut = button?.querySelector('kbd')?.textContent.trim();
if (shortcut) button?.setAttribute('aria-label', `Search ${shortcut}`);

/** Ahead of Starlight's own listeners, which open the dialog. */
const opening = (opener?: HTMLElement) => {
  if (!dialog || dialog.open) return;
  // The phone's menu closes by itself, but Safari doesn't tell Starlight so when a key opened the
  // dialog, and the page would stay out of reach.
  document.querySelector<HTMLElement>('#starlight__sidebar:popover-open')?.hidePopover();
  giveBack = rememberFocus(opener);
};
button?.addEventListener('click', () => opening(button), true);
window.addEventListener(
  'keydown',
  (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'k') opening();
  },
  true,
);
dialog?.addEventListener('close', () => {
  giveBack?.();
  giveBack = undefined;
});

/**
 * Pagefind draws its field once the browser is idle, and what is typed before that would be lost.
 * Until then a field of our own takes the letters, and hands them over.
 */
function standIn(container: Element, template: HTMLTemplateElement): void {
  if (container.querySelector(FIELD)) return;
  container.prepend(template.content.cloneNode(true));
  const stand = container.querySelector('.search-waiting');
  const own = stand?.querySelector('input');
  if (!stand || !own) return;

  new MutationObserver((_, observer) => {
    const field = container.querySelector<HTMLInputElement>(FIELD);
    if (!field) return;
    observer.disconnect();
    const { value, selectionStart, selectionEnd } = own;
    const hadFocus = document.activeElement === own;
    // Pagefind's field isn't drawn as long as this one is, and couldn't take focus.
    stand.remove();
    if (hadFocus) field.focus();
    if (!value) return;
    field.value = value;
    field.setSelectionRange(selectionStart, selectionEnd);
    // Pagefind searches when it hears this.
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }).observe(container, { childList: true, subtree: true });
}

const container = dialog?.querySelector('.search-container');
const template = document.querySelector<HTMLTemplateElement>('#search-waiting');
if (container && template) standIn(container, template);
