/** Where the site starts: `/`, or the `base` in the config, with a slash at its end. */
export const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');

/** The site's main links, in its header. */
export const links = [
  ['Home', base],
  ['Shop', `${base}shop/`],
  ['FAQ', `${base}faq/`],
] as const;

export const products = [
  { name: 'SPF 5000', price: '$66.60', text: 'For the whole coffin. Lasts until dusk.' },
  { name: 'Lip balm, type O', price: '$6.60', text: 'Tastes of nothing you should mention.' },
  { name: 'Emergency parasol', price: '$131.00', text: 'Opens in half a second. You have one.' },
];
