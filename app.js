import * as c from './core.js';
import * as store from './store.js';

// ---- Writing pages safely: everything put in a page is escaped, unless it is a page itself
class Page { constructor(s) { this.s = s; } toString() { return this.s; } }
const esc = v => String(v).replace(/[&<>"']/g, x => `&#${x.charCodeAt(0)};`);
const put = v => (v === null || v === undefined || v === false ? '' : Array.isArray(v) ? v.map(put).join('') : v instanceof Page ? v.s : esc(v));
const h = (parts, ...values) => new Page(parts.reduce((all, part, i) => all + put(values[i - 1]) + part));
const $ = (q, from = document) => from.querySelector(q);

const paths = {
  crown: '<path d="M3 8l4.5 4L12 5l4.500 7L21 8l-1.800 10H4.800z"/>', map: '<path d="M9 4L3 6.500v13.500l6-2.500 6 2.500 6-2.500V4l-6 2.500zM9 4v13.500M15 6.500V20" fill="none"/>',
  book: '<path d="M6 3h12a1 1 0 011 1v16a1 1 0 01-1 1H6a2 2 0 01-2-2V5a2 2 0 012-2zM8 3v18"  fill="none"/>', chart: '<path d="M5 20V11M12 20V4M19 20v-6" fill="none" stroke-width="3.500"/>',
  heart: '<path d="M12 20.500C5 15.500 3 12 3 8.700A4.700 4.700 0 0112 6.800a4.700 4.700 0 019 1.900c0 3.300-2 6.800-9 11.800z"/>',
  down: '<path d="M7 14V4H4v10zM7 14l4 7c1.700 0 2.500-1 2.300-2.600L13 15h5.500c1.400 0 2.200-1.200 1.900-2.500l-1.500-7C18.700 4.500 18 4 17 4H7"/>',
  pen: '<path d="M4 20l1-4L16 5l3 3L8 19zM12 20h8" fill="none"/>', fork: '<path d="M7 3v6M4.500 3v4.500a2.500 2.500 0 005 0V3M7 10v11M17 21V3c-2.500 1.500-3.500 4.500-3.500 8.500H17" fill="none"/>',
  bag: '<path d="M5 8h14l1 13H4z"/><path d="M8.500 10V7a3.500 3.500 0 017 0v3" fill="none"/>', plus: '<path d="M12 5v14M5 12h14" fill="none" stroke-width="2.500"/>',
  more: '<circle cx="5" cy="12" r="1.300"/><circle cx="12" cy="12" r="1.300"/><circle cx="19" cy="12" r="1.300"/>', back: '<path d="M15 5l-7 7 7 7" fill="none" stroke-width="2.500"/>',
  next: '<path d="M9 5l7 7-7 7" fill="none"/>', pin: '<path d="M12 21s-7-6.500-7-11.500a7 7 0 0114 0C19 14.500 12 21 12 21z"/><circle cx="12" cy="9.500" r="2" fill="#fff" stroke="none"/>',
  folder: '<path d="M3 6.500A1.500 1.500 0 014.500 5H9l2 2.500h8.500A1.500 1.500 0 0121 9v9.500a1.500 1.500 0 01-1.500 1.500h-15A1.500 1.500 0 013 18.500z"/>',
  camera: '<path d="M4 7h3.500L9 5h6l1.500 2H20a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V8a1 1 0 011-1z"/><circle cx="12" cy="13" r="3.200" fill="#fff"/>',
  go: '<path d="M21 3L3 10.500l7.500 3L13.500 21z"/>', star: '<path d="M12 3l2.700 5.800 6.300.800-4.600 4.300 1.200 6.200L12 17l-5.600 3.100 1.200-6.200L3 9.600l6.300-.800z"/>', check: '<path d="M5 12.500l4.500 4.500L19 7.500" fill="none" stroke-width="2.800"/>',
  find: '<circle cx="10.500" cy="10.500" r="6.500" fill="none" stroke-width="2.200"/><path d="M15.500 15.500L21 21" fill="none" stroke-width="2.200"/>',
  web: '<circle cx="12" cy="12" r="9" fill="none"/><path d="M3 12h18M12 3c5 5.500 5 12.500 0 18M12 3c-5 5.500-5 12.500 0 18" fill="none"/>',
};
const icon = (name, cls = '') => new Page(`<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${paths[name]}</svg>`);
const bow = width => new Page(`<svg class="bow" width="${width}" viewBox="0 0 100 80" aria-hidden="true"><g fill="#f59ac1"><path d="M48 35C44 51 41 67 35 78L28 69 17 72C27 61 38 48 46 32z"/><path d="M52 35C56 51 59 67 65 78L72 69 83 72C73 61 62 48 54 32z"/><path d="M50 30C40 14 20 0 8 4-3 8-3 50 8 54 20 59 40 46 50 30z"/><path d="M50 30C60 14 80 0 92 4 103 8 103 50 92 54 80 59 60 46 50 30z"/></g><rect x="42" y="20" width="16" height="22" rx="7" fill="#c93a7e"/></svg>`);

const RELEASE = '01/01/2027 13:05';

// ---- What is on the screen
const saved = key => { try { return localStorage.getItem(key); } catch { return null; } };
const keep = (key, v) => { try { localStorage.setItem(key, v); } catch { /* only a preference */ } };
const ui = { tab: 'places', open: null, scope: { places: null, map: null, diary: null, compare: null }, show: 'all', query: '', order: saved('order') ?? 'recent', byCity: saved('byCity') !== 'no',
  mapKind: null, diaryKind: null, aspect: 'food', rankKind: null, picked: null, pinning: false };
const scrolls = {};
const TABS = { places: ['Lugares', 'crown'], map: ['Mapa', 'map'], diary: ['Diário', 'book'], compare: ['Comparar', 'chart'] };
const ORDERS = { recent: 'Mais recentes', name: 'Nome', food: 'Melhor comida', service: 'Melhor serviço' };

// ---- Small parts
const tag = kind => h`<span class="tag ${kind}">${icon(c.KINDS[kind].icon)}${c.KINDS[kind].label}</span>`;
const rate = v => h`<span class="rate">${icon('heart', v === null ? 'none' : v >= 4 ? 'top' : v >= 3 ? 'mid' : 'low')}<b>${c.score(v)}</b></span>`;
const bar = (kind, v) => h`<div class="bar" role="img" aria-label="${c.KINDS[kind].label}: ${v === null ? 'sem nota' : c.score(v) + ' de 5'}">${icon(c.KINDS[kind].icon)}<i class="${kind}"><b style="width:${(v ?? 0) * 20}%"></b></i><span>${c.score(v)}</span></div>`;
const segments = (name, value, options) => h`<div class="segments" role="group">${Object.entries(options).map(([k, label]) =>
  h`<button data-do="set" data-key="${name}" data-value="${k}" aria-pressed="${(value ?? '') === k}">${label}</button>`)}</div>`;
const KINDSEG = { '': 'Tudo', visit: 'Presencial', order: 'Delivery' };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const chip = (label, name, value) => h`<button class="chip" data-do="scope" data-scope="${JSON.stringify(value)}" aria-pressed="${same(ui.scope[ui.tab], value)}">${name && icon(name)}${label}</button>`;
function chips(editable) {
  const now = ui.scope[ui.tab], { folders } = store.book;
  return h`<div class="chips">${chip('Todos', null, null)}${(editable || store.book.places.some(p => p.favourite)) && chip('Favoritos', 'heart', { favourite: true })}${folders.map(folder => [chip(folder, 'folder', { folder }),
    editable && now?.folder === folder && h`<button class="chip soft" data-do="folderMenu" aria-label="Opções da pasta">${icon('more')}</button>`])}
    ${editable && h`<button class="chip soft" data-do="newFolder" aria-label="Nova pasta">${icon('folder')}+</button>`}${c.cities(store.book).map(city => chip(city, 'pin', { city }))}</div>`;
}
const photo = (name, big) => h`<button class="thumb ${big && 'big'}" data-do="photo" data-name="${name}" aria-label="Abrir foto"><img data-photo="${name}" alt=""></button>`;
const empty = words => h`<div class="empty">${bow(76)}<p>${words}</p></div>`;
const title = (p, marked = true) => h`<strong>${p.name}${marked && p.favourite && icon('heart', 'fav')}</strong>${(p.address || p.city) && h`<small class="cut">${p.address || p.city}</small>`}`;
const heart = p => h`<button class="love" data-do="favourite" data-id="${p.id}" aria-pressed="${p.favourite}" aria-label="Favorito: ${p.name}">${icon('heart')}</button>`;
function row(p) {
  const tip = p.tips.find(t => t.kind !== 'note'), food = c.average(p, 'food');
  return h`<div class="row" data-do="open" data-id="${p.id}"><button class="grow">${title(p, false)}
    ${tip ? h`<span class="cut tip">${icon(c.TIPS[tip.kind].icon, tip.kind)}${tip.text}</span>` : p.note && h`<span class="two">${p.note}</span>`}
    ${!c.isNew(p) && h`<span class="tags">${food !== null && h`<span class="tag mark">Nota ${c.score(food)}</span>`}${Object.keys(c.KINDS).filter(k => c.done(p, k)).map(tag)}</span>`}</button>${heart(p)}</div>`;
}
const head = (name, left, right) => h`<header><div>${left}</div><h1>${name}</h1><div>${right}</div></header>`;
const round = (act, name, label) => h`<button class="round" data-do="${act}" aria-label="${label}">${icon(name)}</button>`;

// ---- Pages
function rows() {
  const { book } = store, options = { query: ui.query, show: ui.show, order: ui.order }, scope = ui.scope.places;
  let found = c.listed(c.within(book, scope), options);
  // A search that finds nothing in the chosen city looks everywhere.
  if (!found.length && ui.query.trim()) found = c.listed(book.places, { ...options, show: 'all' });
  if (!book.places.length) return h`${empty('Sua lista ainda está vazia.')}<button class="main" data-do="restore">Abrir meu backup</button><button class="main second" data-do="add">Adicionar um restaurante</button>`;
  if (!found.length) return empty(scope?.favourite && !ui.query.trim() && ui.show === 'all' ? 'Toque no coração de um restaurante e ele aparece aqui.' : 'Nada por aqui.');
  if (!ui.byCity || scope || ui.query.trim()) return h`<section class="list">${found.map(row)}</section>`;
  return [...c.cities(book), ''].map(city => [city, found.filter(p => p.city === city)]).filter(([, l]) => l.length)
    .map(([city, l]) => h`<h2>${city || 'Sem cidade'} (${l.length})</h2><section class="list">${l.map(row)}</section>`);
}
const PAGES = {
  places() {
    const { places } = store.book, count = places.reduce((n, p) => n + p.meals.length, 0), last = Number(saved('backup') ?? 0);
    // Only when something changed since the last copy, and at most once a week.
    const days = Math.floor((Date.now() - last) / 864e5), late = places.length > 0 && (!last || (saved('changed') === 'yes' && days >= 7));
    return h`${head('Kitty’s Dinner', '', h`${round('menu', 'more', 'Mais')}${round('add', 'plus', 'Novo restaurante')}`)}
      <input class="search" type="search" id="query" placeholder="Restaurante, prato ou bairro" value="${ui.query}" autocomplete="off" enterkeyhint="search">
      <div class="hello">${bow(60)}<div><b id="hello">${c.hello()}, Kitty!</b><small>${count ? `${count} ${count === 1 ? 'registro' : 'registros'} em ${places.filter(p => p.meals.length).length} de ${places.length} lugares` : 'Onde a princesa vai comer hoje?'}</small></div></div>
      ${late && h`<button class="notice" data-do="backup">${last ? `Tem novidade sem cópia. O último backup foi há ${days} dias.` : 'Você ainda não fez um backup.'} <b>Fazer agora</b></button>`}
      ${chips(true)}${segments('show', ui.show, { all: 'Tudo', visit: 'Presencial', order: 'Delivery', new: 'A marcar' })}<div id="rows">${rows()}</div>`;
  },
  map: () => '',
  diary() {
    const kind = ui.diaryKind || undefined;
    const places = c.within(store.book, ui.scope.diary).filter(p => c.meals(p, kind).length).sort((a, b) => c.lastMeal(b) - c.lastMeal(a));
    return h`${head('Diário')}<button class="main" data-do="record">${icon('plus')}Novo registro</button>${chips()}${segments('diaryKind', ui.diaryKind, KINDSEG)}
      ${!places.length && empty(ui.scope.diary || kind ? 'Nada registrado aqui ainda.' : 'Foi a algum lugar ou pediu em casa? Registre o primeiro aqui em cima.')}
      ${[...c.cities(store.book), ''].map(city => [city, places.filter(p => p.city === city)]).filter(([, l]) => l.length)
        .map(([city, l]) => h`<h2>${city || 'Sem cidade'} (${l.length})</h2>${l.map(p => record(p, kind, true))}`)}`;
  },
  compare() {
    const places = c.within(store.book, ui.scope.compare), kind = ui.rankKind || undefined, best = c.ranked(places, ui.aspect, kind);
    const all = { meals: places.flatMap(p => p.meals) };
    return h`${head('Comparar')}${chips()}${segments('aspect', ui.aspect, c.ASPECTS)}
      <section class="card"><div class="line"><h3>No geral</h3>${bow(34)}</div>${Object.keys(c.KINDS).map(k => bar(k, c.average(all, ui.aspect, k)))}<div class="tags">${Object.keys(c.KINDS).map(tag)}</div></section>
      <h2>Melhores primeiro</h2>${segments('rankKind', ui.rankKind, KINDSEG)}
      ${!best.length && h`<section class="card soft">Dê nota a um presencial ou delivery e o restaurante aparece aqui.</section>`}
      ${best.map((p, i) => h`<button class="card" data-do="open" data-id="${p.id}"><h3><em class="${i === 0 && 'first'}">${i + 1}</em>${p.name}${i === 0 && icon('crown', 'fav')}</h3>${Object.keys(c.KINDS).map(k => bar(k, c.average(p, ui.aspect, k)))}</button>`)}`;
  },
};
function record(p, kind, titled) {
  return h`<section class="card record">${titled && h`<button class="name" data-do="open" data-id="${p.id}">${p.name}</button>`}${c.meals(p, kind).map(m => h`<div class="meal"><button data-do="meal" data-id="${p.id}" data-meal="${m.id}">
    <span class="line">${tag(m.kind)}${icon('next', 'faint')}</span>
    ${m.food === null && m.service === null ? h`<span class="pink">Toque para dar nota</span>` : h`<span class="rates">${m.food !== null && h`<span>Comida ${rate(m.food)}</span>`}${m.service !== null && h`<span>${c.KINDS[m.kind].service} ${rate(m.service)}</span>`}</span>`}
    ${m.price !== null && h`<span>${m.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>`}${m.dishes && h`<span class="pre">${m.dishes}</span>`}${m.note && h`<small class="pre">${m.note}</small>`}</button>
    ${m.photos.length > 0 && h`<div class="photos">${m.photos.map(n => photo(n))}</div>`}</div>`)}</section>`;
}
/** Hearts to tap right here. They belong to the newest presencial and the newest delivery. */
const marks = p => h`<section class="card form marks"><div class="line"><h3>Sua nota</h3>${bow(32)}</div>${Object.entries(c.KINDS).map(([kind, k]) => { const [m] = c.meals(p, kind);
  return h`<div><div class="tags">${tag(kind)}</div>${[['food', 'Comida'], ['service', k.service]].map(([aspect, label]) => h`<div class="hearts" role="group" aria-label="${k.label}, ${label}"><span>${label}</span>${[1, 2, 3, 4, 5].map(n =>
    h`<button data-do="mark" data-kind="${kind}" data-aspect="${aspect}" data-n="${n}" aria-label="${k.label}, ${label}: ${n} de 5" aria-pressed="${m?.[aspect] === n}">${icon('heart', n <= (m?.[aspect] ?? 0) ? 'top' : 'hollow')}</button>`)}</div>`)}</div>`; })}</section>`;
function placePage(p) {
  const site = c.link(p.website);
  return h`${head(p.name, round('back', 'back', 'Voltar'), h`<button class="round love" data-do="favourite" data-id="${p.id}" aria-pressed="${p.favourite}" aria-label="Favorito">${icon('heart')}</button>${round('placeMenu', 'more', 'Mais')}`)}
    <div class="pair">${[['visit', 'Já fui'], ['order', 'Já pedi']].map(([k, label]) => h`<button class="tick" data-do="tick" data-kind="${k}" aria-pressed="${c.done(p, k)}"><i>${icon('check')}</i>${label}</button>`)}</div>${marks(p)}
    <section class="card"><div class="line"><h3>Anotações</h3>${bow(32)}</div>${p.note && h`<p class="pre">${p.note}</p>`}
      ${Object.entries(c.TIPS).map(([k, t]) => { const some = p.tips.filter(x => x.kind === k); return some.length > 0 && h`<h4>${t.label}</h4>${some.map(x => h`<button class="jot" data-do="tip" data-tip="${x.id}">${icon(t.icon, k)}<span class="pre">${x.text}</span></button>`)}`; })}
      <div class="boxes">${Object.entries(c.TIPS).map(([k, t]) => h`<button data-do="tip" data-kind="${k}">${icon(t.icon, k)}<span>${t.label}</span></button>`)}</div></section>
    <section class="card">${p.photos.length > 0 && h`<div class="photos">${p.photos.map(n => photo(n, true))}</div>`}<button class="link" data-do="addPhotos">${icon('camera')}Adicionar fotos</button></section>
    <button class="main" data-do="record" data-id="${p.id}">${icon('plus')}Novo registro</button>${p.meals.length > 0 && record(p)}
    ${Object.keys(c.KINDS).some(k => c.meals(p, k).length > 1) && h`<section class="card"><h2>Média de todos os registros</h2>${Object.entries(c.ASPECTS).map(([a, label]) => h`<h3>${label}</h3>${Object.keys(c.KINDS).map(k => bar(k, c.average(p, a, k)))}`)}</section>`}
    <section class="card">${p.latitude !== null && h`<div id="small" data-do="tab" data-tab="map"></div><button class="link" data-do="tab" data-tab="map">${icon('map')}Ver no mapa</button>`}${p.address ? h`<p class="soft">${p.address}</p>` : h`<button class="link" data-do="editPlace">${icon('pin')}Adicionar endereço</button>`}
      ${p.latitude !== null && h`<a class="link" target="_blank" rel="noopener" href="${c.directions(p)}">${icon('go')}Como chegar</a>`}
      <a class="link" target="_blank" rel="noopener" href="${c.googleMaps(p)}">${icon('star')}Fotos, horários e avaliações no Google</a>${site && h`<a class="link" target="_blank" rel="noopener" href="${site}">${icon('web')}Abrir o site</a>`}</section>`;
}

let small, lastKey;
function render() {
  const key = ui.open ?? ui.tab, view = $('#view'), onMap = ui.tab === 'map' && !ui.open;
  if (ui.open && !store.place(ui.open)) ui.open = null;
  for (const k of Object.keys(ui.scope)) ui.scope[k] = c.still(store.book, ui.scope[k]);
  if (lastKey) scrolls[lastKey] = scrollY;
  const p = ui.open && store.place(ui.open);
  const spot = p && [p.id, p.latitude, p.longitude].join(), kept = small && small.spot === spot ? $('#small') : null;
  if (!kept) { small?.map.remove(); small = null; }
  view.innerHTML = String(p ? placePage(p) : PAGES[ui.tab]());
  if (kept) $('#small').replaceWith(kept);
  view.hidden = onMap;
  $('#mapPage').hidden = !onMap;
  $('#tabs').innerHTML = String(h`${Object.entries(TABS).map(([k, [label, name]]) => h`<button data-do="tab" data-tab="${k}" aria-current="${ui.tab === k ? 'page' : 'false'}">${icon(name)}${label}</button>`)}`);
  if (key !== lastKey) scrollTo(0, p ? 0 : scrolls[key] ?? 0);
  lastKey = key;
  fillPhotos(view);
  document.querySelectorAll('.chips').forEach(showChip);
  if (onMap) drawMap();
  if (p && p.latitude !== null && !kept) mapCode().then(m => { const box = $('#small'); if (box && ui.open === p.id && !box.firstChild) small = { spot, map: m.small(box, p) }; }).catch(() => $('#small')?.remove());
}
function showChip(box) { const on = $('[aria-pressed=true]', box); if (on) box.scrollLeft = on.offsetLeft - (box.clientWidth - on.clientWidth) / 2; }
function fillPhotos(from) {
  for (const img of from.querySelectorAll('img[data-photo]:not([src])')) store.photoURL(img.dataset.photo).then(u => { img.src = u; }, () => { img.alt = 'Foto não encontrada'; });
}

// ---- Map
let mapCodeLoad;
const mapCode = () => (mapCodeLoad ??= import('./map.js').catch(e => { mapCodeLoad = undefined; throw e; }));
const mapPlaces = () => c.within(store.book, ui.scope.map).filter(p => p.latitude !== null && (!ui.mapKind || c.done(p, ui.mapKind)));
let fitted;
async function drawMap() {
  $('#mapTop').innerHTML = String(h`${head('Mapa', round('findOnMap', 'find', 'Achar um restaurante no mapa'), h`${round('pin', 'pin', 'Colocar um pino')}${round('add', 'plus', 'Novo restaurante')}`)}${chips()}${segments('mapKind', ui.mapKind, KINDSEG)}`);
  showChip($('#mapTop .chips'));
  const p = ui.picked && store.place(ui.picked);
  $('#mapPage').classList.toggle('pinning', ui.pinning);
  $('#mapBottom').innerHTML = String(ui.pinning ? h`<section class="card"><p>Mova o mapa até o pino ficar no lugar certo.</p><div class="pair"><button class="main second" data-do="pinCancel">Cancelar</button><button class="main" data-do="pinHere">Colocar aqui</button></div></section>` : p ? h`<section class="list">${row(p)}</section>` : '');
  try {
    const m = await mapCode();
    const places = mapPlaces(), main = c.cities(store.book)[0];
    m.show(places, p || null);
    await m.open($('#map'), id => { if (ui.pinning) return; ui.picked = id; if (ui.tab === 'map' && !ui.open) drawMap(); });
    m.show(places, p || null);
    const key = JSON.stringify(ui.scope.map) + (store.book.places.length > 0);
    if (ui.going) { ui.going = false; fitted = key; if (p) m.go(p); } else if (fitted !== key) { fitted = key; m.fit(ui.scope.map ? places : places.filter(p => p.city === main)); }
  } catch { say('O mapa precisa de internet na primeira vez.'); }
}

/** The map opens at the restaurant she has just been looking at, wherever it is. */
function aim() {
  const p = ui.focus && store.place(ui.focus);
  ui.focus = null;
  if (!p) return;
  if (p.latitude === null) return say('Este restaurante ainda não tem lugar no mapa. Coloque o endereço em Editar.');
  if (!c.within(store.book, ui.scope.map).includes(p)) ui.scope.map = null;
  if (ui.mapKind && !c.done(p, ui.mapKind)) ui.mapKind = null;
  Object.assign(ui, { picked: p.id, going: true, pinning: false });
}

// ---- Messages, questions and sheets
let hush;
function say(words) { const t = $('#toast'); t.textContent = words; t.classList.add('on'); if (t.showPopover) { t.popover = 'manual'; t.hidePopover(); t.showPopover(); } clearTimeout(hush); hush = setTimeout(() => { t.classList.remove('on'); t.hidePopover?.(); }, 4000); }
const failed = error => { console.error(error); say('Não foi salvo. Veja se o iPhone tem espaço livre e tente de novo.'); return false; };
/** Runs a change, shows it, and tells whether it was saved. */
const change = job => job.then(() => { keep('changed', 'yes'); render(); return true; }, failed);

function dialog(cls, page) {
  const d = document.createElement('dialog');
  d.className = cls;
  d.innerHTML = String(page);
  document.body.append(d);
  d.addEventListener('close', () => { d.remove(); setTimeout(renew, 500); });
  d.showModal();
  return d;
}
/** Resolves to the chosen button's value, or null. */
const choose = (words, detail, buttons, field) => new Promise(answer => {
  const d = dialog('ask', h`<h3 tabindex="-1" autofocus>${words}</h3>${detail && h`<p>${detail}</p>`}${field !== undefined && h`<input id="field" value="${field}" maxlength="60" autocomplete="off">`}
    ${Object.entries(buttons).map(([k, label]) => h`<button value="${k}" class="${k.startsWith('bad') ? 'bad' : ''}">${label}</button>`)}<button value="" class="plain">Cancelar</button>`);
  const end = v => { answer(v && field !== undefined ? $('#field', d).value.trim() || null : v || null); d.close(); };
  d.addEventListener('click', e => { const b = e.target.closest('button'); if (b) end(b.value); else if (e.target === d) end(''); });
  d.addEventListener('cancel', e => { e.preventDefault(); end(''); });
  $('#field', d)?.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); end(Object.keys(buttons)[0]); } });
});
/**
 * A page that slides over the others. `data` holds what she is typing:
 * every input with data-bind writes straight into it, so drawing again loses nothing.
 */
