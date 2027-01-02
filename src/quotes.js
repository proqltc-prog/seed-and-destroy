// Quotes that do not repeat (ZR-132): a quote of a list comes back only after
// all the others of that list were used, also across runs (s.quotes is not
// reset). `rng` picks among the ones that are left.
import { lines } from './i18n.js';

export function nextQuote(s, key, rng) {
  const all = lines(s.lang, key);
  const used = ((s.quotes ??= {})[key] ??= []);
  let left = all.filter((quote) => !used.includes(quote));
  if (!left.length) {
    const last = used.at(-1); // start over, but never with the same one again
    used.length = 0;
    left = all.length > 1 ? all.filter((quote) => quote !== last) : all;
  }
  const quote = left[Math.floor(rng() * left.length)];
  used.push(quote);
  return quote;
}
