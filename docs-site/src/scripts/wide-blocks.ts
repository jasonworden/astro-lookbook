// Lets the keyboard scroll a table or a block of code that's wider than its column. Not the ones that
// fit, or each would be one more stop for the Tab key. Expressive Code does it for code too, a moment
// later, but makes each block a landmark with no name. It leaves the ones that have a `tabindex`.

const update = (block: Element) => {
  if (block.scrollWidth > block.clientWidth) block.setAttribute('tabindex', '0');
  else block.removeAttribute('tabindex');
};
const observer = new ResizeObserver((entries) => {
  for (const { target } of entries) update(target);
});
for (const block of document.querySelectorAll('.sl-markdown-content :is(table, pre)')) {
  observer.observe(block);
}