function sheet({ name, data = {}, draw, save, ready = () => true, done = 'Salvar', acts = {}, shown }) {
  const d = dialog('sheet', h`<header><div><button class="pill" data-sheet="close">${save ? 'Cancelar' : 'Fechar'}</button></div><h1>${name}</h1><div>${save && h`<button class="pill strong" data-sheet="save">${done}</button>`}</div></header><div class="body"></div>`);
  const start = JSON.stringify(data), body = $('.body', d);
  let busy = false;
  const check = () => { const b = $('[data-sheet=save]', d); if (b) b.disabled = busy || !ready(data); };
  const redraw = () => { const top = body.scrollTop; body.innerHTML = String(draw(data)); body.scrollTop = top; fillPhotos(body); check(); };
  const close = async asked => {
    if (busy) return say('Só um instante…');
    if (!asked && save && JSON.stringify(data) !== start && !(await choose('Sair sem salvar?', null, { bad: 'Sair' }))) return;
    d.close();
  };
  const at = (path, value) => { const keys = path.split('.'), last = keys.pop(), o = keys.reduce((x, k) => x[k], data); if (value !== undefined) o[last] = value; return o[last]; };
  d.addEventListener('cancel', e => { e.preventDefault(); close(); });
  d.addEventListener('input', e => {
    const { bind, type } = e.target.dataset;
    if (!bind) return;
    if (type === 'price') { at(bind, c.money(e.target.value)); } else at(bind, e.target.value);
    acts.input?.(data, e.target); check();
  });
  d.addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.sheet === 'close') return close();
    if (b.dataset.sheet === 'save') {
      busy = true; check();
      const ok = await save(data);
      busy = false; check();
      if (ok) close(true);
    } else if (b.dataset.heart) { const [path, n] = b.dataset.heart.split(':'); at(path, at(path) === Number(n) ? null : Number(n)); redraw(); }
    else if (b.dataset.act) { await acts[b.dataset.act](data, b); if (d.open) redraw(); }
  });
  redraw();
  shown?.(d, data);
  /** While photos are being prepared she can neither save without them nor leave by accident. */
  const working = on => { busy = on; check(); $('h1', d).textContent = on ? 'Preparando fotos…' : name; };
  return { close: () => close(true), redraw, working, el: d };
}
const field = (bind, label, value, more = '') => h`<label class="field"><span>${label}</span>${new Page(`<textarea rows="1" data-bind="${bind}" ${more}>`)}${value}</textarea></label>`;
const hearts = (path, label, value) => h`<div class="hearts" role="group" aria-label="${label}"><span>${label}</span>${[1, 2, 3, 4, 5].map(n => h`<button data-heart="${path}:${n}" aria-label="${label}: ${n} de 5" aria-pressed="${value === n}">${icon('heart', n <= (value ?? 0) ? 'top' : 'hollow')}</button>`)}</div>`;

