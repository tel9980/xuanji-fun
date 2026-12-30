// 纯前端 UI 层：只负责把 Xuanji.run() 的确定性结果渲染出来，不自行推算任何干支/星曜/宜忌。
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const today = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const SEX = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];

function kv(k, v) { return `<div class="kv"><span class="k">${esc(k)}</span><span class="v">${esc(v)}</span></div>`; }
function card(title, body) { return `<div class="card"><h2>${esc(title)}</h2>${body}</div>`; }
function pills(list, cls = '') { return (list || []).map((x) => `<span class="pill ${cls}">${esc(x)}</span>`).join(''); }
function showError(box, res) { box.innerHTML = `<div class="error">${esc(res.error || '计算失败')}</div>`; }
function dateParts(ymd) { const [y, m, d] = ymd.split('-').map(Number); return { y, m, d }; }

function renderAlmanac(r) {
    const g = r.ganzhi, p = r.positions, j = r.jieQi, h = r.dailyHexagram;
    let s = card('干支与历法', `<div class="grid">
        ${kv('公历', r.meta.date)}${kv('农历', r.lunarDate)}${kv('干支（立春界）', `${g.year}年 ${g.month}月 ${g.day}日`)}
        ${kv('生肖（立春界）', g.shengXiao)}${kv('建除十二神', r.zhiXing)}${kv('月相', r.yueXiang)}
        ${kv('上一节气', `${j.prev.name} · ${j.prev.date}`)}${kv('下一节气', `${j.next.name} · ${j.next.date}`)}
        ${kv('二十八宿', `${r.xiu.xiu} · ${r.xiu.zheng} · ${r.xiu.animal}`)}
    </div>`);
    s += card('宜忌与冲煞', `<div class="grid">${kv('宜', r.yi.join('、'))}${kv('忌', r.ji.join('、'))}${kv('冲煞', `${r.chong.text} · ${r.chong.sha}`)}${kv('彭祖百忌', `${r.pengZu.gan} / ${r.pengZu.zhi}`)}</div>
        <h3>吉神</h3><div>${pills(r.jiShen, 'good')}</div><h3>凶煞</h3><div>${pills(r.xiongSha, 'bad')}</div>`);
    s += card('方位与每日一卦', `<div class="grid">${kv('财神', p.caiShen)}${kv('喜神', p.xiShen)}${kv('阳贵', p.yangGui)}${kv('阴贵', p.yinGui)}${kv('福神', p.fuShen)}</div>
        <h3>每日一卦 · ${esc(h.symbol)} ${esc(h.name)}</h3><p class="note">${esc(h.gist)}</p>`);
    if (r.meta.boundaryNote) s += `<p class="note">${esc(r.meta.boundaryNote)}</p>`;
    return s;
}

function renderBazi(r) {
    const ps = r.pillars, dm = r.dayMaster, w = r.wuxing, st = r.strength, ss = r.shenSha || {};
    let tbl = `<table><tr><th>四柱</th><th>干支</th><th>纳音</th><th>藏干 / 十神</th><th>主星</th><th>旬空</th></tr>`;
    for (const [k, label] of [['year', '年柱'], ['month', '月柱'], ['day', '日柱'], ['hour', '时柱']]) {
        const p = ps[k]; if (!p) continue;
        tbl += `<tr><td>${label}</td><td><b>${esc(p.ganZhi)}</b></td><td>${esc(p.naYin)}</td>
            <td>${esc((p.cangGan || []).map((x) => `${x.gan}(${x.shiShen})`).join('、'))}</td>
            <td>${esc(p.shiShenGan)}</td><td>${esc(p.xunKong)}</td></tr>`;
    }
    tbl += '</table>';
    let s = card('四柱与日主', `<div class="grid">${kv('日主', `${dm.gan} · ${dm.wuxing} · ${dm.yinYang}`)}${kv('旺衰（简化）', st.state)}${kv('五行计数', Object.entries(w.counts || {}).map(([k, v]) => `${k}${v}`).join(' · '))}${kv('生肖', r.meta?.shengXiao || '')}</div>
        <p class="note">${esc(st.favorable)}　${esc(st.note || '')}</p>${tbl}`);
    if (r.qiYun || r.jiaoYun) s += card('起运与交运', `<div class="grid">${kv('起运', r.qiYun?.text || '')}${kv('交运', r.jiaoYun?.text || '')}${kv('胎元', ss.taiYuan || '')}${kv('命宫', ss.mingGong || '')}${kv('身宫', ss.shenGong || '')}</div>`);
    if (r.daYun?.length) s += card('大运', `<table><tr><th>干支</th><th>起止年份</th><th>起运岁数</th><th>天干十神</th></tr>${r.daYun.map((d) => `<tr><td>${esc(d.ganZhi)}</td><td>${esc(d.startYear)}–${esc(d.endYear)}</td><td>${esc(d.startAge)}</td><td>${esc(d.shiShenGan)}</td></tr>`).join('')}</table>`);
    if (r.liuNian?.length) s += card('流年', `<div>${r.liuNian.map((d) => `<span class="pill">${esc(d.year)} ${esc(d.ganZhi)} ${esc(d.shiShenGan)}</span>`).join('')}</div>`);
    if (ss.stars?.length) s += card('神煞', `<div>${ss.stars.map((x) => `<span class="pill ${x.type === '吉星' ? 'good' : 'bad'}">${esc(x.name)} · ${esc((x.hits || []).map((h) => h.pillar).join('、'))}</span>`).join('')}</div>`);
    if (r.tiaoHou) s += card('穷通宝鉴调候', `<div class="grid">${kv('日干 / 季令', `${r.tiaoHou.dayGan} / ${r.tiaoHou.season}`)}${kv('喜', (r.tiaoHou.xi || []).join('、'))}${kv('忌', (r.tiaoHou.ji || []).join('、'))}</div><p class="note">${esc(r.tiaoHou.why || '')}${r.tiaoHou.source ? ` ——《${esc(r.tiaoHou.source.book)}》` : ''}</p>`);
    if (r.meta?.notes?.length) s += card('口径说明', `<ul>${r.meta.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`);
    return s;
}

