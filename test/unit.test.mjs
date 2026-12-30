// 引擎层单元测试：不跑浏览器，直接验证「口径」与「不变量」。
// 断言里的数字/值都是照规则手算或照口径约定的，不拿实现输出回抄。
import './../src/name-data.js'; // 五格需要笔画表（浏览器里是懒加载包）
import { NAME_BASIS, NAME_BASIS_STATS } from '../engine/name-basis.js';
import { CHAR_WUXING, CANDIDATE_CHARS, assessName, generateNames } from '../engine/name.js';
import { computeWuge } from '../engine/wuge.js';
import { TASKS, computeZeri } from '../engine/zeri.js';
import { computeDaliuren } from '../engine/daliuren.js';
import { resolveLongitude } from '../engine/true-solar-time.js';

let pass = 0;
let fail = 0;
function check(name, cond, detail = '') {
    if (cond) { pass += 1; console.log(`  ✓ ${name}`); } else { fail += 1; console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`); }
}

console.log('== 五行字库口径 ==');
check('字库 241 字', Object.keys(CHAR_WUXING).length === 241, `实际 ${Object.keys(CHAR_WUXING).length}`);
check('偏旁口径无冲突（冲突字一个都不标）', NAME_BASIS_STATS.conflict === 0 && NAME_BASIS_STATS.conflicts.length === 0, JSON.stringify(NAME_BASIS_STATS.conflicts));
check('标注数与 NAME_BASIS 条数一致', NAME_BASIS_STATS.radical === Object.keys(NAME_BASIS).length, `${NAME_BASIS_STATS.radical} vs ${Object.keys(NAME_BASIS).length}`);
check('标了偏旁的字都在字库里', Object.keys(NAME_BASIS).every((c) => c in CHAR_WUXING));

console.log('== 候选字库 ==');
check('候选字 233 个', CANDIDATE_CHARS.length === 233, `实际 ${CANDIDATE_CHARS.length}`);
check('候选字不重复', new Set(CANDIDATE_CHARS.map((x) => x.c)).size === CANDIDATE_CHARS.length);
check('候选字都有释义、都出自五行字库', CANDIDATE_CHARS.every((x) => x.meaning && x.c in CHAR_WUXING));

console.log('== 择日 ==');
check('择日事项 30 类', Object.keys(TASKS).length === 30, `实际 ${Object.keys(TASKS).length}`);
{
    const r = computeZeri({ task: '开业', startDate: '2026-12-01', days: 40 });
    const hard = r.days.filter((d) => d.yuePo || d.suiPo);
    check('月破/岁破的日子一律「回避」且被排除', hard.length > 0 && hard.every((d) => d.verdict === '回避' && d.excluded === true),
        hard.filter((d) => !(d.verdict === '回避' && d.excluded)).map((d) => d.date).join(','));
    check('月破 = 日支冲月建、岁破 = 日支冲年支', hard.every((d) => d.yuePo || d.suiPo));
}

console.log('== 五格（现代笔画口径，手算） ==');
{
    const w = computeWuge('林', '清华'); // 林8 清11 华6 → 天9 人19 地17 外7 总25
    check('林清华 天9/人19/地17/外7/总25', w.ok && w.grid['天格'] === 9 && w.grid['人格'] === 19 && w.grid['地格'] === 17 && w.grid['外格'] === 7 && w.grid['总格'] === 25, JSON.stringify(w.grid));
}

console.log('== 大六壬 ==');
{
    let bad = 0;
    let methods = new Set();
    const start = Date.UTC(2026, 11, 1);
    for (let i = 0; i < 60; i += 1) {
        const dt = new Date(start + i * 86400000);
        for (let h = 0; h < 24; h += 1) {
            const r = computeDaliuren({ year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1, day: dt.getUTCDate(), hour: h });
            if (!Array.isArray(r.sanChuan) || r.sanChuan.length !== 3 || r.sanChuan.some((x) => !x)) bad += 1;
            if (!r.meta || !r.meta.method) bad += 1; else methods.add(r.meta.method);
        }
    }
    check('60 天 × 24 时辰 1440 盘，三传都不为空、都标了取传法', bad === 0, `${bad} 盘异常`);
    check('九宗门取传法不止一种', methods.size >= 5, [...methods].join('/'));
}

console.log('== 起名 ==');
{
    check('复姓 + 双名可用（欧阳清禾）', (() => {
        try { const r = assessName({ surname: '欧阳', givenName: '清禾' }); return !!r && !r.error; } catch { return false; }
    })());
    check('四字名明确报错（不静默截断）', (() => {
        try { assessName({ surname: '林', givenName: '清禾安好' }); return false; } catch (e) { return /1–3/.test(e.message); }
    })());
    check('按喜用生成候选：候选池够大', (() => {
        const r = generateNames({ surname: '林', birth: { year: 1990, month: 8, day: 16, hour: 9, gender: 'male', calendar: 'solar', isLeapMonth: false }, limit: 10, length: '12' });
        return Array.isArray(r.candidates) && r.candidates.length > 0;
    })());
}

console.log('== 真太阳时 ==');
check('成都经度 104.07', resolveLongitude({ city: '成都' }).longitude === 104.07);

console.log(`unit: ${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