/** Lets her choose photos, already made smaller. */
function takePhotos(working = () => {}) {
  return new Promise(answer => {
    const input = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', multiple: true, hidden: true });
    document.body.append(input);
    const end = v => { input.remove(); answer(v); };
    input.addEventListener('cancel', () => end([]));
    input.addEventListener('change', async () => {
      const all = [], files = [...input.files];
      working(true);
      for (const file of files) try { all.push(await store.shrink(file)); } catch { /* counted below */ }
      working(false);
      if (all.length < files.length) say('Uma foto não pôde ser adicionada.');
      end(all);
    });
    input.click();
  });
}

// ---- The pages where she writes
function recordSheet(p, meal) {
  const drafts = Object.keys(c.KINDS).map(kind => {
    const known = meal && (meal.kind === kind ? meal : c.meals(p, kind)[0]);
    return { meal: known ? structuredClone(known) : c.makeMeal({ kind }), on: Boolean(known), saved: Boolean(known) };
  });
  const photos = new Map();
  const page = sheet({
    name: p.name, data: drafts, ready: d => d.some(x => x.on),
    draw: d => h`<div class="pair">${d.map((x, i) => h`<button class="tick" data-act="${x.saved ? 'none' : 'toggle'}" data-i="${i}" aria-pressed="${x.on}"><i>${icon('check')}</i>${c.KINDS[x.meal.kind].label}</button>`)}</div>
      ${!d.some(x => x.on) && h`<p class="soft">Escolha um ou os dois.</p>`}
      ${d.map((x, i) => x.on && h`<div class="tags">${tag(x.meal.kind)}</div><section class="card form">${hearts(`${i}.meal.food`, 'Comida', x.meal.food)}${hearts(`${i}.meal.service`, c.KINDS[x.meal.kind].service, x.meal.service)}
        ${field(`${i}.meal.dishes`, 'O que você comeu', x.meal.dishes)}<label class="field"><span>Preço</span><input data-bind="${i}.meal.price" data-type="price" inputmode="decimal" value="${c.typed(x.meal.price)}"></label>${field(`${i}.meal.note`, 'Observações', x.meal.note)}
        ${x.meal.photos.length > 0 && h`<div class="photos">${x.meal.photos.map(n => h`<span class="thumb"><img ${new Page(photos.has(n) ? `src="${photos.get(n).url}"` : `data-photo="${n}"`)} alt=""><button data-act="drop" data-i="${i}" data-name="${n}" aria-label="Remover foto">×</button></span>`)}</div>`}
        <button class="link" data-act="photos" data-i="${i}">${icon('camera')}Adicionar fotos</button>${x.saved && h`<button class="link bad" data-act="remove" data-i="${i}">Apagar ${c.KINDS[x.meal.kind].this}</button>`}</section><small class="hint">${c.KINDS[x.meal.kind].hint}</small>`)}`,
    acts: {
      none() {}, toggle(d, b) { d[b.dataset.i].on = !d[b.dataset.i].on; },
      async photos(d, b) { for (const { name, data } of await takePhotos(page.working)) { photos.set(name, { data, url: URL.createObjectURL(new Blob([data], { type: 'image/jpeg' })) }); d[b.dataset.i].meal.photos.push(name); } },
      drop(d, b) { const m = d[b.dataset.i].meal; m.photos = m.photos.filter(n => n !== b.dataset.name); },
      async remove(d, b) {
        const x = d[b.dataset.i];
        if (!(await choose(`Apagar ${c.KINDS[x.meal.kind].this}?`, null, { bad: 'Apagar' }))) return;
        if (!(await change(store.edit(p.id, q => { q.meals = q.meals.filter(m => m.id !== x.meal.id); })))) return;
        d[b.dataset.i] = { meal: c.makeMeal({ kind: x.meal.kind }), on: false, saved: false };
        if (!d.some(y => y.on)) page.close();
      },
    },
    save: d => change(store.edit(p.id, q => {
      for (const { meal: m } of d.filter(x => x.on)) {
        for (const key of ['dishes', 'note']) m[key] = m[key].trim();
        const i = q.meals.findIndex(y => y.id === m.id);
        if (i < 0) q.meals.push(m); else q.meals[i] = m;
      }
    }, new Map([...photos].map(([n, x]) => [n, x.data])))),
  });
  page.el.addEventListener('close', () => photos.forEach(x => URL.revokeObjectURL(x.url)));
}
function tipSheet(p, tip) {
  const exists = p.tips.some(t => t.id === tip.id);
  const page = sheet({
    name: 'Anotação', data: { ...tip }, ready: d => d.text.trim(),
    draw: d => h`<div class="segments">${Object.entries(c.TIPS).map(([k, t]) => h`<button data-act="kind" data-kind="${k}" aria-pressed="${d.kind === k}">${t.label}</button>`)}</div>
      <section class="card form">${field('text', c.TIPS[d.kind].label, d.text, `placeholder="${c.TIPS[d.kind].example}" autofocus`)}${exists && h`<button class="link bad" data-act="remove">Apagar anotação</button>`}</section>`,
    acts: { kind(d, b) { d.kind = b.dataset.kind; }, async remove() { if (await change(store.edit(p.id, q => { q.tips = q.tips.filter(t => t.id !== tip.id); }))) page.close(); } },
    save: d => change(store.edit(p.id, q => { const t = { id: d.id, kind: d.kind, text: d.text.trim() }, i = q.tips.findIndex(x => x.id === t.id); if (i < 0) q.tips.push(t); else q.tips[i] = t; })),
    shown: d => { if (!exists) $('textarea', d)?.focus(); },
  });
}
const MISSED = 'Não achei esse endereço no mapa. Salve de novo para guardar sem o pino.';
function placeSheet(p, fresh) {
  let missed = false;
  sheet({
    name: fresh ? 'Novo restaurante' : 'Editar', data: { name: p.name, address: p.address, city: p.city, note: p.note, website: p.website }, ready: d => d.name.trim(),
    draw: d => h`<section class="card form">${field('name', 'Nome do restaurante', d.name)}${field('address', 'Endereço', d.address)}${field('city', 'Cidade', d.city)}${field('note', 'Nota', d.note)}${field('website', 'Site ou Instagram', d.website, 'inputmode="url" autocapitalize="off" autocorrect="off"')}</section>
      <small class="hint">${missed ? MISSED : fresh ? 'O pino fica onde você colocou.' : 'O pino vai para o endereço quando você muda o texto.'}</small>`,
    async save(d) {
      const next = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.trim()])), spot = {};
      const moved = next.address !== p.address;
      // A pin she has just placed by hand stays where she put it.
      if (!fresh && next.address && (moved || p.latitude === null)) {
        const found = await locate(next.city && !c.fold(next.address).includes(c.fold(next.city)) ? `${next.address}, ${next.city}` : next.address);
        if (found) { Object.assign(spot, { latitude: found.latitude, longitude: found.longitude }); next.city ||= found.city; }
        else if (moved && p.latitude !== null) {
          if (!missed) { missed = true; $('dialog.sheet:last-of-type .hint').textContent = MISSED; return false; }
          Object.assign(spot, { latitude: null, longitude: null });
        }
      }
      if (!fresh) return change(store.edit(p.id, q => Object.assign(q, next, spot)));
      return addPlace({ ...p, ...next, ...spot });
    },
  });
}
async function addPlace(p) {
  let id;
  const ok = await change(store.commit(b => { c.merge(b, { places: [p], folders: [] }); id = b.places.find(x => c.isSame(x, p)).id; }));
  if (ok) openPlace(id);
  return ok;
}
function addSheet() {
  let wait, turn = 0;
  const page = sheet({
    name: 'Novo restaurante', data: { query: '', found: [], note: '' },
    draw: d => h`<input class="search" type="search" data-bind="query" placeholder="Nome e cidade" value="${d.query}" autocomplete="off"><div id="found">${foundList(d)}</div>`,
    acts: {
      input(d) {
        clearTimeout(wait);
        const mine = ++turn, q = d.query.trim();
        d.note = q.length > 2 ? 'Procurando…' : ''; if (q.length < 3) d.found = [];
        $('#found', page.el).innerHTML = String(foundList(d));
        if (q.length > 2) wait = setTimeout(async () => {
          let found = [], note = '';
          try { found = await searchMap(q); if (!found.length) note = 'Não achei no mapa. Você pode adicionar só pelo nome.'; } catch { note = 'A busca precisa de internet. Você pode adicionar só pelo nome.'; }
          if (mine !== turn || !page.el.open) return;
          Object.assign(d, { found, note });
          $('#found', page.el).innerHTML = String(foundList(d));
        }, 450);
      },
      async pick(d, b) { if (await addPlace(d.found[b.dataset.i])) page.close(); },
      async plain(d) { if (await addPlace(c.makePlace({ name: d.query }))) page.close(); },
    },
    shown: d => $('input', d).focus(),
  });
}
const foundList = d => h`${d.note && h`<p class="soft">${d.note}</p>`}${d.found.length > 0 && h`<section class="list">${d.found.map((p, i) => h`<button class="row" data-act="pick" data-i="${i}"><span class="grow">${title(p)}</span></button>`)}</section>`}
  ${d.query.trim() && h`<button class="link card" data-act="plain">${icon('plus')}Adicionar “${d.query.trim()}” sem lugar no mapa</button>`}`;
