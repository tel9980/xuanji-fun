// 用 jsdom 加载构建后的静态站，验证初始化与各表单都能出结果（防「点击无反应」回归）。
// 资源名带 hash，所以按 dist/index.html 里实际引用的文件名去读。
import { JSDOM } from 'jsdom';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const html = read('dist/index.html');
const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'https://example.test/' });
const w = dom.window;

// 外链脚本（engine / more / ui，按 HTML 顺序）
for (const m of html.matchAll(/<script src="([^"]+)"><\/script>/g)) w.eval(read(path.join('dist', m[1])));
// 紫微与「更多」模块引擎是懒加载的独立包，这里预先注入，避免 jsdom 去真的发网络请求
w.eval(read(path.join('dist', w.__XJ_ASSETS__.ziwei)));
for (const url of Object.values(w.__XJ_ASSETS__.more)) w.eval(read(path.join('dist', url)));
// 起名数据（笔画/拼音/诗文出处）同样是懒加载包
w.eval(read(path.join('dist', w.__XJ_ASSETS__.namedata)));
// 择日 / 起名引擎也是懒加载包（复用首屏包里的 lunar 实例）
w.eval(read(path.join('dist', w.__XJ_ASSETS__.zeri)));
w.eval(read(path.join('dist', w.__XJ_ASSETS__.name)));

const wait = (ms = 80) => new Promise((r) => setTimeout(r, ms));
await wait(150);

const d = w.document;
const checks = [];
const assert = (name, cond) => { checks.push({ name, ok: !!cond }); if (!cond) console.error('FAIL:', name); };

assert('页脚不含免责/口径长文', !d.querySelector('footer .fine'));
assert('今日黄历首屏已出结果', d.getElementById('out-almanac').innerHTML.includes('今天能做什么'));
assert('日期是今天时「回到今天」按钮隐藏', d.getElementById('almanac-today').classList.contains('hidden'));
assert('日期框默认填今天', /^\d{4}-\d{2}-\d{2}$/.test(d.getElementById('almanac-date').value));
assert('小时选项 24 个', d.querySelectorAll('[data-form=bazi] select[name=hour] option').length === 25);
assert('择日事项已填充', d.querySelectorAll('#zeri-task option').length >= 13);
assert('更多页分组已生成（3 组）', d.querySelectorAll('#more-groups button').length >= 3);
assert('更多页当前组 chips 已生成（6 个模块）', d.querySelectorAll('#more-chips button').length === 6);
assert('口径与出处已挂到页脚', /口径与出处/.test(d.querySelector('footer').innerHTML));

const submit = async (form, boxId, prep) => {
    prep?.(form);
    form.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
    await wait();
    return d.getElementById(boxId).innerHTML;
};
const val = (form, name, v) => { const el = form.querySelector(`[name=${name}]`); if (el) el.value = v; };

assert('八字出结果', (await submit(d.querySelector('[data-form=bazi]'), 'out-bazi')).includes('一句话看懂'));
assert('紫微出结果', (await submit(d.querySelector('[data-form=ziwei]'), 'out-ziwei')).includes('命盘一句话'));
assert('择日出结果', (await submit(d.querySelector('[data-form=zeri]'), 'out-zeri')).includes('最推荐'));
assert('起名评估出结果', (await submit(d.querySelector('[data-form=nameAssess]'), 'out-name',
    (f) => { val(f, 'surname', '林'); val(f, 'givenName', '清禾'); })).includes('这个名字怎么样'));
d.querySelector('[data-sub=nameGenerate]').click();
assert('起名生成出结果', (await submit(d.querySelector('[data-form=nameGenerate]'), 'out-name',
    (f) => { val(f, 'surname', '林'); val(f, 'date', '1990-08-16'); val(f, 'hour', '10'); })).includes('候选名'));
assert('起名可指定三字名', (await submit(d.querySelector('[data-form=nameGenerate]'), 'out-name',
    (f) => { val(f, 'surname', '林'); val(f, 'date', '1990-08-16'); val(f, 'hour', '10'); val(f, 'length', '3'); }))
    .includes('候选名'));

// 更多页：切到「塔罗」（默认参数就能出结果），提交后应渲染出卡片
const chip = [...d.querySelectorAll('#more-chips button')].find((b) => b.dataset.more === 'tarot') || d.querySelector('#more-chips button');
if (chip) {
    chip.click();
    const moreForm = d.getElementById('more-form');
    const box = d.getElementById('out-more');
    moreForm.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
    await wait(120);
    assert('更多页塔罗能出结果（非报错）', box.innerHTML.includes('card lead') && !box.innerHTML.includes('class="error"'));
}

// 主题 / 字号偏好：点一下要真的切到 light，且写进 localStorage
const themeBtn = d.getElementById('pref-theme');
if (themeBtn) {
    const before = d.documentElement.dataset.theme;
    themeBtn.click();
    assert('主题可切换', d.documentElement.dataset.theme !== before && d.documentElement.dataset.theme === 'light');
    themeBtn.click();
}
const fsBtn = d.getElementById('pref-fs');
if (fsBtn) {
    fsBtn.click();
    assert('字号可切换', ['s', 'm', 'l'].includes(d.documentElement.dataset.fs));
}
// 紫微结果里应带十二宫格
assert('紫微带十二宫格', d.getElementById('out-ziwei').innerHTML.includes('zw-chart'));
// 简化模块要挂口径标注（奇门）
const qimenChip = [...d.querySelectorAll('#more-chips button')].find((b) => b.dataset.more === 'qimen');
if (qimenChip) {
    qimenChip.click();
    assert('奇门挂口径标注', d.getElementById('more-form').innerHTML.includes('口径：'));
}

// 回归：带 ?tab=more&more=tarot 的分享链接重新打开时，应按当前模块（tarot）运行，而不是把 'more' 当 action
{
    const dom2 = new JSDOM(html, { runScripts: 'outside-only', url: 'https://example.test/?tab=more&more=tarot&date=2026-12-30' });
    const w2 = dom2.window;
    // 先跑 config，再把懒加载包提前注入，最后跑 ui（这样 ui 初始化时的 URL 还原能直接拿到引擎）
    const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
    const cfg = scripts.find((s) => /config\./.test(s));
    w2.eval(read(path.join('dist', cfg)));
    // 首屏引擎包先跑（懒加载包要复用它的 lunar 实例）
    const engineScript = scripts.find((s) => /engine\.[0-9a-f]+\.js$/.test(s));
    w2.eval(read(path.join('dist', engineScript)));
    w2.eval(read(path.join('dist', w2.__XJ_ASSETS__.ziwei)));
    for (const url of Object.values(w2.__XJ_ASSETS__.more)) w2.eval(read(path.join('dist', url)));
    w2.eval(read(path.join('dist', w2.__XJ_ASSETS__.namedata)));
    w2.eval(read(path.join('dist', w2.__XJ_ASSETS__.zeri)));
    w2.eval(read(path.join('dist', w2.__XJ_ASSETS__.name)));
    for (const s of scripts.filter((x) => x !== cfg && x !== engineScript)) w2.eval(read(path.join('dist', s)));
    await wait(200);
    const out = w2.document.getElementById('out-more').innerHTML;
    assert('更多页分享链接能按模块出结果（不报「未知操作：more」）', !out.includes('未知操作') && out.length > 0);
    assert('塔罗模块出牌面', out.includes('塔罗') || out.includes('牌'));
}

const failed = checks.filter((c) => !c.ok);
console.log(`smoke: ${checks.length - failed.length}/${checks.length} passed`);
process.exit(failed.length ? 1 : 0);
