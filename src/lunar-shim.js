// 共享 lunar-javascript：首屏引擎包把同一份实例挂到 globalThis.__XJ_LUNAR__，
// 懒加载包（更多 / 择日 / 起名）通过本 shim 复用，避免每个包各打一份 324KB 的历法库。
// 构建脚本用 esbuild alias 把 'lunar-javascript' 指到这里。
const L = globalThis.__XJ_LUNAR__ || {};

export default L;
export const Solar = L.Solar;
export const Lunar = L.Lunar;
export const LunarUtil = L.LunarUtil;
export const LunarMonth = L.LunarMonth;
export const LunarYear = L.LunarYear;
export const EightChar = L.EightChar;
