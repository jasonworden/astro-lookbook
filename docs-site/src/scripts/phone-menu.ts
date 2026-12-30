// The phone's menu, which is Starlight's sidebar in a popover. It closes by itself on Escape and on a
// press outside, but gives focus back only after Escape.
import { rememberFocus } from './focus-return';

const menu = document.querySelector<HTMLElement>('#starlight__sidebar');
const button = document.querySelector<HTMLButtonElement>('[popovertarget="starlight__sidebar"]');
let giveBack: (() => void) | undefined;

button?.addEventListener(
  'click',
  () => {
    if (!menu?.matches(':popover-open')) giveBack = rememberFocus(button);
  },
  true,
);
menu?.addEventListener('toggle', (event) => {
  if (event.newState !== 'closed') return;
  giveBack?.();
  giveBack = undefined;
});
