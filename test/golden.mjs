// golden 快照测试：引擎输出必须逐字节稳定（确定性排盘的核心承诺）。
// 用法：node test/golden.mjs            比对
//       node test/golden.mjs --update   重写快照（确认是有意改动后再跑）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeAlmanac } from '../engine/almanac.js';
import { computeBazi } from '../engine/bazi.js';
import { computeZeri } from '../engine/zeri.js';
import { assessName, generateNames } from '../engine/name.js';
import { computeZiwei } from '../engine/ziwei.js';
import { computeDaliuren } from '../engine/daliuren.js';
import { STROKES } from '../engine/strokes.js';
import { PINYIN } from '../engine/pinyin.js';
import { POETRY_INDEX } from '../engine/poetry-index.js';

// 起名数据在浏览器里是懒加载包，node 快照测试里直接挂上
globalThis.__XJ_NAME_DATA__ = { strokes: STROKES, pinyin: PINYIN, poetry: POETRY_INDEX };

const here = path.dirname(fileURLToPath(import.meta.url));
const snapFile = path.join(here, 'golden.json');

const birth = { year: 1990, month: 8, day: 16, hour: 10, minute: 0, gender: 'male', calendar: 'solar' };

const cases = {
    'almanac-2026-12-30': () => computeAlmanac('2026-12-30'),
    'almanac-1990-08-16': () => computeAlmanac('1990-08-16'),
    'bazi-1990-08-16-10-male': () => computeBazi(birth, { dayunCount: 8, ziShi: 1 }),
    'bazi-lunar-1990-06-26': () => computeBazi({ ...birth, calendar: 'lunar', day: 26 }, { dayunCount: 8, ziShi: 1 }),
    'zeri-marry-30d': () => computeZeri({ task: '嫁娶', days: 30, startDate: '2026-12-30' }),
    'zeri-move-30d': () => computeZeri({ task: '搬家', days: 30, startDate: '2026-12-30' }),
    'name-assess-linqinghe': () => assessName({ surname: '林', givenName: '清禾' }),
    'name-gen-lin': () => generateNames({ surname: '林', birth, limit: 5, length: '12' }),
    'name-gen-lin-3char': () => generateNames({ surname: '林', birth, limit: 5, length: '3' }),
    'ziwei-1990-08-16-10-male': () => computeZiwei(birth),
    // 回归：月将 < 占时 时曾因负数取余取到 undefined（heaven 缺项、四课无上神）
    'daliuren-2026-12-30-14': () => computeDaliuren({ year: 2026, month: 12, day: 30, hour: 14 }),
};

const out = {};
for (const [k, fn] of Object.entries(cases)) out[k] = fn();

if (process.argv.includes('--update') || !fs.existsSync(snapFile)) {
    fs.writeFileSync(snapFile, JSON.stringify(out, null, 1));
    console.log(`golden: 已写入快照 ${Object.keys(out).length} 组 → test/golden.json`);
    process.exit(0);
}

const prev = JSON.parse(fs.readFileSync(snapFile, 'utf8'));
// meta.isToday 依赖「今天」是哪天，不是引擎确定性输出，比对时统一抹掉
const norm = (o) => {
    if (o && o.meta && typeof o.meta === 'object' && 'isToday' in o.meta) {
        const c = { ...o, meta: { ...o.meta } };
        delete c.meta.isToday;
        return c;
    }
    return o;
};
let bad = 0;
for (const k of Object.keys(cases)) {
    const a = JSON.stringify(norm(prev[k]));
    const b = JSON.stringify(norm(out[k]));
    if (a === b) continue;
    bad++;
    console.error(`FAIL: ${k} 输出发生变化`);
    if (a === undefined) { console.error('  （快照里没有这一组，请跑 --update 补上）'); continue; }
    // 找出第一处不同
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    console.error(`  首个差异位置 ${i}：\n    快照: …${a.slice(Math.max(0, i - 60), i + 60)}\n    现在: …${b.slice(Math.max(0, i - 60), i + 60)}`);
}
if (bad) { console.error(`golden: ${bad} 组不一致`); process.exit(1); }
console.log(`golden: ${Object.keys(cases).length} 组全部一致`);
