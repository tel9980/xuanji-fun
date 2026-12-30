// 由 scripts/build.mjs 生成，请勿手改
const VERSION = '3537bf4e';
const CACHE = 'xuanji-' + VERSION;
const PRECACHE = [
    "/",
    "/index.html",
    "/manifest.webmanifest",
    "/assets/icon.c16b0e58.svg",
    "/assets/config.ae27c3b5.js",
    "/assets/engine.20b0d764.js",
    "/assets/more.0378fdf4.js",
    "/assets/moreui.5bf40fc1.js",
    "/assets/ui.611f2e21.js",
    "/assets/style.2bfff0ca.css",
    "/assets/engine-ziwei.1e67295a.js",
    "/assets/namedata.642bca51.js"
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
        e.respondWith(
            fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put('/index.html', copy)); return res; })
                .catch(() => caches.match('/index.html'))
        );
        return;
    }
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res && res.ok && url.pathname.startsWith('/assets/')) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
    })));
});