function renderZiwei(r) {
    let s = card('命盘概览', `<div class="grid">${kv('五行局', r.fiveElementsClass || '')}${kv('命主', r.soul || '')}${kv('身主', r.body || '')}
        ${kv('公历', r.meta?.solar || '')}${kv('农历', r.meta?.lunar || '')}${kv('时辰', r.meta?.hourZhi || '')}</div>`);
    const order = ['命宫', '兄弟', '夫妻', '子女', '财帛', '疾厄', '迁移', '奴仆', '官禄', '田宅', '福德', '父母'];
    const ps = [...(r.palaces || [])].sort((a, b) => order.indexOf(a.palace) - order.indexOf(b.palace));
    s += card('十二宫', `<div class="palace-grid">${ps.map((p) => `<div class="palace"><b>${esc(p.palace)} ${esc(p.stemBranch || '')}</b>
        <div>${esc((p.majorStars || []).map((x) => typeof x === 'string' ? x : `${x.name}(${x.brightness || ''})`).join('、'))}</div>
        <div class="minor">${esc((p.minorStars || []).join('、'))}</div>
        <div class="minor">${esc((p.adjectiveStars || []).slice(0, 8).join('、'))}</div></div>`).join('')}</div>`);
    if (r.meta?.notes?.length) s += card('口径说明', `<ul>${r.meta.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`);
    return s;
}

function renderName(r) {
    const isGen = Array.isArray(r.candidates);
    let s = card(isGen ? '候选名' : '评估结论', isGen
        ? `<div class="grid">${r.candidates.map((c) => `<div class="kv"><span class="v">${esc(c.name)}</span><span class="k">${esc((c.chars || []).map((x) => `${x.char}·${x.wuxing || ''}`).join(' '))}　${esc(c.match || '')}</span></div>`).join('')}</div>`
        : `<div class="grid">${kv('姓名', r.meta?.name || '')}${kv('判定', r.verdict?.verdict || '')}${kv('说明', r.verdict?.text || '')}</div>
           <h3>逐字五行</h3><table><tr><th>字</th><th>五行</th><th>字库状态</th></tr>${(r.chars || []).map((d) => `<tr><td>${esc(d.char)}</td><td>${esc(d.wuxing || '未收录')}</td><td>${esc(d.status)}</td></tr>`).join('')}</table>`);
    if (r.favor) s += card('喜用倾向', `<div>${pills(r.favor.favorable || [], 'good')} ${esc(r.favor.rule || '')}</div><p class="note">${esc(r.favor.note || '')}</p>`);
    if (r.sources?.length) s += card('口径出处', `<ul>${r.sources.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`);
    const notes = [...(r.meta?.notes || []), ...(r.notes || [])];
    if (notes.length) s += `<p class="note">${esc(notes.join('；'))}</p>`;
    return s;
}

