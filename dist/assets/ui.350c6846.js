// 纯前端 UI 层：只负责把 Xuanji.run() 的确定性结果渲染出来，不自行推算任何干支/星曜/宜忌。
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const today = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/** 给容器里的城市下拉填选项（城市表来自引擎 meta，避免前端再抄一份）。 */
function fillCitySelects(root = document) {
    const cities = window.__XJ_CITIES || [];
    $$('.city-select', root).forEach((sel) => {
        if (sel.dataset.filled === '1') return;
        cities.forEach((c) => { const o = document.createElement('option'); o.value = c; o.textContent = c; sel.append(o); });
        sel.dataset.filled = '1';
    });
}
const SEX = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];

function kv(k, v) { return `<div class="kv"><span class="k">${esc(k)}</span><span class="v">${esc(v)}</span></div>`; }
function card(title, body) { return `<div class="card"><h2>${esc(title)}</h2>${body}</div>`; }
function pills(list, cls = '') { return (list || []).map((x) => `<span class="pill ${cls}">${esc(x)}</span>`).join(''); }
function showError(box, res) { box.innerHTML = `<div class="error" role="alert">${esc((res && res.error) || '计算失败')}</div>`; }
function dateParts(ymd) { const [y, m, d] = ymd.split('-').map(Number); return { y, m, d }; }

// ---------- 通俗解读：先给大白话结论，技术细节折叠在下面 ----------
const SHISHEN_KEY = {
    比肩: '同辈、朋友、靠自己', 劫财: '竞争、合作、花钱',
    食神: '才华、口福、表达', 伤官: '创意、锋芒、嘴上不留情',
    正财: '稳定收入、务实', 偏财: '外快、人缘、机会',
    正官: '规矩、责任、职位', 七杀: '压力、魄力、挑战',
    正印: '长辈、学习、被照顾', 偏印: '直觉、冷门、独处',
};
const STAR_KEY = {
    紫微: '稳重、有主见、爱面子', 天机: '聪明、反应快、想得多',
    太阳: '热情、外向、爱表现', 武曲: '务实、果断、重钱财',
    天同: '温和、随和、图舒服', 廉贞: '重原则、有个性、是非分明',
    天府: '稳、保守、会存钱', 太阴: '细腻、内敛、重感情',
    贪狼: '多才多艺、欲望强、会交际', 巨门: '口才好、爱分析、容易多疑',
    天相: '随和、会协调、爱面子', 天梁: '老成、有原则、爱照顾人',
    七杀: '果断、冲劲足、变化大', 破军: '敢破敢立、不安于现状',
};

// 黄历宜忌常见词的白话注释（只解释词义，不改吉凶判断）
const YI_PLAIN = {
    订盟: '定亲', 纳采: '提亲送礼', 嫁娶: '结婚', 开市: '开业', 入宅: '搬进新家',
    移徙: '搬家', 安床: '安放新床', 动土: '动工', 修造: '装修', 祈福: '许愿求福',
    祭祀: '祭拜', 求医: '看病', 立券: '签合同', 交易: '做买卖', 栽种: '种东西',
    安葬: '办丧事', 破土: '破土动工', 出行: '出远门', 赴任: '上任', 开光: '开光',
    会亲友: '会客访友', 纳财: '收账进财', 纳畜: '买牲口', 竖柱: '立柱子', 上梁: '上梁',
    盖屋: '盖房', 起基: '打地基', 造桥: '修桥', 修坟: '修坟', 立碑: '立碑',
    入殓: '入棺', 移柩: '移棺', 求嗣: '求子', 开仓: '开仓', 开渠: '挖渠',
    理发: '理发', 沐浴: '洗澡', 扫舍: '打扫', 解除: '解厄', 进人口: '添人进口',
    出货财: '出货收钱', 安机械: '装机器', 平治道涂: '修路', 入宅安香: '搬家和安神位',
    作灶: '安灶台', 拆卸: '拆旧', 伐木: '砍树', 破屋: '拆旧屋', 坏垣: '拆旧墙',
    掘井: '打井', 开池: '挖池塘', 开渠: '挖水渠', 造仓: '建仓房', 捕捉: '捕捉',
    畋猎: '打猎', 取渔: '捕鱼', 牧养: '放养牲畜', 种植: '种植', 塑绘: '塑像画像',
    成服: '穿丧服', 除服: '脱丧服', 谢土: '谢土', 整手足甲: '修指甲', 剃头: '剃头',
};

function details(title, body) {
    return `<details class="more"><summary>${esc(title)}</summary>${body}</details>`;
}
function leadCard(title, big, lines, note) {
    return `<div class="card lead"><h2>${esc(title)}</h2>${big ? `<p class="big">${esc(big)}</p>` : ''}
        <ul class="plain">${(lines || []).map((x) => `<li>${x}</li>`).join('')}</ul>
        ${note ? `<p class="note">${esc(note)}</p>` : ''}</div>`;
}

// 供 web/more.js 使用
window.XuanjiUI = { esc, kv, card, pills, leadCard, details, showError };

function renderAlmanac(r) {
    const g = r.ganzhi, p = r.positions, j = r.jieQi, h = r.dailyHexagram;
    const yi = r.yi || [], ji = r.ji || [];
    const list = (arr, n = 8) => arr.slice(0, n).map((x) => (YI_PLAIN[x] ? `${x}（${YI_PLAIN[x]}）` : x)).join('、') + (arr.length > n ? ` 等 ${arr.length} 项` : '');
    let s = leadCard('今天能做什么', `${r.meta.date} · 农历${r.lunarDate}`, [
        `<b>适合：</b>${esc(list(yi))}`,
        `<b>不太适合：</b>${esc(list(ji))}`,
        `<b>属${esc(r.chong.shengXiao)}的人：</b>今天和当日相冲，办事多留个心眼`,
        `<b>讨个好彩头：</b>财神在${esc(p.caiShen)}，喜神在${esc(p.xiShen)}，福神在${esc(p.fuShen)}`,
    ], '传统民俗口径，图个心安，别当真。');
    s += details('专业细节（干支、节气、吉神凶煞）', `<div class="grid">
        ${kv('公历', r.meta.date)}${kv('农历', r.lunarDate)}${kv('干支（立春界）', `${g.year}年 ${g.month}月 ${g.day}日`)}
        ${kv('生肖（立春界）', g.shengXiao)}${kv('建除十二神', r.zhiXing)}${kv('月相', r.yueXiang)}
        ${kv('上一节气', `${j.prev.name} · ${j.prev.date}`)}${kv('下一节气', `${j.next.name} · ${j.next.date}`)}
        ${kv('二十八宿', `${r.xiu.xiu} · ${r.xiu.zheng} · ${r.xiu.animal}`)}
        ${kv('冲煞', `${r.chong.text} · ${r.chong.sha}`)}${kv('彭祖百忌', `${r.pengZu.gan} / ${r.pengZu.zhi}`)}
    </div><h3>吉神</h3><div>${pills(r.jiShen, 'good')}</div>
        <h3>凶煞</h3><div>${pills(r.xiongSha, 'bad')}</div>
        <h3>每日一卦 · ${esc(h.symbol)} ${esc(h.name)}</h3><p class="note">${esc(h.gist)}</p>`);
    if (r.meta.boundaryNote) s += `<p class="note">${esc(r.meta.boundaryNote)}</p>`;
    return s;
}

