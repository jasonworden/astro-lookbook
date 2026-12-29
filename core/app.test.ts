import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { currentHeading, skipDistance, startLookbooklet } from './app';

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

  it('is a heading that a link leaves below the line, under a tall banner', () => {
    const under = (top: number) => [...headings, { id: 'cards', top, landing: 260 }];
    expect(currentHeading(under(260.5), 200)?.id).toBe('cards');
    expect(currentHeading(under(270), 200)?.id).toBe('palette');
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
  let stop = () => {};

  /** Runs the app on a page whose first section is the one being read. */
  function openPage(...ids: string[]) {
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
    stop = startLookbooklet(document.querySelector<HTMLElement>('.sg-app')!);
  }

  /** Ends a scroll there too. */
  function readFirstOf(...ids: string[]) {
    openPage(...ids);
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
    Object.defineProperty(document, 'readyState', { value: 'complete', configurable: true });
    replaceState = vi.spyOn(history, 'replaceState').mockImplementation(() => {});
  });

  afterEach(() => {
    stop();
    Reflect.deleteProperty(document, 'readyState');
    Reflect.deleteProperty(document, 'fonts');
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('has no hash while the introduction is being read', () => {
    readFirstOf('introduction', 'palette');
    expect(replaceState).toHaveBeenCalledWith(history.state, '', '/guide/');
  });

  it('has the hash of a first section that is not the introduction', () => {
    readFirstOf('palette', 'buttons');
    expect(replaceState).toHaveBeenCalledWith(history.state, '', '/guide/#palette');
  });

  it('has the hash of a section whose id is not all ASCII', () => {
    // As browsers do: a link's hash is percent-encoded. happy-dom leaves it as written.
    vi.spyOn(HTMLAnchorElement.prototype, 'hash', 'get').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      return encodeURI(this.getAttribute('href') ?? '');
    });
    readFirstOf('añadir', 'buttons');
    expect(replaceState).toHaveBeenCalledWith(history.state, '', '/guide/#a%C3%B1adir');
  });

  /** Opens a page at a hash, and returns the headings that it scrolled to once it settled. */
  async function openAt(hash: string, ...ids: string[]) {
    vi.stubGlobal('location', { pathname: '/guide/', search: '', hash });
    const scrolledTo: string[] = [];
    vi.spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(function (
      this: HTMLElement,
    ) {
      scrolledTo.push(this.id);
    });
    openPage(...ids);
    await vi.waitFor(() =>
      expect(document.querySelector<HTMLElement>('.sg-app')!.dataset.sgSmooth).toBe(''),
    );
    return scrolledTo;
  }

  it('opens the page at its section, even one that a router set after the page loaded', async () => {
    expect(await openAt('#a%C3%B1adir', 'palette', 'añadir')).toEqual(['añadir']);
  });

  it('may have an id with a percent sign, as browsers allow', async () => {
    expect(await openAt('#50%', 'palette', '50%')).toEqual(['50%']);
  });

  it('is ignored when its escapes are malformed', async () => {
    expect(await openAt('#%E0%A4%A', 'palette')).toEqual([]);
  });
});
