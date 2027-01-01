// The rules of the list, without any screen: same data and same backup file as the iPhone app.

export const KINDS = {
  visit: { label: 'Presencial', service: 'Serviço', hint: 'Serviço: atendimento, espera e ambiente.', this: 'este presencial', icon: 'fork' },
  order: { label: 'Delivery', service: 'Entrega', hint: 'Entrega: rapidez, embalagem e pedido certo.', this: 'este delivery', icon: 'bag' },
};
export const TIPS = {
  good: { label: 'Pedir', icon: 'heart', example: 'Ex.: haddock' },
  avoid: { label: 'Não pedir', icon: 'down', example: 'Ex.: o risoto' },
  note: { label: 'Observação', icon: 'pen', example: 'Ex.: reservar antes' },
};
export const ASPECTS = { food: 'Comida', service: 'Serviço' };

export const newId = () => crypto.randomUUID().toUpperCase();
// The iPhone app counts seconds from 2001.
export const now = () => Date.now() / 1000 - 978307200;
export const fold = text => String(text ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

const text = v => (typeof v === 'string' ? v : '');
const number = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const stars = v => (Number.isInteger(v) && v >= 1 && v <= 5 ? v : null);
const list = v => (Array.isArray(v) ? v : []);
const id = v => (/^[0-9a-f-]{36}$/i.test(v) ? v.toUpperCase() : newId());
export const isPhoto = v => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.jpg$/i.test(v);

export const makeMeal = (m = {}) => ({
  id: id(m.id), kind: m.kind === 'order' ? 'order' : 'visit', date: number(m.date) ?? now(),
  food: stars(m.food), service: stars(m.service), dishes: text(m.dishes), price: number(m.price),
  note: text(m.note), photos: list(m.photos).filter(isPhoto),
});
export const makePlace = (p = {}) => {
  const latitude = number(p.latitude), longitude = number(p.longitude);
  const real = latitude !== null && longitude !== null && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180;
  return {
    id: id(p.id), name: text(p.name).trim(), address: text(p.address), city: text(p.city),
    latitude: real ? latitude : null, longitude: real ? longitude : null,
    note: text(p.note), favourite: p.favourite === true, added: number(p.added) ?? now(),
    meals: list(p.meals).map(makeMeal),
    tips: list(p.tips).filter(t => text(t?.text)).map(t => ({ id: id(t.id), kind: TIPS[t.kind] ? t.kind : 'note', text: t.text })),
    photos: list(p.photos).filter(isPhoto), folders: [...new Set(list(p.folders).filter(text))],
    website: text(p.website), went: p.went === true, ordered: p.ordered === true,
  };
};
/** Anything missing or odd in a file gets its default, so old lists always open. */
export const makeBook = (b = {}) => ({
  places: list(b?.places).filter(p => text(p?.name).trim()).map(makePlace),
  folders: [...new Set(list(b?.folders).filter(text))],
});

const mean = values => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);
export const average = (place, aspect, kind) =>
  mean(place.meals.filter(m => !kind || m.kind === kind).map(m => m[aspect]).filter(v => v !== null));
export const score = v => (v === null ? '–' : v.toFixed(1).replace('.', ','));
export const has = (place, kind) => place.meals.some(m => m.kind === kind);
export const done = (place, kind) => (kind === 'visit' ? place.went : place.ordered) || has(place, kind);
export const isBlank = m => m.food === null && m.service === null && !m.dishes && !m.note && m.price === null && !m.photos.length;
export const isNew = place => !done(place, 'visit') && !done(place, 'order');
export const lastMeal = place => Math.max(-Infinity, ...place.meals.map(m => m.date));
export const allPhotos = place => [...place.photos, ...place.meals.flatMap(m => m.photos)];
/** Presencial first, then delivery, newest first. */
export const meals = (place, kind) => Object.keys(KINDS).filter(k => !kind || k === kind)
  .flatMap(k => place.meals.filter(m => m.kind === k).sort((a, b) => b.date - a.date));

export const matches = (place, wanted) => !wanted ||
  [place.name, place.address, place.city, place.note, ...place.folders, ...place.tips.map(t => t.text),
    ...place.meals.flatMap(m => [m.dishes, m.note])].some(t => fold(t).includes(wanted));

const metres = (a, b) => {
  const rad = Math.PI / 180, x = (b.longitude - a.longitude) * rad * Math.cos((a.latitude + b.latitude) / 2 * rad);
  return Math.hypot(x, (b.latitude - a.latitude) * rad) * 6371000;
};
export const isSame = (a, b) => {
  if (a.id === b.id) return true;
  if (fold(a.name) !== fold(b.name)) return false;
  if (a.latitude === null || b.latitude === null) return !a.address || !b.address || fold(a.address) === fold(b.address);
  return metres(a, b) < 150;
};

