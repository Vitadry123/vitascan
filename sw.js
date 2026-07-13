/* ============================================================
   SW.JS — Service worker VitaScan (PWA).
   Rôle : mettre en cache le « shell » de l'application (HTML, CSS,
   JS, icônes) pour un démarrage instantané et une interface qui
   s'ouvre même hors ligne.
   NE MET PAS en cache les appels réseau de données (OpenFoodFacts,
   Supabase, CDN) : ceux-ci passent directement au réseau. Le cache
   des produits hors ligne est géré séparément par js/offline.js.
   Pour publier une nouvelle version : incrémente CACHE_VERSION.
   ============================================================ */
'use strict';

const CACHE_VERSION = 'vitascan-shell-v3';

// Ressources locales du shell (chemins relatifs à la portée du SW).
const ASSETS = [
  'index.html',
  'confidentialite.html',
  'mentions.html',
  'manifest.webmanifest',
  'css/style.css',
  'css/vitascan-v2.css',
  'js/config.js',
  'js/store.js',
  'js/i18n.js',
  'js/modal.js',
  'js/backend.js',
  'js/auth.js',
  'js/premium.js',
  'js/offline.js',
  'js/score.js',
  'js/api.js',
  'js/app.js',
  'js/scanner-fix-vitascan-ios.js',
  'js/product-search-vitascan.js',
  'js/page-legale.js',
  'js/native.js',
  'js/vendor/html5-qrcode.min.js',
  'js/vendor/supabase.min.js',
  'img/logo.svg',
  'img/maskable.svg',
  'img/icon-192.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_VERSION)
      // addAll échouerait tout entier si un fichier manque : on tolère les absents
      .then((cache) => Promise.allSettled(ASSETS.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((noms) => Promise.all(noms.filter((n) => n !== CACHE_VERSION).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // On ne gère QUE le même origine (le shell). Les données produits
  // (OpenFoodFacts), Supabase et les CDN passent directement au réseau.
  if (url.origin !== self.location.origin) return;

  // Navigations (barre d'adresse, ouverture PWA) : réseau d'abord,
  // repli sur l'index en cache si hors ligne.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).catch(() => caches.match('index.html', { ignoreSearch: true }))
    );
    return;
  }

  // Stratégie « réseau d'abord » pour le shell : en ligne, on sert TOUJOURS
  // la dernière version (et on rafraîchit le cache) ; hors ligne, on bascule
  // sur la copie en cache. Ainsi une mise à jour du code est prise en compte
  // dès le prochain chargement, sans avoir à changer CACHE_VERSION.
  e.respondWith(
    fetch(req)
      .then((rep) => {
        if (rep && rep.ok && rep.type === 'basic') {
          const copie = rep.clone();
          caches.open(CACHE_VERSION).then((c) => c.put(req, copie));
        }
        return rep;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }))
  );
});
