import { computeBazi } from '../../engine/bazi.js';
import { resolveBirthTime } from '../../engine/birth-time.js';
import { caliberReport } from '../../engine/caliber.js';
import { shadowId } from '../../engine/shadow-id.js';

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

export default function caliber(args) {
        const d = parseDate(args.date, '出生日期');
        const hour = hourOf(args, 'hour', '出生时辰');
        if (hour === undefined) throw new Error('请选择出生时辰（0–23 时）');
        const minute = num(args.minute, '分钟') ?? 0;
        const gender = genderOf(args.gender);
        const city = str(args.city);
        if (!city) throw new Error('请选择出生地城市（真太阳时校正需要经度）');

        const base = { ...d, hour, minute, gender, calendar: 'solar', isLeapMonth: false, applyDST: true };
        const variant = { ...base, city };
        // 引擎本身按传入的钟面时间排盘，真太阳时要靠统一时间管线先算出来再喂进去。
        const compute = (p) => {
            const rt = resolveBirthTime(p);
            const input = {
                year: rt.solar.year, month: rt.solar.month, day: rt.solar.day,
                ...(rt.timeKnown ? { hour: rt.hour, minute: rt.minute } : {}),
                gender: p.gender, calendar: 'solar', isLeapMonth: false,
            };
            return computeBazi(input, { dayunCount: 8, ziShi: 1 });
        };
        const fields = ['pillars.year.ganZhi', 'pillars.month.ganZhi', 'pillars.day.ganZhi', 'pillars.hour.ganZhi', 'dayMaster.gan', 'wuxing.summary'];
        const rep = caliberReport(compute, base, variant, fields, shadowId);
        const rt = resolveBirthTime(variant);
        return {
            ...rep,
            city,
            trueSolar: {
                solar: `${rt.solar.year}-${String(rt.solar.month).padStart(2, '0')}-${String(rt.solar.day).padStart(2, '0')}`,
                hour: rt.hour, minute: rt.minute, notes: rt.notes,
            },
            clock: { date: `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`, hour, minute },
        };
}
