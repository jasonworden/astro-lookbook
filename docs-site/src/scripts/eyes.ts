// Turns each eye (src/components/Eyes.astro) to the mouse. With no mouse, as on a phone, they roll as the
// page scrolls, and look at a tap.

const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');

/** How far off the pointer is, in widths of an eye, when a pupil gets to the edge. */
const REACH = 1.2;

/** Where they look as they come into view, and at the end of the page: over the top, from left to right. */
const ROLL = { from: 200, to: 45 };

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
      const options = { signal, passive: true };
      let mouse: PointerEvent | undefined;
      const look = (event: PointerEvent) => {
        this.#draw(() => this.#lookAt(event.clientX, event.clientY));
      };
      document.addEventListener(
        'pointermove',
        (event) => {
          // A finger that moves is scrolling.
          if (event.pointerType === 'touch') return;
          mouse = event;
          look(event);
        },
        options,
      );
      // A tap. When a finger scrolls, there's no `pointerup`.
      document.addEventListener('pointerup', look, options);
      document.addEventListener(
        'scroll',
        () => {
          // The mouse stays where it is, and the eyes move.
          if (mouse) look(mouse);
          else this.#draw(() => this.#roll());
        },
        options,
      );
    }).observe(this);
  }

  #draw(look: () => void) {
    cancelAnimationFrame(this.#frame);
    if (!lessMotion.matches) this.#frame = requestAnimationFrame(look);
  }

  #lookAt(x: number, y: number) {
    for (const eye of this.querySelectorAll<HTMLElement>('.eye')) {
      const { left, top, width, height } = eye.getBoundingClientRect();
      const right = x - (left + width / 2);
      const down = y - (top + height / 2);
      const far = Math.max(Math.hypot(right, down), width * REACH);
      this.#turn(eye, right / far, down / far);
    }
  }

  #roll() {
    const { top, height } = this.getBoundingClientRect();
    const shown = (document.documentElement.clientHeight - top) / height;
    const part = Math.min(Math.max(shown, 0), 1);
    const angle = ((ROLL.from + (ROLL.to - ROLL.from) * part) * Math.PI) / 180;
    for (const eye of this.querySelectorAll<HTMLElement>('.eye')) {
      this.#turn(eye, Math.cos(angle), -Math.sin(angle));
    }
  }

  #turn(eye: HTMLElement, right: number, down: number) {
    eye.style.setProperty('--look-x', right.toFixed(3));
    eye.style.setProperty('--look-y', down.toFixed(3));
  }
}
customElements.define('look-eyes', LookEyes);
