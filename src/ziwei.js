// 紫微斗数引擎独立入口：只在用户第一次点「紫微斗数」时按需加载（iztro 约 550KB）。
import { computeZiwei } from '../engine/ziwei.js';

window.XuanjiZiwei = { computeZiwei };
