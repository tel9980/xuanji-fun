// src/more.js — 「更多」页的 12 个确定性引擎 handler。
// 约定：每个 handler 接收表单来的字符串 args，返回引擎 compute 的原始结果对象；
// 出错直接 throw Error(中文说明)，由 app.js 统一包装成 { ok:false, error }。

import { computeLiuyao } from '../engine/liuyao.js';
import { computeMeihua } from '../engine/meihua.js';
import { computeQimen } from '../engine/qimen.js';
import { computeDaliuren } from '../engine/daliuren.js';
import { computeTarot } from '../engine/tarot.js';
import { computeChenggu } from '../engine/chenggu.js';
import { computeXiaoliuren } from '../engine/xiaoliuren.js';
import { computeFengshui } from '../engine/fengshui.js';
import { computeMatch } from '../engine/match.js';
import { computeMbti } from '../engine/mbti.js';
import { computeTrend } from '../engine/trend.js';
import { computeNumerology } from '../engine/numerology.js';
import { computeXuanKong, computeFengshuiAdvise } from '../engine/fengshui.js';
import { computeBazi } from '../engine/bazi.js';
import { resolveBirthTime } from '../engine/birth-time.js';
import { runVerification, summarize } from '../engine/verify.js';
import { caliberReport } from '../engine/caliber.js';
import { withTrace } from '../engine/trace.js';
import { shadowId } from '../engine/shadow-id.js';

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

