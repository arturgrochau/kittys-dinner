import { allPhotos, isPhoto, makeBook, merge, newId } from './core.js';

// Everything lives on the phone: the list in one record, each photo in its own.
let db;
const ask = request => new Promise((done, fail) => { request.onsuccess = () => done(request.result); request.onerror = () => fail(request.error); });

function opened() {
  return db ??= new Promise((done, fail) => {
    const request = indexedDB.open('kitty', 1);
    request.onupgradeneeded = () => { request.result.createObjectStore('book'); request.result.createObjectStore('photos'); };
    request.onsuccess = () => {
      // The phone may close it in the background. The next use opens it again.
      request.result.onclose = request.result.onversionchange = () => { request.result.close(); db = undefined; };
      done(request.result);
    };
    request.onerror = () => { db = undefined; fail(request.error); };
  });
}
/** The phone may drop the connection while the app rests. Then it is opened again and the work repeated once. */
async function again(work) {
  try { return await work(); } catch (error) {
    if (!['InvalidStateError', 'UnknownError', 'AbortError'].includes(error?.name)) throw error;
    db = undefined;
    return work();
  }
}
const reading = (store, work) => again(async () => ask(work((await opened()).transaction(store).objectStore(store))));
/** Writes the list and its photos together: all of it or none. */
const writing = (book, put = new Map(), drop = []) => again(async () => {
  const t = (await opened()).transaction(['book', 'photos'], 'readwrite');
  t.objectStore('book').put(book, 'book');
  for (const [name, data] of put) t.objectStore('photos').put(data, name);
  for (const name of drop) t.objectStore('photos').delete(name);
  return new Promise((done, fail) => { t.oncomplete = done; t.onerror = t.onabort = () => fail(t.error ?? new DOMException('stopped', 'AbortError')); });
});

export let book = makeBook();
let queue = Promise.resolve();

export async function open() {
  book = makeBook(await reading('book', s => s.get('book')));
  navigator.storage?.persist?.().catch(() => {});
}

/** One change at a time. When writing fails nothing changes, here or on the screen. */
export function commit(change, photos = new Map()) {
  const job = queue.then(async () => {
    const next = structuredClone(book), before = new Set(book.places.flatMap(allPhotos));
    const result = change(next);
    const after = new Set(next.places.flatMap(allPhotos));
    const drop = [...before].filter(name => !after.has(name));
    await writing(next, new Map([...photos].filter(([name]) => after.has(name))), drop);
    drop.forEach(forget);
    book = next;
    return result;
  });
  queue = job.catch(() => {});
  return job;
}
/** Resolves when everything asked so far has been written. */
export const settled = () => queue;
export const place = id => book.places.find(p => p.id === id);
export const edit = (id, change, photos) => commit(b => { const p = b.places.find(x => x.id === id); if (p) change(p); }, photos);

// Photos
const urls = new Map();
function forget(name) { const url = urls.get(name); if (url) url.then(u => URL.revokeObjectURL(u), () => {}); urls.delete(name); }
export function photoURL(name) {
  if (!urls.has(name)) urls.set(name, reading('photos', s => s.get(name)).then(data => {
    if (!data) throw new Error('no photo');
    return URL.createObjectURL(new Blob([data], { type: 'image/jpeg' }));
  }).catch(error => { urls.delete(name); throw error; }));
  return urls.get(name);
}
/** A smaller upright JPEG, as in the iPhone app. */
export async function shrink(file, side = 1600) {
  const url = URL.createObjectURL(file), image = new Image();
  try {
    image.src = url;
    await image.decode();
    const scale = Math.min(1, side / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(done => canvas.toBlob(done, 'image/jpeg', 0.8));
    if (!blob) throw new Error('no image');
    return { name: newId() + '.jpg', data: await blob.arrayBuffer() };
  } finally { URL.revokeObjectURL(url); }
}

// Backup, the same file as the iPhone app's
const toText = data => new Promise((done, fail) => {
  const r = new FileReader();
  r.onload = () => done(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => fail(r.error);
  r.readAsDataURL(new Blob([data]));
});
const fromText = value => Uint8Array.from(atob(value), c => c.charCodeAt(0)).buffer;

export async function backup() {
  const parts = ['{"book":', JSON.stringify(book), ',"photos":{'];
  let first = true;
  for (const name of new Set(book.places.flatMap(allPhotos))) {
    const data = await reading('photos', s => s.get(name));
    if (!data) continue;
    // A Blob can leave the memory, a long text cannot.
    parts.push(new Blob([(first ? '' : ',') + JSON.stringify(name) + ':"', await toText(data), '"']));
    first = false;
  }
  parts.push('}}');
  const day = new Date().toLocaleDateString('sv');
  return new File(parts, `Backup da Kitty ${day}.json`, { type: 'application/json' });
}
export async function read(file) {
  const found = JSON.parse(await file.text());
  if (!Array.isArray(found?.book?.places)) throw new Error('not a backup');
  const photos = new Map(Object.entries(found.photos ?? {}).filter(([name]) => isPhoto(name)).map(([name, v]) => [name, fromText(v)]));
  return { book: makeBook(found.book), photos };
}
export const restore = (found, replacing) => commit(b => {
  if (replacing) { b.places = found.book.places; b.folders = found.book.folders; } else merge(b, found.book);
}, found.photos);
