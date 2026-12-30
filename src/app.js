import { Solar, Lunar, LunarMonth, LunarYear } from 'lunar-javascript';
import { computeBazi } from '../engine/bazi.js';
import { computeAlmanac } from '../engine/almanac.js';
import { CITIES } from '../engine/true-solar-time.js';
import { citeFor } from '../engine/citations.js';

// 首屏包把 lunar-javascript 实例挂到全局，懒加载包（更多 / 择日 / 起名）用 src/lunar-shim.js 复用同一份，
// 避免每个包各打一份 324KB 的历法库。
globalThis.__XJ_LUNAR__ = { Solar, Lunar, LunarMonth, LunarYear };

// 12 个「更多」模块的引擎不打进首屏包，用户打开「更多」页时才加载（见 ensureMore）。
const MORE_KEYS = ['liuyao', 'meihua', 'qimen', 'daliuren', 'tarot', 'chenggu', 'xiaoliuren', 'fengshui', 'match', 'mbti', 'trend', 'numerology',
    'xuankong', 'verify', 'caliber', 'trace'];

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

// ── 紫微引擎按需加载：iztro 体积大，不进首屏 ──
let ziweiPromise = null;
function loadScript(src) {
    return new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = src;
        s.async = true;
        s.onload = () => resolve();
        s.onerror = () => reject(new Error('紫微引擎加载失败，请检查网络后重试'));
        document.head.append(s);
    });
}
function ensureZiwei() {
    if (window.XuanjiZiwei) return Promise.resolve(window.XuanjiZiwei);
    if (!ziweiPromise) {
        const url = (window.__XJ_ASSETS__ || {}).ziwei;
        if (!url) throw new Error('缺少紫微引擎地址（构建产物异常）');
        ziweiPromise = loadScript(url).then(() => {
            if (!window.XuanjiZiwei) throw new Error('紫微引擎加载失败');
            return window.XuanjiZiwei;
        }).catch((e) => { ziweiPromise = null; throw e; });
    }
    return ziweiPromise;
}

// 「更多」页 16 个模块各是一个小包：点哪个模块才加载哪个。
const morePromises = {};
function ensureMore(key) {
    const loaded = (window.XuanjiMoreHandlers || {})[key];
    if (loaded) return Promise.resolve(loaded);
    const url = ((window.__XJ_ASSETS__ || {}).more || {})[key];
    if (!url) throw new Error(`缺少「${key}」模块引擎地址（构建产物异常）`);
    if (!morePromises[key]) {
        morePromises[key] = loadScript(url).then(() => {
            const fn = (window.XuanjiMoreHandlers || {})[key];
            if (!fn) throw new Error('更多模块引擎加载失败');
            return fn;
        }).catch((e) => { delete morePromises[key]; throw e; });
    }
    return morePromises[key];
}

let zeriPromise = null;
function ensureZeri() {
    if (window.XuanjiZeri) return Promise.resolve(window.XuanjiZeri);
    if (!zeriPromise) {
        const url = (window.__XJ_ASSETS__ || {}).zeri;
        if (!url) throw new Error('缺少择日引擎地址（构建产物异常）');
        zeriPromise = loadScript(url).then(() => {
            if (!window.XuanjiZeri) throw new Error('择日引擎加载失败');
            return window.XuanjiZeri;
        }).catch((e) => { zeriPromise = null; throw e; });
    }
    return zeriPromise;
}

let nameEnginePromise = null;
function ensureNameEngine() {
    if (window.XuanjiName) return Promise.resolve(window.XuanjiName);
    if (!nameEnginePromise) {
        const url = (window.__XJ_ASSETS__ || {}).name;
        if (!url) throw new Error('缺少起名引擎地址（构建产物异常）');
        nameEnginePromise = loadScript(url).then(() => {
            if (!window.XuanjiName) throw new Error('起名引擎加载失败');
            return window.XuanjiName;
        }).catch((e) => { nameEnginePromise = null; throw e; });
    }
    return nameEnginePromise;
}

let nameDataPromise = null;
function ensureNameData() {
    if (globalThis.__XJ_NAME_DATA__) return Promise.resolve(globalThis.__XJ_NAME_DATA__);
    if (!nameDataPromise) {
        const url = (window.__XJ_ASSETS__ || {}).namedata;
        if (!url) throw new Error('缺少起名数据地址（构建产物异常）');
        nameDataPromise = loadScript(url).then(() => {
            if (!globalThis.__XJ_NAME_DATA__) throw new Error('起名数据加载失败');
            return globalThis.__XJ_NAME_DATA__;
        }).catch((e) => { nameDataPromise = null; throw e; });
    }
    return nameDataPromise;
}

const handlers = {
    bazi(args) {
        const input = sharedBirth(args);
        return ok({ result: computeBazi(input, { dayunCount: 8, ziShi: 1 }) });
    },
    async ziwei(args) {
        const input = sharedBirth(args);
        if (input.hour === undefined) return fail(new Error('紫微斗数随时辰变化，请填写出生小时（0–23）'));
        const mod = await ensureZiwei();
        return ok({ result: mod.computeZiwei(input) });
    },
    almanac(args) {
        return ok({ result: computeAlmanac(args.date || undefined) });
    },
    async zeri(args) {
        const mod = await ensureZeri();
        return ok({ result: mod.computeZeri({ task: args.task, days: Number(args.days || 30), startDate: args.startDate || undefined, shengXiao: args.shengXiao || undefined }) });
    },
    async nameAssess(args) {
        await ensureNameData();
        const input = { surname: args.surname || '', givenName: args.givenName || '' };
        if (args.withBirth && args.year && args.month && args.day) {
            input.birth = sharedBirth(args);
        }
        const mod = await ensureNameEngine();
        const result = mod.assessName(input);
        // 五格是可选维度：缺笔画只标「未收录」，不影响五行评估
        result.wuge = mod.computeWuge(input.surname, input.givenName);
        return ok({ result });
    },
    async nameGenerate(args) {
        await ensureNameData();
        const input = {
            surname: args.surname || '',
            birth: sharedBirth(args),
            limit: Number(args.limit || 10),
            length: args.length || '12',
            avoidSurname: args.avoidSurname !== 'false',
        };
        const mod = await ensureNameEngine();
        return ok({ result: mod.generateNames(input) });
    },
    meta() {
        // 择日事项与字库规模由构建脚本在打包时写入 window.__XJ_META__，
        // 这样首屏包不必带上择日/起名引擎。
        const m = window.__XJ_META__ || {};
        return ok({
            tasks: m.tasks || [],
            cities: Object.keys(CITIES),
            charWuxingCount: m.charWuxingCount || 0,
            candidateCharCount: m.candidateCharCount || 0,
            more: MORE_KEYS,
        });
    },
    citations(args) {
        return ok({ result: { topic: args.topic || '', items: citeFor(args.topic) } });
    },
    ...Object.fromEntries(MORE_KEYS.map((k) => [k, async (args) => {
        const fn = await ensureMore(k);
        return ok({ result: fn(args) });
    }])),
};

window.Xuanji = {
    run(action, args = {}) {
        try {
            const fn = handlers[action];
            if (!fn) return fail(new Error(`未知操作：${action}`));
            const out = fn(args);
            if (out && typeof out.then === 'function') return out.catch((e) => fail(e));
            return out;
        } catch (e) {
            return fail(e);
        }
    },
    ensureZiwei,
    ensureMore,
    ensureZeri,
    ensureNameEngine,
    ensureNameData,
    DISCLAIMER,
};