export const moreHandlers = {
    // ── 六爻：报六个数或掷币记录起卦 ──
    liuyao(args) {
        const mode = str(args.mode) === 'coins' ? 'coins' : 'numbers';
        const question = str(args.question);
        const date = str(args.date);
        const input = {
            mode,
            question: question || undefined,
            date: date || undefined,
            calendar: 'solar',
            isLeapMonth: false,
        };
        if (mode === 'coins') {
            const coins = str(args.coins);
            if (!coins) throw new Error('请填写六次掷币记录（每次三枚，共 18 个「背/字」，如「背背背 背背字 …」）');
            input.coins = coins;
        } else {
            const nums = str(args.nums);
            if (!nums) throw new Error('请填写六个爻数（6/7/8/9，自下而上：初爻→上爻，如「7 8 7 9 8 7」）');
            input.nums = nums;
        }
        return computeLiuyao(input);
    },

    // ── 梅花易数：时间起卦 / 报两个数起卦 ──
    meihua(args) {
        const mode = str(args.mode) === 'number' ? 'number' : 'time';
        const question = str(args.question);
        const input = { mode, question: question || undefined };
        if (mode === 'number') {
            input.num1 = requireNum(args.num1, '第一个数');
            input.num2 = requireNum(args.num2, '第二个数');
            const h = hourOf(args, 'hourForNumber', '时辰') ?? hourOf(args, 'hour', '时辰');
            if (h !== undefined) input.hourForNumber = h;
        } else {
            input.date = str(args.date) || undefined;
            const h = hourOf(args, 'hour', '时辰');
            if (h !== undefined) input.hour = h;
        }
        return computeMeihua(input);
    },

    // ── 奇门遁甲：时家转盘，时辰必填 ──
    qimen(args) {
        const d = parseDate(args.date, '起局日期');
        const h = hourOf(args, 'hour', '起局时辰');
        if (h === undefined) throw new Error('奇门遁甲按「时干支」排盘，必须填写起局时辰（0–23）');
        return computeQimen({ ...d, hour: h, calendar: 'solar', isLeapMonth: false });
    },

    // ── 大六壬：天地盘 + 四课 + 贼克初传（实验性） ──
    daliuren(args) {
        const d = parseDate(args.date, '占测日期');
        const h = hourOf(args, 'hour', '占测时辰');
        if (h === undefined) throw new Error('大六壬按「占时」起盘，必须填写占测时辰（0–23）');
        return computeDaliuren({ ...d, hour: h, calendar: 'solar', isLeapMonth: false });
    },

    // ── 塔罗：1/3/5 张牌阵 ──
    tarot(args) {
        const raw = str(args.spread);
        const spread = raw === '' ? 1 : Number(raw);
        if (spread !== 1 && spread !== 3 && spread !== 5) {
            throw new Error('牌阵只能选 1 张（每日一牌）、3 张（三牌阵）或 5 张（五牌阵）');
        }
        const question = str(args.question);
        if (spread !== 1 && !question) throw new Error('三牌阵/五牌阵需要先写下你问的问题');
        const deck = str(args.deck) === 'full' ? 'full' : 'major';
        const date = str(args.date);
        return computeTarot({
            spread,
            deck,
            question: question || undefined,
            date: date || undefined,
        });
    },

    // ── 称骨：农历年/月/日/时骨重求和，时辰必填 ──
    chenggu(args) {
        const d = parseDate(args.date, '出生日期');
        const h = hourOf(args, 'hour', '出生时辰');
        const hourZhi = str(args.hourZhi);
        if (h === undefined && !hourZhi) {
            throw new Error('称骨需要出生时辰：请填小时（0–23）或直接选时辰地支');
        }
        return computeChenggu({
            ...d,
            hour: h,
            hourZhi: hourZhi || undefined,
            calendar: 'solar',
            isLeapMonth: false,
        });
    },

    // ── 小六壬：月/日/时掐指，或报三个数 ──
    xiaoliuren(args) {
        const mode = str(args.mode) === 'number' ? 'number' : 'time';
        const question = str(args.question);
        const input = { mode, question: question || undefined };
        if (mode === 'number') {
            input.num1 = requireNum(args.num1, '第一个数（1–99）');
            input.num2 = requireNum(args.num2, '第二个数（1–99）');
            input.num3 = requireNum(args.num3, '第三个数（1–99）');
        } else {
            const date = str(args.date);
            const h = hourOf(args, 'hour', '时辰');
            if (date) {
                if (h === undefined) {
                    throw new Error('指定了日期就必须同时选时辰：小六壬按「月→日→时」掐指，缺时辰同一天的结果会完全一样');
                }
                input.date = date;
                input.hour = h;
            } else if (h !== undefined) {
                input.hour = h;
            }
        }
        return computeXiaoliuren(input);
    },

    // ── 风水：八宅命卦（默认 natal 路径） ──
    fengshui(args) {
        const d = parseDate(args.date, '出生日期');
        const gender = genderOf(args.gender);
        const input = { ...d, gender, calendar: 'solar', isLeapMonth: false };
        const fortuneYear = num(args.fortuneYear, '流年年份');
        if (fortuneYear !== undefined) {
            if (!Number.isInteger(fortuneYear)) throw new Error('流年年份必须是整数，如 2026');
            input.fortuneYear = fortuneYear;
        }
        return computeFengshui(input);
    },

    // ── 八字合盘：双方出生年月日（时辰可选） ──
    match(args) {
        const da = parseDate(args.dateA, '甲方出生日期');
        const db = parseDate(args.dateB, '乙方出生日期');
        const a = { ...da, calendar: 'solar', isLeapMonth: false };
        const b = { ...db, calendar: 'solar', isLeapMonth: false };
        const ha = hourOf(args, 'hourA', '甲方出生时辰');
        const hb = hourOf(args, 'hourB', '乙方出生时辰');
        if (ha !== undefined) a.hour = ha;
        if (hb !== undefined) b.hour = hb;
        const labelA = str(args.labelA);
        const labelB = str(args.labelB);
        if (labelA) a.label = labelA;
        if (labelB) b.label = labelB;
        return computeMatch({ a, b, ziShi: 1 });
    },

    // ── MBTI：24 题二选一，0=A / 1=B ──
    mbti(args) {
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
    },

    // ── 运势曲线：人生 K 线（大运 + 流年十神简化计分） ──
    trend(args) {
        const d = parseDate(args.date, '出生日期');
        const gender = genderOf(args.gender);
        const input = { ...d, gender, calendar: 'solar', isLeapMonth: false };
        const h = hourOf(args, 'hour', '出生时辰');
        if (h !== undefined) input.hour = h;
        const toAge = num(args.toAge, '看到多少岁');
        if (toAge !== undefined) {
            if (!Number.isInteger(toAge) || toAge < 10 || toAge > 100) {
                throw new Error('「看到多少岁」必须是 10–100 的整数');
            }
            input.toAge = toAge;
        }
        return computeTrend(input);
    },

    // ── 数字能量：生命路径数 / 生日数 / 态度数 ──
    numerology(args) {
        const d = parseDate(args.date, '出生日期');
        return computeNumerology(d);
    },

    // ── 玄空飞星：九运山向盘（运盘 / 山盘 / 向盘 + 格局判定） ──
    xuankong(args) {
        const year = num(args.year, '年份') ?? new Date().getFullYear();
        if (!Number.isInteger(year) || year < 1900 || year > 2200) throw new Error('年份需为 1900–2200 的整数');
        const sitting = str(args.sitting);
        if (!sitting) throw new Error('请选择坐山（24 山之一，如「子」＝坐北朝南）');
        const facing = str(args.facing) || undefined;
        const xk = computeXuanKong({ year, sitting, ...(facing ? { facing } : {}) });

        // 可选：给了生辰就顺带做「命宅配」（八宅命卦 vs 宅卦）
        let advise = null;
        const birthDate = str(args.birthDate);
        if (birthDate) {
            const b = parseDate(birthDate, '出生日期');
            advise = computeFengshuiAdvise({
                sitting,
                ...(facing ? { facing } : {}),
                year: b.year, month: b.month, day: b.day,
                gender: genderOf(args.gender),
            });
        }
        return { ...xk, advise };
    },

    // ── 交叉校验：引擎自带锚点的独立重算结果（自检，无输入） ──
    verify() {
        const results = runVerification();
        return { summary: summarize(results), results };
    },

    // ── 口径对照：同一生辰，「钟表时」与「真太阳时」两套口径的四柱差异 ──
    caliber(args) {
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
    },

    // ── 推演轨迹：把八字从出生时间到四柱/五行/起运/大运的每一步显式记下来 ──
    trace(args) {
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
    },
};

export default moreHandlers;
