// Shows the app only with its stylesheet. On a page that the reader loads, the browser itself waits for
// it, with or without JavaScript. For a reader who comes from another page, the app is hidden until it
// has loaded.
import { nextTick, onBeforeUnmount, onDeactivated, onMounted, type Ref, ref } from 'vue';

/**
 * A copy of the stylesheet, for a page that VitePress draws again. It does that when the reader goes back
 * to the page's first entry in the history. The link goes with the old page, and for the new one the
 * browser may ask the server whether the file has changed. The copy fills in until it has the answer.
 */
let spare: CSSStyleSheet | undefined;
/** The page has gone in this turn, or a new one hasn't got its own stylesheet yet. */
let isSpareOn = false;
let isSpareUsed = false;

async function getSpare(href: string): Promise<void> {
  try {
    // What the browser has just loaded, without asking the server again.
    const response = await fetch(href, { cache: 'force-cache' });
    if (!response.ok) return;
    const copy = await new CSSStyleSheet().replace(await response.text());
    // Another style guide on the page may have been quicker.
    spare ??= copy;
  } catch {
    // Without it, the app is hidden for as long as the server takes.
  }
}

function turnSpareOff(): void {
  document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => sheet !== spare);
  isSpareOn = false;
  isSpareUsed = false;
}

/** Called as a page goes. Vue draws the next one in the same turn. */
function turnSpareOn(): void {
  if (!spare || isSpareOn) return;
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, spare];
  isSpareOn = true;
  void nextTick(() => {
    if (!isSpareUsed) turnSpareOff();
  });
}

interface Stylesheet {
  /** Whether to hide the app. */
  isHidden: Ref<boolean>;
  /** Settles once the app shows. */
  styled: () => Promise<void>;
  /** For the link in the page, once it has loaded. Also if it can't: a page with no style is better than
   * none. */
  show: () => void;
}

/** Called in the setup of a StyleGuide. `isBuilt` is for a page that was drawn as the site was built. */
export function useStylesheet(href: string, isBuilt: boolean): Stylesheet {
  const isHidden = ref(false);
  let styled = Promise.resolve();
  let showApp = () => {};
  const hide = () => {
    isHidden.value = true;
    styled = new Promise((resolve) => (showApp = resolve));
  };

  if (isBuilt) onMounted(() => void getSpare(href));
  else if (isSpareOn) isSpareUsed = true;
  else hide();

  onBeforeUnmount(turnSpareOn);
  // In a `<KeepAlive>`, the link comes back with the app, and loads again.
  onDeactivated(() => {
    turnSpareOn();
    hide();
  });

  return {
    isHidden,
    styled: () => styled,
    show: () => {
      isHidden.value = false;
      showApp();
      if (isSpareUsed) turnSpareOff();
    },
  };
}
