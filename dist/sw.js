// 由 scripts/build.mjs 生成，请勿手改
const VERSION = '2c8f5924';
const CACHE = 'xuanji-' + VERSION;
const PRECACHE = [
    "/",
    "/index.html",
    "/manifest.webmanifest",
    "/assets/icon.c16b0e58.svg",
    "/assets/apple-touch-icon.f69e151e.png",
    "/assets/icon-192.b23fefed.png",
    "/assets/config.189cca0b.js",
    "/assets/engine.2be248fa.js",
    "/assets/moreui.49868070.js",
    "/assets/ui.350c6846.js",
    "/assets/style.8a9ab041.css"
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
