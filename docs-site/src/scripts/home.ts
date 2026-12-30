// The keys that open search, in the home page's drawings, as the reader's own keyboard has them.
import { isApple } from './apple';

if (!isApple) {
  for (const keys of document.querySelectorAll('[data-search-keys]')) keys.textContent = 'Ctrl K';
}
