// 择日引擎独立入口：首屏不加载，用户真正点「择日」时按需加载。
import { computeZeri } from '../engine/zeri.js';

window.XuanjiZeri = { computeZeri };
