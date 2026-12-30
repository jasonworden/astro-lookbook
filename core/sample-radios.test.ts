import { afterEach, describe, expect, it } from 'vitest';

import { separateRadios } from './sample-radios';

/** As VitePress writes a code group. */
const tabs = (checked = 'a') => `
  <div class="tabs">
    ${['a', 'b']
      .map(
        (id) =>
          `<input type="radio" name="group" id="${id}"${id === checked ? ' checked' : ''}>
           <label for="${id}">${id}</label>`,
      )
      .join('')}
  </div>`;
const panel = (theme: string, content: string) => `<div data-sg-panel="${theme}">${content}</div>`;

const draw = (...panels: string[]) => {
  document.body.innerHTML = `<div class="sg-app">${panels.join('')}</div>`;
  const app = document.querySelector<HTMLElement>('.sg-app')!;
  separateRadios(app);
  return app;
};
/** What's chosen in each panel, by its label. */
const chosen = () =>
  [...document.querySelectorAll('[data-sg-panel]')].map((each) =>
    [...each.querySelectorAll<HTMLInputElement>('input:checked')].map(
      ({ id }) => each.querySelector(`label[for="${id}"]`)?.textContent,
    ),
  );
const label = (theme: string, text: string) =>
  [...document.querySelectorAll<HTMLElement>(`[data-sg-panel="${theme}"] label`)].find(
    ({ textContent }) => textContent === text,
  )!;

afterEach(() => {
  document.body.innerHTML = '';
});

describe('separateRadios', () => {
  it('gives each panel a group of its own, with the choice that it was written with', () => {
    draw(panel('light', tabs()), panel('dark', tabs()));
    expect(chosen()).toEqual([['a'], ['a']]);

    label('dark', 'b').click();
    expect(chosen()).toEqual([['a'], ['b']]);
    label('light', 'b').click();
    label('dark', 'a').click();
    expect(chosen()).toEqual([['b'], ['a']]);
  });

  it('leaves no id twice, in other stories too', () => {
    const app = draw(...['light', 'dark', 'light', 'dark'].map((theme) => panel(theme, tabs())));
    const ids = [...app.querySelectorAll('[id]')].map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(chosen()).toEqual([['a'], ['a'], ['a'], ['a']]);
  });

  it("keeps the reader's choices, and the names, a second time", () => {
    const app = draw(panel('light', tabs()), panel('dark', tabs()));
    label('dark', 'b').click();
    const before = app.innerHTML;
    separateRadios(app);
    expect(app.innerHTML).toBe(before);
    expect(chosen()).toEqual([['a'], ['b']]);
  });

  it('leaves groups that are apart alone', () => {
    const content = [panel('light', tabs()), panel('dark', '<input type="radio" name="two">')];
    const app = draw(...content);
    expect(app.innerHTML).toBe(
      new DOMParser().parseFromString(content.join(''), 'text/html').body.innerHTML,
    );
    expect(chosen()).toEqual([['a'], []]);
  });

  it('counts buttons with no name as no group', () => {
    const app = draw(panel('light', '<input type="radio">'), panel('dark', '<input type="radio">'));
    expect([...app.querySelectorAll('input')].map(({ name }) => name)).toEqual(['', '']);
  });
});
