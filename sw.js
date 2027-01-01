// 句動詞ノート Service Worker（build 375: オフライン対応）
//
// 目的: 機内モードでもアプリが起動してクイズが解けるように、
// アプリ本体と全データJSを端末にキャッシュする。
// 回答記録の同期は app.js 側の未送信キュー（pv_cloud_pending）が担当し、
// ここでは「画面とデータが開けること」だけを受け持つ。
//
// キャッシュ名はbuild番号と連動させる。新buildを公開したら
// CACHE の数字と ASSETS の ?v= を index.html と揃えて上げること。
// 古いキャッシュは activate で全部消すので、古い版に張り付かない。
const CACHE = 'pv-notebook-build375';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './style.css?v=375',
  './firebase-config.js?v=1',
  './tts-config.js?v=2',
  './ai-config.js?v=1',
  './data.js?v=368',
  './idioms.js?v=368',
  './dialogues.js?v=370',
  './collocations.js?v=370',
  './prep-chunks.js?v=7',
  './idiom-chunks.js?v=370',
  './pv-chunks.js?v=370',
  './my-chunks.js?v=5',
  './abceed-words.js?v=374',
  './lr-words.js?v=369',
  './pos-data.js?v=374',
  './cefr-data.js?v=373',
  './similar-data.js?v=374',
  './app.js?v=375',
  './icon-192.png',
  './icon-512.png',
  // Firebase SDK（オフライン起動時にも読み込めるよう一緒に持つ）
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-database-compat.js',
];
// 実行中にキャッシュしてよい外部ホスト（フォントとFirebase SDKだけ。
// Firebase DBや認証APIの通信は絶対にキャッシュしない）
const RUNTIME_CACHE_HOSTS = ['www.gstatic.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // 1つ失敗しても全体を落とさない（アイコン等の欠けで登録失敗にしない）
    await Promise.all(ASSETS.map(url => cache.add(url).catch(() => {})));
  })());
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 起動時の最新版チェック（index.html?check=...）はキャッシュを介さない
  if (url.searchParams.has('check')) return;

  // 画面遷移（index.html）はネットワーク優先。
  // オンラインなら常に最新版を開き、オフラインのときだけキャッシュで開く。
  if (req.mode === 'navigate' || url.pathname.endsWith('/index.html') || url.pathname.endsWith('/')) {
    e.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res && res.status === 200) {
          const cache = await caches.open(CACHE);
          cache.put('./index.html', res.clone());
        }
        return res;
      } catch (err) {
        const cached = await caches.match('./index.html', { ignoreSearch: true });
        if (cached) return cached;
        throw err;
      }
    })());
    return;
  }

  const sameOrigin = url.origin === self.location.origin;
  if (!sameOrigin && !RUNTIME_CACHE_HOSTS.includes(url.hostname)) return; // それ以外は素通し

  // 静的ファイル（JS/CSS/フォント/SDK）はキャッシュ優先＋裏で更新。
  // ?v= が変われば別URLとして取り直すので、新buildのファイルはそのまま届く。
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req, { ignoreSearch: false });
    const network = fetch(req).then(res => {
      if (res && (res.status === 200 || res.type === 'opaque')) cache.put(req, res.clone());
      return res;
    }).catch(() => null);
    if (cached) {
      e.waitUntil(network); // 裏で最新に差し替えておく
      return cached;
    }
    const res = await network;
    if (res) return res;
    // ?v= 違いしか無い場合は、クエリを無視して手持ちの版で開く（オフライン用）
    const fallback = await cache.match(req, { ignoreSearch: true });
    if (fallback) return fallback;
    return new Response('', { status: 504, statusText: 'offline' });
  })());
});
