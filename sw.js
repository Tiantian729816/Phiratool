/* PhiraTool iOS/PWA Service Worker — 离线缓存 */
const CACHE = 'phiratoool-web-v4.4.0';
const CORE = [
  './index.html',
  './style.css',
  './app.js',
  './rpen_tools.js',
  './template_lib.js',
  './chart.js',
  './official_lib.js',
  './official_stock.js',
  './plugins_lib.js',
  './ogg_encoder.js',
  './cover.png',
  './manifest.json',
  './LICENSE',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './skin/click.png',
  './skin/click.ogg',
  './skin/click.m4a',
  './skin/flick.png',
  './skin/flick.ogg',
  './skin/flick.m4a',
  './skin/drag.png',
  './skin/drag.ogg',
  './skin/drag.m4a',
  './skin/hold.png',
  './skin/hit_fx.png',
  './skin/info.yml',
  './reward/kk_reward.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(CORE);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) {
        return k !== CACHE && k.indexOf('phiratoool-') === 0;
      }).map(function (k) { return caches.delete(k); }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  // 页面导航：优先联网拿最新版，断网时回退到缓存首页
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put('./index.html', copy); });
        }
        return res;
      }).catch(function () {
        return caches.match('./index.html').then(function (r) {
          return r || caches.match('./');
        });
      })
    );
    return;
  }

  // 静态资源：缓存优先，后台补充新资源
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      });
    })
  );
});