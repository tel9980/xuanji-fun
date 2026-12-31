// test/more.test.mjs — 跑法：cd /workspace/xuanji-fun && node test/more.test.mjs
// 覆盖：src/more.js 的 12 个 handler（最小合法参数 + 经 web/more.js 的 collect 再跑一遍），
//       以及 web/more.js 的结构（key/form/render），不依赖 jsdom（用 window shim + new Function）。

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { moreHandlers } from '../src/more.js';
import { STROKES } from '../engine/strokes.js';
import { PINYIN } from '../engine/pinyin.js';
import { POETRY_INDEX } from '../engine/poetry-index.js';

// 起名数据在浏览器里是懒加载包，node 测试里直接挂上
globalThis.__XJ_NAME_DATA__ = { strokes: STROKES, pinyin: PINYIN, poetry: POETRY_INDEX };

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');

const KEYS = ['liuyao', 'meihua', 'qimen', 'daliuren', 'tarot', 'chenggu', 'xiaoliuren', 'fengshui', 'match', 'mbti', 'trend', 'numerology',
    'xuankong', 'verify', 'caliber', 'trace'];

// ── 最小合法参数（直接给 handler） ──
const mbtiAnswers = Array.from({ length: 24 }, (_, i) => (i % 2 === 0 ? '0' : '1'));
const handlerArgs = {
    liuyao: { nums: '7,8,7,9,8,7' },
    meihua: { mode: 'time', date: '2026-12-30', hour: '14' },
    qimen: { date: '2026-12-30', hour: '14' },
    daliuren: { date: '2026-12-30', hour: '14' },
    tarot: { spread: '1' },
    chenggu: { date: '1990-08-16', hour: '9' },
    xiaoliuren: { mode: 'number', num1: '3', num2: '5', num3: '7' },
    fengshui: { date: '1990-08-16', gender: 'male' },
    match: { dateA: '1990-08-16', dateB: '1992-03-05' },
    mbti: { answers: mbtiAnswers },
    trend: { date: '1990-08-16', gender: 'male', toAge: '30' },
    numerology: { date: '1990-08-16' },
    xuankong: { year: '2026', sitting: '子', facing: '', birthDate: '', gender: 'male' },
    verify: {},
    caliber: { date: '1990-08-16', hour: '10', minute: '30', gender: 'male', city: '成都' },
    trace: { date: '1990-08-16', hour: '10', minute: '30', gender: 'male', city: '成都' },
};

// ── 模拟表单控件值（经 collect 再交给 handler） ──
const mbtiForm = {};
for (let i = 1; i <= 24; i += 1) mbtiForm[`q${i}`] = i % 2 === 1 ? '0' : '1';
const formValues = {
    liuyao: { mode: 'numbers', date: '', nums: '7,8,7,9,8,7', coins: '', question: '' },
    meihua: { mode: 'time', date: '2026-12-30', hour: '14', num1: '', num2: '', question: '' },
    qimen: { date: '2026-12-30', hour: '14' },
    daliuren: { date: '2026-12-30', hour: '14' },
    tarot: { spread: '1', deck: 'major', date: '', question: '' },
    chenggu: { date: '1990-08-16', hour: '9' },
    xiaoliuren: { mode: 'number', date: '', hour: '', num1: '3', num2: '5', num3: '7', question: '' },
    fengshui: { date: '1990-08-16', gender: 'male', fortuneYear: '' },
    match: { dateA: '1990-08-16', hourA: '', labelA: '', dateB: '1992-03-05', hourB: '', labelB: '' },
    mbti: mbtiForm,
    trend: { date: '1990-08-16', hour: '', gender: 'male', toAge: '30' },
    numerology: { date: '1990-08-16' },
    xuankong: { year: '2026', sitting: '子', facing: '', birthDate: '', gender: 'male' },
    verify: {},
    caliber: { date: '1990-08-16', hour: '10', minute: '30', gender: 'male', city: '成都' },
    trace: { date: '1990-08-16', hour: '10', minute: '30', gender: 'male', city: '成都' },
};

let total = 0;
let failed = 0;
const failures = [];
function check(cond, label) {
    total += 1;
    if (!cond) {
        failed += 1;
        failures.push(label);
        console.log('  FAIL ' + label);
    }
}
function isPlainObject(v) {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
}

