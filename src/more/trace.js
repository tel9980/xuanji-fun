import { computeBazi } from '../../engine/bazi.js';
import { resolveBirthTime } from '../../engine/birth-time.js';
import { withTrace } from '../../engine/trace.js';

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

export default function trace(args) {
        const d = parseDate(args.date, '出生日期');
        const hour = hourOf(args, 'hour', '出生时辰');
        if (hour === undefined) throw new Error('请选择出生时辰（0–23 时）');
        const minute = num(args.minute, '分钟') ?? 0;
        const gender = genderOf(args.gender);
        const city = str(args.city);
        const raw = {
            ...d, hour, minute, gender, calendar: 'solar', isLeapMonth: false, applyDST: true,
            ...(city ? { city } : {}),
        };
        const { value, trace } = withTrace('bazi', (t) => {
            const rt = resolveBirthTime(raw);
            t.step('出生时间归一',
                '公历/农历归一 → 夏令时校正 → 真太阳时校正（给了城市才做）',
                { 钟面: `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')} ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`, 城市: city || '（未给）' },
                { 公历: `${rt.solar.year}-${String(rt.solar.month).padStart(2, '0')}-${String(rt.solar.day).padStart(2, '0')}`, 时辰: rt.hour === null ? '未知' : `${String(rt.hour).padStart(2, '0')}:${String(rt.minute).padStart(2, '0')}`, 口径说明: rt.notes });

            const res = computeBazi({
                year: rt.solar.year, month: rt.solar.month, day: rt.solar.day,
                ...(rt.timeKnown ? { hour: rt.hour, minute: rt.minute } : {}),
                gender, calendar: 'solar', isLeapMonth: false,
            }, { dayunCount: 8, ziShi: 1 });

            t.step('四柱排定',
                '年柱以立春为界、月柱以节气为界、日柱按干支纪日（23:00 后按次日）、时柱按五鼠遁',
                { 日主: res.dayMaster.gan, 时辰: res.meta.timeZhi || '未知' },
                { 年柱: res.pillars.year.ganZhi, 月柱: res.pillars.month.ganZhi, 日柱: res.pillars.day.ganZhi, 时柱: res.pillars.hour ? res.pillars.hour.ganZhi : '（时辰未知，不排）' });

            t.step('五行计数', '天干五行 + 地支本气五行（藏干不计入主计数）', { 四柱: Object.keys(res.pillars).map((k) => res.pillars[k].ganZhi) }, res.wuxing.counts);

            t.step('旺衰与格局', '月令得时、通根得地、干支帮扶综合判定', { 日主: res.dayMaster.gan + res.dayMaster.wuxing, 月令: res.pillars.month.zhi }, { 旺衰: res.strength && res.strength.level, 格局: res.geju && res.geju.name });

            t.step('起运', '阳男阴女顺行、阴男阳女逆行；出生到最近节气的天数 3 天折 1 年', { 年干阴阳: res.pillars.year.yinYang, 性别: gender === 'male' ? '男' : '女' }, res.qiYun);

            t.step('大运', '由月柱按顺逆排出，每步 10 年', { 月柱: res.pillars.month.ganZhi }, res.daYun.map((x) => `${x.ganZhi}（${x.startAge} 岁起，${x.startYear}–${x.endYear}）`));

            return res;
        });
        return {
            trace,
            result: {
                meta: value.meta, pillars: value.pillars, dayMaster: value.dayMaster,
                wuxing: value.wuxing, strength: value.strength, geju: value.geju,
                qiYun: value.qiYun, daYun: value.daYun, disclaimer: value.disclaimer,
            },
        };
}
