// 由 tools/gen_sw.py 生成，请勿手改
const VERSION = 'shanhai-f9ca12be32ec';
const FILES = [
"./",
"index.html",
"manifest.json",
"css/base.css",
"css/card.css",
"css/combat.css",
"css/compact.css",
"css/fonts.css",
"css/screens.css",
"css/skin.css",
"js/core/elements.js",
"js/core/rng.js",
"js/core/save.js",
"js/core/util.js",
"js/data/barks.js",
"js/data/cards.js",
"js/data/characters.js",
"js/data/enemies.js",
"js/data/events.js",
"js/data/omens.js",
"js/data/potions.js",
"js/data/relics.js",
"js/engine/asc.js",
"js/engine/combat.js",
"js/engine/effects.js",
"js/engine/growth.js",
"js/engine/mapgen.js",
"js/engine/run.js",
"js/engine/statuses.js",
"js/main.js",
"js/ui/art.js",
"js/ui/audio.js",
"js/ui/beasts.js",
"js/ui/cardink.js",
"js/ui/cardview.js",
"js/ui/dom.js",
"js/ui/fx.js",
"js/ui/icons.js",
"js/ui/idle.js",
"js/ui/nav.js",
"js/ui/overlays.js",
"js/ui/relicink.js",
"js/ui/saveio.js",
"js/ui/screens/charselect.js",
"js/ui/screens/codex.js",
"js/ui/screens/combat.js",
"js/ui/screens/end.js",
"js/ui/screens/event.js",
"js/ui/screens/interlude.js",
"js/ui/screens/map.js",
"js/ui/screens/menu.js",
"js/ui/screens/rest.js",
"js/ui/screens/reward.js",
"js/ui/screens/rules.js",
"js/ui/screens/shop.js",
"js/ui/screens/title.js",
"js/ui/shanshui.js",
"js/ui/skin.js",
"js/ui/stage.js",
"js/ui/state.js",
"js/ui/topbar.js",
"js/ui/tutorial.js",
"assets/fonts/art.woff2",
"assets/fonts/brush.woff2",
"assets/fonts/kai.woff2",
"assets/icons/icon-180.png",
"assets/icons/icon-192.png",
"assets/icons/icon-512.png",
"assets/icons/icon-maskable-512.png",
"assets/icons/icon.svg"
];

// 安装新版本时绕过浏览器的 HTTP 缓存，逐个向服务器要最新文件：
// nginx 默认不给过期时间，浏览器会自行估算，否则新版缓存里可能混进上一版的文件
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('shanhai-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(
      (hit) =>
        hit ||
        fetch(req)
          .then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(VERSION).then((c) => c.put(req, copy));
            }
            return res;
          })
          .catch(() => caches.match('./index.html')),
    ),
  );
});
