// Marks the header (src/components/Header.astro) while it's scrolled out of view, for the theme switch,
// which then waits in the window's corner: src/styles/theme-switch.css. Over the docs the header is
// fixed, so there it's never marked.
const bar = document.querySelector<HTMLElement>('.bar[data-layout="site"]');

if (bar) {
  new IntersectionObserver((entries) => {
    bar.toggleAttribute('data-gone', entries.at(-1)?.isIntersecting === false);
  }).observe(bar);
}