function renderBazi(r) {
    const ps = r.pillars, dm = r.dayMaster, w = r.wuxing, st = r.strength, ss = r.shenSha || {};
    const nowYear = new Date().getFullYear();
    const cur = (r.daYun || []).find((d) => nowYear >= d.startYear && nowYear <= d.endYear);
    const liu = (r.liuNian || []).find((d) => d.year === nowYear) || (r.liuNian || [])[0];
    const entries = Object.entries(w.counts || {}).sort((a, b) => b[1] - a[1]);
    const missing = entries.filter(([, v]) => v === 0).map(([k]) => k);
    const lines = [
        `<b>日主：</b>${esc(dm.gan)}${esc(dm.wuxing)}（${esc(dm.yinYang)}${esc(dm.wuxing)}），八字里代表「你自己」，其余七个字都围着它转`,
        `<b>五行分布：</b>${esc(entries.map(([k, v]) => `${k}${v}`).join(' '))}${missing.length ? `，缺${esc(missing.join('、'))}` : '，五类都有'}`,
        `<b>旺衰：</b>${esc(st.state)} —— ${esc(st.favorable)}`,
    ];
    if (cur) lines.push(`<b>现在的大运：</b>${esc(cur.ganZhi)}（${esc(cur.startYear)}–${esc(cur.endYear)}），传统上管这十年的主旋律`);
    if (liu) lines.push(`<b>${esc(liu.year)} 年：</b>${esc(liu.ganZhi)} 年，十神为「${esc(liu.shiShenGan)}」${SHISHEN_KEY[liu.shiShenGan] ? `（传统上指${esc(SHISHEN_KEY[liu.shiShenGan])}）` : ''}`);
    let s = leadCard('一句话看懂', `你是 ${dm.gan}${dm.wuxing} 日主（${dm.yinYang}${dm.wuxing}）`, lines, st.note);

    // 五行条形图（只画引擎给的计数，不做任何再推算）
    const ELEM_ORDER = ['木', '火', '土', '金', '水'];
    const ELEM_COLOR = { 木: '#5aa469', 火: '#d1685b', 土: '#b08d57', 金: '#c9c4bb', 水: '#5b86c0' };
    const maxCount = Math.max(1, ...ELEM_ORDER.map((k) => (w.counts || {})[k] || 0));
    const bars = ELEM_ORDER.map((k) => {
        const v = (w.counts || {})[k] || 0;
        return `<div class="bar-row"><span>${k}</span><span class="bar-track"><span class="bar-fill" style="width:${Math.round((v / maxCount) * 100)}%;background:${ELEM_COLOR[k]}"></span></span><span class="bar-val">${v}</span></div>`;
    }).join('');
    s += `<div class="card"><h2>五行分布</h2><div class="wuxing-bars">${bars}</div><p class="note">天干五行 + 地支本气五行，藏干不计入；只反映字面配比，不等于旺衰判定。</p></div>`;

    let tbl = `<table><tr><th>四柱</th><th>干支</th><th>纳音</th><th>藏干 / 十神</th><th>主星</th><th>旬空</th></tr>`;
    for (const [k, label] of [['year', '年柱'], ['month', '月柱'], ['day', '日柱'], ['hour', '时柱']]) {
        const p = ps[k]; if (!p) continue;
        tbl += `<tr><td>${label}</td><td><b>${esc(p.ganZhi)}</b></td><td>${esc(p.naYin)}</td>
            <td>${esc((p.cangGan || []).map((x) => `${x.gan}(${x.shiShen})`).join('、'))}</td>
            <td>${esc(p.shiShenGan)}</td><td>${esc(p.xunKong)}</td></tr>`;
    }
    tbl += '</table>';
    s += details('专业细节（四柱、大运、神煞、调候）', `${tbl}
        <h3>起运与交运</h3><div class="grid">${kv('起运', r.qiYun?.text || '')}${kv('交运', r.jiaoYun?.text || '')}${kv('胎元', ss.taiYuan || '')}${kv('命宫', ss.mingGong || '')}${kv('身宫', ss.shenGong || '')}</div>
        ${r.daYun?.length ? `<h3>大运</h3><table><tr><th>干支</th><th>起止年份</th><th>起运岁数</th><th>天干十神</th></tr>${r.daYun.map((d) => `<tr><td>${esc(d.ganZhi)}</td><td>${esc(d.startYear)}–${esc(d.endYear)}</td><td>${esc(d.startAge)}</td><td>${esc(d.shiShenGan)}</td></tr>`).join('')}</table>` : ''}
        ${r.liuNian?.length ? `<h3>流年</h3><div>${r.liuNian.map((d) => `<span class="pill">${esc(d.year)} ${esc(d.ganZhi)} ${esc(d.shiShenGan)}</span>`).join('')}</div>` : ''}
        ${ss.stars?.length ? `<h3>神煞</h3><div>${ss.stars.map((x) => `<span class="pill ${x.type === '吉星' ? 'good' : 'bad'}">${esc(x.name)} · ${esc((x.hits || []).map((hh) => hh.pillar).join('、'))}</span>`).join('')}</div>` : ''}
        ${r.tiaoHou ? `<h3>穷通宝鉴调候</h3><div class="grid">${kv('日干 / 季令', `${r.tiaoHou.dayGan} / ${r.tiaoHou.season}`)}${kv('喜', (r.tiaoHou.xi || []).join('、'))}${kv('忌', (r.tiaoHou.ji || []).join('、'))}</div><p class="note">${esc(r.tiaoHou.why || '')}${r.tiaoHou.source ? ` ——《${esc(r.tiaoHou.source.book)}》` : ''}</p>` : ''}
        ${(r.zhiRelations || []).length ? `<h3>刑冲合害</h3><div>${r.zhiRelations.map((x) => `<span class="pill ${x.tone === '吉' ? 'good' : 'bad'}">${esc(x.text)}</span>`).join('')}</div>` : ''}
        ${r.meta?.notes?.length ? `<h3>口径说明</h3><ul>${r.meta.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}`);

    s += details('名词解释（日主、十神、大运、流年）', `<ul class="plain">
        <li><b>日主：</b>日柱的天干，代表你自己。</li>
        <li><b>十神：</b>其他字和日主之间的十种关系，用来看性格和事的倾向。本盘里出现的：${esc([...new Set([ps.year?.shiShenGan, ps.month?.shiShenGan, ps.hour?.shiShenGan].filter(Boolean))].map((n) => `${n}（${SHISHEN_KEY[n] || '传统术语'}）`).join('、'))}。</li>
        <li><b>大运：</b>每十年一换的一段运势。</li>
        <li><b>流年：</b>每一年的干支。</li>
        <li><b>神煞：</b>传统命理里的附加标记（贵人、桃花、驿马等），只作参考。</li>
    </ul>`);
    return s;
}

// 紫微十二宫在盘上的固定位置：巳午未申 在上、寅丑子亥 在下，中间 2×2 放基本信息。
const ZW_POS = { 巳: [1, 1], 午: [1, 2], 未: [1, 3], 申: [1, 4], 辰: [2, 1], 酉: [2, 4], 卯: [3, 1], 戌: [3, 4], 寅: [4, 1], 丑: [4, 2], 子: [4, 3], 亥: [4, 4] };

function ziweiChart(r) {
    const byBranch = {};
    (r.palaces || []).forEach((p) => {
        const br = (p.stemBranch || '').slice(-1);
        if (br) byBranch[br] = p;
    });
    const starName = (x) => (typeof x === 'string' ? x : `${x.name}${x.brightness ? `·${x.brightness}` : ''}`);
    const cells = Object.keys(ZW_POS).map((br) => {
        const p = byBranch[br];
        const [row, col] = ZW_POS[br];
        const pos = `style="grid-row:${row};grid-column:${col}"`;
        if (!p) return `<div class="zw-cell" ${pos}><div class="zw-branch">${esc(br)}</div><div class="zw-major">（无宫位数据）</div></div>`;
        const major = (p.majorStars || []).map(starName).join(' ');
        const minor = (p.minorStars || []).map(starName).join(' ');
        const adj = (p.adjectiveStars || []).slice(0, 4).join(' ');
        return `<div class="zw-cell${p.palace === '命宫' ? ' ming' : ''}" ${pos}>
            <div class="zw-branch">${esc(p.stemBranch || br)}</div>
            <div class="zw-palace">${esc(p.palace)}</div>
            <div class="zw-major">${esc(major || '（空宫）')}</div>
            <div class="zw-minor">${esc(minor)}</div>
            <div class="zw-minor">${esc(adj)}</div>
            <div class="zw-dec">${p.decadal ? `${esc(p.decadal.start)}–${esc(p.decadal.end)} 岁` : ''}</div>
        </div>`;
    }).join('');
    const center = `<div class="zw-center">
        <div><b>命主</b> ${esc(r.soul || '—')} · <b>身主</b> ${esc(r.body || '—')}</div>
        <div><b>五行局</b> ${esc(r.fiveElementsClass || '—')}</div>
        <div class="zw-minor">${esc(r.meta?.solar || '')}${r.meta?.hourZhi ? ` · ${esc(r.meta.hourZhi)}时` : ''}</div>
    </div>`;
    return `<div class="zw-chart">${cells}${center}</div>
        <p class="note">地支位置固定：巳午未申在上、寅丑子亥在下；命宫用金框标出，星名后的字是亮度（庙旺利陷）。</p>`;
}

function renderZiwei(r) {
    const ming = (r.palaces || []).find((p) => p.palace === '命宫');
    const stars = (ming?.majorStars || []).map((x) => (typeof x === 'string' ? x : x.name));
    const kw = stars.map((n) => `<li><b>${esc(n)}：</b>${esc(STAR_KEY[n] || '')}</li>`).join('');
    let s = leadCard('命盘一句话', `命宫在${ming?.stemBranch || '—'}，主星：${stars.length ? stars.join('、') : '无主星（空宫）'}`, [
        `<b>命主 / 身主：</b>${esc(r.soul || '')} / ${esc(r.body || '')}`,
        `<b>五行局：</b>${esc(r.fiveElementsClass || '')}`,
        `<b>出生信息：</b>公历 ${esc(r.meta?.solar || '')}，农历 ${esc(r.meta?.lunar || '')}，${esc(r.meta?.hourZhi || '')}时`,
    ], '命宫主星是紫微里最常被拿来说「性格底色」的位置，下面的关键词是传统通行说法，仅供娱乐。');
    if (kw) s += `<div class="card"><h2>命宫主星关键词</h2><ul class="plain">${kw}</ul></div>`;

    const order = ['命宫', '兄弟', '夫妻', '子女', '财帛', '疾厄', '迁移', '奴仆', '官禄', '田宅', '福德', '父母'];
    const ps = [...(r.palaces || [])].sort((a, b) => order.indexOf(a.palace) - order.indexOf(b.palace));
    s += details('专业细节（十二宫全盘）', `${ziweiChart(r)}<h3>十二宫一览</h3><div class="palace-grid">${ps.map((p) => `<div class="palace"><b>${esc(p.palace)} ${esc(p.stemBranch || '')}</b>
        <div>${esc((p.majorStars || []).map((x) => (typeof x === 'string' ? x : `${x.name}(${x.brightness || ''})`)).join('、'))}</div>
        <div class="minor">${esc((p.minorStars || []).join('、'))}</div>
        <div class="minor">${esc((p.adjectiveStars || []).slice(0, 8).join('、'))}</div></div>`).join('')}</div>`);
    if (r.meta?.notes?.length) s += details('口径说明', `<ul>${r.meta.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`);
    s += details('名词解释（命宫、主星、四化、大限）', `<ul class="plain">${GLOSSARY.ziwei.map(([k, v]) => `<li><b>${esc(k)}：</b>${esc(v)}</li>`).join('')}</ul>`);
    return s;
}

function renderName(r) {
    const isGen = Array.isArray(r.candidates);
    const poetryLine = (c) => {
        const p = c.poetry;
        if (!p || !p.length) return '';
        const first = p[0];
        const book = first.b + (first.t ? `·${first.t}` : '') + (first.a ? `·${first.a}` : '');
        return `<div class="minor">${esc(c.char)}：「${esc(first.l)}」——《${esc(book)}》</div>`;
    };
    if (isGen) {
        const list = (r.candidates || []).map((c) => `<b>${esc(c.name)}</b> —— ${esc((c.chars || []).map((x) => `${x.char}（${x.wuxing || '未收录'}）`).join('、'))}；${esc(c.match || '')}${(c.chars || []).map(poetryLine).join('')}`);
        let s = leadCard('候选名', `按你的喜用挑了 ${(r.candidates || []).length} 个名字`, list,
            '这些只是按五行搭配筛出来的，读音顺不顺口、寓意喜不喜欢，还要你自己把关。');
        if (r.favor) s += details('喜用依据', `<div>${pills(r.favor.favorable || [], 'good')} ${esc(r.favor.rule || '')}</div><p class="note">${esc(r.favor.note || '')}</p>`);
        const notes = [...(r.meta?.notes || []), ...(r.notes || [])];
        if (notes.length) s += details('口径说明', `<ul>${notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`);
        return s;
    }
    const chars = r.chars || [];
    let s = leadCard('这个名字怎么样', r.meta?.name || '', [
        `<b>逐字五行：</b>${esc(chars.map((c) => (c.wuxing ? `${c.char}（${c.wuxing}${c.basis === 'radical' ? '·偏旁口径' : ''}）` : `${c.char}（未收录，不计分）`)).join('、'))}`,
        `<b>判定：</b>${esc(r.verdict?.verdict || '')} —— ${esc(r.verdict?.text || '')}`,
    ], '名字好不好，读音、寓意、喜不喜欢比五行更重要，这里只是传统口径的参考。');
    if (chars.some((c) => c.poetry)) {
        s += `<div class="card"><h2>诗文出处</h2>${chars.map((c) => {
            if (!c.poetry) return `<div class="minor">${esc(c.char)}：未收录出处</div>`;
            return c.poetry.map((p) => `<div class="minor">${esc(c.char)}：「${esc(p.l)}」——《${esc(p.b + (p.t ? `·${p.t}` : '') + (p.a ? `·${p.a}` : ''))}》</div>`).join('');
        }).join('')}</div>`;
    }
    if (r.notes?.length) s += details('音韵提示（只提示，不判吉凶）', `<ul class="plain">${r.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`);
    if (r.favor) s += details('喜用依据', `<div>${pills(r.favor.favorable || [], 'good')} ${esc(r.favor.rule || '')}</div><p class="note">${esc(r.favor.note || '')}</p>`);
    if (r.sources?.length) s += details('口径出处', `<ul>${r.sources.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`);
    s += details('口径说明', '<ul><li>五行按字库口径评估：偏旁可判的字标「偏旁口径」，其余沿用原引擎字义口径（未按单一字典归一）；诗文出处与音韵提示单独列出，不参与评分；五格笔画见下（数理口径，单独列）。</li></ul>');
    if (r.wuge && r.wuge.ok) {
        const g = r.wuge.grid;
        const sc = r.wuge.sancai;
        s += details('五格笔画（数理口径，可选）', `<div class="kv">${Object.entries(g).map(([k, v]) => kv(k, `${v} 画`)).join('')}</div>
            <p><b>三才五行：</b>天格 ${esc(sc.天)} · 人格 ${esc(sc.人)} · 地格 ${esc(sc.地)}</p>
            <p class="note">逐字笔画：${esc(r.wuge.strokes.map((x) => `${x.char} ${x.strokes} 画`).join('、'))}</p>
            <ul>${r.wuge.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`);
    } else if (r.wuge) {
        s += details('五格笔画（数理口径，可选）', `<p class="note">${esc(r.wuge.reason || '无法计算五格')}</p>`);
    }
    return s;
}

function renderZeri(r) {
    const days = r.days || [];
    const byDate = Object.fromEntries(days.map((d) => [d.date, d]));
    const best = r.best || [], usable = r.usable || [], avoid = r.avoid || [];
    const bestLines = best.slice(0, 5).map((d) => {
        const day = byDate[d];
        return `<b>${esc(d)}</b>${day ? `（${esc(day.lunar)}，${esc(day.dayGanZhi)}日）—— ${esc(day.verdictText || '')}` : ''}`;
    });
    let s = leadCard(`什么时候办「${r.meta.task}」`, `${r.meta.startDate} 起 ${r.meta.days} 天：最推荐 ${best.length} 天，可以考虑 ${usable.length} 天，不建议 ${avoid.length} 天`,
        bestLines.length ? bestLines : ['这段时间里没有特别推荐的日子，可以把范围放宽再筛。'], r.meta.ruleNote);
    const rows = days.filter((d) => d.verdict === '推荐' || d.verdict === '可用').slice(0, 20);
    s += details('名词解释（建除、黄道黑道、冲煞）', `<ul class="plain">${GLOSSARY.zeri.map(([k, v]) => `<li><b>${esc(k)}：</b>${esc(v)}</li>`).join('')}</ul>`);
    s += details('专业细节（全部日期与打分理由）', `<table><tr><th>日期</th><th>农历</th><th>干支</th><th>建除</th><th>冲</th><th>判定</th><th>理由</th></tr>${rows.map((d) => `<tr>
        <td>${esc(d.date)}</td><td>${esc(d.lunar)}</td><td>${esc(d.dayGanZhi)}</td><td>${esc(d.zhiXing)}</td><td>${esc(d.chong)}</td>
        <td><span class="pill ${d.verdict === '推荐' ? 'good' : 'mid'}">${esc(d.verdict)}</span></td><td>${esc((d.reasons || []).join('；'))}</td></tr>`).join('') || '<tr><td colspan="7">无符合条件日期</td></tr>'}</table>
        ${avoid.length ? `<h3>回避的日子（${avoid.length} 天）</h3><div>${avoid.map((a) => `<span class="pill bad">${esc(a)}</span>`).join('')}</div>` : ''}`);
    return s;
}

const RENDER = { almanac: renderAlmanac, bazi: renderBazi, ziwei: renderZiwei, name: renderName, zeri: renderZeri };

// 各模块的名词解释（只解释「怎么读」，不做吉凶断言）
const GLOSSARY = {
    ziwei: [
        ['命宫', '命盘的主位，传统上用来讲性格底色与人生主轴'],
        ['主星', '紫微、天机、太阳等十四颗主星；落在哪个宫，就看那个宫位的调性'],
        ['四化', '禄、权、科、忌——标记星曜的「力道变化」，不是好坏判决'],
        ['大限', '每十年走一个宫位段落，相当于阶段运'],
        ['五行局', '水二局 / 木三局 / 金四局 / 土五局 / 火六局，决定起大限的岁数'],
        ['空宫', '该宫没有主星，传统上要借对宫主星来看'],
    ],
    zeri: [
        ['建除十二神', '建、除、满、平、定、执、破、危、成、收、开、闭，每天轮一个，用来粗判宜忌'],
        ['黄道 / 黑道', '民间择日的通行分法：黄道日偏吉、黑道日偏忌'],
        ['冲煞', '当天干支与某生肖相冲；办大事可避开冲自己属相的日子'],
        ['值日星神', '当天轮值的吉神或凶神'],
        ['打分', '本页的分数是把多项传统宜忌按固定权重相加，属简化口径'],
    ],
};

function collect(form) {
    const args = {};
    for (const el of form.elements) {
        if (!el.name) continue;
        args[el.name] = el.type === 'checkbox' ? el.checked : el.value;
    }
    const d = args.date;
    if (d) { const { y, m, d: day } = dateParts(d); args.year = y; args.month = m; args.day = day; }
    return args;
}

// ---------- 输入记忆（localStorage） ----------
const LS_PREFIX = 'xuanji:form:';
const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* 隐私模式忽略 */ } };

function saveForm(form) {
    const data = {};
    for (const el of form.elements) {
        if (!el.name) continue;
        data[el.name] = el.type === 'checkbox' ? el.checked : el.value;
    }
    lsSet(LS_PREFIX + form.dataset.form, JSON.stringify(data));
}
function restoreForm(form) {
    const raw = lsGet(LS_PREFIX + form.dataset.form);
    if (!raw) return false;
    try {
        const data = JSON.parse(raw);
        for (const [k, v] of Object.entries(data)) {
            const el = form.querySelector(`[name="${String(k).replace(/["\\]/g, '\\$&')}"]`);
            if (!el) continue;
            if (el.type === 'checkbox') el.checked = !!v;
            else if (v !== undefined && v !== null) el.value = String(v);
        }
        return true;
    } catch { return false; }
}

// ---------- 共用出生信息：填一次，各模块都能带入 ----------
// 出生日期/时辰/性别这些字段在多个模块里重复出现（八字、紫微、起名、称骨、命卦、合盘、运势、玄空）。
// 这里存一份「最近一次填的出生信息」，别的模块打开时自动带入，不用再敲一遍。
const LS_BIRTH = 'xuanji:birth';
const BIRTH_SOURCE = {
    bazi: '八字排盘', ziwei: '紫微斗数', nameAssess: '起名评估', nameGenerate: '起名生成',
    chenggu: '称骨', fengshui: '风水 · 命卦', match: '八字合盘', trend: '运势曲线', xuankong: '玄空飞星',
};
const BIRTH_DATE_KEYS = ['date', 'birthDate', 'dateA'];
const BIRTH_HOUR_KEYS = ['hour', 'hourA'];

function readBirth() {
    try {
        const b = JSON.parse(lsGet(LS_BIRTH) || 'null');
        return b && b.date ? b : null;
    } catch { return null; }
}
function writeBirth(profile) { lsSet(LS_BIRTH, JSON.stringify(profile)); }
function birthFromForm(form) {
    const key = form.dataset.form;
    if (!BIRTH_SOURCE[key]) return null;
    const pick = (names) => {
        for (const n of names) {
            const el = form.querySelector(`[name="${n}"]`);
            if (el && el.value) return el.value;
        }
        return '';
    };
    const date = pick(BIRTH_DATE_KEYS);
    if (!date) return null;
    const cal = form.querySelector('[name="calendar"]');
    const leap = form.querySelector('[name="isLeapMonth"]');
    const city = form.querySelector('[name="city"]');
    const minute = form.querySelector('[name="minute"]');
    return {
        date,
        hour: pick(BIRTH_HOUR_KEYS),
        gender: pick(['gender']),
        calendar: cal ? cal.value : 'solar',
        isLeapMonth: !!(leap && leap.checked),
        city: city ? city.value : '',
        minute: minute ? minute.value : '0',
        savedAt: Date.now(),
        from: key,
    };
}
function birthSummary(b) {
    const g = b.gender === 'female' ? '女' : b.gender === 'male' ? '男' : '';
    const h = b.hour === '' || b.hour === undefined ? '时辰未知' : `${String(b.hour).padStart(2, '0')}:${String(b.minute || 0).padStart(2, '0')}`;
    return [b.date, h, g].filter(Boolean).join(' · ') + (b.calendar === 'lunar' ? '（农历）' : '');
}
function setField(el, v) {
    if (!el) return false;
    if (el.type === 'checkbox') {
        const want = !!v;
        if (el.checked === want) return false;
        el.checked = want;
        return true;
    }
    const val = v === undefined || v === null ? '' : String(v);
    if (el.value === val) return false;
    el.value = val;
    return true;
}
// 把一份出生信息填进表单（只填它有的字段）。没有历法选择的表单只带公历，农历不硬塞。
function fillBirth(form, profile) {
    const hasCalendar = !!form.querySelector('[name="calendar"]');
    if (!hasCalendar && profile.calendar === 'lunar') return 0;
    let n = 0;
    for (const k of BIRTH_DATE_KEYS) if (setField(form.querySelector(`[name="${k}"]`), profile.date)) n++;
    for (const k of BIRTH_HOUR_KEYS) if (setField(form.querySelector(`[name="${k}"]`), profile.hour)) n++;
    if (setField(form.querySelector('[name="gender"]'), profile.gender)) n++;
    if (setField(form.querySelector('[name="minute"]'), profile.minute)) n++;
    if (hasCalendar && setField(form.querySelector('[name="calendar"]'), profile.calendar)) n++;
    if (setField(form.querySelector('[name="isLeapMonth"]'), profile.isLeapMonth)) n++;
    if (setField(form.querySelector('[name="city"]'), profile.city)) n++;
    return n;
}
function birthHint(form, text, actionLabel, onAction) {
    let hint = form.nextElementSibling;
    if (!hint || !hint.classList || !hint.classList.contains('birth-hint')) {
        hint = document.createElement('p');
        hint.className = 'note birth-hint';
        form.after(hint);
    }
    hint.textContent = text;
    if (actionLabel) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ghost small';
        btn.style.marginLeft = '8px';
        btn.textContent = actionLabel;
        btn.addEventListener('click', () => { onAction(); hint.remove(); });
        hint.append(btn);
    }
}
// 表单打开时：没有自己的记录就自动带入；有别的记录就只提示、不覆盖。
function applyBirth(form) {
    if (!BIRTH_SOURCE[form.dataset.form]) return;
    const profile = readBirth();
    if (!profile) return;
    const from = BIRTH_SOURCE[profile.from] || '上次';
    const hasOwn = !!lsGet(LS_PREFIX + form.dataset.form);
    if (!hasOwn) {
        const n = fillBirth(form, profile);
        if (n) birthHint(form, `已带入上次填的出生信息：${birthSummary(profile)}（来自「${from}」）。改这里再提交，其它模块下次会用新的。`);
        return;
    }
    // 已有自己的记录：只有当它和共用信息不一样时才提示，避免重复打扰。
    const mine = birthFromForm(form);
    if (mine && (mine.date !== profile.date || String(mine.hour) !== String(profile.hour) || mine.gender !== profile.gender)) {
        birthHint(form, `上次的出生信息是 ${birthSummary(profile)}（来自「${from}」）`, '带入', () => fillBirth(form, profile));
    }
}

// ---------- 复制结果 / 存为图片 ----------
function wrapLines(ctx, text, maxWidth) {
    const out = [];
    for (const para of text.split('\n')) {
        if (!para.trim()) { out.push(''); continue; }
        let line = '';
        for (const ch of para) {
            if (ctx.measureText(line + ch).width > maxWidth && line) { out.push(line); line = ch; }
            else line += ch;
        }
        if (line) out.push(line);
    }
    return out;
}

/** 手机浏览器（尤其微信内置）里 <a download> 常常没反应：把图摆出来让用户长按保存。 */
function showImageOverlay(url) {
    const wrap = document.createElement('div');
    wrap.className = 'img-modal';
    wrap.innerHTML = '<div class="img-modal-in"><img alt="结果图片"><p class="note">长按图片保存到相册</p><button type="button" class="ghost small">关闭</button></div>';
    wrap.querySelector('img').src = url;
    const close = () => { wrap.remove(); URL.revokeObjectURL(url); };
    wrap.querySelector('button').addEventListener('click', close);
    wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
    document.body.append(wrap);
}

/** 把结果文字画成一张 PNG（纯 canvas，不引任何库）。返回 'download' | 'preview' | false。 */
function exportPng(text, title) {
    const W = 900, PAD = 48, LH = 40, FS = 22, FONT = `${FS}px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif`;
    const measure = document.createElement('canvas').getContext('2d');
    measure.font = FONT;
    const lines = wrapLines(measure, text, W - PAD * 2);
    // 超长结果（紫微大运之类）截断，免得画出一张几万像素高的图把浏览器拖死
    const MAX_LINES = 90;
    if (lines.length > MAX_LINES) {
        lines.length = MAX_LINES;
        lines.push('……（内容过长，图片只画前 ' + MAX_LINES + ' 行，完整结果请用「复制这段结果」）');
    }
    const HEAD = 64;                       // 标题行
    const FOOT = 60;                       // 页脚（出处 + 网址 + 日期）
    const H = PAD * 2 + HEAD + lines.length * LH + FOOT;
    const canvas = document.createElement('canvas');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#17161f'; ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#f2c14e'; ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(title || '玄机阁 · 娱乐版', PAD, PAD);
    ctx.fillStyle = '#ece7dc'; ctx.font = FONT;
    lines.forEach((l, i) => ctx.fillText(l, PAD, PAD + HEAD + i * LH));
    ctx.fillStyle = '#8f889c'; ctx.font = '15px system-ui, sans-serif';
    const today = new Date();
    const d = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    ctx.fillText(`玄机阁 · 娱乐版 · xj.1211.cc.cd · ${d}`, PAD, H - 40);
    ctx.fillText('本地确定性计算，仅供娱乐参考', PAD, H - 20);
    return new Promise((resolve) => {
        canvas.toBlob((blob) => {
            if (!blob) { resolve(false); return; }
            const url = URL.createObjectURL(blob);
            const touch = 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0;
            if (touch) { showImageOverlay(url); resolve('preview'); return; }
            const a = document.createElement('a');
            a.href = url;
            a.download = `玄机阁-${d}.png`;
            document.body.append(a); a.click(); a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 4000);
            resolve('download');
        }, 'image/png');
    });
}