/** One of her restaurants, or many of them for a folder. */
function pickSheet(name, { many, pick }) {
  const draw = d => h`<section class="list">${c.listed(store.book.places, { query: d.query, order: many ? 'name' : 'recent' }).map(p => h`<button class="row" data-act="pick" data-id="${p.id}" ${new Page(many ? `aria-pressed="${p.folders.includes(many)}"` : '')}><span class="grow">${title(p)}</span>${many && h`<i class="box">${icon('check')}</i>`}</button>`)}</section>`;
  const page = sheet({ name, data: { query: '' }, draw: d => h`<input class="search" type="search" data-bind="query" placeholder="Restaurante, cidade ou bairro" value="${d.query}" autocomplete="off"><div id="found">${draw(d)}</div>`,
    acts: { input(d) { $('#found', page.el).innerHTML = String(draw(d)); }, async pick(d, b) { await pick(b.dataset.id); if (!many) page.close(); } } });
}

// ---- OpenStreetMap's free search
async function photon(path, more) {
  const answer = await fetch(`https://photon.komoot.io/${path}?${new URLSearchParams(more)}`, { signal: AbortSignal.timeout(9000) });
  if (!answer.ok) throw new Error(`search ${answer.status}`);
  return (await answer.json()).features.map(c.fromMap);
}
function searchMap(q) {
  const city = ui.scope.places?.city ?? ui.scope.map?.city ?? c.cities(store.book)[0];
  const near = store.book.places.find(p => p.latitude !== null && p.city === city), more = new URLSearchParams({ q, limit: 12 });
  if (near) { more.set('lat', near.latitude.toFixed(1)); more.set('lon', near.longitude.toFixed(1)); }
  for (const kind of ['restaurant', 'cafe', 'bar', 'pub', 'fast_food', 'ice_cream', 'food_court']) more.append('osm_tag', `amenity:${kind}`);
  more.append('osm_tag', 'shop:bakery'); more.append('osm_tag', 'shop:pastry');
  return photon('api', more);
}
const locate = q => photon('api', { q, limit: 1 }).then(l => l[0] ?? null, () => null);