/** Adds what is missing and never overwrites what is already here. */
export function merge(book, other) {
  for (const place of other.places) {
    const mine = book.places.find(p => p.id === place.id) ?? book.places.find(p => isSame(p, place));
    if (!mine) { book.places.push(structuredClone(place)); continue; }
    for (const key of ['meals', 'tips']) mine[key].push(...structuredClone(place[key].filter(x => !mine[key].some(y => y.id === x.id))));
    for (const key of ['photos', 'folders']) mine[key].push(...place[key].filter(x => !mine[key].includes(x)));
    if (mine.latitude === null) { mine.latitude = place.latitude; mine.longitude = place.longitude; }
    for (const key of ['address', 'city', 'website']) mine[key] ||= place[key];
    if (!mine.note) mine.note = place.note;
    else if (mine.id !== place.id && place.note && !mine.note.includes(place.note)) mine.note += '\n' + place.note;
    for (const key of ['favourite', 'went', 'ordered']) mine[key] ||= place[key];
  }
  book.folders.push(...other.folders.filter(f => !book.folders.includes(f)));
  return book;
}

/** The cities in the list, the one with most places first. */
export function cities(book) {
  const count = new Map();
  for (const { city } of book.places) if (city) count.set(city, (count.get(city) ?? 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt')).map(c => c[0]);
}
/** scope: null, {favourite}, {city} or {folder}. */
export const within = (book, scope) => !scope ? book.places
  : book.places.filter(p => ('favourite' in scope ? p.favourite : 'city' in scope ? p.city === scope.city : p.folders.includes(scope.folder)));

/** A chosen city or folder can lose its last place. Then everything is shown again. */
export const still = (book, scope) => (!scope || scope.favourite || book.folders.includes(scope.folder) || book.places.some(p => p.city && p.city === scope.city) ? scope : null);

export function listed(places, { query = '', show = 'all', order = 'recent' } = {}) {
  const wanted = fold(query);
  const rank = { recent: lastMeal, name: () => 0, food: p => average(p, 'food') ?? 0, service: p => average(p, 'service') ?? 0 }[order];
  return places
    .filter(p => (show === 'all' || (show === 'new' ? isNew(p) : done(p, show))) && matches(p, wanted))
    .map(p => ({ p, rank: rank(p), name: fold(p.name) }))
    .sort((a, b) => (a.rank === b.rank ? 0 : b.rank > a.rank ? 1 : -1) || (order === 'recent' ? b.p.added - a.p.added : 0)
      || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .map(x => x.p);
}
export const ranked = (places, aspect, kind) => places.map(p => ({ p, v: average(p, aspect, kind) })).filter(x => x.v !== null)
  .sort((a, b) => b.v - a.v || (fold(a.p.name) < fold(b.p.name) ? -1 : 1)).map(x => x.p);

export const hello = (date = new Date()) => {
  const hour = date.getHours();
  return hour >= 5 && hour < 12 ? 'Bom dia' : hour >= 12 && hour < 18 ? 'Boa tarde' : 'Boa noite';
};

/** Only web pages, and "site.com" works as well as "https://site.com". */
export function link(value) {
  const t = text(value).trim();
  if (!t) return null;
  try {
    const url = new URL(t.includes('://') ? t : 'https://' + t);
    return ['http:', 'https:'].includes(url.protocol) && url.hostname.includes('.') ? url.href : null;
  } catch { return null; }
}
/** "1.234,50", "12,5" and "12.50" are all prices. */
export function money(value) {
  let t = String(value).replace(/[^\d.,]/g, '');
  t = t.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t;
  return t && Number.isFinite(Number(t)) ? Number(t) : null;
}
export const typed = v => (v === null ? '' : v.toLocaleString('pt-BR', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }));
export const googleMaps = p => 'https://www.google.com/maps/search/?' +
  new URLSearchParams({ api: 1, query: [p.name, p.address || p.city].filter(Boolean).join(', ') });
export const directions = p => 'https://maps.apple.com/?' + new URLSearchParams({ daddr: `${p.latitude},${p.longitude}` });

/** OpenStreetMap answers in the local language, the list is in Portuguese. */
const INTO = { london: 'Londres', 'greater london': 'Londres', 'new york': 'Nova York', milano: 'Milão', roma: 'Roma', lisbon: 'Lisboa', wien: 'Viena',
  munchen: 'Munique', praha: 'Praga', firenze: 'Florença', venezia: 'Veneza', napoli: 'Nápoles', berlin: 'Berlim', bruxelles: 'Bruxelas',
  amsterdam: 'Amsterdã', torino: 'Turim', geneve: 'Genebra', zurich: 'Zurique', edinburgh: 'Edimburgo', barcelona: 'Barcelona', sevilla: 'Sevilha' };
export function fromMap(feature) {
  const q = feature?.properties ?? {}, [longitude, latitude] = feature?.geometry?.coordinates ?? [];
  const city = text(q.city) || (q.type === 'city' ? text(q.name) : '') || text(q.county);
  const street = [q.street, q.housenumber].filter(Boolean).join(', ');
  return makePlace({ name: text(q.name) || street || '?', city: INTO[fold(city)] ?? city, latitude, longitude,
    address: [street, q.district || q.locality, [city, q.state !== city && q.state].filter(Boolean).join(' - '), q.postcode].filter(Boolean).join(', ') });
}
