// 由 scripts/build.mjs 生成，请勿手改
const VERSION = '54a9cfdc';
const CACHE = 'xuanji-' + VERSION;
const PRECACHE = [
    "/",
    "/index.html",
    "/manifest.webmanifest",
    "/assets/icon.c16b0e58.svg",
    "/assets/apple-touch-icon.f69e151e.png",
    "/assets/icon-192.b23fefed.png",
    "/assets/config.baf220c8.js",
    "/assets/engine.2be248fa.js",
    "/assets/moreui.ad6e11ee.js",
    "/assets/ui.b8bec2ee.js",
    "/assets/style.055b7ba7.css",
    "/assets/engine-ziwei.1e67295a.js",
    "/assets/namedata.642bca51.js",
    "/assets/engine-zeri.b9919613.js",
    "/assets/engine-name.28e91256.js",
    "assets/more-liuyao.d8b2de72.js",
    "assets/more-meihua.323d8a7a.js",
    "assets/more-qimen.171fd68f.js",
    "assets/more-daliuren.6edf0707.js",
    "assets/more-tarot.1fba5abd.js",
    "assets/more-chenggu.2779d5b8.js",
    "assets/more-xiaoliuren.1d9f698a.js",
    "assets/more-fengshui.757f9e32.js",
    "assets/more-match.0136daef.js",
    "assets/more-mbti.eebbd9f2.js",
    "assets/more-trend.5d2481af.js",
    "assets/more-numerology.c722cbd6.js",
    "assets/more-xuankong.3e75672f.js",
    "assets/more-verify.35664ddd.js",
    "assets/more-caliber.1b15b8d7.js",
    "assets/more-trace.bd0b54cb.js"
];

self.addEventListener('install', (e) => {
    e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
    e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
    const req = e.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    if (url.origin !== location.origin) return;
    if (req.mode === 'navigate') {
        // 只有首页（/?tab=…）才回写缓存里的应用外壳；/bazi/ 这类静态说明页不覆盖它。
        const isShell = url.pathname === '/' || url.pathname === '/index.html';
        e.respondWith(
            fetch(req).then((res) => {
                if (isShell && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put('/index.html', copy)); }
                return res;
            }).catch(() => caches.match('/index.html'))
        );
        return;
    }
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res && res.ok && url.pathname.startsWith('/assets/')) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
    })));
});
