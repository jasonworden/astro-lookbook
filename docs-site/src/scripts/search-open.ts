// What happens around Starlight's search dialog as it opens and closes.
import { type FocusReturn, rememberFocus } from './focus-return';

const FIELD = '.pagefind-ui__search-input';

const dialog = document.querySelector<HTMLDialogElement>('site-search dialog');
const button = document.querySelector<HTMLElement>('button[data-open-modal]');
let focus: FocusReturn | undefined;
// A link in the dialog was followed, so the reader is at its page or heading now.
let isFollowed = false;

// Starlight names the button "Search". Its name should have all that it shows.
const shortcut = button?.querySelector('kbd')?.textContent.trim();
if (shortcut) button?.setAttribute('aria-label', `Search ${shortcut}`);

/** Ahead of Starlight's own listeners, which open the dialog. */
const opening = (opener?: HTMLElement) => {
  if (!dialog || dialog.open) return;
  // The phone's menu closes by itself, but Safari doesn't tell Starlight so when a key opened the
  // dialog, and the page would stay out of reach.
  document.querySelector<HTMLElement>('#starlight__sidebar:popover-open')?.hidePopover();
  isFollowed = false;
  focus = rememberFocus(opener);
  checkSearch();
};
button?.addEventListener('click', () => opening(button), true);
window.addEventListener(
  'keydown',
  (event) => {
    if (!(event.metaKey || event.ctrlKey) || event.key !== 'k') return;
    if (!event.repeat) return opening();
    // Starlight would open and close it for as long as the keys are held.
    event.preventDefault();
    event.stopImmediatePropagation();
  },
  true,
);
dialog?.addEventListener(
  'click',
  (event) => {
    if (!(event.target as Element).closest('a')) return;
    // Starlight closes the dialog on a link, also one opened in a new tab.
    if (event.metaKey || event.ctrlKey || event.shiftKey) event.stopPropagation();
    else isFollowed = true;
  },
  true,
);
// Ahead of Starlight's listener, which tidies up.
dialog?.addEventListener(
  'close',
  (event) => {
    // It says so a moment later, and may be open again by then.
    if (dialog.open) return event.stopImmediatePropagation();
    if (isFollowed) focus?.drop();
    else focus?.giveBack();
    focus = undefined;
  },
  true,
);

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

  // Enter, for search-keys.ts, which has the field only once it's Pagefind's.
  let isEntered = false;
  own.addEventListener('keydown', (event) => {
    // Not the one that ends a composition, as in search-keys.ts.
    if (event.key === 'Enter' && !event.isComposing && event.keyCode !== 229) isEntered = true;
  });
  const cancel = () => {
    isEntered = false;
  };
  own.addEventListener('input', cancel);
  // Whoever has gone elsewhere isn't waiting to be taken to a result.
  own.addEventListener('blur', cancel);
  dialog?.addEventListener('close', () => {
    if (!dialog.open) cancel();
  });

  new MutationObserver((_, observer) => {
    const field = container.querySelector<HTMLInputElement>(FIELD);
    if (!field) return;
    observer.disconnect();
    const { value, selectionStart, selectionEnd } = own;
    const hadFocus = document.activeElement === own;
    // Before the field goes, which takes its focus away.
    const isOpening = hadFocus && isEntered;
    // Pagefind's field isn't drawn as long as this one is, and couldn't take focus.
    stand.remove();
    if (hadFocus) field.focus();
    if (!value) return;
    field.value = value;
    field.setSelectionRange(selectionStart, selectionEnd);
    // Pagefind searches when it hears this.
    field.dispatchEvent(new Event('input', { bubbles: true }));
    if (isOpening) {
      field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    }
  }).observe(container, { childList: true, subtree: true });
}

/** Pagefind only tells the console when one of its files doesn't load, and searches on and on. */
function sayFailed(): void {
  const failed = document.querySelector<HTMLTemplateElement>('#search-failed');
  if (!failed || dialog?.querySelector('.search-failed')) return;
  container?.after(failed.content.cloneNode(true));
}
let isChecked = false;
/** Loads the file that Pagefind loads itself as its field gets focus, so it's fetched once. */
function checkSearch(): void {
  if (isChecked || !container) return;
  isChecked = true;
  const file = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/pagefind/pagefind.js`;
  import(/* @vite-ignore */ file).catch(sayFailed);
}
// Vite's event for a script that is loaded later. Pagefind's field is the only one here.
window.addEventListener('vite:preloadError', sayFailed);

const container = dialog?.querySelector('.search-container');
const template = document.querySelector<HTMLTemplateElement>('#search-waiting');
if (container && template) standIn(container, template);
// It failed before this script ran (src/components/Search.astro).
if (document.documentElement.dataset.searchFailed !== undefined) sayFailed();
