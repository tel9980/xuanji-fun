import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = process.cwd();
const dist = path.join(root, 'dist');
const assets = path.join(dist, 'assets');

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(assets, { recursive: true });

const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 8);

async function bundle(entry, base) {
    const r = await build({
        entryPoints: [entry],
        bundle: true,
        format: 'iife',
        target: ['es2020'],
        write: false,
        minify: true,
        legalComments: 'none',
        logLevel: 'silent',
    });
    const code = r.outputFiles[0].contents;
    const name = `${base}.${sha(code)}.js`;
    fs.writeFileSync(path.join(assets, name), code);
    console.log(`  dist/assets/${name}  ${(code.length / 1024).toFixed(1)}kb`);
    return { name, size: code.length };
}

function copyAsset(file, base, ext) {
    const buf = fs.readFileSync(path.join(root, 'web', file));
    const name = `${base}.${sha(buf)}.${ext}`;
    fs.writeFileSync(path.join(assets, name), buf);
    console.log(`  dist/assets/${name}  ${(buf.length / 1024).toFixed(1)}kb`);
    return { name, size: buf.length };
}

const engine = await bundle('src/app.js', 'engine');
const ziwei = await bundle('src/ziwei.js', 'engine-ziwei');
const more = copyAsset('more.js', 'more', 'js');
const ui = copyAsset('ui.js', 'ui', 'js');
const css = copyAsset('style.css', 'style', 'css');

// 图标（SVG，放进 assets/ 并带 hash）
const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#1b1a24"/><text x="32" y="45" font-size="38" text-anchor="middle" fill="#d8b26a" font-family="serif">玄</text></svg>`;
const iconBuf = Buffer.from(iconSvg);
const iconName = `icon.${sha(iconBuf)}.svg`;
fs.writeFileSync(path.join(assets, iconName), iconBuf);
console.log(`  dist/assets/${iconName}  ${(iconBuf.length / 1024).toFixed(1)}kb`);

const version = sha(Buffer.concat([engine.name, ziwei.name, more.name, ui.name, css.name, iconName].map((s) => Buffer.from(s))));

const html = fs.readFileSync(path.join(root, 'web', 'index.html'), 'utf8')
    .replace('{{CSS}}', `assets/${css.name}`)
    .replace('{{ZIWEI}}', `assets/${ziwei.name}`)
    .replace('{{ENGINE}}', `assets/${engine.name}`)
    .replace('{{MORE}}', `assets/${more.name}`)
    .replace('{{UI}}', `assets/${ui.name}`)
    .replaceAll('/assets/icon.svg', `/assets/${iconName}`);
fs.writeFileSync(path.join(dist, 'index.html'), html);

const manifest = {
    name: '玄机阁 · 娱乐版',
    short_name: '玄机阁',
    description: '八字 / 紫微 / 起名 / 择日 / 黄历，纯浏览器本地确定性排盘，仅供娱乐参考',
    lang: 'zh-CN',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#14131a',
    theme_color: '#1b1a24',
    icons: [{ src: `/assets/${iconName}`, sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
};
fs.writeFileSync(path.join(dist, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2));

// Service Worker：预缓存首屏与全部带 hash 的资源，离线可开
const precache = ['/', '/index.html', '/manifest.webmanifest', `/assets/${iconName}`, `/assets/${engine.name}`, `/assets/${more.name}`, `/assets/${ui.name}`, `/assets/${css.name}`, `/assets/${ziwei.name}`];
const sw = `// 由 scripts/build.mjs 生成，请勿手改
const VERSION = '${version}';
const CACHE = 'xuanji-' + VERSION;
const PRECACHE = ${JSON.stringify(precache, null, 4)};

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
`;
fs.writeFileSync(path.join(dist, 'sw.js'), sw);

fs.writeFileSync(path.join(dist, '_headers'), `# Cloudflare Pages 缓存策略
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/
  Cache-Control: public, max-age=0, must-revalidate
/index.html
  Cache-Control: public, max-age=0, must-revalidate
/sw.js
  Cache-Control: public, max-age=0, must-revalidate
/manifest.webmanifest
  Cache-Control: public, max-age=0, must-revalidate
`);

console.log(`\nbuild ok · version ${version}`);
