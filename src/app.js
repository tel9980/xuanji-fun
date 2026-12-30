import { computeBazi } from '../engine/bazi.js';
import { computeZiwei } from '../engine/ziwei.js';
import { computeAlmanac } from '../engine/almanac.js';
import { computeZeri, TASKS } from '../engine/zeri.js';
import { assessName, generateNames, CHAR_WUXING, CANDIDATE_CHARS } from '../engine/name.js';
import { CITIES } from '../engine/true-solar-time.js';

const DISCLAIMER = '本页全部干支、星曜、宜忌、评分均由浏览器本地确定性引擎计算，不联网、不调用 AI 模型；内容源自传统命理与民俗口径，仅供娱乐参考。';

function ok(data) {
    return { ok: true, ...data, disclaimer: DISCLAIMER };
}

function fail(e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
}

function sharedBirth(args) {
    return {
        year: Number(args.year), month: Number(args.month), day: Number(args.day),
        hour: args.hour === '' || args.hour === undefined || args.hour === null ? undefined : Number(args.hour),
        minute: Number(args.minute || 0),
        gender: args.gender,
        calendar: args.calendar || 'solar',
        isLeapMonth: Boolean(args.isLeapMonth),
        applyDST: args.applyDST !== false,
        ...(args.city ? { city: args.city } : {}),
        ...(args.longitude ? { longitude: Number(args.longitude) } : {}),
    };
}

const handlers = {
    bazi(args) {
        const input = sharedBirth(args);
        return ok({ result: computeBazi(input, { dayunCount: 8, ziShi: 1 }) });
    },
    ziwei(args) {
        const input = sharedBirth(args);
        if (input.hour === undefined) return fail(new Error('紫微斗数随时辰变化，请填写出生小时（0–23）'));
        return ok({ result: computeZiwei(input) });
    },
    almanac(args) {
        return ok({ result: computeAlmanac(args.date || undefined) });
    },
    zeri(args) {
        return ok({ result: computeZeri({ task: args.task, days: Number(args.days || 30), startDate: args.startDate || undefined, shengXiao: args.shengXiao || undefined }) });
    },
    nameAssess(args) {
        const input = { surname: args.surname || '', givenName: args.givenName || '' };
        if (args.withBirth && args.year && args.month && args.day) {
            input.birth = sharedBirth(args);
        }
        return ok({ result: assessName(input) });
    },
    nameGenerate(args) {
        const input = { surname: args.surname || '', birth: sharedBirth(args), limit: Number(args.limit || 10) };
        return ok({ result: generateNames(input) });
    },
    meta() {
        return ok({
            tasks: Object.keys(TASKS),
            cities: Object.keys(CITIES),
            charWuxingCount: Object.keys(CHAR_WUXING).length,
            candidateCharCount: CANDIDATE_CHARS.length,
        });
    },
};

window.Xuanji = {
    run(action, args = {}) {
        try {
            const fn = handlers[action];
            if (!fn) return fail(new Error(`未知操作：${action}`));
            return fn(args);
        } catch (e) {
            return fail(e);
        }
    },
    DISCLAIMER,
};
