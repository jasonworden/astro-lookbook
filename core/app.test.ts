import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { currentHeading, skipDistance } from './app';

describe('currentHeading', () => {
  const headings = [
    { id: 'introduction', top: -900 },
    { id: 'palette', top: -100 },
    { id: 'buttons', top: 400 },
  ];

  it('is the last heading at or above the line', () => {
    expect(currentHeading(headings, 200)?.id).toBe('palette');
    expect(currentHeading(headings, 400)?.id).toBe('buttons');
  });

  it('is the first heading when none has reached the line', () => {
    expect(currentHeading([{ id: 'introduction', top: 300 }], 200)?.id).toBe('introduction');
  });

  it('is nothing on a page without headings', () => {
    expect(currentHeading([], 200)).toBeUndefined();
  });
});

describe('skipDistance', () => {
  it('leaves half a screen to scroll, on the side the jump comes from', () => {
    expect(skipDistance(9000, 800)).toBe(8600);
    expect(skipDistance(-9000, 800)).toBe(-8600);
  });

  it('is nothing for a jump that is short already', () => {
    expect(skipDistance(1200, 800)).toBe(0);
    expect(skipDistance(-300, 800)).toBe(0);
  });
});

describe('the address', () => {
  /** Loads the script on a page whose first section is the one being read, and ends a scroll. */
  async function readFirstOf(...ids: string[]) {
    document.body.innerHTML = `
      <div class="sg-app">
        <div class="sg-sidebar"><nav class="sg-nav">
          ${ids.map((id) => `<a class="sg-nav-link" href="#${id}">${id}</a>`).join('')}
        </nav></div>
        <main class="sg-main">${ids.map((id) => `<h2 id="${id}">${id}</h2>`).join('')}</main>
      </div>`;
    ids.forEach((id, i) => {
      vi.spyOn(document.getElementById(id)!, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(0, i * 1000, 0, 0),
      );
    });
    vi.resetModules();
    await import('./app');
    document.querySelector('.sg-main')!.dispatchEvent(new Event('scrollend'));
  }

  let replaceState: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    vi.stubGlobal('location', { pathname: '/guide/', search: '', hash: '#old' });
    // happy-dom has no fonts API.
    Object.defineProperty(document, 'fonts', {
      value: { ready: Promise.resolve() },
      configurable: true,
    });
    replaceState = vi.spyOn(history, 'replaceState').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('has no hash while the introduction is being read', async () => {
    await readFirstOf('introduction', 'palette');
    expect(replaceState).toHaveBeenCalledWith(history.state, '', '/guide/');
  });

  it('has the hash of a first section that is not the introduction', async () => {
    await readFirstOf('palette', 'buttons');
    expect(replaceState).toHaveBeenCalledWith(history.state, '', '/guide/#palette');
  });

  it('has the hash of a section whose id is not all ASCII', async () => {
    // As browsers do: a link's hash is percent-encoded. happy-dom leaves it as written.
    vi.spyOn(HTMLAnchorElement.prototype, 'hash', 'get').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      return encodeURI(this.getAttribute('href') ?? '');
    });
    await readFirstOf('añadir', 'buttons');
    expect(replaceState).toHaveBeenCalledWith(history.state, '', '/guide/#a%C3%B1adir');
  });
});
