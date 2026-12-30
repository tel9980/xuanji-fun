// 生成 engine/poetry-index.js：从 PiPiName 的诗文数据里，为起名字库的每个字抽 1–3 条可考出处。
// 用法：node scripts/gen-poetry-index.mjs /path/to/PiPiName/data
// 数据来源：https://github.com/NanBox/PiPiName（MIT）。唐诗/宋诗/宋词原文为繁体，按字面匹配，
// 引用时保留原文（不做繁简转换，避免改字）。
import fs from 'node:fs';
import path from 'node:path';
import { CHAR_WUXING, CANDIDATE_CHARS } from '../engine/name.js';

const dir = process.argv[2];
if (!dir) { console.error('缺少 PiPiName/data 目录'); process.exit(1); }
const need = new Set([...Object.keys(CHAR_WUXING), ...CANDIDATE_CHARS.map((x) => x.c)]);

// 取源顺序：诗经/楚辞/论语/周易（简体）优先，再唐诗/宋词/宋诗
const sources = [];
const push = (book, items) => sources.push({ book, items });

for (const f of ['诗经.json', '论语.json']) {
    const p = path.join(dir, f);
    if (!fs.existsSync(p)) continue;
    const arr = JSON.parse(fs.readFileSync(p, 'utf8'));
    const items = [];
    for (const it of arr) {
        const lines = it.content || it.paragraphs || (it.text ? [it.text] : []);
        for (const line of lines) items.push({ t: it.title || it.chapter || '', a: it.author || '', l: String(line) });
    }
    push(f.replace('.json', ''), items);
}
const txt = (f, book) => {
    const p = path.join(dir, f);
    if (!fs.existsSync(p)) return;
    const lines = fs.readFileSync(p, 'utf8').split('\n').filter((x) => x.trim());
    push(book, lines.map((l) => ({ t: '', a: '', l: l.trim() })));
};
txt('楚辞.txt', '楚辞');
txt('周易.txt', '周易');

const dirs = [['唐诗', '唐诗'], ['宋词', '宋词'], ['宋诗', '宋诗']];
for (const [d, book] of dirs) {
    const p = path.join(dir, d);
    if (!fs.existsSync(p)) continue;
    const items = [];
    for (const f of fs.readdirSync(p).filter((x) => x.endsWith('.json')).sort()) {
        const arr = JSON.parse(fs.readFileSync(path.join(p, f), 'utf8'));
        for (const it of arr) {
            const lines = it.paragraphs || it.content || [];
            for (const line of lines) items.push({ t: it.title || it.rhythmic || '', a: it.author || '', l: String(line) });
        }
    }
    push(book, items);
}

// 每字最多 3 条，跨源取
const index = {};
for (const ch of need) {
    const hits = [];
    for (const s of sources) {
        for (const it of s.items) {
            if (!it.l.includes(ch)) continue;
            // 截到包含该字的那一句（按标点切）
            const parts = it.l.split(/[。！？!?；;]/).filter((x) => x.includes(ch));
            const sent = (parts[0] || it.l).trim();
            let line = sent.length > 40 ? sent.slice(Math.max(0, sent.indexOf(ch) - 12), sent.indexOf(ch) + 28) : sent;
            if (line.length < 4 || /^[”"'「（(，。！？]/.test(line)) continue;
            hits.push({ b: s.book, t: it.t.slice(0, 20), a: it.a.slice(0, 12), l: line });
            break;
        }
        if (hits.length >= 2) break;
    }
    if (hits.length) index[ch] = hits;
}

const keys = Object.keys(index).sort((a, b) => a.codePointAt(0) - b.codePointAt(0));
const body = keys.map((k) => `${JSON.stringify(k)}:${JSON.stringify(index[k])}`).join(',\n');
fs.writeFileSync('engine/poetry-index.js',
`// 由 scripts/gen-poetry-index.mjs 从 PiPiName 诗文数据生成（MIT）。原文为繁体，按字面匹配，引用保留原文。
export const POETRY_INDEX = {\n${body}\n};\n`);
const missing = [...need].filter((c) => !index[c]);
console.log(`写入 engine/poetry-index.js：${keys.length} 字有出处，缺 ${missing.length} 字（${missing.join('')}）`);
console.log(`文件大小 ${(fs.statSync('engine/poetry-index.js').size / 1024).toFixed(1)}KB`);
