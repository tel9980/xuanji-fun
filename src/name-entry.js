// 起名引擎独立入口：首屏不加载，用户真正点「起名」时按需加载。
import { assessName, generateNames } from '../engine/name.js';
import { computeWuge } from '../engine/wuge.js';

window.XuanjiName = { assessName, generateNames, computeWuge };
