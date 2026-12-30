import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { TASKS } from '../engine/zeri.js';
import { CHAR_WUXING, CANDIDATE_CHARS } from '../engine/name.js';
import { LANDING, FOOTER } from './landing.mjs';

const root = process.cwd();
const dist = path.join(root, 'dist');
const assets = path.join(dist, 'assets');

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(assets, { recursive: true });

const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 8);

function bundleOptions(shareLunar) {
    return {
        bundle: true,
        format: 'iife',
        target: ['es2020'],
        write: false,
        minify: true,
        legalComments: 'none',
        logLevel: 'silent',
        // 懒加载包复用首屏包已加载的 lunar-javascript，不再各打一份 324KB。
        alias: shareLunar ? { 'lunar-javascript': path.join(root, 'src', 'lunar-shim.js') } : undefined,
    };
}

async function bundle(entry, base, opts = {}) {
    const r = await build({ entryPoints: [entry], ...bundleOptions(opts.shareLunar) });
    const code = r.outputFiles[0].contents;
    const name = `${base}.${sha(code)}.js`;
    fs.writeFileSync(path.join(assets, name), code);
    console.log(`  dist/assets/${name}  ${(code.length / 1024).toFixed(1)}kb`);
    return { name, size: code.length };
}

// 「更多」页 16 个模块各打一个小包，点哪个模块才加载哪个。
async function bundleMoreModule(key) {
    const contents = `import h from './more/${key}.js';\nwindow.XuanjiMoreHandlers = Object.assign(window.XuanjiMoreHandlers || {}, { ${key}: h });\n`;
    const r = await build({ stdin: { contents, resolveDir: path.join(root, 'src'), loader: 'js' }, ...bundleOptions(true) });
    const code = r.outputFiles[0].contents;
    const name = `more-${key}.${sha(code)}.js`;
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
const moreKeys = ['liuyao', 'meihua', 'qimen', 'daliuren', 'tarot', 'chenggu', 'xiaoliuren', 'fengshui', 'match', 'mbti', 'trend', 'numerology', 'xuankong', 'verify', 'caliber', 'trace'];
const moreAssets = {};
for (const key of moreKeys) moreAssets[key] = `assets/${(await bundleMoreModule(key)).name}`;
const zeri = await bundle('src/zeri-entry.js', 'engine-zeri', { shareLunar: true });
const nameEngine = await bundle('src/name-entry.js', 'engine-name', { shareLunar: true });
const nameData = await bundle('src/name-data.js', 'namedata');
const moreUi = copyAsset('more.js', 'moreui', 'js');
const ui = copyAsset('ui.js', 'ui', 'js');
const css = copyAsset('style.css', 'style', 'css');
const og = copyAsset('og.jpg', 'og', 'jpg');
const appleIcon = copyAsset('apple-touch-icon.png', 'apple-touch-icon', 'png');
const icon192 = copyAsset('icon-192.png', 'icon-192', 'png');
const icon512 = copyAsset('icon-512.png', 'icon-512', 'png');

// 运行期配置（替代内联 script，这样 CSP 可以只允许 'self'）
const configBuf = Buffer.from(
    `window.__XJ_ASSETS__ = ${JSON.stringify({
        ziwei: `assets/${ziwei.name}`,
        more: moreAssets,
        zeri: `assets/${zeri.name}`,
        name: `assets/${nameEngine.name}`,
        namedata: `assets/${nameData.name}`,
    })};\n` +
    `window.__XJ_META__ = ${JSON.stringify({
        tasks: Object.keys(TASKS),
        charWuxingCount: Object.keys(CHAR_WUXING).length,
        candidateCharCount: CANDIDATE_CHARS.length,
    })};\n`);
const config = { name: `config.${sha(configBuf)}.js` };
fs.writeFileSync(path.join(assets, config.name), configBuf);
console.log(`  dist/assets/${config.name}  ${(configBuf.length / 1024).toFixed(1)}kb`);

// 图标（SVG，放进 assets/ 并带 hash）
const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#1b1a24"/><text x="32" y="45" font-size="38" text-anchor="middle" fill="#d8b26a" font-family="serif">玄</text></svg>`;
const iconBuf = Buffer.from(iconSvg);
const iconName = `icon.${sha(iconBuf)}.svg`;
fs.writeFileSync(path.join(assets, iconName), iconBuf);
console.log(`  dist/assets/${iconName}  ${(iconBuf.length / 1024).toFixed(1)}kb`);

const version = sha(Buffer.concat([engine.name, ziwei.name, ...Object.values(moreAssets), zeri.name, nameEngine.name, nameData.name, moreUi.name, ui.name, css.name, iconName, appleIcon.name, icon192.name, icon512.name, config.name].map((s) => Buffer.from(s))));

const html = fs.readFileSync(path.join(root, 'web', 'index.html'), 'utf8')
    .replace('{{CSS}}', `assets/${css.name}`)
    .replace('{{ZIWEI}}', `assets/${ziwei.name}`)
    .replace('{{ENGINE}}', `assets/${engine.name}`)
    .replace('{{CONFIG}}', `assets/${config.name}`)
    .replace('{{MOREUI}}', `assets/${moreUi.name}`)
    .replace('{{UI}}', `assets/${ui.name}`)
    .replaceAll('{{OG}}', `assets/${og.name}`)
    .replaceAll('/assets/icon.svg', `/assets/${iconName}`)
    .replaceAll('{{APPLE}}', `/assets/${appleIcon.name}`);
fs.writeFileSync(path.join(dist, 'index.html'), html);

const SITE = 'https://xj.1211.cc.cd';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// 每个功能一个静态落地页：无 JS 也能读，搜索引擎可索引，页内直达对应标签页。
for (const p of LANDING) {
    const dir = path.join(dist, p.slug);
    fs.mkdirSync(dir, { recursive: true });
    const ld = {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        '@id': `${SITE}/${p.slug}/`,
        url: `${SITE}/${p.slug}/`,
        name: p.title,
        description: p.description,
        inLanguage: 'zh-CN',
        isPartOf: { '@id': `${SITE}/#website` },
        mainEntity: { '@id': `${SITE}/#app` },
        breadcrumb: {
            '@type': 'BreadcrumbList',
            itemListElement: [
                { '@type': 'ListItem', position: 1, name: '首页', item: `${SITE}/` },
                { '@type': 'ListItem', position: 2, name: p.nav, item: `${SITE}/${p.slug}/` },
            ],
        },
    };
    const links = LANDING.filter((x) => x.slug !== p.slug)
        .map((x) => `<a href="/${x.slug}/">${esc(x.nav)}</a>`)
        .join('');
    const sections = p.sections
        .map(([title, items]) => `    <section class="card">\n      <h2>${esc(title)}</h2>\n${items.map((it) => `      <p>${esc(it)}</p>`).join('\n')}\n    </section>`)
        .join('\n');
    const page = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}">
<meta name="theme-color" content="#1b1a24">
<meta property="og:type" content="article">
<meta property="og:site_name" content="玄机阁 · 娱乐版">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.description)}">
<meta property="og:url" content="${SITE}/${p.slug}/">
<meta property="og:image" content="${SITE}/assets/${og.name}">
<link rel="canonical" href="${SITE}/${p.slug}/">
<link rel="icon" href="/assets/${iconName}" type="image/svg+xml">
<link rel="stylesheet" href="/assets/${css.name}">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
<div class="wrap">
  <header class="hero">
    <div class="seal">玄</div>
    <div>
      <a class="brand" href="/">玄机阁 · 娱乐版</a>
      <p class="sub">干支 · 星曜 · 宜忌 · 字库</p>
    </div>
  </header>
  <main id="main" class="landing">
    <h1>${esc(p.h1)}</h1>
    <p class="lead">${esc(p.lead)}</p>
    <a class="cta" href="/?tab=${p.tab}">打开「${esc(p.nav)}」 →</a>
