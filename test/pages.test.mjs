// 静态页与 SEO 产物检查：落地页齐全、标题/描述唯一、canonical 正确、404 与 sitemap 到位。
import fs from 'node:fs';
import path from 'node:path';
import { LANDING } from '../scripts/landing.mjs';

const dist = path.join(process.cwd(), 'dist');
let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) { pass++; console.log('  ✓ ' + msg); } else { fail++; console.log('  ✗ ' + msg); } };
const read = (p) => fs.readFileSync(path.join(dist, p), 'utf8');
const pick = (html, re) => (html.match(re) || [])[1] || '';

console.log('== 首页 ==');
const home = read('index.html');
ok(/application\/ld\+json/.test(home), '首页带 JSON-LD');
ok(home.includes('"@type": "WebApplication"'), 'JSON-LD 里声明 WebApplication');
ok(!/{{[A-Z]+}}/.test(home), '首页占位符全部替换');

console.log('== 落地页 ==');
const titles = new Set(), descs = new Set();
for (const p of LANDING) {
    const file = path.join(p.slug, 'index.html');
    ok(fs.existsSync(path.join(dist, file)), `${p.slug} 存在`);
    const html = read(file);
    const title = pick(html, /<title>(.*?)<\/title>/);
    const desc = pick(html, /<meta name="description" content="(.*?)">/);
    const canonical = pick(html, /<link rel="canonical" href="(.*?)">/);
    ok(title === p.title, `${p.slug} 标题与配置一致`);
    ok(desc === p.description, `${p.slug} 描述与配置一致`);
    ok(canonical === `https://xj.1211.cc.cd/${p.slug}/`, `${p.slug} canonical 正确`);
    ok(html.includes(`href="/?tab=${p.tab}"`), `${p.slug} 有直达标签页的入口`);
    ok(/application\/ld\+json/.test(html), `${p.slug} 带 JSON-LD`);
    ok(!/<script src=/.test(html), `${p.slug} 不加载任何 JS（无 JS 也能读）`);
    ok(html.includes('仅供娱乐参考'), `${p.slug} 有免责说明`);
    titles.add(title); descs.add(desc);
}
ok(titles.size === LANDING.length, '各落地页标题互不重复');
ok(descs.size === LANDING.length, '各落地页描述互不重复');

console.log('== 404 与 sitemap ==');
const notFound = read('404.html');
ok(/noindex/.test(notFound), '404 页标了 noindex');
ok(notFound.includes('回到首页'), '404 页有返回首页入口');
const sitemap = read('sitemap.xml');
ok((sitemap.match(/<loc>/g) || []).length === LANDING.length + 1, 'sitemap 收录首页 + 全部落地页');
for (const p of LANDING) ok(sitemap.includes(`<loc>https://xj.1211.cc.cd/${p.slug}/</loc>`), `sitemap 含 /${p.slug}/`);

console.log(`\npages: ${pass}/${pass + fail} passed`);
if (fail) process.exit(1);
