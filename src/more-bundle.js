// 12 个「更多」模块的引擎入口：单独打包，用户打开「更多」页时才加载。
import { moreHandlers } from './more.js';

window.XuanjiMoreHandlers = moreHandlers;