// ---- Help
const help = () => sheet({ name: 'Como funciona', draw: () => h`
  <section class="card"><h3>Anotar</h3><p>Abra um restaurante e toque nos corações em <b>Sua nota</b>. Ela fica guardada na hora.</p><p>Para contar o que comeu, o preço e pôr fotos, toque em <b>Novo registro</b>.</p><p>Em <b>Anotações</b>, guarde o que pedir e o que não pedir.</p></section>
  <section class="card"><h3>Encontrar</h3><p>Toque no <b>coração</b> de um restaurante para guardar nos <b>Favoritos</b>.</p><p>Em <b>Lugares</b>, filtre por cidade, pasta ou tipo. O <b>Mapa</b> abre no último restaurante que você olhou, e <b>Comparar</b> mostra os melhores.</p><p>Para um lugar novo, toque em <b>+</b>. Se a busca não achar, adicione só pelo nome.</p></section>
  <section class="card"><h3>Sem internet</h3><p>A lista, as notas e as fotos abrem sempre. Só a busca e as partes novas do mapa precisam de internet.</p></section>
  <section class="card"><div class="line"><h3>Backup</h3>${bow(32)}</div><p>Sua lista fica só neste celular. <b>Se você apagar o ícone, ela some.</b></p><p>Quando aparecer o aviso amarelo, toque em <b>Fazer agora</b>, <b>Guardar</b>, <b>Salvar em Arquivos</b> e <b>iCloud Drive</b>.</p></section>
  <section class="card"><h3>Celular novo</h3><p>Abra este endereço no Safari e siga os passos da página. Depois toque em <b>Abrir meu backup</b>.</p><p class="pre pink">${location.origin + location.pathname}</p></section>
  <small class="hint">Versão ${RELEASE}. O app se atualiza sozinho.</small>` });

