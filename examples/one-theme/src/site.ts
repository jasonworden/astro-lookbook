/** Where the site starts: `/`, or the `base` in the config, with a slash at its end. */
export const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');

export const parties = [
  { date: '14 August', name: 'Perseids on a blanket', place: 'The hill behind the dairy' },
  { date: '21 September', name: 'Saturn, up close', place: 'The school roof, by the ladder' },
];
