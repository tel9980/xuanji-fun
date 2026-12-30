// 生成 engine/strokes.js：从 PiPiName 的 stoke.dat（codepoint|字|笔画）抽出本字库 + 常见姓氏的笔画。
// 用法：node scripts/gen-strokes.mjs /path/to/stoke.dat
// stoke.dat 来源：https://github.com/NanBox/PiPiName（data/stoke.dat），仅作离线生成用，不入库。
import fs from 'node:fs';
import { CHAR_WUXING, CANDIDATE_CHARS } from '../engine/name.js';

const src = process.argv[2];
if (!src) { console.error('缺少 stoke.dat 路径'); process.exit(1); }
const map = new Map();
for (const line of fs.readFileSync(src, 'utf8').split('\n')) {
    const [, ch, n] = line.split('|');
    if (ch && n) map.set(ch, Number(n));
}

// 常见姓氏（单姓 + 复姓首字），只用于五格天格/人格的计算
const SURNAMES = '王李张刘陈杨黄赵吴周徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹彭曾肖田董袁潘于蒋蔡余杜叶程苏魏吕丁任沈姚卢姜崔钟谭陆汪范金石廖贾夏韦付方白邹孟熊秦邱江尹薛闫段雷侯龙史陶黎贺顾毛郝龚邵万钱严覃武戴莫孔向汤常温康施文牛樊葛邢安齐易乔伍庞颜倪庄聂章鲁岳翟殷詹申欧耿关兰焦俞左柳甘祝包宁尚符舒阮柯纪梅童凌毕单季裴霍涂成苗谷盛曲翁冉骆蓝路游辛靳管柴蒙鲍华喻祁蒲房滕屈饶解牟艾尤阳时穆农司卓古吉缪简车项连芦麦褚娄窦戚岑景党宫费卜冷晏席卫米柏宗瞿桂全佟应臧闵苟邬边卞姬师和仇栾隋商刁沙荣巫寇桑郎甄丛仲虞敖巩明佘池查麻苑迟邝官封谈匡鞠惠荆乐冀郁胥南班储原栗燕楚鄢劳谌奚皮粟冼蔺楼盘满闻位厉伊仝区郜海阚花权强帅屠豆朴盖练廉禹井祖漆巴丰支卿国狄平计索宣晋相初门云容敬来扈晁芮都普阙浦戈伏鹿薄邸雍辜羊阿乌母裘亓修邰赫杭况那宿鲜印逯隆茹诸战慕危玉银亢嵇公哈湛宾戎勾茅利於呼居揭干但尉冶斯元束檀衣信展阴昝智幸奉植衡富尧闭由'
    + '欧阳司马上官诸葛东方皇甫尉迟公孙慕容令狐宇文长孙司徒司空轩辕端木';
const need = new Set([...Object.keys(CHAR_WUXING), ...CANDIDATE_CHARS.map((x) => x.c), ...SURNAMES]);

const out = {};
const missing = [];
for (const ch of need) {
    if (map.has(ch)) out[ch] = map.get(ch);
    else missing.push(ch);
}
const keys = Object.keys(out).sort((a, b) => a.codePointAt(0) - b.codePointAt(0));
const body = keys.map((k) => `${k}:${out[k]}`).join(',');
fs.writeFileSync('engine/strokes.js',
`// 由 scripts/gen-strokes.mjs 从 PiPiName/data/stoke.dat 生成（现代笔画口径，非康熙字典笔画）。
// 只收录本字库（五行 241 字 + 候选字）与常见姓氏；表外字请如实标「未收录」。
export const STROKES = { ${body} };
`);
console.log(`写入 engine/strokes.js：${keys.length} 字，缺 ${missing.length} 字（${missing.slice(0, 20).join('')}…）`);