// 存图时图上的标题：当前看的是哪个模块
function resultTitle() {
    const panel = document.querySelector('.panel.active');
    const chip = panel && panel.id === 'panel-more' ? panel.querySelector('#more-chips button[aria-pressed="true"]') : null;
    if (chip) return '玄机阁 · ' + chip.textContent.trim();
    const tab = document.querySelector('#tabs button.active');
    return '玄机阁 · ' + (tab ? tab.textContent.trim() : '娱乐版');
}

function addToolbar(box) {
    // 先抓纯文字，避免把按钮文字也抄进去（jsdom 没有 innerText，退回 textContent）
    const text = (box.innerText || box.textContent || '').trim();
    const bar = document.createElement('div');
    bar.className = 'toolbar';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ghost small';
    btn.textContent = '复制这段结果';
    btn.addEventListener('click', async () => {
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(text);
            else {
                const ta = document.createElement('textarea');
                ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
                document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove();
            }
            btn.textContent = '已复制 ✓';
        } catch { btn.textContent = '复制失败，请手动选中'; }
        setTimeout(() => { btn.textContent = '复制这段结果'; }, 1800);
    });
    const png = document.createElement('button');
    png.type = 'button';
    png.className = 'ghost small';
    png.textContent = '存为图片';
    png.addEventListener('click', async () => {
        png.disabled = true;
        const ok = await exportPng(text, resultTitle());
        png.textContent = ok === 'preview' ? '长按图片保存' : ok ? '已保存 ✓' : '保存失败';
        setTimeout(() => { png.textContent = '存为图片'; png.disabled = false; }, 1800);
    });
    const link = document.createElement('button');
    link.type = 'button';
    link.className = 'ghost small';
    link.textContent = '复制本页链接';
    link.title = '把这次输入一起带走：打开链接的人会看到同样的结果';
    link.addEventListener('click', async () => {
        const url = location.href;
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(url);
            else {
                const ta = document.createElement('textarea');
                ta.value = url; ta.style.position = 'fixed'; ta.style.opacity = '0';
                document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove();
            }
            link.textContent = '链接已复制 ✓';
        } catch { link.textContent = '复制失败，请手动复制地址栏'; }
        setTimeout(() => { link.textContent = '复制本页链接'; }, 1800);
    });
    bar.append(btn, png, link);
    box.append(bar);
}

