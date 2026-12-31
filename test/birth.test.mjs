// 共用出生信息：八字里填一次，紫微/起名/称骨/命卦等模块打开时自动带入；
// 模块自己已经有记录时不覆盖，只提示。
import { JSDOM } from 'jsdom';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const html = read('dist/index.html');
const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'https://example.test/' });
const w = dom.window;

for (const m of html.matchAll(/<script src="([^"]+)"><\/script>/g)) w.eval(read(path.join('dist', m[1])));
w.eval(read(path.join('dist', w.__XJ_ASSETS__.ziwei)));
for (const url of Object.values(w.__XJ_ASSETS__.more)) w.eval(read(path.join('dist', url)));
w.eval(read(path.join('dist', w.__XJ_ASSETS__.namedata)));
w.eval(read(path.join('dist', w.__XJ_ASSETS__.zeri)));
w.eval(read(path.join('dist', w.__XJ_ASSETS__.name)));

const wait = (ms = 80) => new Promise((r) => setTimeout(r, ms));
await wait(150);
const d = w.document;
const checks = [];
const assert = (name, cond) => { checks.push({ name, ok: !!cond }); if (!cond) console.error('FAIL:', name); };
const val = (form, name, v) => { const el = form.querySelector(`[name=${name}]`); if (el) el.value = v; };
const submit = async (form, boxId) => {
    form.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
    await wait();
    return d.getElementById(boxId).innerHTML;
};
const clickTab = async (tab) => { d.querySelector(`#tabs button[data-tab=${tab}]`).click(); await wait(60); };

console.log('== 填一次，别的模块自动带入 ==');
const bazi = d.querySelector('[data-form=bazi]');
val(bazi, 'date', '1990-05-12');
val(bazi, 'hour', '8');
val(bazi, 'minute', '30');
val(bazi, 'gender', 'female');
await submit(bazi, 'out-bazi');

await clickTab('ziwei');
const ziwei = d.querySelector('[data-form=ziwei]');
assert('紫微带入了出生日期', ziwei.querySelector('[name=date]').value === '1990-05-12');
assert('紫微带入了时辰', ziwei.querySelector('[name=hour]').value === '8');
assert('紫微带入了性别', ziwei.querySelector('[name=gender]').value === 'female');
assert('紫微下面有「已带入」提示', (ziwei.nextElementSibling?.textContent || '').includes('已带入上次填的出生信息'));

await clickTab('name');
const nameForm = d.querySelector('[data-form=nameAssess]');
assert('起名评估带入了出生日期', nameForm.querySelector('[name=date]').value === '1990-05-12');
assert('起名评估带入了时辰', nameForm.querySelector('[name=hour]').value === '8');

console.log('== 更多页的模块也带入 ==');
await clickTab('more');
[...d.querySelectorAll('#more-groups button')].find((b) => b.textContent === '命理测算').click();
d.querySelector('#more-chips button[data-more=chenggu]').click();
await wait(60);
const chenggu = d.getElementById('more-form');
assert('称骨带入了出生日期', chenggu.querySelector('[name=date]').value === '1990-05-12');
assert('称骨带入了时辰', chenggu.querySelector('[name=hour]').value === '8');
d.querySelector('#more-chips button[data-more=fengshui]').click();
await wait(60);
assert('风水·命卦带入了出生日期与性别',
    chenggu.querySelector('[name=date]').value === '1990-05-12' && chenggu.querySelector('[name=gender]').value === 'female');

console.log('== 自己已有记录时不覆盖 ==');
// 先在起名生成里填一份不同的出生信息并提交，它就有了自己的记录
d.querySelector('[data-sub=nameGenerate]').click();
await wait(60);
const gen = d.querySelector('[data-form=nameGenerate]');
val(gen, 'surname', '林');
val(gen, 'date', '2000-01-02');
val(gen, 'hour', '3');
await submit(gen, 'out-name');
// 再回八字改成另一份出生信息并提交 → 共用的更新了，但起名生成自己的记录还在
val(bazi, 'date', '1985-11-30');
val(bazi, 'hour', '14');
await submit(bazi, 'out-bazi');
await clickTab('name');
assert('起名生成保留了它自己的记录', gen.querySelector('[name=date]').value === '2000-01-02');
const hint = gen.nextElementSibling;
assert('它下面提示了「上次的出生信息是…」', (hint?.textContent || '').includes('1985-11-30'));
const btn = hint?.querySelector('button');
assert('提示里有「带入」按钮', !!btn);
btn?.click();
await wait(40);
assert('点「带入」后换成共用的那份', gen.querySelector('[name=date]').value === '1985-11-30');

console.log('== 农历不硬塞进只有公历的模块 ==');
const bazi2 = d.querySelector('[data-form=bazi]');
val(bazi2, 'calendar', 'lunar');
val(bazi2, 'date', '1990-05-12');
await submit(bazi2, 'out-bazi');
await clickTab('more');
d.querySelector('#more-chips button[data-more=trend]').click();
await wait(60);
assert('农历的出生信息没有塞进「运势曲线」（它只认公历）',
    d.getElementById('more-form').querySelector('[name=date]').value !== '1990-05-12');

console.log(`\nbirth: ${checks.filter((c) => c.ok).length}/${checks.length} passed`);
if (checks.some((c) => !c.ok)) process.exit(1);
