// The phone's menu, which is Starlight's sidebar in a popover. It closes by itself on Escape and on a
// press outside, but gives focus back only after Escape.
import { type FocusReturn, rememberFocus, showFocusAgain } from './focus-return';

const menu = document.querySelector<HTMLElement>('#starlight__sidebar');
const button = document.querySelector<HTMLButtonElement>('[popovertarget="starlight__sidebar"]');
let focus: FocusReturn | undefined;

button?.addEventListener(
  'click',
  () => {
    if (!menu?.matches(':popover-open')) focus = rememberFocus(button);
  },
  true,
);
menu?.addEventListener('toggle', (event) => {
  if (event.newState !== 'closed') return;
  focus?.giveBack();
  focus = undefined;
});

/**
 * Closes the menu for a page that goes on without it. Starlight puts the page out of reach while the
 * menu is open, and hears that it closed from `toggle`. That comes later, and in Firefox not at all
 * when Starlight itself takes `popover` away, so this does the same at once.
 */
function leaveMenu(): void {
  if (menu?.matches(':popover-open')) menu.hidePopover();
  for (const each of document.querySelectorAll('.main-frame, .sl-skip-link')) {
    each.removeAttribute('inert');
  }
}
// Where the menu becomes the sidebar, in Starlight's PageFrame.astro, and its button is hidden.
matchMedia('(min-width: 50em)').addEventListener('change', () => {
  leaveMenu();
  if (button) showFocusAgain(button);
  focus = undefined;
});
// Or it would be open still on the page that "Back" returns to, where the button has focus.
window.addEventListener('pagehide', () => {
  leaveMenu();
  focus?.giveBack();
  focus = undefined;
});
