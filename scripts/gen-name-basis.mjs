// 生成 engine/name-basis.js：给五行字库逐字标「偏旁口径」依据（只标能由偏旁判定的字，其余不猜）。
// 用法：node scripts/gen-name-basis.mjs /path/to/PiPiName/data/chaizi-ft.dat
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHAR_WUXING } from '../engine/name.js';

const src = process.argv[2];
if (!src) { console.error('用法：node scripts/gen-name-basis.mjs <chaizi-ft.dat>'); process.exit(1); }

const cz = new Map();
for (const line of fs.readFileSync(src, 'utf8').split('\n')) {
    const p = line.split('\t');
    if (p.length < 2) continue;
    const c = p[0].trim();
    if (c.length !== 1) continue;
    const comps = p.slice(1).join(' ').split(/\s+/).filter(Boolean);
    if (!cz.has(c)) cz.set(c, comps);
}

// 偏旁 → 五行（只用无争议的部件；日/月/玉等有歧义的部件不列入）
const RADICAL = {
    水: ['氵', '水', '冫', '雨'],
    木: ['木', '艹', '竹', '禾', '米', '林'],
    火: ['火', '灬'],
    土: ['土', '山', '石', '田', '阝'],
    金: ['钅', '金', '刂', '刀', '王', '玉', '言', '讠'],
};

const basis = {};
let radical = 0, conflict = 0, ambiguous = 0, none = 0, missing = 0;
const conflicts = [];
for (const [ch, wx] of Object.entries(CHAR_WUXING)) {
    const comps = cz.get(ch);
    if (!comps) { missing++; continue; }
    const hits = Object.entries(RADICAL).filter(([, list]) => comps.some((c) => list.includes(c)));
    if (hits.length === 1) {
        if (hits[0][0] === wx) { basis[ch] = 'radical'; radical++; }
        else { conflict++; conflicts.push(`${ch}（表 ${wx}／偏旁 ${hits[0][0]}）`); }
    } else if (hits.length > 1) ambiguous++;
    else none++;
}

const out = `// 由 scripts/gen-name-basis.mjs 生成，勿手改。
// 五行字库逐字口径：'radical' = 偏旁可判定且与表一致；未列出的字 = 原引擎字义口径（未归一，不猜）。
export const NAME_BASIS = ${JSON.stringify(basis, null, 0)};

export const NAME_BASIS_STATS = ${JSON.stringify({ total: Object.keys(CHAR_WUXING).length, radical, conflict, ambiguous, none, missing, conflicts })};
`;
const target = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'engine', 'name-basis.js');
fs.writeFileSync(target, out);
console.log(`写入 engine/name-basis.js：偏旁可判 ${radical} 字，冲突 ${conflict} 字，歧义 ${ambiguous}，无偏旁 ${none}，拆字表缺 ${missing}`);
if (conflicts.length) console.log('冲突：' + conflicts.join('、'));
