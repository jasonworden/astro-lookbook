// The tip that explains a contrast badge. It's the badge's description, so a screen reader says it
// after the badge's own text.
//
// It opens on mouse hover (after a short delay) and on keyboard focus. A click or tap pins it
// open, which is how touch screens get it, and a second one closes it. Escape, a click
// elsewhere, or moving the pointer away (unless it's pinned) closes it. The pointer can move
// from the badge onto the tip without it closing, as WCAG 1.4.13 asks. One tip is open at a time.
//
// CSS anchor positioning places the tip (.sg-tip in kit.css).
import type { Run } from './lifecycle';

const SHOW_DELAY_MS = 300;
const HIDE_DELAY_MS = 150;

interface Tip {
  trigger: HTMLElement;
  tip: HTMLElement;
  hide: () => void;
}

/** The tips of one run, of which one is open at a time. */
interface Tips {
  current?: Tip | undefined;
}

/** Counted for the whole page and not for each run, because two apps on it can't share a name. */
let anchors = 0;

/**
 * Gets a run's tips ready, and returns what attaches one: it opens the tip, which is a manual popover,
 * for its trigger on hover, keyboard focus and click.
 */
export function initTips(run: Run): (trigger: HTMLElement, tip: HTMLElement) => void {
  const { signal } = run;
  const tips: Tips = {};
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape') tips.current?.hide();
    },
    { signal },
  );
  document.addEventListener(
    'pointerdown',
    (event) => {
      const { current } = tips;
      const target = event.target as Node | null;
      if (current && target && !current.trigger.contains(target) && !current.tip.contains(target)) {
        current.hide();
      }
    },
    { signal },
  );
  return (trigger, tip) => attachTip(tips, run, trigger, tip);
}

function attachTip(tips: Tips, run: Run, trigger: HTMLElement, tip: HTMLElement): void {
  const { signal } = run;
  const name = `--sg-tip-${++anchors}`;
  run.keepAttributes(trigger, 'style');
  run.keepAttributes(tip, 'style');
  trigger.style.setProperty('anchor-name', name);
  tip.style.setProperty('position-anchor', name);

  let pinned = false;
  let showTimer: ReturnType<typeof setTimeout> | undefined;
  let hideTimer: ReturnType<typeof setTimeout> | undefined;
  const isOpen = () => tip.matches(':popover-open');

  const entry: Tip = { trigger, tip, hide };

  function show(): void {
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
    if (isOpen()) return;
    tips.current?.hide();
    tip.showPopover();
    tips.current = entry;
  }

  function hide(): void {
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
    pinned = false;
    if (tips.current !== entry) return;
    if (isOpen()) tip.hidePopover();
    tips.current = undefined;
  }

  // Leaving by mouse closes the tip after a moment, so the pointer can cross onto it.
  function hideSoon(): void {
    clearTimeout(showTimer);
    if (pinned || trigger.matches(':focus-visible')) return;
    hideTimer = setTimeout(hide, HIDE_DELAY_MS);
  }

  // Its timers too.
  run.onStop(hide);

  const byMouse = (event: PointerEvent) => event.pointerType === 'mouse';

  trigger.addEventListener(
    'pointerenter',
    (event) => {
      if (!byMouse(event)) return;
      clearTimeout(hideTimer);
      showTimer = setTimeout(show, SHOW_DELAY_MS);
    },
    { signal },
  );
  tip.addEventListener('pointerenter', () => clearTimeout(hideTimer), { signal });
  for (const part of [trigger, tip]) {
    part.addEventListener('pointerleave', (event) => byMouse(event) && hideSoon(), { signal });
  }

  // A mouse click's focus leaves opening to the click.
  trigger.addEventListener('focus', () => trigger.matches(':focus-visible') && show(), { signal });
  trigger.addEventListener('blur', hide, { signal });
  trigger.addEventListener(
    'click',
    () => {
      if (pinned) {
        hide();
      } else {
        pinned = true;
        show();
      }
    },
    { signal },
  );
}