// ── 1. src/more.js handler ────────────────────────────────────────
console.log('== src/more.js handlers ==');
check(JSON.stringify(Object.keys(moreHandlers).sort()) === JSON.stringify(KEYS.slice().sort()),
    'moreHandlers 的 key 正好是 12 个规定模块（实际：' + Object.keys(moreHandlers).join(',') + '）');

const results = {};
for (const key of KEYS) {
    const fn = moreHandlers[key];
    check(typeof fn === 'function', `${key}: handler 是函数`);
    if (typeof fn !== 'function') continue;

    let result;
    let error;
    try { result = fn(handlerArgs[key]); } catch (e) { error = e; }
    check(!error, `${key}: 最小合法参数不抛错` + (error ? `（实际：${error.message}）` : ''));
    check(isPlainObject(result) && Object.keys(result).length > 0, `${key}: 返回非空对象`);
    if (result) results[key] = result;
}

// ── 2. web/more.js 结构 + collect 集成 + render ───────────────────
console.log('== web/more.js entries ==');

const UI = {
    esc(v) {
        return String(v === undefined || v === null ? '' : v).replace(/[&<>"']/g, (c) => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
        }[c]));
    },
    kv(k, v) { return `<div class="kv"><b>${UI.esc(k)}</b>${UI.esc(v)}</div>`; },
    card(title, body) { return `<div class="card"><h2>${UI.esc(title)}</h2>${body}</div>`; },
    pills(list, cls) {
        return (list || []).map((x) => `<span class="pill ${cls || ''}">${UI.esc(x)}</span>`).join('');
    },
    leadCard(title, big, lines, note) {
        return `<div class="card lead"><div class="lead-title">${UI.esc(title)}</div>` +
            `<div class="lead-big">${UI.esc(big)}</div>` +
            (lines || []).map((l) => `<p>${l}</p>`).join('') +
            `<div class="lead-note">${UI.esc(note)}</div></div>`;
    },
    details(title, body) {
        return `<details class="more"><summary>${UI.esc(title)}</summary>${body}</details>`;
    },
};

const windowShim = { XuanjiUI: UI };
const code = readFileSync(resolve(root, 'web/more.js'), 'utf8');
// eslint-disable-next-line no-new-func
new Function('window', code)(windowShim);
const entries = windowShim.XuanjiMore;