// ---------- 本地历史记录（只存这台设备的浏览器里，不上传） ----------
const LS_HISTORY = 'xuanji:history';
const HISTORY_MAX = 12;

function historyLabel(act) {
    if (currentTab === 'more') {
        const mod = (window.XuanjiMore || []).find((m) => m.key === act);
        return mod && mod.label ? mod.label : act;
    }
    const btn = $(`#tabs button[data-tab="${currentTab}"]`);
    return btn ? btn.textContent.trim() : currentTab;
}

function readHistory() {
    try {
        const raw = lsGet(LS_HISTORY);
        const list = raw ? JSON.parse(raw) : [];
        return Array.isArray(list) ? list.filter((x) => x && x.url) : [];
    } catch { return []; }
}

function fmtTime(ts) {
    try {
        const d = new Date(ts);
        const p = (n) => String(n).padStart(2, '0');
        return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
    } catch { return ''; }
}

function renderHistory() {
    const list = readHistory();
    const box = $('#history-list');
    if (!box) return;
    const count = $('#history-count');
    if (count) count.textContent = list.length ? `（${list.length} 条）` : '';
    if (!list.length) {
        box.innerHTML = '<li class="note">还没有记录：算一次就会自动存在这里（只存本机）。</li>';
        return;
    }
    box.innerHTML = list.map((x) =>
        `<li><a href="${esc(x.url)}">${esc(x.label || '记录')}</a> <span class="note">${esc(fmtTime(x.time))}</span></li>`).join('');
}

