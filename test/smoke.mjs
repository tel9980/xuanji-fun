// 用 jsdom 加载构建后的静态站，验证初始化与 5 个表单都能出结果（防「点击无反应」回归）。
import { JSDOM } from 'jsdom';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const dom = new JSDOM(read('dist/index.html'), { runScripts: 'outside-only', url: 'https://example.test/' });
const w = dom.window;
w.eval(read('dist/assets/engine.js'));
w.eval(read('dist/assets/ui.js'));
const wait = (ms = 80) => new Promise((r) => setTimeout(r, ms));
await wait(150);

const d = w.document;
const checks = [];
const assert = (name, cond) => { checks.push({ name, ok: !!cond }); if (!cond) console.error('FAIL:', name); };

assert('meta 行已填充', d.getElementById('meta-line').textContent.includes('本地字库'));
assert('今日黄历首屏已出结果', d.getElementById('out-almanac').innerHTML.includes('今天能做什么'));
assert('日期框默认填今天', /^\d{4}-\d{2}-\d{2}$/.test(d.getElementById('almanac-date').value));
assert('小时选项 24 个', d.querySelectorAll('[data-form=bazi] select[name=hour] option').length === 25);
assert('择日事项已填充', d.querySelectorAll('#zeri-task option').length >= 13);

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

const failed = checks.filter((c) => !c.ok);
console.log(`smoke: ${checks.length - failed.length}/${checks.length} passed`);
process.exit(failed.length ? 1 : 0);
