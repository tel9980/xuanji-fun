// web/more.js — 「更多」页 12 个模块的浏览器端描述（表单 + 渲染）。
// 非 ES module：IIFE 定义 window.XuanjiMore；由宿主 web/ui.js 读取。
// 约定：render(result) 返回 HTML 字符串；UI 帮助函数在函数体内懒取 window.XuanjiUI。
(function () {
    'use strict';

    var ZHI = '子丑寅卯辰巳午未申酉戌亥';

    // 时辰下拉：0–23 点，标注对应地支（与 engine/tables.js 的 hourToZhi 一致：0 点子时、1 点丑时…）。
    var HOUR_OPTIONS = Array.from({ length: 24 }, function (_, h) {
        var label = String(h).padStart(2, '0') + ':00（' + ZHI[Math.floor(((h + 1) % 24) / 2)] + '时）';
        return '<option value="' + h + '">' + label + '</option>';
    }).join('');
    var HOUR_SELECT = '<option value="">（不指定）</option>' + HOUR_OPTIONS;

    // 罗盘 24 山（与 engine/fengshui.js 的 MOUNTAINS_24 同序：壬子癸丑艮寅甲卯乙辰巽巳丙午丁未坤申庚酉辛戌乾亥）。
    var MOUNTAIN_OPTIONS = '壬子癸丑艮寅甲卯乙辰巽巳丙午丁未坤申庚酉辛戌乾亥'.split('')
        .map(function (m) { return '<option value="' + m + '">' + m + '山</option>'; }).join('');

    // MBTI 24 题（与 engine/mbti.js QUESTIONS 同序同文；A 选项=0、B 选项=1）。
    var MBTI_QUESTIONS = [
        ['聚会散场后，你通常觉得：', '充了电、更精神', '有点累、想独处静静'],
        ['遇到新鲜事，你更倾向于先：', '说出来、找人聊', '在心里琢磨'],
        ['周末理想状态是：', '约朋友出去玩', '自己待着做喜欢的事'],
        ['思考问题时你更习惯：', '边说边理清', '先想清楚再开口'],
        ['在人群里待久了你会：', '如鱼得水', '想找角落透口气'],
        ['认识新人，你一般：', '主动搭话不怯场', '等别人先开口'],
        ['接收信息时你更信任：', '眼前事实与细节', '背后的含义与关联'],
        ['读一段说明，你更在意：', '步骤对不对、能不能照做', '它想解决什么根本问题'],
        ['你更喜欢的表达是：', '就事论事、给具体例子', '打比方、讲大方向'],
        ['展望未来你更容易：', '落到可执行的计划', '先构想各种可能性'],
        ['你更看重：', '经验和可靠的做法', '新点子和灵感'],
        ['听人讲话，你常先抓：', '字面意思', '弦外之音'],
        ['做决定时你更看重：', '逻辑与对错', '人情与和谐'],
        ['朋友向你倒苦水，你先：', '帮 ta 分析怎么解决', '先共情、陪着 ta'],
        ['被批评时你第一反应是：', '他说得有没有道理', '他是不是针对我'],
        ['你更受不了：', '不讲逻辑的人', '冷冰冰伤人的人'],
        ['写评价你偏好：', '直说优缺点', '先肯定再委婉提'],
        ['团队里你更像：', '把事做对的把关者', '照顾气氛的粘合剂'],
        ['出门旅行你更爱：', '提前定好行程', '到了再说、随机应变'],
        ['面对 deadline 你通常：', '早早做完才安心', '最后冲刺也出得来'],
        ['你的书桌/桌面：', '分类收纳有秩序', '乱但有我的逻辑'],
        ['新计划你更想：', '先定目标再排期', '先开干再调整'],
        ['你更喜欢的生活是：', '有安排、可控', '留白、有弹性'],
        ['收到任务你先：', '拆步骤列清单', '先摸着石头过河'],
    ];

    // 每个维度两极（与引擎 DIMENSIONS.poles 同序）。
    var MBTI_POLES = { EI: ['E', 'I'], SN: ['S', 'N'], TF: ['T', 'F'], JP: ['J', 'P'] };

    // ── UI 帮助函数（懒取，render 里才用） ──────────────────────────
    function ui() {
        var U = window.XuanjiUI;
        if (!U) throw new Error('页面缺少 UI 帮助函数（window.XuanjiUI），无法渲染结果');
        return U;
    }

    function esc(v) {
        return ui().esc(v);
    }

    /** 把二维数组渲染成表格（单元格全部转义）。 */
    function table(headers, rows) {
        var U = ui();
        var head = '<thead><tr>' + headers.map(function (h) { return '<th>' + U.esc(h) + '</th>'; }).join('') + '</tr></thead>';
        var body = '<tbody>' + rows.map(function (r) {
            return '<tr>' + r.map(function (c) {
                return '<td>' + U.esc(c === undefined || c === null ? '—' : c) + '</td>';
            }).join('') + '</tr>';
        }).join('') + '</tbody>';
        return '<table>' + head + body + '</table>';
    }

    /** 从 form 里按 name 取一个控件值；form 可以是 <form>，也可以是普通对象。 */
    function val(form, name) {
        if (!form) return '';
        if (form.elements && form.elements[name] !== undefined) {
            var el = form.elements[name];
            if (el && typeof el === 'object' && 'value' in el) return el.value == null ? '' : String(el.value);
            if (typeof el === 'string') return el;
        }
        if (typeof form.querySelector === 'function') {
            var q = form.querySelector('[name="' + name + '"]');
            if (q) return q.value == null ? '' : String(q.value);
        }
        var v = form[name];
        return v == null ? '' : String(v);
    }

    function list(arr, sep) {
        return (arr || []).filter(function (x) { return x !== undefined && x !== null && x !== ''; }).join(sep || '、') || '—';
    }

    /** 六爻卦象：六行阴阳线，自上而下（上爻→初爻），标出世/应与动爻。 */
    function hexHtml(r) {
        var lines = r.lines || [];
        if (!lines.length) return '';
        var rows = lines.slice().reverse().map(function (l) {
            var yin = l.yinYang !== '阳';
            var bar = yin ? '<i class="half"></i><i class="half"></i>' : '<i></i>';
            var mark = (l.isShi ? '世' : (l.isYing ? '应' : '')) + (l.moving ? '·动' : '');
            return '<div class="hex-row' + (l.moving ? ' moving' : '') + '">' +
                '<span class="hex-label">' + esc(l.name) + '</span>' +
                '<span class="hex-bar">' + bar + '</span>' +
                '<span class="hex-mark">' + esc(mark) + '</span>' +
                '</div>';
        }).join('');
        return '<div class="hex" role="img" aria-label="卦象 ' + esc((r.ben || {}).name || '') + '">' + rows + '</div>';
    }

    /** 摇一摇区（六爻 / 梅花 / 小六壬 / 奇门 / 大六壬共用）。 */
    function tossPlay(dice, tip, btnText) {
        return '<div class="toss">' +
            '<div class="toss-coins" aria-hidden="true">' + dice + '</div>' +
            '<div class="toss-side">' +
                '<button type="button" class="ghost" id="toss-btn">' + (btnText || '摇一摇') + '</button>' +
                '<div class="toss-out" id="toss-out">' + tip + '</div>' +
                '<button type="button" class="linkish" id="motion-btn">用手机摇：开启</button>' +
            '</div>' +
        '</div>';
    }

    // ── 12 个模块 ────────────────────────────────────────────────────
    window.XuanjiMore = [
        // 1. 六爻
        {
            key: 'liuyao',
            label: '六爻',
            hint: '摇六次硬币成一卦，看这件事的成与不成',
            play: tossPlay('<span class="coin">?</span><span class="coin">?</span><span class="coin">?</span>',
                '点一下摇一次，连摇六次成一卦', '摇一摇（1/6）'),
            form:
                '<div class="row">' +
                    '<label>起卦方式 <select name="mode">' +
                        '<option value="numbers">报六个数（6/7/8/9）</option>' +
                        '<option value="coins">掷币记录（背/字）</option>' +
                    '</select></label>' +
                    '<label>起卦日期（可留空＝今天） <input type="date" name="date"></label>' +
                '</div>' +
                '<div class="row">' +
                    '<label>六个数（自下而上：初爻→上爻） <input type="text" name="nums" placeholder="7,8,7,9,8,7"></label>' +
                    '<label>或掷币记录（六次×三枚，共 18 个背/字） <input type="text" name="coins" placeholder="背背背 背背字 背字字 背背背 背字字 背背字"></label>' +
                '</div>' +
                '<label>所问何事（写具体点，方便定用神） <input type="text" name="question" placeholder="例如：这次面试能不能过"></label>',
            collect: function (form) {
                return {
                    mode: val(form, 'mode'),
                    date: val(form, 'date'),
                    nums: val(form, 'nums'),
                    coins: val(form, 'coins'),
                    question: val(form, 'question'),
                };
            },
            render: function (r) {
                var U = ui();
                var meta = r.meta || {};
                var ben = r.ben || {};
                var moving = r.moving || [];
                var guide = r.liuqinGuide || {};
                var plain = [];

                plain.push('这一卦叫「<b>' + esc(ben.name) + '</b>」' +
                    (r.bian ? '，动爻一变就成了「<b>' + esc(r.bian.name) + '</b>」' : '') + '。');
                if (ben.gist) plain.push('本卦的意思：' + esc(String(ben.gist).replace(/[。；;]\s*$/, '')) + '。');
                if (r.bian && r.bian.gist) plain.push('变卦的意思：' + esc(String(r.bian.gist).replace(/[。；;]\s*$/, '')) + '——事情大概会往这个方向走。');
                if (r.shiYing) {
                    plain.push('「世」在' + esc(r.shiYing.shiName) + '，是问卦的人（你）；「应」在' + esc(r.shiYing.yingName) + '，是对方或所问的事。');
                }
                plain.push(moving.length
                    ? '有 ' + moving.length + ' 个爻在动（' + esc(list(moving.map(function (m) { return m.name; }))) + '），说明事情正在变化。'
                    : '六个爻都没动，局面比较稳，一时半会儿不会有大的变化。');
                if (r.yongShen) {
                    if (r.yongShen.found) {
                        var tg = r.yongShen.targets || [];
                        plain.push('看这件事该看「' + esc(list(tg)) + '」——' +
                            esc(tg.map(function (k) { return k + '＝' + (guide[k] || k); }).join('；')) + '。');
                        if (String(r.yongShen.note || '').indexOf('婚恋') >= 0) {
                            plain.push('问姻缘的老规矩：<b>男看妻财、女看官鬼</b>。两个都摆出来了，你按自己的情况取一个。');
                        }
                        var yl = r.yongShen.lines || [];
                        if (yl.length) {
                            plain.push('它们在这卦里：' + esc(yl.map(function (l) {
                                return l.name + '（' + l.liuqin + (l.isShi ? '·世' : '') + (l.moving ? '·动' : '') + '·' + l.wangShuai + '）';
                            }).join('、')) + '（旺＝最有力，相＝有力，休＝一般，囚＝弱，死＝很弱）');
                        }
                    } else {
                        plain.push('这件事该看哪一类，我还没认出来。六爻传统按事情分五类：' +
                            '求财看「妻财」、问工作官司看「官鬼」、问文书考试看「父母」、问孩子看「子孙」、问朋友看「兄弟」。' +
                            '把问题写具体一点（比如「这次面试能不能过」「这笔钱能不能收回来」）就能对上。');
                    }
                }
                var body = '<div class="card lead"><h2>六爻 · 所问：' + esc(meta.question || '（未写）') + '</h2>' +
                    hexHtml(r) +
                    '<p class="big">' + esc(ben.name) + (ben.kingWen ? ' · 第 ' + esc(ben.kingWen) + ' 卦' : '') + '</p>' +
                    '<ul class="plain">' + plain.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' +
                    '<p class="note">' + esc(r.disclaimer || ('起卦日期：' + (meta.solarText || '今天'))) + '</p></div>';

                var detail = '';
                detail += '<h3>六爻明细</h3>' + table(
                    ['爻位', '六神', '纳甲', '六亲', '阴阳', '动', '世应', '旺衰'],
                    (r.lines || []).map(function (l) {
                        return [
                            l.name, l.liushen, l.ganZhi, l.liuqin,
                            l.yinYang === '阳' ? '阳' : '阴',
                            l.moving ? '动' : '',
                            l.isShi ? '世' : (l.isYing ? '应' : ''),
                            l.wangShuai,
                        ];
                    })
                );
                if (moving.length) {
                    detail += '<h3>动爻变化</h3>' + table(['爻位', '动爻', '六亲', '变出', '变出六亲', '生克'],
                        moving.map(function (m) { return [m.name, m.ganZhi, m.liuqin, m.to, m.toLiuqin, m.rel]; }));
                }
                if (r.guaTi) {
                    detail += '<h3>卦体</h3>' + table(['项目', '值'], [
                        ['所属宫', r.guaTi.palace + '（' + r.guaTi.palaceWuxing + '）'],
                        ['卦性', r.guaTi.gen],
                        ['世 / 应', r.guaTi.shiName + ' / ' + r.guaTi.yingName],
                        ['动爻数', r.guaTi.movingCount],
                        ['备注', r.guaTi.note],
                    ]);
                }
                if (r.liuqinGuide) {
                    detail += '<h3>六亲白话</h3>' + table(['六亲', '白话'], Object.keys(r.liuqinGuide).map(function (k) {
                        return [k, r.liuqinGuide[k]];
                    }));
                }
                if (r.yongShen && r.yongShen.lines && r.yongShen.lines.length) {
                    detail += '<h3>用神落点</h3>' + table(['爻位', '六亲', '干支', '旺衰', '旬空'],
                        r.yongShen.lines.map(function (l) { return [l.name, l.liuqin, l.ganZhi, l.wangShuai, l.xunKong]; }));
                }
                if (r.yongShen && r.yongShen.note) detail += '<p class="note">' + esc(r.yongShen.note) + '</p>';
                if (r.yongShen && r.yongShen.yingqi && r.yongShen.yingqi.length) {
                    detail += '<h3>应期参考（启发式，不可据此断死月日）</h3><ul class="plain">' +
                        r.yongShen.yingqi.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
                }
                detail += '<h3>时间与起卦</h3>' + table(['项目', '值'], [
                    ['起卦日期（公历）', meta.solarText],
                    ['农历', meta.lunarText],
                    ['节气', meta.jieQi],
                    ['月建', meta.yueJian ? meta.yueJian.ganZhi + '（' + meta.yueJian.zhi + '月，' + meta.yueJian.wuxing + '）' : ''],
                    ['日辰', meta.riChen ? meta.riChen.ganZhi + '（' + meta.riChen.wuxing + '）' : ''],
                    ['起卦方式', meta.mode === 'coins' ? '掷币' : '报数'],
                    ['取数来源', meta.tossSource],
                ]);
                if (meta.notes && meta.notes.length) detail += '<p>' + esc(meta.notes.join('；')) + '</p>';
                return body + U.details('原始卦象与技术细节', detail);
            },
        },

        // 2. 梅花易数
        {
            key: 'meihua',
            label: '梅花易数',
            hint: '按时间或两个数起卦，看体用生克断吉凶',
            play: tossPlay('<span class="die">?</span><span class="die">?</span>', '摇出两个数，按这两个数起卦'),
            playKind: 'shake',
            shake: { fields: ['num1', 'num2'], mode: 'number' },
            form:
                '<div class="row">' +
                    '<label>起卦方式 <select name="mode">' +
                        '<option value="time">按时间起卦</option>' +
                        '<option value="number">报两个数起卦</option>' +
                    '</select></label>' +
                    '<label>日期（时间起卦用，可留空＝今天） <input type="date" name="date"></label>' +
                    '<label>时辰（可留空＝此刻） <select name="hour">' + HOUR_SELECT + '</select></label>' +
                '</div>' +
                '<div class="row">' +
                    '<label>第一个数（报数起卦用） <input type="number" name="num1" min="1" placeholder="如 17"></label>' +
                    '<label>第二个数 <input type="number" name="num2" min="1" placeholder="如 28"></label>' +
                '</div>' +
                '<label>所问何事 <input type="text" name="question" placeholder="例如：这个项目能不能成"></label>',
            collect: function (form) {
                return {
                    mode: val(form, 'mode'),
                    date: val(form, 'date'),
                    hour: val(form, 'hour'),
                    num1: val(form, 'num1'),
                    num2: val(form, 'num2'),
                    question: val(form, 'question'),
                };
            },
            render: function (r) {
                var U = ui();
                var meta = r.meta || {};
                var gua = r.gua || {};
                var t = r.tiYong || {};
                var ben = gua.ben || {};
                var lines = [];
                var REL = { '比和': '你和所问的事是同一股气，顺', '用生体': '外面的事来帮你（最顺）', '体克用': '主动权在你，费点力也能成', '体生用': '你出力多、回报慢', '用克体': '外力压着你（最不顺）' };
                lines.push('这一卦叫「<b>' + esc(ben.name) + '</b>」（上' + esc(ben.upper) + '下' + esc(ben.lower) + '）——' + esc(String(ben.gist || '').replace(/[。；;]\s*$/, '')) + '。');
                lines.push('你自己是「体」卦 <b>' + esc(t.ti ? t.ti.name : '') + '</b>（五行' + esc(t.ti ? t.ti.wuxing : '') + '），所问的事是「用」卦 <b>' + esc(t.yong ? t.yong.name : '') + '</b>（五行' + esc(t.yong ? t.yong.wuxing : '') + '）。');
                lines.push('体用关系：<b>' + esc(t.relation || '') + '</b>' + (REL[t.relation] ? '（' + esc(REL[t.relation]) + '）' : '') + '——' + esc(t.text || ''));
                if (gua.movingYao) lines.push('第 ' + esc(gua.movingYao) + ' 爻在动（' + esc(gua.movingWen || '') + '），所以这一卦会有变化。');
                if (gua.bian) lines.push('变卦是「<b>' + esc(gua.bian.name) + '</b>」——' + esc(String(gua.bian.gist || '').replace(/[。；;]\s*$/, '')) + '。');
                var body = U.leadCard('梅花易数 · 所问：' + (meta.question || '（未写）'),
                    esc(t.level || '') + '（' + esc(t.relation || '') + (REL[t.relation] ? '·' + esc(REL[t.relation]) : '') + '）', lines, r.disclaimer || '');
                var detail = '';
                detail += '<h3>三卦</h3>' + table(['卦', '名称', '上卦', '下卦', '一句话'], [
                    ['本卦', ben.name, ben.upper, ben.lower, ben.gist],
                    ['互卦', gua.hu ? gua.hu.name : '—', gua.hu ? gua.hu.upper : '—', gua.hu ? gua.hu.lower : '—', gua.hu ? gua.hu.gist : '—'],
                    ['变卦', gua.bian ? gua.bian.name : '—', gua.bian ? gua.bian.upper : '—', gua.bian ? gua.bian.lower : '—', gua.bian ? gua.bian.gist : '—'],
                ]);
                detail += '<h3>体用</h3>' + table(['项目', '值'], [
                    ['体卦', t.ti ? t.ti.name + '（' + t.ti.wuxing + '，' + t.ti.position + '）' : '—'],
                    ['用卦', t.yong ? t.yong.name + '（' + t.yong.wuxing + '，' + t.yong.position + '）' : '—'],
                    ['体用关系', t.relation],
                    ['吉凶等级', t.level],
                    ['动爻', gua.movingYao + '（' + gua.movingWen + '）'],
                ]);
                detail += '<h3>起卦过程</h3><p>' + esc(meta.originText || '') + '</p>';
                if (r.disclaimer) detail += '<p>' + esc(r.disclaimer) + '</p>';
                return body + U.details('卦象与体用细节', detail);
            },
        },

        // 3. 奇门遁甲
        {
            key: 'qimen',
            label: '奇门遁甲',
            hint: '按起局时辰排九宫，看值符值使与九宫吉凶',
            play: tossPlay('<span class="die">?</span>', '摇一个时辰起局（活时法，不是真实时间）'),
            playKind: 'shake',
            shake: { kind: 'hour', date: true },
            form:
                '<div class="row">' +
                    '<label>起局日期 <input type="date" name="date"></label>' +
                    '<label>起局时辰（必填） <select name="hour"><option value="">（请选择）</option>' + HOUR_OPTIONS + '</select></label>' +
                '</div>',
            collect: function (form) {
                return { date: val(form, 'date'), hour: val(form, 'hour') };
            },
            render: function (r) {
                var U = ui();
                var meta = r.meta || {};
                var ju = meta.ju || {};
                var zhiShi = r.zhiShi || {};
                var xun = r.xun || {};
                var hz = r.hazards || {};
                var lines = [];
                var palDir = {};
                Object.keys(r.palaces || {}).forEach(function (k) { palDir[r.palaces[k].palace] = r.palaces[k].direction; });
                lines.push('这一局是「<b>' + (ju.yangDun ? '阳遁' : '阴遁') + ' ' + esc(ju.ju) + ' 局</b>」——节气' + esc(ju.jq) + '、' + esc(ju.yuan) + '，日干支 ' + esc(meta.ganzhi ? meta.ganzhi.day : '') + '，时干支 ' + esc(meta.ganzhi ? meta.ganzhi.time : '') + '。');
                lines.push('领头的星（值符）是 <b>' + esc(r.zhiFu) + '</b>；领头的门（值使）是 <b>' + esc(zhiShi.gate) + '</b>，落在 ' + esc(zhiShi.palace) + ' 宫' + (palDir[zhiShi.palace] ? '（' + esc(palDir[zhiShi.palace]) + '）' : '') + '。');
                lines.push('旬空（这两个地支这会儿是空的，事容易差一口气）：' + esc(list(r.kongWang)) + '；旬首 ' + esc(xun.name) + '（遁' + esc(xun.dunYi) + '，落 ' + esc(xun.palace) + ' 宫）。');
                lines.push('要留意的方位：击刑 ' + esc(list(hz.jiXing)) + '；入墓 ' + esc(list(hz.ruMu)) + '；门迫 ' + esc(list(hz.menPo)) + '。（击刑＝别扭受阻，入墓＝事藏使不上劲，门迫＝门克宫、事被压）');
                var body = U.leadCard('奇门遁甲', (ju.yangDun ? '阳遁 ' : '阴遁 ') + esc(ju.ju) + ' 局', lines,
                    (hz.note || r.disclaimer || '') + ' 起局时间：' + esc(meta.solar || ''));

                var rows = (r.palaces ? Object.keys(r.palaces).map(function (k) { return r.palaces[k]; }) : [])
                    .sort(function (a, b) { return (a.palace || 0) - (b.palace || 0); })
                    .map(function (p) {
                        var marks = [];
                        if (p.jiXing) marks.push('击刑');
                        if (p.ruMu) marks.push('入墓');
                        if (p.menPo) marks.push('门迫');
                        if (p.ganGong) marks.push('干宫');
                        if (p.shiGanKeYing) marks.push('时干克应');
                        return [p.palace + ' 宫', p.direction, p.tian, p.tianYi, p.di, p.men || '—', marks.join('、') || '—'];
                    });
                var detail = '<h3>九宫</h3>' + table(['宫', '方位', '天盘星', '天盘干', '地盘干', '八门', '标记'], rows);
                detail += '<h3>值符值使</h3>' + table(['项目', '值'], [
                    ['值符星', r.zhiFu],
                    ['值使门', zhiShi.gate],
                    ['值使落宫', zhiShi.palace],
                    ['旬首', xun.name + '（遁' + xun.dunYi + '，' + xun.palace + ' 宫）'],
                    ['旬空', list(r.kongWang)],
                ]);
                if (r.hazards) {
                    detail += '<h3>格局提示</h3>' + table(['类别', '命中'], [
                        ['击刑', list(hz.jiXing)], ['入墓', list(hz.ruMu)], ['门迫', list(hz.menPo)],
                        ['说明', hz.note],
                    ]);
                }
                detail += '<h3>时间</h3>' + table(['项目', '值'], [
                    ['公历', meta.solar], ['农历', meta.lunar], ['日干支', meta.ganzhi ? meta.ganzhi.day : ''], ['时干支', meta.ganzhi ? meta.ganzhi.time : ''],
                ]);
                if (meta.notes && meta.notes.length) detail += '<p>' + esc(meta.notes.join('；')) + '</p>';
                return body + U.details('九宫盘与技术细节', detail);
            },
        },

        // 4. 大六壬
        {
            key: 'daliuren',
            label: '大六壬',
            hint: '按月将占时起天地盘，排四课看三传（实验性）',
            play: tossPlay('<span class="die">?</span>', '摇一个时辰起课（活时法，不是真实时间）'),
            playKind: 'shake',
            shake: { kind: 'hour', date: true },
            form:
                '<div class="row">' +
                    '<label>占测日期 <input type="date" name="date"></label>' +
                    '<label>占测时辰（必填） <select name="hour"><option value="">（请选择）</option>' + HOUR_OPTIONS + '</select></label>' +
                '</div>',
            collect: function (form) {
                return { date: val(form, 'date'), hour: val(form, 'hour') };
            },
            render: function (r) {
                var U = ui();
                var meta = r.meta || {};
                var sc = r.sanChuan;
                var lines = [];
                lines.push('占的是「' + esc(meta.dayGanZhi) + ' 日、' + esc(meta.zhan) + ' 时」，月将 ' + esc(meta.yuejiang) + '（月支 ' + esc(meta.monthZhi) + '）。');
                lines.push('四课＝把今天的日子和天盘对上号，排出的四组「下→上」：' + esc((r.four || []).map(function (c) { return (c.ben || '—') + '→' + (c.shang || '—'); }).join('、')));
                if (meta.method) lines.push('取传用的是「' + esc(meta.method) + '」法（九宗门之一）。');
                if (sc && sc.length) lines.push('三传＝事情<b>开头 → 过程 → 结果</b>：' + esc(sc.join(' → ')));
                else lines.push('本盘未能推出三传（请核对日期与时辰）');
                var body = U.leadCard('大六壬（实验性）',
                    sc && sc.length ? '三传：' + esc(sc.join(' → ')) : '四课无克，未出三传',
                    lines, (meta.note || ''));

                var earth = r.earth || [];
                var heaven = r.heaven || [];
                var rows = earth.map(function (z, i) { return [z, heaven[i] === undefined ? '—' : heaven[i]]; });
                var detail = '<h3>天地盘</h3>' + table(['地盘', '天盘'], rows);
                detail += '<h3>四课</h3>' + table(['课', '下（地盘）', '上（天盘）'],
                    (r.four || []).map(function (c, i) { return ['第 ' + (i + 1) + ' 课', c.ben, c.shang === undefined ? '—' : c.shang]; }));
                detail += '<h3>三传</h3>' + table(['初传', '中传', '末传'], [sc && sc.length ? sc : ['—', '—', '—']]);
                detail += '<h3>说明</h3><p>' + esc(meta.note || '') + '</p>';
                if (r.sources && r.sources.length) detail += '<p>' + esc(r.sources.join('；')) + '</p>';
                return body + U.details('天地盘、四课、三传', detail);
            },
        },

        // 5. 塔罗
        {
            key: 'tarot',
            label: '塔罗',
            hint: '1/3/5 张牌阵，按日期与问题确定性抽牌',
            form:
                '<div class="row">' +
                    '<label>牌阵 <select name="spread">' +
                        '<option value="1">每日一牌（1 张）</option>' +
                        '<option value="3">三牌阵：过去 / 现在 / 未来</option>' +
                        '<option value="5">五牌阵：过去 / 现在 / 未来 / 建议 / 结果</option>' +
                    '</select></label>' +
                    '<label>牌库 <select name="deck">' +
                        '<option value="major">22 张大阿卡纳</option>' +
                        '<option value="full">78 张全牌</option>' +
                    '</select></label>' +
                    '<label>抽牌日期（可留空＝今天） <input type="date" name="date"></label>' +
                '</div>' +
                '<label>你想问什么（三张/五张牌阵必填） <input type="text" name="question" placeholder="例如：换工作好不好"></label>',
            collect: function (form) {
                return {
                    spread: val(form, 'spread'),
                    deck: val(form, 'deck'),
                    date: val(form, 'date'),
                    question: val(form, 'question'),
                };
            },
            render: function (r) {
                var U = ui();
                var meta = r.meta || {};
                var cards = r.cards || (r.card ? [r.card] : []);
                var lines = cards.map(function (c) {
                    return (c.position ? '<b>' + esc(c.position) + '</b>：' : '') +
                        esc(c.name) + '（' + esc(c.orientation) + '）——关键词：' + esc(c.keyword || '') + '。' + esc(c.text || '');
                });
                if (meta.question) lines.push('所问：' + esc(meta.question));
                var big = cards.map(function (c) { return esc(c.name) + '（' + esc(c.orientation) + '）'; }).join(' / ');
                var body = U.leadCard('塔罗 · ' + (meta.deck === 'full' ? '78 张全牌' : '22 张大阿卡纳'),
                    big, lines, (r.disclaimer || '') + ' 抽牌日期：' + esc(meta.date || ''));

                var detail = '<h3>牌面</h3>' + table(['位置', '牌', '正逆', '花色/序号', '关键词'],
                    cards.map(function (c) { return [c.position || '—', c.name, c.orientation, c.suit ? c.suit + ' ' + (c.rank || '') : c.num, c.keyword]; }));
                detail += '<h3>抽牌参数</h3>' + table(['项目', '值'], [
                    ['牌阵', meta.spread + ' 张'],
                    ['牌库', meta.deck === 'full' ? '78 张全牌' : '22 张大阿卡纳'],
                    ['日期', meta.date],
                    ['问题', meta.question || '—'],
                ]);
                if (r.sources && r.sources.length) detail += '<p>' + esc(r.sources.join('；')) + '</p>';
                return body + U.details('牌面与抽牌参数', detail);
            },
        },

        // 6. 称骨
        {
            key: 'chenggu',
            label: '称骨',
            hint: '把出生年月日时的骨重加起来，查一句古书评语',
            form:
                '<div class="row">' +
                    '<label>出生日期（公历） <input type="date" name="date"></label>' +
                    '<label>出生时辰（必填） <select name="hour"><option value="">（请选择）</option>' + HOUR_OPTIONS + '</select></label>' +
                '</div>',
            collect: function (form) {
                return { date: val(form, 'date'), hour: val(form, 'hour') };
            },
            render: function (r) {
                var U = ui();
                var meta = r.meta || {};
                var w = r.weights || {};
                var v = r.verdict || {};
                var lines = [];
                lines.push('农历：' + esc(meta.lunar || '') + '；年柱 ' + esc(meta.yearGanZhi || ''));
                lines.push('年 ' + esc(w.year ? w.year.label : '') + ' + 月 ' + esc(w.month ? w.month.label : '') +
                    ' + 日 ' + esc(w.day ? w.day.label : '') + ' + 时 ' + esc(w.hour ? w.hour.label : '') +
                    ' = ' + esc(r.total ? r.total.label : ''));
                lines.push(esc(v.text || ''));
                var body = U.leadCard('称骨', '骨重 ' + esc(r.total ? r.total.label : '') + '（' + esc(v.band || '') + '）',
                    lines, (v.source ? '出处：' + v.source + '。' : '') + (r.disclaimer || ''));
                var detail = '<h3>四柱骨重</h3>' + table(['项目', '骨重', '说明'], [
                    ['年', w.year ? w.year.qian + ' 钱' : '', w.year ? w.year.label : ''],
                    ['月', w.month ? w.month.qian + ' 钱' : '', w.month ? w.month.label : ''],
                    ['日', w.day ? w.day.qian + ' 钱' : '', w.day ? w.day.label : ''],
                    ['时', w.hour ? w.hour.qian + ' 钱' : '', w.hour ? w.hour.label : ''],
                    ['合计', r.total ? r.total.qian + ' 钱' : '', r.total ? r.total.label : ''],
                ]);
                detail += '<h3>时间</h3>' + table(['项目', '值'], [
                    ['输入历法', meta.inputCalendar === 'lunar' ? '农历' : '公历'],
                    ['公历', meta.solar],
                    ['农历', meta.lunar],
                    ['年干支', meta.yearGanZhi],
                    ['日期备注', meta.dateNote],
                ]);
                if (v.source) detail += '<p>出处：' + esc(v.source) + '</p>';
                return body + U.details('骨重明细与时间', detail);
            },
        },

        // 7. 小六壬
        {
            key: 'xiaoliuren',
            label: '小六壬',
            hint: '掐指一算：按月份日子时辰数到六个宫位，速断吉凶',
            play: tossPlay('<span class="die">?</span><span class="die">?</span><span class="die">?</span>', '摇出三个数，按报数起课'),
            playKind: 'shake',
            shake: { fields: ['num1', 'num2', 'num3'], mode: 'number' },
            form:
                '<div class="row">' +
                    '<label>起课方式 <select name="mode">' +
                        '<option value="time">按时间起课</option>' +
                        '<option value="number">报三个数</option>' +
                    '</select></label>' +
                    '<label>日期（时间起课用，可留空＝此刻） <input type="date" name="date"></label>' +
                    '<label>时辰 <select name="hour">' + HOUR_SELECT + '</select></label>' +
                '</div>' +
                '<div class="row">' +
                    '<label>第一个数（1–99） <input type="number" name="num1" min="1" max="99"></label>' +
                    '<label>第二个数（1–99） <input type="number" name="num2" min="1" max="99"></label>' +
                    '<label>第三个数（1–99） <input type="number" name="num3" min="1" max="99"></label>' +
                '</div>' +
                '<label>所问何事 <input type="text" name="question" placeholder="例如：今天出门顺不顺"></label>',
            collect: function (form) {
                return {
                    mode: val(form, 'mode'),
                    date: val(form, 'date'),
                    hour: val(form, 'hour'),
                    num1: val(form, 'num1'),
                    num2: val(form, 'num2'),
                    num3: val(form, 'num3'),
                    question: val(form, 'question'),
                };
            },
            render: function (r) {
                var U = ui();
                var meta = r.meta || {};
                var res = r.result || {};
                var lines = [];
                lines.push(esc(res.text || ''));
                lines.push('掐指过程：' + esc((r.steps || []).join(' → ')) + '（数到第几个就落在第几宫）');
                lines.push('起课来源：' + esc(meta.originText || ''));
                if (meta.question) lines.push('所问：' + esc(meta.question));
                var body = U.leadCard('小六壬', esc(res.palace) + ' · ' + esc(res.luck), lines, r.disclaimer || '');
                var detail = '<h3>六宫位置</h3>' + table(['宫位', '吉凶'], [
                    ['大安', '吉'], ['留连', '平/拖'], ['速喜', '吉'], ['赤口', '凶'], ['小吉', '吉'], ['空亡', '凶'],
                ]);
                detail += '<h3>本次落宫</h3>' + table(['项目', '值'], [
                    ['宫位', res.palace], ['吉凶', res.luck], ['过程', (r.steps || []).join(' → ')],
                    ['起课方式', String(meta.mode || '').indexOf('报数') >= 0 ? '报数' : '时间'], ['来源', meta.originText],
                ]);
                if (r.sources && r.sources.length) detail += '<p>' + esc(r.sources.join('；')) + '</p>';
                return body + U.details('六宫与本次落宫', detail);
            },
        },

        // 8. 风水（八宅命卦）
        {
            key: 'fengshui',
            label: '风水 · 命卦',
            hint: '按出生年算八宅命卦，给四个吉方四个凶方',
            form:
                '<div class="row">' +
                    '<label>出生日期（公历） <input type="date" name="date"></label>' +
                    '<label>性别 <select name="gender"><option value="male">男</option><option value="female">女</option></select></label>' +
                    '<label>要看哪一年的流年飞星（可留空＝今年） <input type="number" name="fortuneYear" placeholder="如 2026"></label>' +
                '</div>',
            collect: function (form) {
                return { date: val(form, 'date'), gender: val(form, 'gender'), fortuneYear: val(form, 'fortuneYear') };
            },
            render: function (r) {
                var U = ui();
                var meta = r.meta || {};
                var g = r.mingGua || {};
                var lucky = r.luckyDirections || [];
                var unlucky = r.unluckyDirections || [];
                var yf = r.yearlyFlying || {};
                var lines = [];
                var STAR = { '生气': '最旺', '延年': '和顺长久', '天医': '健康助力', '伏位': '平稳', '绝命': '最凶', '五鬼': '是非多', '六煞': '口舌桃花', '祸害': '小损耗' };
                var starText = function (d) { return d.star + '·' + d.direction + (STAR[d.star] ? '（' + STAR[d.star] + '）' : ''); };
                lines.push('你的命卦是「<b>' + esc(g.gua) + '</b>」，属 <b>' + esc(g.group) + '</b>——' + esc(g.compatible || '') + '。');
                lines.push('四个吉方：' + esc(lucky.map(starText).join('、') || '—'));
                lines.push('四个凶方：' + esc(unlucky.map(starText).join('、') || '—'));
                if (yf.centerName) lines.push(esc(meta.fortuneYear) + ' 年流年飞星：' + esc(yf.centerName) + ' 入中宫');
                var body = U.leadCard('风水 · 八宅命卦',
                    (meta.gender === 'female' ? '女' : '男') + '命 · 命卦「' + esc(g.gua) + '」（' + esc(g.group) + '）',
                    lines, r.disclaimer || '命卦按出生年（立春为界）推算，属民俗参考。');

                var detail = '<h3>命卦</h3>' + table(['项目', '值'], [
                    ['出生（公历）', meta.birth],
                    ['命卦年', meta.guaYear],
                    ['性别', meta.gender === 'female' ? '女' : '男'],
                    ['命卦数字', g.num],
                    ['命卦', g.gua],
                    ['吉凶组', g.group],
                    ['适配', g.compatible],
                ]);
                detail += '<h3>吉方</h3>' + table(['星', '宫位', '方位'], lucky.map(function (d) { return [d.star, d.palace, d.direction]; }));
                detail += '<h3>凶方</h3>' + table(['星', '宫位', '方位'], unlucky.map(function (d) { return [d.star, d.palace, d.direction]; }));
                if (yf.palaces && yf.palaces.length) {
                    detail += '<h3>' + esc(meta.fortuneYear) + ' 年紫白飞星</h3>' + table(['宫', '方位', '数字', '星名', '五行', '吉凶'],
                        yf.palaces.map(function (p) { return [p.palace, p.direction, p.num, p.name, p.element, p.lucky]; }));
                }
                if (r.sources && r.sources.length) detail += '<p>' + esc(r.sources.join('；')) + '</p>';
                return body + U.details('命卦、吉凶方与流年飞星', detail);
            },
        },

        // 9. 八字合盘
        {
            key: 'match',
            label: '八字合盘',
            hint: '两个人的八字放在一起，看日柱关系与整体合拍度',
            form:
                '<div class="row">' +
                    '<label>甲方出生日期 <input type="date" name="dateA"></label>' +
                    '<label>甲方出生时辰（可选） <select name="hourA">' + HOUR_SELECT + '</select></label>' +
                    '<label>甲方称呼（可选） <input type="text" name="labelA" placeholder="如 男方"></label>' +
                '</div>' +
                '<div class="row">' +
                    '<label>乙方出生日期 <input type="date" name="dateB"></label>' +
                    '<label>乙方出生时辰（可选） <select name="hourB">' + HOUR_SELECT + '</select></label>' +
                    '<label>乙方称呼（可选） <input type="text" name="labelB" placeholder="如 女方"></label>' +
                '</div>',
            collect: function (form) {
                return {
                    dateA: val(form, 'dateA'), hourA: val(form, 'hourA'), labelA: val(form, 'labelA'),
                    dateB: val(form, 'dateB'), hourB: val(form, 'hourB'), labelB: val(form, 'labelB'),
                };
            },
            render: function (r) {
                var U = ui();
                var meta = r.meta || {};
                var v = r.verdict || {};
                var rels = r.relations || [];
                var good = rels.filter(function (x) { return x.tone === '吉'; });
                var bad = rels.filter(function (x) { return x.tone === '凶'; });
                var neutral = rels.filter(function (x) { return x.tone !== '吉' && x.tone !== '凶'; });
                // 十神这类术语第一次出现就带上白话注解，避免读者卡在「正官」「七杀」上。
                var SHISHEN = {
                    '正官': '正官·管束与责任', '七杀': '七杀·压力与冲突', '偏官': '偏官·压力与冲突',
                    '正财': '正财·稳定的伴侣或收入', '偏财': '偏财·异性缘与机会', '正印': '正印·照顾与庇护',
                    '偏印': '偏印·思虑多', '食神': '食神·付出与才华', '伤官': '伤官·表达与顶撞',
                    '比肩': '比肩·同辈与竞争', '劫财': '劫财·耗财与争夺',
                };
                var plainText = function (t) {
                    return String(t || '').replace(/「(正官|七杀|偏官|正财|偏财|正印|偏印|食神|伤官|比肩|劫财)」/g, function (m, k) {
                        return '「' + SHISHEN[k] + '」';
                    });
                };
                var lines = [];
                lines.push(esc(v.text || ''));
                lines.push('一共看了 ' + rels.length + ' 条关系：合 ' + good.length + ' 条、平 ' + neutral.length + ' 条、冲 ' + bad.length + ' 条。');
                if (good.length) lines.push('合得来的地方：' + esc(good.slice(0, 3).map(function (x) { return plainText(x.text); }).join('；')));
                if (bad.length) lines.push('要磨合的地方：' + esc(bad.slice(0, 3).map(function (x) { return plainText(x.text); }).join('；')));
                lines.push('（「日主」＝八字里代表你自己的那个字；「纳音」＝出生年对应的五行叫法。）');
                var body = U.leadCard('八字合盘', esc(v.verdict || ''), lines, (v.note || '') + ' ' + (r.disclaimer || ''));

                var metaRows = Object.keys(meta).filter(function (k) {
                    return !/Note$/.test(k) && meta[k] !== undefined && meta[k] !== '';
                }).map(function (k) { return [k, meta[k]]; });
                var detail = '<h3>双方信息</h3>' + table(['项目', '值'], metaRows);
                detail += '<h3>关系明细</h3>' + table(['类别', '关系', '说明', '吉凶'],
                    rels.map(function (x) { return [x.kind, x.rel, x.text, x.tone]; }));
                detail += '<h3>结论</h3>' + table(['项目', '值'], [['综合', v.verdict], ['说明', v.text], ['备注', v.note]]);
                if (r.sources && r.sources.length) detail += '<p>' + esc(r.sources.join('；')) + '</p>';
                return body + U.details('双方八字与关系明细', detail);
            },
        },

        // 10. MBTI
        {
            key: 'mbti',
            label: 'MBTI',
            hint: '24 道二选一，算出你的四字母人格类型',
            // 每题一个下拉：宿主若按 name 默认收集（同名 radio 只留最后一个值）也不会丢答案。
            form: MBTI_QUESTIONS.map(function (q, i) {
                return '<div class="row">' +
                    '<label>' + (i + 1) + '. ' + q[0] + '</label>' +
                    '<label>选一个 <select name="q' + (i + 1) + '">' +
                        '<option value="">（请选择）</option>' +
                        '<option value="0">' + q[1] + '</option>' +
                        '<option value="1">' + q[2] + '</option>' +
                    '</select></label>' +
                '</div>';
            }).join(''),
            collect: function (form) {
                var answers = [];
                for (var i = 1; i <= 24; i += 1) answers.push(val(form, 'q' + i));
                return { answers: answers };
            },
            render: function (r) {
                var U = ui();
                var meta = r.meta || {};
                if (!r.type) {
                    return U.card('MBTI', U.kv('结果', '问卷没答满 24 题（已答 ' + (meta.answered || 0) + ' 题），没法判定类型。'));
                }
                var dims = r.dimensions || {};
                var lines = [];
                lines.push(esc(r.profile || ''));
                Object.keys(dims).forEach(function (k) {
                    var d = dims[k];
                    var poles = MBTI_POLES[k] || [];
                    var idx = poles.indexOf(d.pole);
                    if (idx < 0) idx = 0;
                    var sc = d.score || [0, 0];
                    lines.push(esc(d.label) + '：偏' + esc(d.names[idx]) + '（' + esc(d.names[0]) + ' ' + sc[0] + ' : ' + esc(d.names[1]) + ' ' + sc[1] + '）');
                });
                if (meta.ties) lines.push('有维度出现平票，按规则取了默认极：' + esc(Object.keys(meta.ties).join('、')));
                var body = U.leadCard('MBTI 十六型人格', esc(r.type), lines, r.disclaimer || '仅供性格倾向参考，不是诊断。');

                var detail = '<h3>四维得分</h3>' + table(['维度', '偏', '首极', '次极', '平票'],
                    Object.keys(dims).map(function (k) {
                        var d = dims[k];
                        var poles = MBTI_POLES[k] || [];
                        var idx = poles.indexOf(d.pole) < 0 ? 0 : poles.indexOf(d.pole);
                        return [d.label, d.names[idx], d.names[0] + ' ' + (d.score ? d.score[0] : 0), d.names[1] + ' ' + (d.score ? d.score[1] : 0), (meta.ties && meta.ties[k]) ? '是' : '否'];
                    }));
                detail += '<h3>类型档案</h3><p>' + esc(r.type) + '：' + esc(r.profile || '') + '</p>';
                if (r.sources && r.sources.length) detail += '<p>' + esc(r.sources.join('；')) + '</p>';
                return body + U.details('四维得分与类型档案', detail);
            },
        },

        // 11. 运势曲线
        {
            key: 'trend',
            label: '运势曲线',
            hint: '从出生到大运流年，画一条人生 K 线看高低起伏',
            form:
                '<div class="row">' +
                    '<label>出生日期（公历） <input type="date" name="date"></label>' +
                    '<label>出生时辰（可选） <select name="hour">' + HOUR_SELECT + '</select></label>' +
                    '<label>性别 <select name="gender"><option value="male">男</option><option value="female">女</option></select></label>' +
                    '<label>看到多少岁（10–100） <input type="number" name="toAge" min="10" max="100" value="60"></label>' +
                '</div>',
            collect: function (form) {
                return { date: val(form, 'date'), hour: val(form, 'hour'), gender: val(form, 'gender'), toAge: val(form, 'toAge') };
            },
            render: function (r) {
                var U = ui();
                var meta = r.meta || {};
                var h = r.highlights || {};
                var st = meta.strength || {};
                var lines = [];
                lines.push('你是「<b>' + esc(meta.dayMaster) + '</b>」日主（八字里代表你自己的那个字）。');
                lines.push('旺衰判为「<b>' + esc(st.state) + '</b>」' + (st.note ? '——' + esc(st.note) : ''));
                if (meta.geju && typeof meta.geju === 'object') {
                    lines.push('格局：<b>' + esc(meta.geju.name || '') + '</b>' + (meta.geju.formed === false ? '（未成格）' : '') +
                        (meta.geju.note ? '——' + esc(meta.geju.note) : '') +
                        '（格局＝传统命理给八字结构起的名字，不影响上面的分数）');
                } else if (meta.geju) {
                    lines.push('格局：<b>' + esc(meta.geju) + '</b>（格局＝传统命理给八字结构起的名字）');
                }
                if (h.suppressed) {
                    lines.push(esc(h.suppressed));
                } else {
                    if (h.best && h.best.length) lines.push('顺一点的年份：' + esc(h.best.map(function (b) { return typeof b === 'object' ? b.year : b; }).join('、')));
                    if (h.worst && h.worst.length) lines.push('要留神的年份：' + esc(h.worst.map(function (b) { return typeof b === 'object' ? b.year : b; }).join('、')));
                }
                lines.push('共排了 ' + (r.points ? r.points.length : 0) + ' 个流年，覆盖到 ' + esc(meta.toAge) + ' 岁');
                var body = U.leadCard('运势曲线',
                    esc(meta.dayMaster || '') + ' · 旺衰' + esc(st.state || ''),
                    lines, (r.disclaimer || '') + (meta.boundaryNote ? ' ' + meta.boundaryNote : ''));

                var detail = '<h3>曲线（ASCII）</h3><pre>' + esc((r.sparkline || []).join('\n')) + '</pre>';
                detail += '<h3>大运段</h3>' + table(['大运', '起始岁', '结束岁'],
                    (r.segments || []).map(function (s) { return [s.ganZhi, s.startAge, s.endAge]; }));
                detail += '<h3>流年（每 5 年抽样）</h3>' + table(['岁', '年份', '干支', '大运', '十神(干)', '十神(支)', '分数', 'K线'],
                    (r.points || []).filter(function (p, i) { return i % 5 === 0; }).map(function (p) {
                        var k = p.kline || {};
                        return [p.age, p.year, p.ganZhi, p.dayunGanZhi, p.shiShenGan, p.shiShenZhi, p.score,
                            (k.open + ' / ' + k.close + ' / ' + k.high + ' / ' + k.low)];
                    }));
                detail += '<h3>说明</h3><p>' + esc(meta.boundaryNote || '') + '</p>';
                if (r.sources && r.sources.length) detail += '<p>' + esc(r.sources.join('；')) + '</p>';
                return body + U.details('流年分数与 ASCII 曲线', detail);
            },
        },

        // 12. 数字能量
        {
            key: 'numerology',
            label: '数字能量',
            hint: '从出生日期算生命路径数、生日数、态度数',
            form: '<label>出生日期（公历） <input type="date" name="date"></label>',
            collect: function (form) {
                return { date: val(form, 'date') };
            },
            render: function (r) {
                var U = ui();
                var meta = r.meta || {};
                var nums = r.numbers || [];
                var main = nums[0] || {};
                var lines = nums.map(function (n) {
                    return '<b>' + esc(n.name) + '</b> ' + esc(n.number) + (n.master ? '（主数）' : '') + '：' + esc(n.meaning);
                });
                if (r.notes && r.notes.length) lines.push(esc(r.notes.join('')));
                var body = U.leadCard('数字能量', '生命路径数 ' + esc(main.number || '—'),
                    lines, r.disclaimer || '数字能量属民俗体系，仅供娱乐参考。');

                var detail = '<h3>三个数</h3>' + table(['名称', '数字', '主数', '含义'],
                    nums.map(function (n) { return [n.name, n.number, n.master ? '是' : '', n.meaning]; }));
                detail += '<h3>算法</h3>' + table(['名称', '算式'],
                    nums.map(function (n) { return [n.name, n.formula]; }));
                detail += '<h3>出生日期</h3>' + table(['项目', '值'], [['公历', meta.birth]]);
                if (r.sources && r.sources.length) detail += '<p>' + esc(r.sources.join('；')) + '</p>';
                return body + U.details('三个数与算式', detail);
            },
        },

        // 13. 玄空飞星
        {
            key: 'xuankong',
            label: '玄空飞星',
            hint: '按坐向排九运山向盘（运盘 / 山盘 / 向盘），看宅命格局',
            form:
                '<div class="row">' +
                    '<label>年份（可留空＝今年） <input type="number" name="year" placeholder="如 2026"></label>' +
                    '<label>坐山（罗盘 24 山） <select name="sitting">' + MOUNTAIN_OPTIONS + '</select></label>' +
                    '<label>向山（留空＝自动取对宫） <select name="facing"><option value="">自动</option>' + MOUNTAIN_OPTIONS + '</select></label>' +
                '</div>' +
                '<div class="row">' +
                    '<label>出生日期（可留空，填了才做命宅配） <input type="date" name="birthDate"></label>' +
                    '<label>性别 <select name="gender"><option value="male">男</option><option value="female">女</option></select></label>' +
                '</div>',
            collect: function (form) {
                return {
                    year: val(form, 'year'),
                    sitting: val(form, 'sitting'),
                    facing: val(form, 'facing'),
                    birthDate: val(form, 'birthDate'),
                    gender: val(form, 'gender'),
                };
            },
            render: function (r) {
                var U = ui();
                var meta = r.meta || {};
                var pattern = r.pattern || {};
                var lines = [];
                lines.push('坐 <b>' + esc(meta.sitting) + '</b>，向 <b>' + esc(meta.facing) + '</b>（' + esc(meta.periodName) + '）。');
                lines.push('格局：<b>' + esc(pattern.key || '—') + '</b>——' + esc(pattern.text || ''));
                lines.push('三盘叠起来看（运盘＝时间，山盘＝人丁，向盘＝财）：中宫分别是 ' + esc((r.yunPan || {})['中']) + ' / ' + esc((r.shanPan || {})['中']) + ' / ' + esc((r.xiangPan || {})['中']) + '。');
                if (meta.note) lines.push(esc(meta.note));
                var body = U.leadCard('玄空飞星 · ' + esc(meta.year) + ' 年',
                    esc(pattern.key || '山向盘'), lines, r.disclaimer || '玄空飞星属民俗参考。');

                var detail = '<h3>九宫山向盘</h3>' + table(
                    ['宫', '方位', '运星', '山星', '向星'],
                    (r.chart || []).map(function (p) { return [p.palace, p.direction, p.yun, p.shan, p.xiang]; }));
                detail += '<h3>三盘</h3>' + table(['盘', '中', '乾', '兑', '艮', '离', '坎', '坤', '震', '巽'],
                    [['运盘', r.yunPan], ['山盘', r.shanPan], ['向盘', r.xiangPan]].map(function (row) {
                        var p = row[1] || {};
                        return [row[0], p['中'], p['乾'], p['兑'], p['艮'], p['离'], p['坎'], p['坤'], p['震'], p['巽']];
                    }));

                if (r.advise) {
                    var a = r.advise;
                    var layout = a.layout || {};
                    detail += '<h3>八宅方位建议（同坐向）</h3>' + table(['项目', '建议'], [
                        ['门', layout.door], ['灶', layout.stove], ['床', layout.bed], ['厕', layout.toilet],
                    ]);
                    if (a.mingMatch) {
                        detail += '<h3>命宅配</h3>' + table(['项目', '值'], [
                            ['命卦', a.mingMatch.mingGua.gua + '（' + a.mingMatch.mingGua.group + '）'],
                            ['宅卦', a.mingMatch.houseGua.gua + '（' + a.mingMatch.houseGua.group + '）'],
                            ['是否相配', a.mingMatch.sameGroup ? '相配' : '不配'],
                            ['说明', a.mingMatch.text],
                        ]);
                    } else if (a.meta && a.meta.birthNote) {
                        detail += '<p>' + esc(a.meta.birthNote) + '</p>';
                    }
                }
                if (r.sources && r.sources.length) detail += '<p>' + esc(r.sources.join('；')) + '</p>';
                return body + U.details('九宫盘、八宅建议与命宅配', detail);
            },
        },

        // 14. 交叉校验
        {
            key: 'verify',
            label: '交叉校验',
            hint: '把引擎里的干支、旬空、藏干等锚点用独立原语重算一遍，看是否全部对得上',
            noInput: true,
            form: '<p class="note">这个模块不需要输入：点「算一下」就跑一遍全部锚点。</p>',
            collect: function () {
                return {};
            },
            render: function (r) {
                var U = ui();
                var s = r.summary || {};
                var results = r.results || [];
                var failed = results.filter(function (x) { return !x.pass; });
                var lines = [];
                lines.push('共 <b>' + esc(s.total) + '</b> 个锚点，通过 <b>' + esc(s.pass) + '</b> 个' +
                    (s.fail ? '，<b>失败 ' + esc(s.fail) + ' 个</b>' : '，全部通过'));
                if (failed.length) {
                    lines.push('失败项：' + failed.map(function (x) { return esc(x.group + '·' + x.name); }).join('、'));
                } else {
                    lines.push('干支、旬空、藏干、长生、六爻宫位、梅花、塔罗、MBTI、引文等锚点与独立重算一致。');
                }
                var body = U.leadCard('交叉校验', s.allPass ? '全部通过' : '有失败项', lines,
                    '锚点预期值由独立原语重算，不抄实现常量；仅供自检，不构成预测。');

                var groups = {};
                results.forEach(function (x) {
                    groups[x.group] = groups[x.group] || { pass: 0, total: 0 };
                    groups[x.group].total += 1;
                    if (x.pass) groups[x.group].pass += 1;
                });
                var detail = '<h3>按组统计</h3>' + table(['分组', '通过 / 总数'],
                    Object.keys(groups).map(function (g) { return [g, groups[g].pass + ' / ' + groups[g].total]; }));
                detail += '<h3>逐项明细</h3>' + table(['分组', '锚点', '结果', '细节'],
                    results.map(function (x) { return [x.group, x.name, x.pass ? '通过' : '失败', x.detail || '']; }));
                return body + U.details('分组统计与逐项锚点', detail);
            },
        },

        // 15. 口径对照
        {
            key: 'caliber',
            label: '口径对照',
            hint: '同一生辰按「钟表时」和「真太阳时」各排一次八字，看四柱到底差在哪',
            form:
                '<div class="row">' +
                    '<label>出生日期（公历） <input type="date" name="date"></label>' +
                    '<label>出生时辰 <select name="hour">' + HOUR_SELECT + '</select></label>' +
                    '<label>分钟 <input type="number" name="minute" min="0" max="59" placeholder="0"></label>' +
                '</div>' +
                '<div class="row">' +
                    '<label>性别 <select name="gender"><option value="male">男</option><option value="female">女</option></select></label>' +
                    '<label>出生地 <select name="city" class="city-select"></select></label>' +
                '</div>',
            collect: function (form) {
                return {
                    date: val(form, 'date'),
                    hour: val(form, 'hour'),
                    minute: val(form, 'minute'),
                    gender: val(form, 'gender'),
                    city: val(form, 'city'),
                };
            },
            render: function (r) {
                var U = ui();
                var diff = r.diff || [];
                var changed = diff.filter(function (d) { return d.changed; });
                var ts = r.trueSolar || {};
                var lines = [];
                lines.push('钟面时 ' + esc((r.clock || {}).hour) + ':' + esc(String((r.clock || {}).minute || 0).padStart(2, '0')) +
                    ' → 真太阳时 ' + esc(ts.hour) + ':' + esc(String(ts.minute || 0).padStart(2, '0')) + '（' + esc(r.city) + '）');
                lines.push(changed.length
                    ? '有 <b>' + changed.length + '</b> 个字段变了：' + changed.map(function (d) { return esc(d.field + '：' + d.a + ' → ' + d.b); }).join('；')
                    : '两套口径下四柱完全一样——这个时刻不受真太阳时影响');
                if (ts.notes && ts.notes.length) lines.push(esc(ts.notes.join('；')));
                var body = U.leadCard('口径对照 · 钟表时 vs 真太阳时',
                    changed.length ? '四柱有差异' : '四柱一致', lines,
                    '干支时辰传统上以真太阳时为准；本页如实并列两种口径，不替用户选定哪套。');

                var detail = '<h3>逐字段比对</h3>' + table(['字段', '钟表时', '真太阳时', '是否变化'],
                    diff.map(function (d) { return [d.field, d.a, d.b, d.changed ? '变了' : '一致']; }));
                detail += '<h3>时间口径</h3>' + table(['项目', '值'], [
                    ['钟面时', (r.clock || {}).date + ' ' + (r.clock || {}).hour + ':' + (r.clock || {}).minute],
                    ['真太阳时', ts.solar + ' ' + ts.hour + ':' + ts.minute],
                    ['校正说明', (ts.notes || []).join('；')],
                    ['是否同一个影子盘 ID', r.sameShadow === null ? '无法比对' : (r.sameShadow ? '是（同盘）' : '否（不同盘）')],
                ]);
                return body + U.details('逐字段比对与时间口径', detail);
            },
        },

        // 16. 推演轨迹
        {
            key: 'trace',
            label: '推演轨迹',
            hint: '把八字从出生时间到四柱、五行、起运、大运的每一步显式列出来，看得见依据',
            form:
                '<div class="row">' +
                    '<label>出生日期（公历） <input type="date" name="date"></label>' +
                    '<label>出生时辰 <select name="hour">' + HOUR_SELECT + '</select></label>' +
                    '<label>分钟 <input type="number" name="minute" min="0" max="59" placeholder="0"></label>' +
                '</div>' +
                '<div class="row">' +
                    '<label>性别 <select name="gender"><option value="male">男</option><option value="female">女</option></select></label>' +
                    '<label>出生地（可选，填了才做真太阳时校正） <select name="city" class="city-select"><option value="">（不指定）</option></select></label>' +
                '</div>',
            collect: function (form) {
                return {
                    date: val(form, 'date'),
                    hour: val(form, 'hour'),
                    minute: val(form, 'minute'),
                    gender: val(form, 'gender'),
                    city: val(form, 'city'),
                };
            },
            render: function (r) {
                var U = ui();
                var steps = (r.trace || {}).steps || [];
                var res = r.result || {};
                var p = res.pillars || {};
                var lines = [];
                lines.push('四柱：' + ['year', 'month', 'day', 'hour'].map(function (k) {
                    return p[k] ? esc(p[k].ganZhi) : '—';
                }).join(' / '));
                lines.push('共 <b>' + steps.length + '</b> 步推导，每步都写了用的规则和输入');
                if (res.qiYun && res.qiYun.text) lines.push(esc(res.qiYun.text));
                var body = U.leadCard('推演轨迹 · 八字',
                    (p.year ? esc(p.year.ganZhi) : '—') + ' 年 · 日主 ' + esc((res.dayMaster || {}).gan || '—'),
                    lines, '轨迹只记录引擎实际做的推导，不含任何主观判断。');

                function fmt(v) {
                    if (v === null || v === undefined) return '—';
                    if (Array.isArray(v)) return v.map(fmt).join('；') || '—';
                    if (typeof v === 'object') {
                        return Object.keys(v).map(function (k) { return k + '：' + fmt(v[k]); }).join('；');
                    }
                    return String(v);
                }
                var detail = '<h3>每一步</h3>' + table(['步骤', '规则', '输入', '结果', '出处'],
                    steps.map(function (s) { return [s.field, s.rule, fmt(s.inputs), fmt(s.result), s.source || '']; }));
                return body + U.details('六步推导明细', detail);
            },
        },
    ];

    // 口径标注：哪些模块是简化 / 实验性实现，哪些偏娱乐（显示在表单上方）
    var CAUTION = {
        liuyao: '口径：卦象、纳甲、六亲六神按通行法本地计算，断语取传统六爻框架，非某一流派定本。',
        meihua: '口径：卦象与生克本地计算，断语取梅花易数通行框架。',
        qimen: '口径：时家转盘·拆补法（通行歌诀三元表），未覆盖全部奇门流派；断语属传统框架。',
        daliuren: '实验性实现：九宗门（贼克·比用·涉害·遥克·昴星·别责·八专·伏吟·返吟）已落地，取传按通行口诀；涉害深浅与别责/八专细节各流派略有差异，尚未逐案对拍经典，结果须经典籍复核。',
        match: '简化判定：吉凶象计数法，仅供排序引导，不是任何流派的定量结论。',
        chenggu: '批语为白话自撰，非原版称骨歌诀原文，原版歌诀请自行对照。',
        fengshui: '坐向取自你填的 24 山读数，八宅口径本地计算，不能替代现场勘舆。',
        xuankong: '玄空飞星按通行排盘法本地计算，属民俗参考，不能替代现场勘舆。',
        tarot: '娱乐向引导工具，牌面不预示命运。',
        mbti: '性格倾向参考，非心理诊断。',
        numerology: '西方民俗体系，娱乐向。',
        trend: '当日基调由日期哈希确定性生成，纯娱乐向。',
        xiaoliuren: '轻量快占，属民俗娱乐参考。',
    };
    window.XuanjiMore.forEach(function (m) { if (CAUTION[m.key]) m.caution = CAUTION[m.key]; });
})();
