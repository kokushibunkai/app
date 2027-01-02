/* 国試分解 Service Worker（本体 v3.79 / オフライン対応・読み込み高速化）
   役割は1つだけ：この版のページ（HTML）を「キャッシュ優先＋裏で更新」で返し、
   一度開いた端末では、次から電波が悪くても・オフラインでもすぐ開けるようにする。
   裏で取得した新しい版はキャッシュに入れ替わり、版数チェック（version.json照合）と
   更新バナーが従来どおり「新しいバージョン」を知らせる。
   - 扱うのは自分のアプリ本体ページへのナビゲーション（画面を開く通信）と、
     図の画像ファイル（fig/ フォルダ）だけ。それ以外（/q/ 配下などの
     静的ページを含む）はすべて素通り。
   - 図は「一度見たら端末に保存する」方式（kb-fig-v1）。版が上がっても消さない
     （図の中身は問題コードごとに変わらないため）。アプリ本体の更新で
     キャッシュを全消去したときは、見た図からまた保存し直す。
   - version.json は扱わない（版数チェックは従来どおりネットワークで判定され、更新バナーと競合しない）。
   - 受け口（script.google.com）など他ドメインの通信には一切干渉しない。
   - 他版のフォルダ（/ce/・/st/ など）には干渉しない。 */
var CACHE_NAME = "kb-main-v3.79";
var FIG_CACHE_NAME = "kb-fig-v1"; /* 図の保存場所（全版共通・版が上がっても消さない） */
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
  if (url.pathname.indexOf(SCOPE_PATH) !== 0 && url.pathname.indexOf("/characters/") !== 0) return;           /* 自分のフォルダ配下だけ */
  for (var i = 0; i < EXCLUDE_PREFIXES.length; i++) {           /* 他版の領域は素通り */
    var p = EXCLUDE_PREFIXES[i];
    if (url.pathname === p.slice(0, -1) || url.pathname.indexOf(p) === 0) return;
  }
  if (url.pathname.indexOf(SCOPE_PATH + "fig/") === 0 || url.pathname.indexOf("/characters/") === 0) {        /* 図の画像：一度見たら保存し、次から即表示 */
    e.respondWith(
      caches.open(FIG_CACHE_NAME).then(function (c) {
        return c.match(req).then(function (hit) {
          if (hit) return hit;
          return fetch(req).then(function (res) {
            if (res && res.status === 200) {
              var copy = res.clone();
              c.put(req, copy);
            }
            return res;
          });
        });
      })
    );
    return;
  }
  if (req.mode !== "navigate") return;                          /* version.json 等は素通り（キャッシュしない） */
  /* v3.70: 応答するのは、この版のアプリ本体ページへのナビゲーションだけ。
     /q/ 配下などの静的ページは素通りさせ、キャッシュにも入れない
     （全ナビゲーションを傍受すると、裏で取得した静的ページのHTMLが
       アプリ本体のキャッシュに混入し、表示が入れ替わる不具合があったため） */
  if (url.pathname !== SCOPE_PATH && url.pathname !== SCOPE_PATH + "index.html") return;
  e.respondWith(
    caches.open(CACHE_NAME).then(function (c) {
      return c.match(INDEX_KEY, { ignoreSearch: true }).then(function (hit) {
        /* 裏でネットワークから新しい版を取りに行き、キャッシュを入れ替える */
        var network = fetch(req).then(function (res) {
          if (res && res.status === 200) {
            var copy = res.clone();
            return c.put(INDEX_KEY, copy).then(function () { return res; });
          }
          return res;
        }).catch(function () {
          return hit || Response.error();
        });
        if (hit) {
          /* キャッシュがあれば即それを返し、更新は裏で続ける（SWが途中で止められないようにする） */
          e.waitUntil(network.catch(function () {}));
          return hit;
        }
        return network;
      });
    })
  );
});