${sections}
    <p class="landing-links">其它工具：${links}<a href="/">返回首页</a></p>
  </main>
  <footer>
    <p class="fine">${esc(FOOTER)}</p>
  </footer>
</div>
</body>
</html>
`;
    fs.writeFileSync(path.join(dir, 'index.html'), page);
}
console.log(`  ${LANDING.length} 个静态落地页：${LANDING.map((p) => '/' + p.slug + '/').join(' ')}`);

// 404 页（Cloudflare Pages 自动使用 dist/404.html）
const notFound = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>页面走丢了 · 玄机阁</title>
<meta name="robots" content="noindex">
<meta name="theme-color" content="#1b1a24">
<link rel="icon" href="/assets/${iconName}" type="image/svg+xml">
<link rel="stylesheet" href="/assets/${css.name}">
</head>
<body>
<div class="wrap">
  <header class="hero">
    <div class="seal">玄</div>
    <div>
      <a class="brand" href="/">玄机阁 · 娱乐版</a>
      <p class="sub">干支 · 星曜 · 宜忌 · 字库 — 全部在浏览器本地确定性计算</p>
    </div>
  </header>
  <main id="main" class="landing">
    <h1>这个地址没有内容</h1>
    <p class="lead">链接可能拼错了，或者这个功能换过位置。下面这些都能直接用：</p>
    <a class="cta" href="/">回到首页 →</a>
    <section class="card">
      <h2>常用入口</h2>
      <p><a href="/huangli/">今日黄历</a> · <a href="/bazi/">八字排盘</a> · <a href="/ziwei/">紫微斗数</a> · <a href="/qiming/">起名评估</a> · <a href="/zeri/">择日筛选</a> · <a href="/gengduo/">更多模块</a></p>
    </section>
  </main>
  <footer>
    <p class="fine">${esc(FOOTER)}</p>
  </footer>
</div>
</body>
</html>
`;
fs.writeFileSync(path.join(dist, '404.html'), notFound);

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
    icons: [
        { src: `/assets/${iconName}`, sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        { src: `/assets/${icon192.name}`, sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: `/assets/${icon512.name}`, sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
    ],
};
fs.writeFileSync(path.join(dist, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2));

// Service Worker：预缓存首屏与全部带 hash 的资源，离线可开
const precache = ['/', '/index.html', '/manifest.webmanifest', `/assets/${iconName}`, `/assets/${appleIcon.name}`, `/assets/${icon192.name}`, `/assets/${config.name}`, `/assets/${engine.name}`, `/assets/${moreUi.name}`, `/assets/${ui.name}`, `/assets/${css.name}`, `/assets/${ziwei.name}`, `/assets/${nameData.name}`, `/assets/${zeri.name}`, `/assets/${nameEngine.name}`, ...Object.values(moreAssets)];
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

// 安全头：页面只加载同源资源（CSP 同时挡住平台注入的第三方脚本）
const securityHeaders = `/*
  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: geolocation=(), microphone=(), camera=(), payment=()
`;
fs.appendFileSync(path.join(dist, '_headers'), securityHeaders);

// SEO 基础文件
fs.writeFileSync(path.join(dist, 'robots.txt'), 'User-agent: *\nAllow: /\n\nSitemap: https://xj.1211.cc.cd/sitemap.xml\n');
fs.writeFileSync(path.join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${SITE}/</loc><changefreq>monthly</changefreq><priority>1.0</priority></url>
${LANDING.map((p) => `  <url><loc>${SITE}/${p.slug}/</loc><changefreq>monthly</changefreq><priority>0.8</priority></url>`).join('\n')}
</urlset>
`);

console.log(`\nbuild ok · version ${version}`);
