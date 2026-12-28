// VitePress's router takes over clicks on links, and scrolls the window. The style guide scrolls its own
// content instead, so a link to somewhere on its page is left to the browser, which scrolls whatever the
// place is in. `vp-raw` is VitePress's own class for that. The kit's links have it in their markup. The
// links in slots and samples are the site's, and get it here.
//
// It has to be there before a click: the router listens on the window, ahead of anything the kit could
// add.
const OPT_OUT = 'vp-raw';

/** The links given the class here. One that a site put on a link itself is never taken away. */
const marked = new WeakSet<Element>();

function goesToThisPage(link: Element): boolean {
  const href = link.getAttribute('href') ?? link.getAttribute('xlink:href');
  if (!href || !URL.canParse(href, link.baseURI)) return false;
  const { hash, origin, pathname, search } = new URL(href, link.baseURI);
  return (
    hash !== '' &&
    origin === location.origin &&
    pathname === location.pathname &&
    search === location.search
  );
}

function check(link: Element): void {
  const optedOut = link.classList.contains(OPT_OUT);
  if (goesToThisPage(link)) {
    if (optedOut) return;
    link.classList.add(OPT_OUT);
    marked.add(link);
  } else if (optedOut && marked.delete(link)) {
    link.classList.remove(OPT_OUT);
  }
}

/** Leaves the links to this page in `root` to the browser. */
export function leaveToBrowser(root: Element): void {
  if (root.matches('a')) check(root);
  for (const link of root.querySelectorAll('a')) check(link);
}

/** What to watch with a MutationObserver, for links that come or change later. */
export const LINK_CHANGES: MutationObserverInit = {
  subtree: true,
  childList: true,
  attributeFilter: ['href', 'class'],
};

/** The same for what has changed. Vue drops a class that it didn't write when it changes the others. */
export function leaveChangesToBrowser(changes: MutationRecord[]): void {
  for (const { type, target, addedNodes } of changes) {
    if (type === 'attributes') {
      if ((target as Element).matches('a')) check(target as Element);
      continue;
    }
    for (const node of addedNodes) if (node instanceof Element) leaveToBrowser(node);
  }
}
