# xuanji-fun

玄机阁娱乐版：把 [huangziyuan-general/dsh-xuanji](https://github.com/huangziyuan-general/dsh-xuanji)（MIT）的确定性排盘引擎搬到浏览器里，做成纯静态单页站，部署在 Cloudflare Pages。

**八字 / 紫微斗数 / 起名 / 择日 / 今日黄历** — 所有干支、星曜、宜忌、字库评分均在浏览器本地计算，不联网、不上传出生信息、不调用 AI 模型。内容源自传统命理与民俗口径，仅供娱乐参考。

## 本地运行

```bash
npm install
npm run build
npm run dev       # http://127.0.0.1:8787
```

`npm run build` 用 esbuild 把 `engine/`（从 dsh-xuanji v0.4.2 移植的 31 个纯计算模块）连同 `lunar-javascript`、`iztro` 打包成 `dist/assets/engine.js`；`dist/` 即 Pages 的发布目录。

## 目录

- `engine/` — 移植自 dsh-xuanji 的确定性引擎（未改算法）
- `src/app.js` — 浏览器入口，暴露 `window.Xuanji.run(action, args)`
- `scripts/build.mjs` — esbuild 打包脚本
- `dist/` — 静态站点（Pages 直接发布此目录，构建命令 `npm run build`，输出目录 `dist`）

## 口径与版权

- 历法与星曜依赖 `lunar-javascript` 与 `iztro`（均 MIT）；引擎移植自 `dsh-xuanji`（MIT，作者 huangshengju）。
- 移植时保留原引擎「缺输入先问、不自行推算干支、四层输出、口径说明」的纪律；Web 层只做表单与渲染。
- 后续补强（五行字库口径归一、诗文出处索引、五格笔画、月破/岁破等）见 `../玄机阁_三合一补强改造清单.md`，尚未并入本静态版。
