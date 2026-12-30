// lib/engine/daliuren.js — 大六壬（本地确定性排盘引擎，实验性）。
//
// 已落地九宗门：贼克（含比用、涉害）、遥克、昴星、别责、八专、伏吟、返吟，
// 以及中末传的对应取法。
//
// ⚠️ 实验性声明：天地盘、四课与九宗门取传按通行口诀实现，并通过了结构不变量与
// 一处手算贼克锚点；涉害深浅、别责/八专取传细节各流派略有差异，**尚未逐案对拍经典**，
// 故仍标注「实验性」，模型给用户解读时必须照实说明，不可当作定论。
//
// 依赖：lunar-javascript 取日干支与节气月建（与项目其余引擎同源，非自造历法）。

import { ZHI, ZHI_WUXING, GAN_YINYANG, GAN, GAN_WUXING } from './tables.js';
import { Solar } from 'lunar-javascript';

/** 日干寄宫（大六壬专用）：甲寅 乙辰 丙巳 丁未 戊巳 己未 庚申 辛戌 壬亥 癸丑。 */
const GAN_JIGONG = { 甲: '寅', 乙: '辰', 丙: '巳', 丁: '未', 戊: '巳', 己: '未', 庚: '申', 辛: '戌', 壬: '亥', 癸: '丑' };

