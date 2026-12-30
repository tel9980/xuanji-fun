// 起名数据（笔画 / 拼音 / 诗文出处）由 UI 按需注入（见 src/name-data.js），不进首屏包。
// 未注入时返回空表：调用方应如实标「未收录」，而不是猜。
export function nameData() {
    const g = typeof globalThis !== 'undefined' ? globalThis : {};
    return g.__XJ_NAME_DATA__ || { strokes: {}, pinyin: {}, poetry: {} };
}
