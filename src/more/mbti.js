import { computeMbti } from '../../engine/mbti.js';

// src/more.js — 「更多」页的 12 个确定性引擎 handler。
// 约定：每个 handler 接收表单来的字符串 args，返回引擎 compute 的原始结果对象；
// 出错直接 throw Error(中文说明)，由 app.js 统一包装成 { ok:false, error }。


/** 统一把表单值转成去空白的字符串（null/undefined → ''）。 */
function str(v) {
    return v === undefined || v === null ? '' : String(v).trim();
}

/** 空串 → undefined；否则转成有限数字，非法则报错。 */
function num(v, label = '数值') {
    const s = str(v);
    if (s === '') return undefined;
    const n = Number(s);
    if (!Number.isFinite(n)) throw new Error(`${label}必须是数字，收到「${s}」`);
    return n;
}

/** 把 YYYY-MM-DD 拆成 { year, month, day }；缺失或格式不对直接报错。 */
function parseDate(v, label = '日期') {
    const s = str(v);
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
    if (!m) throw new Error(`请填写${label}（格式 YYYY-MM-DD），收到「${s || '空'}」`);
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) throw new Error(`${label}不合法：${s}`);
    return { year, month, day };
}

/** 时辰小时（0–23 整数）；空 → undefined。 */
function hourOf(args, key = 'hour', label = '时辰') {
    const n = num(args[key], label);
    if (n === undefined) return undefined;
    if (!Number.isInteger(n) || n < 0 || n > 23) {
        throw new Error(`${label}必须是 0–23 的整数（0 点算子时），收到「${str(args[key])}」`);
    }
    return n;
}

/** 性别：只认 male/female。 */
function genderOf(v) {
    const s = str(v);
    if (s === 'male' || s === 'female') return s;
    throw new Error('请选择性别（男命女命的算法不同，不能缺省）');
}

/** 必填数字（正整数）。 */
function requireNum(v, label) {
    const n = num(v, label);
    if (n === undefined) throw new Error(`请填写${label}`);
    return n;
}

export default function mbti(args) {
        let answers;
        if (Array.isArray(args.answers)) {
            answers = args.answers.map((x, i) => {
                const s = str(x);
                if (s === '') throw new Error(`第 ${i + 1} 题还没选：24 题都要二选一`);
                if (s !== '0' && s !== '1') throw new Error(`第 ${i + 1} 题的选项非法（应为 0 或 1）`);
                return Number(s);
            });
        } else {
            answers = [];
            for (let i = 1; i <= 24; i += 1) {
                const v = str(args[`q${i}`]);
                if (v === '') throw new Error(`第 ${i} 题还没选：24 题都要二选一`);
                if (v !== '0' && v !== '1') throw new Error(`第 ${i} 题的选项非法（应为 0 或 1）`);
                answers.push(Number(v));
            }
        }
        if (answers.length !== 24) throw new Error(`MBTI 问卷要答满 24 题，收到 ${answers.length} 题`);
        if (answers.some((x) => x !== 0 && x !== 1)) throw new Error('MBTI 每道题只能是 0（A）或 1（B）');
        return computeMbti({ answers });
}