function pushHistory(act) {
    const params = new URLSearchParams(location.search);
    if (!params.get('tab')) return; // 没有可复现的参数就不记
    const url = `${location.pathname}?${params.toString()}`;
    const list = readHistory().filter((x) => x.url !== url);
    list.unshift({ url, label: historyLabel(act), time: Date.now() });
    lsSet(LS_HISTORY, JSON.stringify(list.slice(0, HISTORY_MAX)));
    renderHistory();
}

// ---------- 运行 ----------
let activeMore = null;

// 手机上结果卡常常落在屏外（表单 + 摇一摇区占满一屏），用户点完以为没反应。
// 提交后若结果卡不在视口内，就把它滚到顶部；已经是可见的不动。
function revealResult(box) {
    if (!box || typeof box.scrollIntoView !== 'function') return; // jsdom 没有 scrollIntoView
    const top = box.getBoundingClientRect().top;
    const vh = window.innerHeight || document.documentElement.clientHeight;
    if (top > vh - 120) {
        const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        box.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }
}

async function run(form, box, action, renderFn, reveal) {
    const act = action || form.dataset.form;
    const btn = form.querySelector('button[type=submit]');
    if (btn) btn.disabled = true;
    box.setAttribute('aria-busy', 'true');
    box.innerHTML = '<p class="note loading">算着…</p>';
    try {
        const res = await window.Xuanji.run(act, collect(form));
        if (!res || !res.ok) { showError(box, res); return; }
        const render = renderFn || RENDER[act] || (act.startsWith('name') ? renderName : null);
        box.innerHTML = render ? render(res.result) : '';
        addToolbar(box);
        saveForm(form);
        // 提交后「带入」提示就过期了
        const stale = form.nextElementSibling;
        if (stale && stale.classList && stale.classList.contains('birth-hint')) stale.remove();
        // 这次填的出生信息成为「共用出生信息」，其它模块打开时自动带入
        const bp = birthFromForm(form);
        if (bp) writeBirth(bp);
        syncUrl(form, act);
        pushHistory(act);
        // 用户自己点的「算一下」才滚动；页面首次加载/URL 带入不滚
        if (reveal) revealResult(box);
    } catch (e) {
        showError(box, { error: (e && e.message) || String(e) });
    } finally {
        box.removeAttribute('aria-busy');
        if (btn) btn.disabled = false;
    }
}

