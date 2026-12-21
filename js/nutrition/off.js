// Online zoeken in Open Food Facts (gratis, open databank met supermarktproducten).
// Veilig: enkel de zoekterm gaat mee (geen cookies, geen herkomstpagina), het antwoord wordt als gewone tekst getoond
// en elk product wordt nagekeken (fromProduct) voor het gebruikt wordt.
import { fromProduct } from './free.js';

const URL = 'https://search.openfoodfacts.org/search';
const TIMEOUT = 15000;

export async function searchProducts(query) {
  const q = query.trim().slice(0, 80);
  if (q.length < 2) throw new Error('Typ minstens 2 letters om online te zoeken.');
  const params = new URLSearchParams({ q, page_size: '30', langs: 'nl,fr,en', fields: 'product_name,brands,nutriments,serving_quantity' });
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT);
  let data;
  try {
    const res = await fetch(`${URL}?${params}`, { signal: ctrl.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' });
    if (!res.ok) throw new Error('De voedingsdatabank antwoordt even niet. Probeer later opnieuw of vul zelf in.');
    data = await res.json();
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Online zoeken duurt te lang. Probeer opnieuw of vul zelf in.');
    throw e.message?.startsWith('De voedingsdatabank') ? e : new Error('Online zoeken lukt niet. Heb je internet?');
  } finally {
    clearTimeout(timer);
  }
  const seen = new Set();
  return (Array.isArray(data?.hits) ? data.hits : []).map((x) => (x && typeof x === 'object' ? fromProduct(x) : null))
    .filter((x) => x && !seen.has(x.name.toLowerCase()) && seen.add(x.name.toLowerCase())).slice(0, 15);
}
