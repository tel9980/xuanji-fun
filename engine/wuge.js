// 五格笔画（天格 / 人格 / 地格 / 外格 / 总格）——传统姓名数理的简化口径。
// 笔画取自 PiPiName/data/stoke.dat（现代笔画），与数理派常用的康熙字典笔画不同；
// 这里只给「数」和「三才五行」，不套 81 数理吉凶表（该表流派不一，未收录，不做估算）。
import { nameData } from './name-data.js';

const WUXING_BY_DIGIT = ['水', '木', '木', '火', '火', '土', '土', '金', '金', '水'];

/** 五格数字对应的五行（按个位）。 */
export function digitWuxing(n) {
    return WUXING_BY_DIGIT[Math.abs(n) % 10];
}

/**
 * 计算五格。
 * @param {string} surname 姓（1–2 字）
 * @param {string} givenName 名（1–2 字）
 * @returns {{ ok:boolean, reason?:string, strokes?:number[], grid?:object, sancai?:object, notes:string[] }}
 */
export function computeWuge(surname, givenName) {
    const s = [...String(surname || '').trim()];
    const g = [...String(givenName || '').trim()];
    const notes = [];
    if (s.length < 1 || s.length > 2 || g.length < 1 || g.length > 2) {
        return { ok: false, reason: '五格只支持 1–2 字姓 + 1–2 字名', notes };
    }
    const all = [...s, ...g];
    const missing = all.filter((ch) => !nameData().strokes[ch]);
    if (missing.length) {
        return { ok: false, reason: `笔画表未收录：${missing.join('、')}`, notes };
    }
    const ss = s.map((ch) => nameData().strokes[ch]);
    const gg = g.map((ch) => nameData().strokes[ch]);

    const tian = s.length === 1 ? ss[0] + 1 : ss[0] + ss[1];
    const ren = ss[ss.length - 1] + gg[0];
    const di = g.length === 1 ? gg[0] + 1 : gg[0] + gg[1];
    let wai;
    if (s.length === 1 && g.length === 1) wai = 2;
    else if (s.length === 1 && g.length === 2) wai = gg[1] + 1;
    else if (s.length === 2 && g.length === 1) wai = ss[0] + 1;
    else wai = ss[0] + gg[1];
    const zong = ss.reduce((a, b) => a + b, 0) + gg.reduce((a, b) => a + b, 0);

    const grid = { 天格: tian, 人格: ren, 地格: di, 外格: wai, 总格: zong };
    const sancai = { 天: digitWuxing(tian), 人: digitWuxing(ren), 地: digitWuxing(di) };
    notes.push('笔画为现代笔画口径（取自 stoke.dat），与数理派常用的康熙字典笔画（如「氵」按 4 画）不同。');
    notes.push('本页只给五格数字与三才五行，未套 81 数理吉凶表；数理吉凶流派不一，不作吉凶判定。');
    notes.push('五格不参与本页的五行评分，两套口径分开看。');
    return { ok: true, strokes: all.map((ch) => ({ char: ch, strokes: nameData().strokes[ch] })), grid, sancai, notes };
}
