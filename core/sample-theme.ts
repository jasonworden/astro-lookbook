// The toolbar's Examples control, which picks the theme panels every sample shows.
//
// It starts on Both. There's only room for that beside the sidebar on a wide window. On a narrower
// one, Both means the page's own theme, and CSS shows a switch between light and dark in place of the
// three buttons. Without JavaScript the control stays hidden and every panel shows.
import type { Run } from './lifecycle';
import type { Theme } from './themes';

export type Shown = Theme | 'both';

/** Two panels fit side by side. The same width as the media queries in kit.css. */
const FITS_BOTH = '(min-width: 70rem)';

/** The panels to draw for a choice, given the room there is and the page's theme. */
export function shownPanels(choice: Shown, fitsBoth: boolean, pageTheme: Theme): Shown {
  return choice !== 'both' || fitsBoth ? choice : pageTheme;
}

/** The theme the app is drawn in, read from its computed colors so that it agrees with the CSS. */
function drawnTheme(app: HTMLElement): Theme {
  const probe = document.createElement('span');
  // Or forced colors would replace the one that's read below.
  probe.style.forcedColorAdjust = 'none';
  probe.style.color = 'light-dark(rgb(255, 255, 255), rgb(0, 0, 0))';
  app.append(probe);
  const { color } = getComputedStyle(probe);
  probe.remove();
  return color === 'rgb(0, 0, 0)' ? 'dark' : 'light';
}

/**
 * Wires the control up. `change` is given each update to run, so the caller can hold the reader's
 * place while the panels above it change height. `pageTheme` tells which theme the page is in, and
 * `picked` is the choice to start from. Returns what tells the choice now.
 */
export function initSampleTheme(
  app: HTMLElement,
  run: Run,
  change: (update: () => void) => void = (update) => update(),
  pageTheme: () => Theme = () => drawnTheme(app),
  picked: Shown = 'both',
): () => Shown {
  let choice = picked;
  const control = app.querySelector<HTMLElement>('[data-sg-samples]');
  const toggle = control?.querySelector<HTMLElement>('[data-sg-switch]');
  if (!control || !toggle) return () => choice;
  const buttons = control.querySelectorAll<HTMLElement>('[data-sg-choose]');
  const { signal } = run;
  run.keepAttributes(app, 'data-sg-show');
  run.keepAttributes(control, 'hidden');
  run.keepAttributes(toggle, 'aria-checked');
  for (const button of buttons) run.keepAttributes(button, 'aria-pressed');
  const wide = matchMedia(FITS_BOTH);

  const apply = () => {
    const shown = shownPanels(choice, wide.matches, pageTheme());
    if (shown === app.dataset.sgShow) return;
    change(() => {
      app.dataset.sgShow = shown;
      for (const button of buttons) {
        button.setAttribute('aria-pressed', String(button.dataset.sgChoose === shown));
      }
      toggle.setAttribute('aria-checked', String(shown === 'dark'));
    });
  };

  control.addEventListener(
    'click',
    (event) => {
      const button = (event.target as Element).closest<HTMLElement>('[data-sg-choose]');
      if (!button) return;
      choice = button.dataset.sgChoose as Shown;
      apply();
    },
    { signal },
  );
  toggle.addEventListener(
    'click',
    () => {
      choice = app.dataset.sgShow === 'dark' ? 'light' : 'dark';
      apply();
    },
    { signal },
  );
  wide.addEventListener('change', apply, { signal });
  // At that width CSS hides either the switch or the buttons. The one that had focus passes it on. Not
  // in the listener above, because Chrome can take focus away before it runs.
  control.addEventListener(
    'focusout',
    (event) => {
      const hidden = event.target as HTMLElement;
      if (event.relatedTarget || hidden.checkVisibility()) return;
      apply();
      const next =
        hidden === toggle ? control.querySelector<HTMLElement>('[aria-pressed="true"]') : toggle;
      next?.focus();
    },
    { signal },
  );
  // Any attribute, because each site sets its theme in its own way. The system's theme can also
  // change the page's without touching one.
  const pageAttributes = new MutationObserver(apply);
  pageAttributes.observe(document.documentElement, { attributes: true });
  run.onStop(() => pageAttributes.disconnect());
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', apply, { signal });
  apply();
  control.hidden = false;
  return () => choice;
}
