// Radio buttons in the samples. A sample is drawn once in each panel, and a browser counts buttons of one
// name as one group, wherever they are. So only the last panel's would have a choice, a click in one panel
// would clear the other, and a label would work the first panel's button. VitePress's code groups are made
// of these, with names that a site can't choose.

/**
 * Gives the radio buttons in each panel a name and ids that no earlier panel has, and puts back the
 * choice that each group was written with if it lost it. A second time, it changes nothing.
 *
 * It isn't undone when the app stops: with their old names, the groups would lose their choices again.
 */
export function separateRadios(app: HTMLElement): void {
  const taken = new Set<string>();
  for (const [index, panel] of [...app.querySelectorAll('[data-sg-panel]')].entries()) {
    const radios = [...panel.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
    for (const radio of radios) {
      if (taken.has(radio.name)) radio.name += `-${index}`;
      const { id } = radio;
      // The first one on the page is the one that a label finds.
      if (!id || document.getElementById(id) === radio) continue;
      radio.id += `-${index}`;
      for (const label of panel.querySelectorAll('label')) {
        if (label.htmlFor === id) label.htmlFor = radio.id;
      }
    }
    // One with no name is in no group.
    for (const { name } of radios) if (name) taken.add(name);
  }
  // Once they're all apart, or a later one would take the choice again.
  for (const panel of app.querySelectorAll('[data-sg-panel]')) {
    const radios = [...panel.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
    const chosen = new Set(radios.filter(({ checked }) => checked).map(({ name }) => name));
    for (const radio of radios) {
      if (radio.defaultChecked && !chosen.has(radio.name)) radio.checked = true;
    }
  }
}