// ---------- URL 同步与分享 ----------
function syncUrl(form, act) {
    try {
        const p = new URLSearchParams();
        p.set('tab', currentTab);
        if (currentTab === 'more' && form.dataset.form) p.set('more', form.dataset.form);
        for (const [k, v] of Object.entries(collect(form))) {
            if (k === 'year' || k === 'month' || k === 'day') continue;
            if (v === '' || v === false || v === undefined) continue;
            p.set(k, String(v));
        }
        history.replaceState(null, '', `${location.pathname}?${p.toString()}${location.hash}`);
    } catch { /* 忽略 */ }
}

// ---------- 标签页（含无障碍键盘） ----------
let currentTab = 'almanac';
const TAB_KEYS = () => $$('#tabs button').map((b) => b.dataset.tab);

function setTab(key, focus = false) {
    const tabs = $$('#tabs button');
    const target = tabs.find((b) => b.dataset.tab === key) || tabs[0];
    currentTab = target.dataset.tab;
    tabs.forEach((b) => {
        const on = b === target;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', String(on));
        b.tabIndex = on ? 0 : -1;
    });
    $$('.panel').forEach((p) => p.classList.toggle('active', p.id === `panel-${currentTab}`));
    if (focus) target.focus();
    try { history.replaceState(null, '', `${location.pathname}${location.search}#${currentTab}`); } catch { /* 忽略 */ }
    if (currentTab === 'ziwei' && window.Xuanji.ensureZiwei) window.Xuanji.ensureZiwei().catch(() => {});
    // 「更多」按模块懒加载：只预取当前选中的那个模块
    if (currentTab === 'more' && window.Xuanji.ensureMore && activeMore) window.Xuanji.ensureMore(activeMore.key).catch(() => {});
    // 切到带出生信息的模块时，把「共用出生信息」带进去（没有自己的记录才带）
    if (currentTab === 'name') {
        const vis = $$('#panel-name form').find((f) => !f.classList.contains('hidden'));
        if (vis) applyBirth(vis);
    } else if (currentTab !== 'more') {
        const f = $(`[data-form="${currentTab}"]`);
        if (f) applyBirth(f);
    }
}

// ---------- 更多模块 ----------
// 16 个模块分三组；不在表里的模块会自动补进最后一组，以后加模块不会漏
const MORE_GROUPS = [
    { key: 'zhanbu', label: '起卦占卜', keys: ['liuyao', 'meihua', 'qimen', 'daliuren', 'xiaoliuren', 'tarot'] },
    { key: 'mingli', label: '命理测算', keys: ['chenggu', 'match', 'trend', 'numerology', 'xuankong', 'fengshui'] },
    { key: 'tools', label: '工具与其他', keys: ['mbti', 'verify', 'caliber', 'trace'] },
];

function initMore() {
    const list = window.XuanjiMore || [];
    const chips = $('#more-chips');
    const groupsBox = $('#more-groups');
    const form = $('#more-form');
    const box = $('#out-more');
    if (!chips || !form) return;
    const select = (mod) => {
        activeMore = mod;
        $$('#more-chips button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.more === mod.key)));
        form.innerHTML = `${mod.play || ''}${mod.hint ? `<p class="note">${esc(mod.hint)}</p>` : ''}${mod.caution ? `<p class="note caution">${esc(mod.caution)}</p>` : ''}${mod.form}
            <div class="row"><button type="submit">算一下</button></div>`;
        form.dataset.form = mod.key;
        fillCitySelects(form);
        restoreForm(form);
        applyBirth(form);
        if (mod.play) (mod.playKind === 'shake' ? initShake : initToss)(form, mod);
        box.innerHTML = '';
    };

    list.forEach((m) => {
        if (!MORE_GROUPS.some((g) => g.keys.includes(m.key))) MORE_GROUPS[MORE_GROUPS.length - 1].keys.push(m.key);
    });
    const byKey = {};
    list.forEach((m) => { byKey[m.key] = m; });
    const used = moreUse();
    let currentGroup = null;

    // 画分组条 + 当前组的模块（组内常用的排前面，带一个小星标）
    const draw = (gkey) => {
        const g = MORE_GROUPS.find((x) => x.key === gkey) || MORE_GROUPS[0];
        currentGroup = g.key;
        if (groupsBox) {
            groupsBox.innerHTML = '';
            MORE_GROUPS.forEach((x) => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'chip group';
                b.textContent = x.label;
                b.setAttribute('aria-pressed', String(x.key === g.key));
                b.addEventListener('click', () => draw(x.key));
                groupsBox.append(b);
            });
            if (Object.keys(used).length) {
                const c = document.createElement('button');
                c.type = 'button';
                c.className = 'chip clear';
                c.textContent = '清空常用';
                c.title = '清掉本机记的常用次数（只影响排序）';
                c.addEventListener('click', () => {
                    lsSet(MORE_USE_KEY, '{}');
                    Object.keys(used).forEach((k) => delete used[k]);
                    draw(g.key);
                });
                groupsBox.append(c);
            }
        }
        chips.innerHTML = '';
        g.keys.slice().sort((a, b) => (used[b] || 0) - (used[a] || 0)).forEach((k) => {
            const mod = byKey[k];
            if (!mod) return;
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'chip';
            b.dataset.more = mod.key;
            b.textContent = mod.label;
            b.setAttribute('aria-pressed', String(!!activeMore && activeMore.key === mod.key));
            if (used[k]) { b.classList.add('used'); b.title = `用过 ${used[k]} 次`; }
            b.addEventListener('click', () => select(mod));
            chips.append(b);
        });
    };

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!activeMore) return;
        bumpMoreUse(activeMore.key);
        used[activeMore.key] = (used[activeMore.key] || 0) + 1;
        // 用过就当场标上星；第一次用还要把「清空常用」按钮补出来（顺带按次数重排）
        const chipEl = chips.querySelector(`button[data-more="${activeMore.key}"]`);
        if (groupsBox && !groupsBox.querySelector('.chip.clear')) draw(currentGroup);
        else if (chipEl) { chipEl.classList.add('used'); chipEl.title = `用过 ${used[activeMore.key]} 次`; }
        run(form, box, activeMore.key, activeMore.render, true);
    });

    if (list.length) {
        const wantMore = new URLSearchParams(location.search).get('more');
        const startMod = list.find((m) => m.key === wantMore)
            || list.slice().sort((a, b) => (used[b.key] || 0) - (used[a.key] || 0))[0];
        const g = MORE_GROUPS.find((x) => x.keys.includes(startMod.key)) || MORE_GROUPS[0];
        draw(g.key);
        select(startMod);
    }
}