// ---- Backup
async function backup() {
  const file = await store.backup().catch(() => null);
  if (!file) return say('Não consegui fazer o backup.');
  // Sharing has to start from a tap, and making a big file can take longer than that allows.
  const go = async () => {
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
      else { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
      keep('backup', Date.now()); keep('changed', 'no'); render(); say('Backup guardado!');
    } catch (e) { if (e.name !== 'AbortError') say('Não consegui guardar o arquivo.'); }
  };
  const d = dialog('ask', h`<h3>Backup pronto</h3><p>Toque em <b>Guardar</b>, depois em <b>Salvar em Arquivos</b>, e escolha <b>iCloud Drive</b>. Vai tudo junto: lista, notas e fotos.</p><button value="go">Guardar</button><button value="" class="plain">Agora não</button>`);
  d.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.value) go(); d.close(); });
}
function restore() {
  const input = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json', hidden: true });
  document.body.append(input);
  input.addEventListener('cancel', () => input.remove());
  input.addEventListener('change', async () => {
    const [file] = input.files;
    input.remove();
    let found;
    try { found = await store.read(file); } catch { return say('Não deu para abrir esse arquivo.'); }
    const how = !store.book.places.length ? 'all' : await choose('Abrir o backup?', `Ele tem ${found.book.places.length} lugares.`, { join: 'Juntar com a lista de agora', bad: 'Substituir tudo' });
    if (how && await change(store.restore(found, how !== 'join'))) say(`Pronto! ${store.book.places.length} lugares na lista.`);
  });
  input.click();
}