check(Array.isArray(entries), 'web/more.js 定义了 window.XuanjiMore 数组');
if (Array.isArray(entries)) {
    const keys = entries.map((e) => e && e.key);
    check(keys.length === 16, `XuanjiMore 有 16 条（实际 ${keys.length}）`);
    check(JSON.stringify(keys.slice().sort()) === JSON.stringify(KEYS.slice().sort()),
        'XuanjiMore 的 key 与 moreHandlers 完全一致（实际：' + keys.join(',') + '）');

    const byKey = new Map(entries.map((e) => [e.key, e]));
    const rendered = {};
    for (const key of KEYS) {
        const entry = byKey.get(key);
        check(!!entry, `${key}: XuanjiMore 里有条目`);
        if (!entry) continue;
        check(typeof entry.label === 'string' && entry.label.length > 0, `${key}: label 非空`);
        check(typeof entry.form === 'string' && entry.form.trim().length > 0, `${key}: form 非空`);
        check(/name="/.test(entry.form || '') || entry.noInput === true, `${key}: form 里的控件带 name`);
        check(typeof entry.render === 'function', `${key}: render 是函数`);
        check(typeof entry.collect === 'function', `${key}: collect 是函数`);

        // collect → handler 集成
        if (typeof entry.collect === 'function' && typeof moreHandlers[key] === 'function') {
            let collected;
            let err2;
            try {
                collected = entry.collect(formValues[key]);
                const again = moreHandlers[key](collected);
                check(isPlainObject(again) && Object.keys(again).length > 0, `${key}: collect 出来的 args 能跑通 handler`);
            } catch (e) { err2 = e; }
            check(!err2, `${key}: collect 不抛错` + (err2 ? `（实际：${err2.message}）` : ''));
            check(isPlainObject(collected), `${key}: collect 返回对象`);
        }

        // render(sampleResult)
        const sample = results[key];
        if (typeof entry.render === 'function' && sample) {
            let html;
            let err3;
            try { html = entry.render(sample); } catch (e) { err3 = e; }
            check(!err3, `${key}: render 不抛错` + (err3 ? `（实际：${err3.message}）` : ''));
            check(typeof html === 'string' && html.trim().length > 0, `${key}: render 返回非空字符串`);
            check(typeof html === 'string' && html.includes('card'), `${key}: render 结果含 card 样式`);
            check(typeof html === 'string' && html.includes('details'), `${key}: render 结果含可折叠细节`);
            if (typeof html === 'string') rendered[key] = html;
        } else {
            check(false, `${key}: 缺少 sample 结果或 render，无法验证`);
        }
    }

    // 大白话：这些术语第一次出现时必须带上白话注解，别让读者卡住。
    console.log('== 大白话注解 ==');
    const plainCases = [
        ['meihua', '你自己是「体」卦', '体卦/用卦 用「你自己 / 所问的事」说明'],
        ['meihua', '体用关系', '体用关系单独一行'],
        ['qimen', '领头的星（值符）', '值符 带白话'],
        ['qimen', '领头的门（值使）', '值使 带白话'],
        ['qimen', '旬空', '旬空 带白话'],
        ['daliuren', '四课＝把今天的日子和天盘对上号', '四课 带白话'],
        ['daliuren', '三传＝事情', '三传 带白话'],
        ['fengshui', '最旺', '吉星带白话（生气＝最旺）'],
        ['fengshui', '最凶', '凶星带白话（绝命＝最凶）'],
        ['match', '合得来的地方', '关系改写成「合得来/要磨合」'],
        ['match', '日主」＝八字里代表你自己的那个字', '日主/纳音 术语表'],
        ['trend', '日主（八字里代表你自己的那个字）', '日主 带白话'],
        ['trend', '格局＝传统命理给八字结构起的名字', '格局 带白话'],
        ['xuankong', '运盘＝时间，山盘＝人丁，向盘＝财', '三盘 带白话'],
    ];
    for (const [key, needle, label] of plainCases) {
        check((rendered[key] || '').includes(needle), `${key}: ${label}`);
    }
}

// ── 3. 报错路径：缺必填要抛中文错误，不能静默编造 ─────────────────
console.log('== error paths ==');
const shouldThrow = [
    ['qimen 缺时辰', () => moreHandlers.qimen({ date: '2026-12-30' })],
    ['liuyao 缺六个数', () => moreHandlers.liuyao({})],
    ['mbti 只答 5 题', () => moreHandlers.mbti({ answers: [0, 1, 0, 1, 0] })],
    ['tarot 三张牌没写问题', () => moreHandlers.tarot({ spread: '3' })],
    ['fengshui 缺性别', () => moreHandlers.fengshui({ date: '1990-08-16' })],
    ['trend 日期格式不对', () => moreHandlers.trend({ date: '1990/08/16', gender: 'male' })],
    ['numerology 缺日期', () => moreHandlers.numerology({})],
];
for (const [label, run] of shouldThrow) {
    let threw = false;
    let message = '';
    try { run(); } catch (e) { threw = true; message = e.message || ''; }
    check(threw, `${label}: 抛错`);
    check(threw && /[\u4e00-\u9fa5]/.test(message), `${label}: 错误信息是中文（实际：${message || '未抛错'}）`);
}

// ── 结果 ─────────────────────────────────────────────────────────
console.log('== 五格笔画（可选维度） ==');
{
    const { computeWuge } = await import('../engine/wuge.js');
    const single = computeWuge('林', '清');
    check(single.ok, '单姓单名可算');
    check(single.ok && single.grid.天格 === 9 && single.grid.人格 === 19 && single.grid.地格 === 12, '单姓单名：天格=姓+1、人格=姓+名、地格=名+1');
    check(single.ok && single.grid.外格 === 2 && single.grid.总格 === 19, '单姓单名：外格恒为 2、总格=姓+名');
    check(single.ok && single.sancai.天 === '水' && single.sancai.地 === '木', '三才按个位数取五行');

    const two = computeWuge('欧阳', '修');
    check(two.ok && two.grid.天格 === 14 && two.grid.人格 === 15 && two.grid.地格 === 10, '复姓单名：天格=姓两字之和、人格=姓末字+名');
    const twoTwo = computeWuge('欧阳', '修文');
    check(twoTwo.ok && twoTwo.grid.地格 === 13 && twoTwo.grid.外格 === 12 && twoTwo.grid.总格 === 27, '复姓双名：地格=名两字之和、外格=姓首字+名末字');

    const miss = computeWuge('王', '五');
    check(miss.ok === false && /未收录/.test(miss.reason || ''), '笔画表缺字如实标「未收录」');
    const bad = computeWuge('', '清');
    check(bad.ok === false, '缺姓返回不可算，不抛错');
}

console.log('== 起名：诗文出处与音韵提示 ==');
{
    const { assessName } = await import('../engine/name.js');
    const r = assessName({ surname: '林', givenName: '清' });
    check(Array.isArray(r.chars[0].poetry) && r.chars[0].poetry.length > 0, '字库内字带诗文出处');
    check(r.chars[0].poetry[0].l.includes('清'), '出处原句确实含该字');
    check(typeof r.chars[0].poetry[0].b === 'string' && r.chars[0].poetry[0].b.length > 0, '出处带书名');

    const sameTone = assessName({ surname: '张', givenName: '清' });
    check(sameTone.notes.some((n) => n.includes('声调')), '同声调时给出音韵提示');
    check(sameTone.notes.some((n) => n.includes('不作吉凶判断')), '音韵提示明确不作吉凶判断');
    check(sameTone.score === 0 && sameTone.verdict.verdict === '未评', '音韵提示不影响五行评分');

    const basis = r.chars[0].basis;
    check(basis === null || basis === 'radical', '五行口径只标 radical 或不标，不臆造依据');
    check(r.chars[0].wuxing === '水', '五行值本身未被改写');
}

// ── 用神：婚恋关键词要能定到六亲（男看妻财、女看官鬼） ──────────
console.log('== 用神：婚恋 ==');
{
    const { resolveYongShen } = await import('../engine/liuyao.js');
    const lines = [
        { idx: 1, name: '初爻', ganZhi: '庚子', liuqin: '父母', wangShuai: '旺', deLing: true, xunKong: false, chong: null, moving: false, isShi: false, isYing: false },
        { idx: 2, name: '二爻', ganZhi: '庚寅', liuqin: '妻财', wangShuai: '相', deLing: true, xunKong: false, chong: null, moving: false, isShi: false, isYing: false },
        { idx: 3, name: '三爻', ganZhi: '庚辰', liuqin: '妻财', wangShuai: '囚', deLing: false, xunKong: false, chong: null, moving: true, isShi: true, isYing: false },
        { idx: 4, name: '四爻', ganZhi: '丁亥', liuqin: '官鬼', wangShuai: '休', deLing: false, xunKong: false, chong: null, moving: false, isShi: false, isYing: false },
        { idx: 5, name: '五爻', ganZhi: '丁酉', liuqin: '父母', wangShuai: '死', deLing: false, xunKong: false, chong: null, moving: false, isShi: false, isYing: false },
        { idx: 6, name: '上爻', ganZhi: '丁未', liuqin: '妻财', wangShuai: '囚', deLing: false, xunKong: false, chong: null, moving: false, isShi: false, isYing: true },
    ];
    const y = resolveYongShen('是否有姻缘', lines, { shi: 3, ying: 6 });
    check(y.found === true, '「是否有姻缘」能定用神（不再返回没定位出来）');
    check(y.targets.includes('妻财') && y.targets.includes('官鬼'), '婚恋并列妻财与官鬼，不替用户选性别');
    check(/男问以妻财/.test(y.note) && /女问以官鬼/.test(y.note), '用神说明里写明男看妻财、女看官鬼');
    const noQ = resolveYongShen('', lines, { shi: 3, ying: 6 });
    check(noQ.found === false, '没写问题仍然不猜用神');
}

// ── 结果 ─────────────────────────────────────────────────────────
console.log(`more: ${total - failed}/${total} passed`);
if (failed > 0) {
    console.log('失败项：');
    for (const f of failures) console.log('  - ' + f);
    process.exit(1);
}
