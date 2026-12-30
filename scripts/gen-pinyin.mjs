// 生成 engine/pinyin.js：起名字库 + 常见姓氏的拼音与声调（用于「读起来顺不顺」的确定性提示，不作吉凶判断）。
// 用法：node scripts/gen-pinyin.mjs   （需要 devDependency pinyin-pro）
import fs from 'node:fs';
import { pinyin } from 'pinyin-pro';
import { STROKES } from '../engine/strokes.js';

const chars = Object.keys(STROKES);
const out = {};
for (const ch of chars) {
    const arr = pinyin(ch, { type: 'array', toneType: 'num' });
    const first = arr && arr[0] ? String(arr[0]) : '';
    const m = first.match(/^([a-zü]+)(\d)?$/i);
    if (!m) continue;
    out[ch] = { p: m[1].toLowerCase(), t: m[2] ? Number(m[2]) : 0 };
}
const keys = Object.keys(out).sort((a, b) => a.codePointAt(0) - b.codePointAt(0));
const body = keys.map((k) => `${JSON.stringify(k)}:${JSON.stringify(out[k])}`).join(',');
fs.writeFileSync('engine/pinyin.js',
`// 由 scripts/gen-pinyin.mjs 生成（pinyin-pro，MIT）。只收本字库与常见姓氏；声调 0 = 轻声。
export const PINYIN = {${body}};\n`);
console.log(`写入 engine/pinyin.js：${keys.length} 字，${(fs.statSync('engine/pinyin.js').size / 1024).toFixed(1)}KB`);