// ---- Moving around
function openPlace(id) {
  if (ui.open !== id) history.pushState({ open: id }, '');
  ui.open = ui.focus = id; render();
}
addEventListener('popstate', e => {
  // Going back while a page to write in is open closes that page, asking first when something was typed.
  const top = [...document.querySelectorAll('dialog[open]')].at(-1);
  if (top) { history.pushState({ open: ui.open }, ''); return top.dispatchEvent(new Event('cancel', { cancelable: true })); }
  ui.open = e.state?.open ?? null; render();
});

const acts = {
  tab(b) { if (ui.open) { ui.open = null; history.replaceState(null, ''); } else if (ui.tab === b.dataset.tab) return scrollTo({ top: 0, behavior: 'smooth' }); ui.tab = b.dataset.tab; ui.pinning = false; if (ui.tab === 'map') aim(); render(); },
  findOnMap() { pickSheet('Qual restaurante?', { pick: async id => { ui.focus = id; aim(); drawMap(); } }); },
  set(b) { ui[b.dataset.key] = b.dataset.value; if (b.dataset.key === 'mapKind') ui.picked = null; render(); },
  scope(b) { ui.scope[ui.tab] = JSON.parse(b.dataset.scope); ui.picked = null; render(); },
  open(b) { openPlace(b.dataset.id); }, back() { history.back(); }, add: addSheet, backup, restore,
  async menu() {
    const a = await choose('Mais', null, { help: 'Como funciona', backup: 'Fazer backup', restore: 'Abrir um backup', order: `Ordenar: ${ORDERS[ui.order]}`, city: ui.byCity ? 'Não separar por cidade' : 'Separar por cidade' });
    if (a === 'help') help();
    if (a === 'backup') backup();
    if (a === 'restore') restore();
    if (a === 'city') { ui.byCity = !ui.byCity; keep('byCity', ui.byCity ? 'yes' : 'no'); render(); }
    if (a === 'order') { const o = await choose('Ordenar por', null, ORDERS); if (o) { ui.order = o; keep('order', o); render(); } }
  },
  async newFolder() {
    const name = await choose('Nova pasta', null, { ok: 'Criar' }, '');
    if (!name) return;
    if (!store.book.folders.includes(name) && !(await change(store.commit(b => { b.folders.push(name); })))) return;
    ui.scope.places = { folder: name }; render(); fill(name);
  },
  async folderMenu() {
    const { folder } = ui.scope.places, a = await choose(folder, null, { fill: 'Escolher restaurantes', name: 'Renomear', bad: 'Apagar pasta' });
    if (a === 'fill') fill(folder);
    if (a === 'name') {
      const name = await choose('Renomear pasta', null, { ok: 'Salvar' }, folder);
      if (!name || name === folder) return;
      if (store.book.folders.includes(name)) return say('Já existe uma pasta com esse nome.');
      if (await change(store.commit(b => { b.folders = b.folders.map(f => (f === folder ? name : f)); b.places.forEach(p => { p.folders = p.folders.map(f => (f === folder ? name : f)); }); }))) { clearScope(folder, { folder: name }); render(); }
    }
    if (a === 'bad' && await choose(`Apagar a pasta “${folder}”?`, 'Os restaurantes continuam na lista.', { bad: 'Apagar pasta' })
      && await change(store.commit(b => { b.folders = b.folders.filter(f => f !== folder); b.places.forEach(p => { p.folders = p.folders.filter(f => f !== folder); }); }))) { clearScope(folder, null); render(); }
  },
  record(b) {
    if (b.dataset.id) return recordSheet(store.place(b.dataset.id));
    if (!store.book.places.length) return addSheet();
    pickSheet('Qual restaurante?', { pick: async id => { setTimeout(() => recordSheet(store.place(id))); } });
  },
  meal(b) { const p = store.place(b.dataset.id); recordSheet(p, p.meals.find(m => m.id === b.dataset.meal)); },
  mark(b) {
    const { kind, aspect } = b.dataset, n = Number(b.dataset.n);
    change(store.edit(ui.open, p => {
      let [m] = c.meals(p, kind);
      if (!m) p.meals.push(m = c.makeMeal({ kind }));
      m[aspect] = m[aspect] === n ? null : n;
      // A mark given by mistake and taken back leaves nothing behind.
      if (c.isBlank(m)) p.meals = p.meals.filter(x => x !== m);
    }));
  },
  async favourite(b) {
    const { id } = b.dataset;
    if (!(await store.edit(id, p => { p.favourite = !p.favourite; }).then(() => true, failed))) return;
    keep('changed', 'yes');
    if (ui.scope[ui.tab]?.favourite && !ui.open) return render();
    // Only the heart changes, so the list stays exactly where it is.
    b.setAttribute('aria-pressed', store.place(id).favourite);
    if (ui.tab === 'places' && !ui.open && !$('.chips [data-scope*=favourite]')) render();
  },
  tick(b) {
    const { kind } = b.dataset;
    if (c.has(store.place(ui.open), kind)) return say(`Já tem um registro de ${c.KINDS[kind].label.toLowerCase()} aqui.`);
    change(store.edit(ui.open, p => { const key = kind === 'visit' ? 'went' : 'ordered'; p[key] = !p[key]; }));
  },
  tip(b) { const p = store.place(ui.open); tipSheet(p, p.tips.find(t => t.id === b.dataset.tip) ?? { id: c.newId(), kind: b.dataset.kind, text: '' }); },
  editPlace() { placeSheet(store.place(ui.open)); },
  async placeMenu() {
    const p = store.place(ui.open), { folders } = store.book;
    const a = await choose(p.name, null, { edit: 'Editar', ...(folders.length && { folders: 'Pastas' }), bad: 'Apagar restaurante' });
    if (a === 'edit') placeSheet(p);
    if (a === 'folders') sheet({ name: 'Pastas', draw: () => h`<section class="list">${folders.map((f, i) => h`<button class="row" data-act="flip" data-i="${i}" aria-pressed="${store.place(p.id).folders.includes(f)}"><span class="grow"><strong>${f}</strong></span><i class="box">${icon('check')}</i></button>`)}</section>`, acts: { flip: (d, b) => flip(p.id, folders[b.dataset.i]) } });
    if (a === 'bad' && await choose(`Apagar ${p.name}?`, 'Os registros, as anotações e as fotos também somem. Não dá para desfazer.', { bad: 'Apagar' })
      && await change(store.commit(b => { b.places = b.places.filter(x => x.id !== p.id); }))) history.back();
  },
  async addPhotos() {
    const id = ui.open, all = await takePhotos(on => on && say('Preparando fotos…'));
    if (all.length) change(store.edit(id, p => { p.photos.push(...all.map(x => x.name)); }, new Map(all.map(x => [x.name, x.data]))));
  },
  photo(b) {
    const { name } = b.dataset, id = ui.open, own = id && store.place(id).photos.includes(name);
    const page = sheet({ name: 'Foto', draw: () => h`<img class="full" data-photo="${name}" alt="">${own && h`<button class="link bad" data-act="remove">Apagar foto</button>`}`,
      acts: { async remove() { if (await choose('Apagar esta foto?', null, { bad: 'Apagar' }) && await change(store.edit(id, p => { p.photos = p.photos.filter(n => n !== name); }))) page.close(); } } });
  },
  pin() { ui.pinning = true; ui.picked = null; drawMap(); }, pinCancel() { ui.pinning = false; drawMap(); },
  async pinHere(b) {
    b.disabled = true;
    const { lat, lng } = (await mapCode()).centre();
    const found = await photon('reverse', { lat, lon: lng }).then(l => l[0], () => null);
    if (!ui.pinning) return;
    ui.pinning = false; drawMap();
    placeSheet(c.makePlace({ address: found?.address, city: found?.city, latitude: lat, longitude: lng }), true);
  },
};
function clearScope(folder, to) { for (const k of Object.keys(ui.scope)) if (ui.scope[k]?.folder === folder) ui.scope[k] = to; }
const flip = (id, folder) => change(store.edit(id, p => { p.folders = p.folders.includes(folder) ? p.folders.filter(f => f !== folder) : [...p.folders, folder]; }));
const fill = folder => pickSheet(folder, { many: folder, pick: id => flip(id, folder) });

