// Shows "Back to top" (src/components/BackToTop.astro) while the page's title is out of view, so a
// page that fits its window never has it.

const button = document.querySelector<HTMLElement>('.back-to-top');
// Starlight's id for a page's title.
const title = document.getElementById('_top');

if (button && title) {
  new IntersectionObserver((entries) => {
    button.hidden = entries.at(-1)?.isIntersecting ?? true;
  }).observe(title);

  button.addEventListener('click', () => {
    // Read on each click, so a change to the setting needs no reload.
    const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.documentElement.scrollTo({ top: 0, behavior: isStill ? 'instant' : 'smooth' });
    // The button is about to go, and focus would go with it.
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
  });
}