// ---------- 更多模块：使用频次（常用靠前） ----------
const MORE_USE_KEY = 'xuanji:moreUse';
function moreUse() {
    try { return JSON.parse(lsGet(MORE_USE_KEY) || '{}') || {}; } catch { return {}; }
}
function bumpMoreUse(key) {
    const u = moreUse();
    u[key] = (u[key] || 0) + 1;
    lsSet(MORE_USE_KEY, JSON.stringify(u));
}

// ---------- 六爻：摇币动画（三枚 × 六次，背＝阳） ----------
function initToss(form) {
    const box = $('.toss', form);
    if (!box) return;
    const coins = $$('.coin', box);
    const btn = $('#toss-btn', box);
    const out = $('#toss-out', box);
    const nums = form.querySelector('[name=nums]');
    const coinField = form.querySelector('[name=coins]');
    if (!btn || !nums) return;
    const throws = [];
    const draw = () => {
        if (btn.disabled) return;
        if (throws.length >= 6) { throws.length = 0; out.textContent = '点一下摇一次，连摇六次成一卦'; }
        btn.disabled = true;
        box.classList.add('shaking');
        const faces = [0, 1, 2].map(() => (Math.random() < 0.5 ? '背' : '字'));
        coins.forEach((c, i) => {
            c.classList.remove('flip');
            void c.offsetWidth;
            c.style.animationDelay = `${i * 60}ms`;
            c.classList.add('flip');
        });
        setTimeout(() => {
            coins.forEach((c, i) => { c.textContent = faces[i]; c.classList.toggle('yang', faces[i] === '背'); });
            box.classList.remove('shaking');
            const k = faces.filter((f) => f === '背').length;
            const value = [6, 8, 7, 9][k];
            const name = ['老阴', '少阴', '少阳', '老阳'][k];
            throws.push(faces.join(''));
            nums.value = throws.map((t) => [6, 8, 7, 9][t.split('').filter((f) => f === '背').length]).join(',');
            if (coinField) coinField.value = throws.join(' ');
            out.innerHTML = `第 ${throws.length} 次：<b>${faces.join('')}</b> → ${value}（${name}）`
                + (throws.length >= 6 ? '　六爻已成，出卦…' : '');
            btn.disabled = false;
            btn.textContent = throws.length >= 6 ? '重摇一卦' : `摇一摇（${throws.length + 1}/6）`;
            if (throws.length >= 6) {
                setTimeout(() => form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })), 500);
            }
        }, 520);
    };
    btn.addEventListener('click', draw);
    initMotionBtn(box, draw);
}

// ---------- 摇数起卦：梅花两个数 / 小六壬三个数 / 奇门·大六壬摇时辰 ----------
function initShake(form, mod) {
    const box = $('.toss', form);
    if (!box) return;
    const dice = $$('.die', box);
    const btn = $('#toss-btn', box);
    const out = $('#toss-out', box);
    const cfg = (mod && mod.shake) || {};
    const hourSel = cfg.kind === 'hour' ? form.querySelector('[name=hour]') : null;
    const dateInput = cfg.date ? form.querySelector('[name=date]') : null;
    const fields = (cfg.fields || []).map((n) => form.querySelector(`[name=${n}]`)).filter(Boolean);
    if (!btn || (!hourSel && !fields.length)) return;
    let busy = false;
    const rnd = () => 1 + Math.floor(Math.random() * 99);
    const hourOptions = () => (hourSel ? [...hourSel.options].filter((o) => o.value) : []);
    const roll = () => {
        if (busy) return;
        busy = true;
        btn.disabled = true;
        box.classList.add('shaking');
        const timer = setInterval(() => {
            if (hourSel) {
                const opts = hourOptions();
                if (opts.length) dice[0].textContent = opts[Math.floor(Math.random() * opts.length)].textContent.trim().charAt(0);
            } else {
                dice.forEach((el) => { el.textContent = String(rnd()); });
            }
        }, 60);
        setTimeout(() => {
            clearInterval(timer);
            box.classList.remove('shaking');
            if (hourSel) {
                const opts = hourOptions();
                const pick = opts[Math.floor(Math.random() * opts.length)];
                hourSel.value = pick.value;
                if (dateInput && !dateInput.value) dateInput.value = today();
                dice[0].textContent = pick.textContent.trim().charAt(0);
                out.innerHTML = `摇得：<b>${esc(pick.textContent.trim())}</b> 起局…`;
            } else {
                const vals = fields.map(rnd);
                fields.forEach((f, i) => { f.value = vals[i]; });
                dice.forEach((d, i) => { d.textContent = String(vals[i]); });
                if (cfg.mode) { const m = form.querySelector('[name=mode]'); if (m) m.value = cfg.mode; }
                out.innerHTML = `摇得：<b>${vals.join(' · ')}</b>　出卦…`;
            }
            busy = false;
            btn.disabled = false;
            setTimeout(() => form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })), 400);
        }, 700);
    };
    btn.addEventListener('click', roll);
    initMotionBtn(box, roll);
}

// ---------- 手机摇一摇（DeviceMotion；iOS 需在用户手势里申请权限） ----------
function initMotionBtn(box, handler) {
    const b = $('#motion-btn', box);
    if (!b) return;
    // 没有陀螺仪/加速度计的设备（桌面浏览器）不显示这个开关
    const touch = 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0;
    if (typeof DeviceMotionEvent === 'undefined' || !touch) { b.remove(); return; }
    b.addEventListener('click', async () => {
        if (b.dataset.on === '1') return;
        let ok = true;
        if (typeof DeviceMotionEvent.requestPermission === 'function') {
            try { ok = (await DeviceMotionEvent.requestPermission()) === 'granted'; } catch { ok = false; }
        }
        if (!ok) { b.textContent = '这台设备不支持手机摇，点上面的按钮就行'; b.disabled = true; return; }
        let last = 0;
        window.addEventListener('devicemotion', (e) => {
            const a = e.accelerationIncludingGravity || e.acceleration;
            if (!a || a.x == null) return;
            const mag = Math.hypot(a.x || 0, a.y || 0, a.z || 0);
            const t = Date.now();
            if (mag > 22 && t - last > 1200) { last = t; handler(); }
        });
        b.dataset.on = '1';
        b.textContent = '手机摇一摇：已开启，摇一下手机';
        b.disabled = true;
    });
}

// ---------- 主题 / 字号偏好（localStorage） ----------
const PREF_KEY = 'xuanji:prefs';
const FS_LABEL = { s: '小', m: '标准', l: '大' };
const FS_ORDER = ['s', 'm', 'l'];

