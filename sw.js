/* 国試分解 Service Worker（本体 v3.36 / オフライン対応）
   役割は1つだけ：この版のページ（HTML）を「ネットワーク優先・失敗したらキャッシュ」で返し、
   一度開いた端末では、次からオフラインでも開けるようにする。
   - 扱うのは自分のフォルダ配下へのナビゲーション（画面を開く通信）だけ。それ以外はすべて素通り。
   - version.json は扱わない（版数チェックは従来どおりネットワークで判定され、更新バナーと競合しない）。
   - 受け口（script.google.com）など他ドメインの通信には一切干渉しない。
   - 他版のフォルダ（/ce/・/st/ など）には干渉しない。 */
var CACHE_NAME = "kb-main-v3.36";
var CACHE_PREFIX = "kb-main-";
var INDEX_KEY = self.registration.scope;
var SCOPE_PATH = new URL(self.registration.scope).pathname;
var EXCLUDE_PREFIXES = ["/ce/", "/st/"];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE_NAME).then(function (c) {
      return c.add(INDEX_KEY);
    }).catch(function () {
      /* 取得できなくても導入は続行する（次の表示成功時にキャッシュされる） */
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k.indexOf(CACHE_PREFIX) === 0 && k !== CACHE_NAME) return caches.delete(k);
        return null;
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;              /* 他ドメインは素通り */
  if (url.pathname.indexOf(SCOPE_PATH) !== 0) return;           /* 自分のフォルダ配下だけ */
  for (var i = 0; i < EXCLUDE_PREFIXES.length; i++) {           /* 他版の領域は素通り */
    var p = EXCLUDE_PREFIXES[i];
    if (url.pathname === p.slice(0, -1) || url.pathname.indexOf(p) === 0) return;
  }
  if (req.mode !== "navigate") return;                          /* version.json 等は素通り（キャッシュしない） */
  e.respondWith(
    fetch(req).then(function (res) {
      if (res && res.status === 200) {
        var copy = res.clone();
        caches.open(CACHE_NAME).then(function (c) { c.put(INDEX_KEY, copy); });
      }
      return res;
    }).catch(function () {
      return caches.open(CACHE_NAME).then(function (c) {
        return c.match(INDEX_KEY, { ignoreSearch: true }).then(function (hit) {
          return hit || Response.error();
        });
      });
    })
  );
});