function renderZeri(r) {
    let s = card('筛选概览', `<div class="grid">${kv('事项', r.meta.task)}${kv('范围', `${r.meta.startDate} 起 ${r.meta.days} 天`)}${kv('推荐日', (r.best || []).join('、') || '无')}${kv('可用日', (r.usable || []).join('、') || '无')}${kv('排除数', r.excludedCount)}</div>
        <p class="note">${esc(r.meta.ruleNote)}</p>`);
    const rows = (r.days || []).filter((d) => d.verdict === '推荐' || d.verdict === '可用').slice(0, 20);
    s += card('推荐 / 可用日明细', `<table><tr><th>日期</th><th>农历</th><th>干支</th><th>建除</th><th>冲</th><th>判定</th><th>理由</th></tr>${rows.map((d) => `<tr>
        <td>${esc(d.date)}</td><td>${esc(d.lunar)}</td><td>${esc(d.dayGanZhi)}</td><td>${esc(d.zhiXing)}</td><td>${esc(d.chong)}</td>
        <td><span class="pill ${d.verdict === '推荐' ? 'good' : 'mid'}">${esc(d.verdict)}</span></td><td>${esc(d.reasons.join('；'))}</td></tr>`).join('') || '<tr><td colspan="7">无符合条件日期</td></tr>'}</table>`);
    if (r.avoid?.length) s += card('回避日', `<div>${r.avoid.map((a) => `<span class="pill bad">${esc(a)}</span>`).join('')}</div>`);
    return s;
}

const RENDER = { almanac: renderAlmanac, bazi: renderBazi, ziwei: renderZiwei, name: renderName, zeri: renderZeri };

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

function run(form, box, action) {
    const act = action || form.dataset.form;
    const res = window.Xuanji.run(act, collect(form));
    if (!res.ok) { showError(box, res); return; }
    const render = RENDER[act] || (act.startsWith('name') ? renderName : null);
    box.innerHTML = render ? render(res.result) + `<p class="note">${esc(res.disclaimer)}</p>` : '';
}

async function init() {
    const metaRes = window.Xuanji.run('meta');
    if (!metaRes || !metaRes.ok) throw new Error((metaRes && metaRes.error) || '引擎初始化失败');
    const meta = metaRes.result || metaRes;
    $('#meta-line').textContent = `本地字库 ${meta.charWuxingCount} 字 · 候选字 ${meta.candidateCharCount} 字 · 支持 ${meta.tasks.length} 类择日事项 · 离线可用`;

    $$('select[name=hour]').forEach((sel) => {
        for (let h = 0; h < 24; h++) {
            const o = document.createElement('option'); o.value = h;
            o.textContent = `${String(h).padStart(2, '0')}:00（${ZHI[(h + 1) % 12]}时）`;
            sel.append(o);
        }
    });
    $$('#city-select, .city-select').forEach((sel) => {
        meta.cities.forEach((c) => { const o = document.createElement('option'); o.value = c; o.textContent = c; sel.append(o); });
    });
    meta.tasks.forEach((t) => { const o = document.createElement('option'); o.value = t; o.textContent = t; $('#zeri-task').append(o); });
    SEX.forEach((s) => { const o = document.createElement('option'); o.value = s; o.textContent = s; $('select[name=shengXiao]').append(o); });

    $('#almanac-date').value = today();
    $('#bazi-date').value = '1990-08-16';
    $('#ziwei-date').value = '1990-08-16';
    $('#zeri-start').value = today();

    $$('#tabs button').forEach((btn) => btn.addEventListener('click', () => {
        $$('#tabs button').forEach((b) => b.classList.remove('active'));
        $$('.panel').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        $(`#panel-${btn.dataset.tab}`).classList.add('active');
    }));
    $$('.subtabs button').forEach((btn) => btn.addEventListener('click', () => {
        $$('.subtabs button').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        $$('#panel-name .form').forEach((f) => f.classList.toggle('hidden', f.dataset.form !== btn.dataset.sub));
        $('#out-name').innerHTML = '';
    }));
    const nameForm = $('[data-form=nameAssess]');
    const toggleBirth = () => nameForm.querySelector('.birth-extra').style.opacity = nameForm.querySelector('[name=withBirth]').checked ? '1' : '.45';
    nameForm.querySelector('[name=withBirth]').addEventListener('change', toggleBirth);
    toggleBirth();
    $('#almanac-today').addEventListener('click', () => { $('#almanac-date').value = today(); run($('[data-form=almanac]'), $('#out-almanac')); });

    $$('form[data-form]').forEach((form) => form.addEventListener('submit', (e) => {
        e.preventDefault();
        const action = form.dataset.form;
        const box = action.startsWith('name') ? $('#out-name') : $(`#out-${action}`);
        run(form, box, action);
    }));

    run($('[data-form=almanac]'), $('#out-almanac'));
}
init().catch((err) => {
    const box = document.getElementById('out-almanac');
    if (box) box.innerHTML = `<div class="error">初始化失败：${esc((err && err.message) || err)}</div>`;
});