document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b && !e.target.closest('dialog')) acts[b.dataset.do]?.(b); });
document.addEventListener('input', e => { if (e.target.id === 'query') { ui.query = e.target.value; $('#rows').innerHTML = String(rows()); } });
// The search key puts the keyboard away.
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.type === 'search') e.target.blur(); });
// ---- New versions
// The phone keeps the app asleep for days, so waiting for it to be closed would take forever.
// A new version comes in by itself when nothing is being written, and opens at the same place.
let worker, renewing = false;
async function renew() {
  if (!worker?.waiting || renewing || document.hidden || ui.pinning || document.querySelector('dialog') || document.activeElement?.matches('input, textarea')) return;
  renewing = true;
  await store.settled();
  sessionStorage.setItem('was', JSON.stringify({ tab: ui.tab, open: ui.open, y: scrollY }));
  worker.waiting?.postMessage('go');
}
async function look() { try { await worker?.update(); } catch { /* no internet */ } renew(); }
navigator.serviceWorker?.addEventListener('controllerchange', () => { if (renewing) location.reload(); });
navigator.serviceWorker?.register('sw.js', { updateViaCache: 'none' }).then(found => {
  worker = found;
  worker.addEventListener('updatefound', () => { const fresh = worker.installing; fresh?.addEventListener('statechange', () => { if (fresh.state === 'installed') renew(); }); });
  renew();
}).catch(console.error);

const greet = () => { const el = $('#hello'); if (el) el.textContent = `${c.hello()}, Kitty!`; };
setInterval(() => { greet(); renew(); }, 20000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { greet(); look(); } });

// ---- Start
// In Safari the phone erases what is not used for a week. On the Home Screen it stays, so she only writes there.
const phone = /iPhone|iPad|iPod/.test(navigator.userAgent), installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
history.replaceState(null, '');
if (phone && !installed && !location.search.includes('aqui')) {
  $('#tabs').hidden = true;
  $('#view').innerHTML = String(h`<div class="install"><img src="icons/192.png" alt="" width="112" height="112"><h1>Kitty’s Dinner</h1><p>Coloque o app na sua tela de início:</p>
    <ol><li>Toque em <b>Compartilhar</b> (o quadrado com a seta). Se não aparecer, toque antes nos <b>três pontinhos</b>.</li><li>Escolha <b>Adicionar à Tela de Início</b>. Se não aparecer, toque em <b>Ver Mais</b>.</li><li>Deixe <b>Abrir como App da Web</b> ligado e toque em <b>Adicionar</b>.</li><li>Abra pelo ícone novo.</li></ol>${bow(90)}</div>`);
} else store.open().then(() => {
  let was = null;
  try { was = JSON.parse(sessionStorage.getItem('was')); sessionStorage.removeItem('was'); } catch { /* a fresh start */ }
  if (!was) return render();
  ui.tab = was.tab;
  if (was.open && store.place(was.open)) { ui.open = was.open; history.pushState({ open: was.open }, ''); }
  render(); scrollTo(0, was.y); say('App atualizado!');
}).catch(error => {
  console.error(error);
  $('#view').innerHTML = String(h`<div class="install">${bow(90)}<h1>Não consegui abrir a lista</h1><p>Feche o app e abra de novo. Nada foi apagado.</p></div>`);
});
