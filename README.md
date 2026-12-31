# xuanji-fun

玄机阁娱乐版：把 [huangziyuan-general/dsh-xuanji](https://github.com/huangziyuan-general/dsh-xuanji)（MIT）的确定性排盘引擎搬到浏览器里，做成纯静态单页站，部署在 Cloudflare Pages。

**今日黄历 / 八字排盘 / 紫微斗数 / 起名评估 / 择日筛选**，另有「更多」页 16 个模块（六爻、梅花易数、奇门、大六壬、塔罗、称骨、小六壬、风水、合婚、MBTI、人生K线、生命灵数、玄空飞星、交叉校验、口径差异、推算回放）——所有干支、星曜、宜忌、字库评分均在浏览器本地计算，不联网、不上传出生信息、不调用 AI 模型。内容源自传统命理与民俗口径，仅供娱乐参考。

线上地址：<https://xj.1211.cc.cd>

## 本地运行

```bash
npm install
npm run build
npm run dev       # http://127.0.0.1:8787
```

`npm run build` 做四件事：

1. esbuild 把 `src/app.js`（连同 `engine/` 与 `lunar-javascript`）打成 `dist/assets/engine.<hash>.js`，首屏只有它；
2. `src/ziwei.js`（iztro，约 880KB）单独打成 `engine-ziwei.<hash>.js`，切到「紫微」标签页才懒加载；
3. 复制 `web/style.css`、`web/ui.js`、`web/more.js` 并加内容 hash，生成 `index.html`、`manifest.webmanifest`、`icon.svg`、`sw.js`、`_headers`；
4. `_headers` 让 `/assets/*` 一年强缓存（文件名带 hash），HTML 每次回源校验；`sw.js` 实测仍由 Pages 以 `max-age=14400, must-revalidate` 返回（`_headers` 里给它写的规则没生效，不影响使用）。

## 测试

```bash
npm test              # 构建 + smoke（jsdom 点一遍各表单）+ golden + 更多模块
npm run golden:update # 引擎口径有意改动后重写快照
```

- `test/smoke.mjs` — 用 jsdom 加载构建产物，验证初始化、五个主表单、「更多」页与页脚出处都能出结果（防「点击无反应」回归）。
- `test/golden.mjs` + `test/golden.json` — 10 组固定输入的快照，保证排盘结果逐字节稳定。
- `test/more.test.mjs` — 16 个「更多」模块的引擎冒烟。
- `test/unit.test.mjs` — 字库、择日口径、五格、大六壬取传法、复姓等单元断言。
- `test/e2e.mjs` — 真浏览器（headless Chrome + CDP）点一遍首屏与几个主功能，验证懒加载包按需下载。

## 目录

- `engine/` — 移植自 dsh-xuanji 的确定性引擎（31 个纯计算模块，未改算法；仅 `name.js` 增加了名字字数与避姓氏重字两项参数）
- `src/app.js` — 浏览器入口，暴露 `window.Xuanji.run(action, args)`；`src/more/` 是 16 个扩展模块的 handler（每个模块单独成包，点开才下载）；`src/ziwei.js` 是紫微懒加载包
- `web/` — 源码：`index.html`（构建时替换资源占位符）、`style.css`、`ui.js`（渲染层）、`more.js`（更多页表单与渲染）
- `scripts/build.mjs` — 打包与产物生成；`scripts/serve.mjs` — 本地静态服务器
- `dist/` — 构建产物（Pages 直接发布此目录，构建命令 `npm run build`，输出目录 `dist`）

## 前端特性

- 「更多」页 16 个模块分三组（起卦占卜 / 命理测算 / 工具与其他），组内按本机使用次数排序，用过的带 ★，可一键「清空常用」；`?tab=more&more=称骨key` 直达对应模块并自动切到它所在分组。
- 结果先给大白话结论（`.card.lead`），技术细节折叠在 `<details>` 里；页脚可展开「口径与出处」。
- 输入自动记忆（localStorage）、结果一键复制、表单参数写入 URL 可分享、`#bazi` 这类 hash 直达对应标签页。
- 共用出生信息：八字/紫微/起名/称骨/命卦/合盘/运势/玄空共用一份「最近一次填的出生日期、时辰、性别」，没有自己记录的模块会自动带入；有自己记录的只提示、不覆盖，可一键「带入」。只存本机 localStorage。
- 标签页有 `role=tablist` 与左右方向键支持、跳过导航链接、焦点可见样式；窄屏下表格横向滚动。
- 支持安装为 PWA（manifest + service worker）。预缓存只放首屏核心（约 540KB：HTML/CSS/ui/engine/moreui），紫微、起名、择日与 16 个更多模块包不预缓存，第一次用到时再由运行时缓存收下，断网后打开过的模块照样能用。
- 手机上点「算一下」后若结果卡在屏外，会自动滚到结果；「存为图片」在手机端改为弹出预览层（长按保存），桌面端仍是直接下载。

## SEO 与静态页

- 每个功能一个落地页：`/huangli/ /bazi/ /ziwei/ /qiming/ /zeri/ /gengduo/`，由 `scripts/landing.mjs` 生成，纯文字不加载 JS，页内按钮直达对应标签页；首页与落地页都带 JSON-LD。
- `dist/404.html` 为 Cloudflare Pages 的 404 页；`sitemap.xml` 收录首页与六个落地页。
- Service Worker 只在首页导航时回写应用外壳缓存，落地页不会覆盖它。

## 口径与版权

- 历法与星曜依赖 `lunar-javascript` 与 `iztro`（均 MIT）；引擎移植自 `dsh-xuanji`（MIT，作者 huangshengju）。
- 移植时保留原引擎「缺输入先问、不自行推算干支、四层输出、口径说明」的纪律；Web 层只做表单与渲染。
- 五格笔画（天格/人格/地格/外格/总格 + 三才五行）已并入「起名评估」，属**可选维度**：笔画表取自 `NanBox/PiPiName` 的 `data/stoke.dat`（MIT，现代笔画口径，非康熙字典笔画），只收录本字库与常见姓氏，表外字标「未收录」；不套 81 数理吉凶表，也不参与五行评分。生成脚本：`node scripts/gen-strokes.mjs <stoke.dat>`。
- 诗文出处：每字最多 2 条，取自 `NanBox/PiPiName` 的唐诗/宋诗/宋词/诗经/论语/楚辞/周易原文（MIT；唐诗宋词为繁体原文，按字面匹配，原句照抄不改字）。脚本：`node scripts/gen-poetry-index.mjs <PiPiName 的 data 目录>`。表内 234 字有出处，缺字不猜。
- 音韵声调：`pinyin-pro`（MIT）生成 605 字的声调表，只做「同调 / 同音」提示，明确标注不作吉凶判断、不参与五行评分。脚本：`node scripts/gen-pinyin.mjs`。
- 笔画、拼音、诗文三张表合计约 80KB，打成一个懒加载包（`namedata`），点开「起名」才下载，不进首屏。
- 五行口径标注：241 字里 101 字可由偏旁判定（结果中标「偏旁口径」），脚本 `node scripts/gen-name-basis.mjs <chaizi-ft.dat>`（拆字表取自 PiPiName，MIT）；其余沿用原引擎字义口径，未按单一权威字典归一，也不改值。
- 择日的月破（日支冲月建）与岁破（日支冲年支）已并入，命中即「回避」并在结果里标明 `excluded`。
- 六爻起卦表、奇门九宫排布等仍按移植引擎口径；大六壬九宗门取传已落地，涉害深浅与别责、八专的细节须经典籍复核（页面有标注）。