/** 六合（月将取法）：子丑 寅亥 卯戌 辰酉 巳申 午未。 */
const LIUHE = { 子: '丑', 丑: '子', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯', 辰: '酉', 酉: '辰', 巳: '申', 申: '巳', 午: '未', 未: '午' };

/** 天干五合（别责法阳日取干合上神）。 */
const GAN_HE = { 甲: '己', 己: '甲', 乙: '庚', 庚: '乙', 丙: '辛', 辛: '丙', 丁: '壬', 壬: '丁', 戊: '癸', 癸: '戊' };

/** 三合局顺行下一位（别责法阴日取支前三合）。 */
const SANHE_NEXT = { 申: '子', 子: '辰', 辰: '申', 寅: '午', 午: '戌', 戌: '寅', 巳: '酉', 酉: '丑', 丑: '巳', 亥: '卯', 卯: '未', 未: '亥' };

/** 三刑：子刑卯、卯刑子；寅刑巳、巳刑申、申刑寅；丑刑戌、戌刑未、未刑丑；辰午酉亥自刑。 */
const XING = { 子: '卯', 卯: '子', 寅: '巳', 巳: '申', 申: '寅', 丑: '戌', 戌: '未', 未: '丑', 辰: '辰', 午: '午', 酉: '酉', 亥: '亥' };

const MENG = ['寅', '申', '巳', '亥']; // 四孟
const ZHONG = ['子', '午', '卯', '酉']; // 四仲

const idx = (z) => ZHI.indexOf(z);
const zhiWuxing = (z) => ZHI_WUXING[idx(z)];
const ganWuxing = (g) => GAN_WUXING[GAN.indexOf(g)];
const isYangGan = (g) => GAN_YINYANG[GAN.indexOf(g)] === '阳';
const isYangZhi = (z) => idx(z) % 2 === 0;

/** 五行生克：a 克 b？ */
function ke(a, b) {
    const map = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
    return map[a] === b;
}

/**
 * 解析输入为 { dayGan, dayZhi, monthZhi, hourZhi }。
 * 支持：① 公历生日+时辰；② 直接给 dayGanZhi + hourZhi。
 */
function resolveInput(input) {
    if (input?.dayGanZhi && input?.hourZhi) {
        const dg = input.dayGanZhi[0];
        const dz = input.dayGanZhi.slice(1);
        const mz = input.monthZhi ?? null;
        return { dayGan: dg, dayZhi: dz, monthZhi: mz, hourZhi: input.hourZhi };
    }
    const { year, month, day, hour } = input;
    if (![year, month, day].every((x) => Number.isInteger(x))) {
        throw new Error('大六壬需要公历 year/month/day/hour，或 dayGanZhi+hourZhi；缺输入不猜（纪律）');
    }
    // 占时两制（issue#1 回归修复）：整数 hour（0–23）换算地支，或直接给 hourZhi——
    // 工具层的 resolveHour 会把 hour 归一成 hourZhi 传入，引擎不能再要求 hour 本身；
    // hour 越界且无 hourZhi 时 fail-fast（旧版 hour=30 会静默换算成辰，错位不报错）。
    const hourZhi = (Number.isInteger(hour) && hour >= 0 && hour <= 23)
        ? ZHI[Math.floor(((hour + 1) % 24) / 2)]
        : (ZHI.includes(input?.hourZhi) ? input.hourZhi : null);
    if (!hourZhi) {
        throw new Error('大六壬需要公历 year/month/day/hour，或 dayGanZhi+hourZhi；缺输入不猜（纪律）');
    }
    const lu = Solar.fromYmd(year, month, day).getLunar();
    const dayGanZhi = lu.getDayInGanZhi();
    const dayGan = dayGanZhi[0];
    const dayZhi = dayGanZhi.slice(1);
    const monthZhi = lu.getMonthZhi();
    return { dayGan, dayZhi, monthZhi, hourZhi };
}

/**
 * 排天地盘：地盘固定十二支顺时针；天盘以「月将加临占时宫」顺布十二支。
 * @returns {{ earth:string[], heaven:string[], yuejiang:string, zhan:string }}
 */
export function computeDiTianPan(monthZhi, hourZhi) {
    const yuejiang = LIUHE[monthZhi]; // 月将 = 月建六合支
    if (!yuejiang) throw new Error(`月建 ${monthZhi} 无对应月将`);
    const zhan = hourZhi;
    const yj = idx(yuejiang);
    const zh = idx(zhan);
    // 天盘[宫位 z] = ZHI[(yuejiang_idx + (z_index - zhan_index)) mod 12]
    // 注意：JS 的 % 对负数取余仍为负，必须先归一到 0..11，否则会取到 undefined。
    const heaven = ZHI.map((_, i) => ZHI[((yj + (i - zh)) % 12 + 12) % 12]);
    return { earth: [...ZHI], heaven, yuejiang, zhan };
}

/**
 * 排四课：干上/干阴/支上/支阴（各为地支）。
 * 日干寄宫后取天盘；四课依次为 干位→干上→干阴、支→支上→支阴。
 */
export function computeSiKe(dayGan, dayZhi, heaven) {
    const tianAt = (z) => heaven[idx(z)]; // 天盘在某宫位的支
    const ganWei = GAN_JIGONG[dayGan];
    const ganShang = tianAt(ganWei);
    const ganYin = tianAt(ganShang);
    const zhiShang = tianAt(dayZhi);
    const zhiYin = tianAt(zhiShang);
    return [
        { ben: ganWei, shang: ganShang },
        { ben: ganShang, shang: ganYin },
        { ben: dayZhi, shang: zhiShang },
        { ben: zhiShang, shang: zhiYin },
    ];
}

/**
 * 涉害深浅：上神自天盘所临之地盘宫起，顺行至本家，途中所历「克」（我克/克我）的次数。
 * 通行口诀的简化实现：只数克、不细分贼克轻重，深浅相同再走孟仲季。
 */
function sheHaiDepth(shang, heaven) {
    const home = idx(shang);
    let p = heaven.indexOf(shang); // 天盘该神所临的地盘宫
    let depth = 0;
    for (let i = 0; i < 12; i++) {
        const di = ZHI[p];
        if (ke(zhiWuxing(shang), zhiWuxing(di)) || ke(zhiWuxing(di), zhiWuxing(shang))) depth++;
        if (p === home) break;
        p = (p + 1) % 12;
    }
    return depth;
}

/**
 * 贼克法取初传（九宗门第一法）：
 *   优先「下贼上」（本支克上神），其次「上克下」（上神克本支）；
 *   多个候选先用比用法（取与日干阴阳相同者），仍多则用涉害法。
 * @returns {{ chu:string, method:string } | null} 四课无克返回 null（转入遥克等其余宗门）。
 */
export function zeikeChuan(dayGan, dayZhi, four, heaven) {
    const xiaZei = four.filter((k) => ke(zhiWuxing(k.ben), zhiWuxing(k.shang))); // 下贼上（本克上）
    const shangKe = four.filter((k) => ke(zhiWuxing(k.shang), zhiWuxing(k.ben))); // 上克下
    const list = xiaZei.length ? xiaZei : shangKe;
    if (list.length === 0) return null;
    if (list.length === 1) return { chu: list[0].shang, method: '贼克' };

    // 比用：取与日干阴阳相同之上神
    const same = list.filter((k) => isYangZhi(k.shang) === isYangGan(dayGan));
    if (same.length === 1) return { chu: same[0].shang, method: '比用' };
    const pool = same.length > 1 ? same : list;
    if (pool.length === 1) return { chu: pool[0].shang, method: '比用' };

    // 涉害：深浅 → 孟 → 仲 → 复等（阳日干上神、阴日支上神）
    const scored = pool.map((k) => ({ k, depth: sheHaiDepth(k.shang, heaven) }));
    const max = Math.max(...scored.map((s) => s.depth));
    let tied = scored.filter((s) => s.depth === max);
    if (tied.length > 1) {
        const meng = tied.filter((s) => MENG.includes(s.k.shang));
        if (meng.length) tied = meng;
    }
    if (tied.length > 1) {
        const zhong = tied.filter((s) => ZHONG.includes(s.k.shang));
        if (zhong.length) tied = zhong;
    }
    if (tied.length > 1) {
        const target = isYangGan(dayGan) ? four[0].shang : four[2].shang;
        const hit = tied.find((s) => s.k.shang === target);
        if (hit) tied = [hit];
    }
    return { chu: tied[0].k.shang, method: '涉害' };
}

/** 遥克法：四课无克时，取上神克日干者（蒿矢）；无则取日干克上神者（弹射）。多者用比用。 */
function yaoKeChuan(dayGan, four) {
    const ganEl = ganWuxing(dayGan);
    const keRi = four.filter((k) => ke(zhiWuxing(k.shang), ganEl));
    const riKe = four.filter((k) => ke(ganEl, zhiWuxing(k.shang)));
    const list = keRi.length ? keRi : riKe;
    if (list.length === 0) return null;
    const type = keRi.length ? '遥克·蒿矢' : '遥克·弹射';
    if (list.length === 1) return { chu: list[0].shang, method: type };
    const same = list.filter((k) => isYangZhi(k.shang) === isYangGan(dayGan));
    const pick = same.length ? same : list;
    return { chu: pick[0].shang, method: `${type}·比用` };
}

/** 昴星法：四课全、无克无遥克。阳日取地盘酉上神（虎视），阴日取天盘酉下神（冬蛇掩目）。 */
function maoXing(dayGan, four, heaven) {
    if (isYangGan(dayGan)) {
        return { chuan: [heaven[idx('酉')], four[2].shang, four[0].shang], method: '昴星·虎视' };
    }
    return { chuan: [ZHI[heaven.indexOf('酉')], four[0].shang, four[2].shang], method: '昴星·冬蛇掩目' };
}

/** 别责法：四课不全（三课）、无克无遥克。阳日取干合上神，阴日取支前三合；中末皆取干上神。 */
function bieZe(dayGan, dayZhi, four, heaven) {
    const ganShang = four[0].shang;
    if (isYangGan(dayGan)) {
        const heGan = GAN_HE[dayGan];
        const chu = heaven[idx(GAN_JIGONG[heGan])];
        return { chuan: [chu, ganShang, ganShang], method: '别责·阳日取干合上神' };
    }
    return { chuan: [SANHE_NEXT[dayZhi], ganShang, ganShang], method: '别责·阴日取支前三合' };
}

/** 八专法：四课只有两课（干支同位）、无克无遥克。阳日干上神顺数三神，阴日第四课上神逆数三神；中末皆取干上神。 */
function baZhuan(dayGan, four) {
    const ganShang = four[0].shang;
    if (isYangGan(dayGan)) {
        return { chuan: [ZHI[(idx(ganShang) + 3) % 12], ganShang, ganShang], method: '八专·阳日顺数三神' };
    }
    return { chuan: [ZHI[(idx(four[3].shang) - 3 + 12) % 12], ganShang, ganShang], method: '八专·阴日逆数三神' };
}

/**
 * 伏吟法：月将加占时、天地盘相同。有克取克；无克则阳日取干上神（自任）、阴日取支上神（自信）；
 * 中末传顺次取刑（自刑者转取支上/干上，中传又自刑则取冲）。
 */
function fuYin(dayGan, dayZhi, four, heaven) {
    const ganShang = four[0].shang;
    const zhiShang = four[2].shang;
    const keChuan = zeikeChuan(dayGan, dayZhi, four, heaven);
    let chu;
    let method;
    if (keChuan) {
        chu = keChuan.chu;
        method = `伏吟·${keChuan.method}`;
    } else if (isYangGan(dayGan)) {
        chu = ganShang;
        method = '伏吟·自任（阳日取干上神）';
    } else {
        chu = zhiShang;
        method = '伏吟·自信（阴日取支上神）';
    }
    const chong = (z) => ZHI[(idx(z) + 6) % 12];
    let zhong;
    let mo;
    if (XING[chu] === chu) {
        // 初传自刑：中传取支上神（阳日）/干上神（阴日）
        zhong = isYangGan(dayGan) ? zhiShang : ganShang;
        mo = XING[zhong] === zhong ? chong(zhong) : XING[zhong];
    } else {
        zhong = XING[chu];
        mo = XING[zhong] === zhong ? chong(zhong) : XING[zhong];
    }
    return { chuan: [chu, zhong, mo], method };
}

/**
 * 返吟法：月将与占时相冲、天地盘对冲。有克取克；无克为「井栏射」，
 * 丑日取亥、未日取巳为初传，中传支上神、末传干上神。
 */
function fanYin(dayGan, dayZhi, four, heaven) {
    const keChuan = zeikeChuan(dayGan, dayZhi, four, heaven);
    if (keChuan) {
        const chu = keChuan.chu;
        const zhong = heaven[idx(chu)];
        const mo = heaven[idx(zhong)];
        return { chuan: [chu, zhong, mo], method: `返吟·${keChuan.method}` };
    }
    const chu = dayZhi === '丑' ? '亥' : '巳';
    return { chuan: [chu, four[2].shang, four[0].shang], method: '返吟·井栏射' };
}

/**
 * 大六壬主函数。
 * @param {{ year?:number, month?:number, day?:number, hour?:number, dayGanZhi?:string, monthZhi?:string, hourZhi?:string }} input
 */
export function computeDaliuren(input) {
    const { dayGan, dayZhi, monthZhi, hourZhi } = resolveInput(input);
    if (!monthZhi) {
        throw new Error('无法确定月将（缺月建）：公历路径由 lunar 取节气月建，直接给 dayGanZhi 时请补 monthZhi。');
    }
    const { earth, heaven, yuejiang, zhan } = computeDiTianPan(monthZhi, hourZhi);
    const four = computeSiKe(dayGan, dayZhi, heaven);

    const fuYinFlag = yuejiang === zhan;
    const fanYinFlag = !fuYinFlag && (idx(yuejiang) - idx(zhan) + 12) % 12 === 6;

    let result;
    if (fuYinFlag) {
        result = fuYin(dayGan, dayZhi, four, heaven);
    } else if (fanYinFlag) {
        result = fanYin(dayGan, dayZhi, four, heaven);
    } else {
        const ke = zeikeChuan(dayGan, dayZhi, four, heaven);
        if (ke) {
            const zhong = heaven[idx(ke.chu)];
            const mo = heaven[idx(zhong)];
            result = { chuan: [ke.chu, zhong, mo], method: ke.method };
        } else {
            const yk = yaoKeChuan(dayGan, four);
            if (yk) {
                const zhong = heaven[idx(yk.chu)];
                const mo = heaven[idx(zhong)];
                result = { chuan: [yk.chu, zhong, mo], method: yk.method };
            } else {
                const uniq = new Set(four.map((k) => k.ben + k.shang)).size;
                if (uniq === 2) result = baZhuan(dayGan, four);
                else if (uniq === 3) result = bieZe(dayGan, dayZhi, four, heaven);
                else result = maoXing(dayGan, four, heaven);
            }
        }
    }

    return {
        meta: {
            experimental: true,
            dayGanZhi: dayGan + dayZhi,
            monthZhi,
            yuejiang,
            zhan,
            method: result.method,
            note: '实验性：天地盘/四课与九宗门（贼克·比用·涉害·遥克·昴星·别责·八专·伏吟·返吟）已落地，取传按通行口诀；涉害深浅与别责/八专细节各流派略有差异，尚未逐案对拍经典，解读须照实说明。',
        },
        earth,
        heaven,
        four,
        sanChuan: result.chuan,
        sources: ['大六壬：天地盘·四课·九宗门取传（实验性，待经典对拍校准）'],
        disclaimer: '大六壬为传统占卜体系，属文化娱乐用途，不构成任何现实决策依据；本引擎为实验性实现，结果须经典籍复核。',
    };
}