function setupPrefs() {
    let prefs = {};
    try { prefs = JSON.parse(lsGet(PREF_KEY) || '{}') || {}; } catch { prefs = {}; }
    const root = document.documentElement;
    const apply = () => {
        root.dataset.theme = prefs.theme === 'light' ? 'light' : 'dark';
        root.dataset.fs = FS_ORDER.includes(prefs.fs) ? prefs.fs : 'm';
        const tb = $('#pref-theme');
        if (tb) tb.textContent = prefs.theme === 'light' ? '浅色' : '深色';
        const fb = $('#pref-fs');
        if (fb) fb.textContent = `字号 ${FS_LABEL[root.dataset.fs]}`;
        const meta = document.querySelector('meta[name=theme-color]');
        if (meta) meta.setAttribute('content', prefs.theme === 'light' ? '#f6f2e9' : '#1b1a24');
    };
    const save = () => lsSet(PREF_KEY, JSON.stringify(prefs));
    apply();
    const tb = $('#pref-theme');
    if (tb) tb.addEventListener('click', () => { prefs.theme = prefs.theme === 'light' ? 'dark' : 'light'; save(); apply(); });
    const fb = $('#pref-fs');
    if (fb) fb.addEventListener('click', () => {
        prefs.fs = FS_ORDER[(FS_ORDER.indexOf(root.dataset.fs) + 1) % FS_ORDER.length];
        save(); apply();
    });
    // 打印前展开全部折叠内容，打印完还原
    const opened = [];
    window.addEventListener('beforeprint', () => {
        $$('details.more').forEach((d) => { if (!d.open) { d.open = true; opened.push(d); } });
    });
    window.addEventListener('afterprint', () => { opened.splice(0).forEach((d) => { d.open = false; }); });
}

// ---------- 初始化 ----------
async function init() {
    setupPrefs();
    const metaRes = window.Xuanji.run('meta');
    if (!metaRes || !metaRes.ok) throw new Error((metaRes && metaRes.error) || '引擎初始化失败');
    const meta = metaRes.result || metaRes;
    window.__XJ_CITIES = meta.cities || [];
    const metaLine = $('#meta-line');
    if (metaLine) metaLine.textContent = `字库 ${meta.charWuxingCount} 字`;

    $$('select[name=hour]').forEach((sel) => {
        for (let h = 0; h < 24; h++) {
            const o = document.createElement('option'); o.value = h;
            o.textContent = `${String(h).padStart(2, '0')}:00（${ZHI[Math.floor(((h + 1) % 24) / 2)]}时）`;
            sel.append(o);
        }
    });
    fillCitySelects(document);
    meta.tasks.forEach((t) => { const o = document.createElement('option'); o.value = t; o.textContent = t; $('#zeri-task').append(o); });
    SEX.forEach((s) => { const o = document.createElement('option'); o.value = s; o.textContent = s; $('select[name=shengXiao]').append(o); });

    $('#almanac-date').value = today();
    $('#bazi-date').value = '1990-08-16';
    $('#ziwei-date').value = '1990-08-16';
    $('#zeri-start').value = today();

    // 标签页
    $$('#tabs button').forEach((btn) => {
        btn.addEventListener('click', () => setTab(btn.dataset.tab));
        btn.addEventListener('keydown', (e) => {
            const keys = TAB_KEYS();
            const i = keys.indexOf(btn.dataset.tab);
            if (e.key === 'ArrowRight') { e.preventDefault(); setTab(keys[(i + 1) % keys.length], true); }
            else if (e.key === 'ArrowLeft') { e.preventDefault(); setTab(keys[(i - 1 + keys.length) % keys.length], true); }
            else if (e.key === 'Home') { e.preventDefault(); setTab(keys[0], true); }
            else if (e.key === 'End') { e.preventDefault(); setTab(keys[keys.length - 1], true); }
        });
    });

    // 起名子标签
    $$('.subtabs button').forEach((btn) => btn.addEventListener('click', () => {
        $$('.subtabs button').forEach((b) => { b.classList.remove('active'); b.setAttribute('aria-pressed', 'false'); });
        btn.classList.add('active');
        btn.setAttribute('aria-pressed', 'true');
        $$('#panel-name .form').forEach((f) => f.classList.toggle('hidden', f.dataset.form !== btn.dataset.sub));
        $('#out-name').innerHTML = '';
    }));
    const nameForm = $('[data-form=nameAssess]');
    const toggleBirth = () => nameForm.querySelector('.birth-extra').style.opacity = nameForm.querySelector('[name=withBirth]').checked ? '1' : '.45';
    nameForm.querySelector('[name=withBirth]').addEventListener('change', toggleBirth);
    toggleBirth();
    // 「回到今天」只在日期不是今天时出现，省一个没用的按钮
    const almanacDate = $('#almanac-date');
    const todayBtn = $('#almanac-today');
    const syncTodayBtn = () => {
        if (!todayBtn || !almanacDate) return;
        todayBtn.classList.toggle('hidden', almanacDate.value === today());
    };
    if (almanacDate) {
        almanacDate.addEventListener('input', syncTodayBtn);
        almanacDate.addEventListener('change', syncTodayBtn);
    }
    if (todayBtn) {
        todayBtn.addEventListener('click', () => {
            almanacDate.value = today();
            syncTodayBtn();
            run($('[data-form=almanac]'), $('#out-almanac'), undefined, undefined, true);
        });
        syncTodayBtn();
    }

    $$('form[data-form]').forEach((form) => {
        if (form.dataset.form === '__more') return;
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const action = form.dataset.form;
            const box = action.startsWith('name') ? $('#out-name') : $(`#out-${action}`);
            run(form, box, action, undefined, true);
        });
    });

    // 恢复上次输入
    $$('form[data-form]').forEach((f) => {
        if (f.dataset.form === '__more') return;
        restoreForm(f);
        applyBirth(f);
    });
    syncTodayBtn(); // 恢复上次日期后再判断一次
    initMore();

    // 首次渲染黄历（若 URL 指定了别的 tab 则按 URL）
    const params = new URLSearchParams(location.search);
    const tabFromUrl = params.get('tab') || location.hash.replace(/^#/, '');
    if (tabFromUrl && TAB_KEYS().includes(tabFromUrl)) setTab(tabFromUrl);
    else run($('[data-form=almanac]'), $('#out-almanac'));

    if (params.has('tab') && params.size > 1) {
        const form = currentTab === 'more' ? $('#more-form') : $(`[data-form=${currentTab}]`);
        if (form) {
            for (const [k, v] of params) {
                if (k === 'tab') continue;
                const el = form.querySelector(`[name="${k}"]`);
                if (!el) continue;
                if (el.type === 'checkbox') el.checked = v === 'true' || v === '1';
                else el.value = v;
            }
            const box = currentTab === 'more' ? $('#out-more') : currentTab.startsWith('name') ? $('#out-name') : $(`#out-${currentTab}`);
            // 「更多」页的 action 是当前选中的模块（activeMore.key），不是标签名 'more'
            const act = currentTab === 'more' ? (activeMore && activeMore.key) : currentTab;
            if (act) run(form, box, act, currentTab === 'more' && activeMore ? activeMore.render : undefined);
        }
    }

    // 本地历史记录（纯本机，不入网）
    const footerEl = $('footer');
    if (footerEl) {
        const h = document.createElement('details');
        h.className = 'more';
        h.id = 'history-box';
        h.innerHTML = '<summary>最近记录<span id="history-count"></span></summary><ul class="plain" id="history-list"></ul>';
        footerEl.append(h);
        renderHistory();
    }

    // 口径与出处
    const citeRes = window.Xuanji.run('citations', {});
    if (citeRes && citeRes.ok && citeRes.result && citeRes.result.items) {
        const items = citeRes.result.items;
        const footer = $('footer');
        if (footer && items.length) {
            const d = document.createElement('details');
            d.className = 'more';
            d.innerHTML = `<summary>口径与出处（${items.length} 条）</summary><ul class="plain">${items.map((c) => `<li><b>《${esc(c.book)}》</b>（${esc(c.kind)}）${esc(c.quote)}<br><span class="note">${esc(c.note || '')}</span></li>`).join('')}</ul>`;
            footer.append(d);
        }
    }

    // Service Worker（离线可用）
    if ('serviceWorker' in navigator && location.protocol === 'https:') {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
}

init().catch((err) => {
    const box = document.getElementById('out-almanac');
    if (box) box.innerHTML = `<div class="error">初始化失败：${esc((err && err.message) || err)}</div>`;
});
