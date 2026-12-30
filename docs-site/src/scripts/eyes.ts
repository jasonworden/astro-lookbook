// Turns each eye (src/components/Eyes.astro) to the pointer.

const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');

/** How far off the pointer is, in widths of an eye, when a pupil gets to the edge. */
const REACH = 1.2;

class LookEyes extends HTMLElement {
  #frame = 0;
  #listeners: AbortController | undefined;

  connectedCallback() {
    // Only while the eyes are on the screen, because the pointer moves on every page.
    new IntersectionObserver((entries) => {
      this.#listeners?.abort();
      if (!entries.at(-1)?.isIntersecting) return;
      this.#listeners = new AbortController();
      const { signal } = this.#listeners;
      const look = (event: PointerEvent) => {
        cancelAnimationFrame(this.#frame);
        this.#frame = requestAnimationFrame(() => this.#look(event.clientX, event.clientY));
      };
      document.addEventListener('pointermove', look, { signal, passive: true });
      // A tap moves nothing.
      document.addEventListener('pointerdown', look, { signal, passive: true });
    }).observe(this);
  }

  #look(x: number, y: number) {
    if (lessMotion.matches) return;
    for (const eye of this.querySelectorAll<HTMLElement>('.eye')) {
      const { left, top, width, height } = eye.getBoundingClientRect();
      const right = x - (left + width / 2);
      const down = y - (top + height / 2);
      const far = Math.max(Math.hypot(right, down), width * REACH);
      eye.style.setProperty('--look-x', (right / far).toFixed(3));
      eye.style.setProperty('--look-y', (down / far).toFixed(3));
    }
  }
}
customElements.define('look-eyes', LookEyes);
