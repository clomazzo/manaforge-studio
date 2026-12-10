// ManaForge Studio — service worker: app disponibile offline e immagini di Scryfall in cache.
const VERSION = 'mfs-1.3.3';
// le immagini png di Scryfall pesano circa 1 MB: la cache resta sotto qualche centinaio di MB
// per non togliere spazio all'archivio delle carte (stessa quota del browser)
const IMG = 'mfs-img', FONT = 'mfs-font', MAX_IMG = 300, MAX_FONT = 60;
const SHELL = ['./', './index.html', './manifest.webmanifest', './css/app.css', './js/00-i18n.js', './js/01-util.js', './js/02-store.js', './js/03-model.js', './js/04-render.js', './js/05-editor.js', './js/06-scryfall.js', './js/07-community.js', './js/08-lists.js', './js/09-print.js', './js/10-sync.js', './js/11-app.js', './js/12-deck.js', './js/13-sets.js', './js/14-artswap.js', './vendor/jspdf.umd.min.js', './vendor/qrcode.js', './icons/icon-192.png', './icons/icon-512.png', './icons/favicon-32.png', './icons/card-back.jpg'];

self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith('mfs-') && ![VERSION, IMG, FONT].includes(k)).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));

async function trim(name, max) { const c = await caches.open(name), keys = await c.keys(); for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i]); }

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  // file dell'app: prima la rete (così gli aggiornamenti arrivano subito), poi la cache se offline
  if (u.origin === location.origin) {
    e.respondWith(fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return res; })
      .catch(() => caches.match(req, {ignoreSearch: true}).then(hit => hit || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
    return;
  }
  // immagini e simboli di Scryfall: dalla cache se ci sono, sempre richiesti in modalità CORS
  if (u.host === 'cards.scryfall.io' || u.host === 'svgs.scryfall.io') {
    e.respondWith(caches.open(IMG).then(async c => {
      const hit = await c.match(req.url); if (hit) return hit;
      const res = await fetch(req.url, {mode: 'cors', credentials: 'omit'});
      if (res.ok) { c.put(req.url, res.clone()); trim(IMG, MAX_IMG); }
      return res;
    }));
    return;
  }
  // font di Google
  if (u.host === 'fonts.googleapis.com' || u.host === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONT).then(async c => { const hit = await c.match(req); if (hit) return hit; const res = await fetch(req); if (res.ok) { c.put(req, res.clone()); trim(FONT, MAX_FONT); } return res; }));
  }
  // tutto il resto (API di Scryfall, repository della community) va direttamente in rete
});
