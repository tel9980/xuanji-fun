// 起名数据懒加载包：点开「起名」页才加载（约 50KB raw / 15KB gzip）。
import { STROKES } from '../engine/strokes.js';
import { PINYIN } from '../engine/pinyin.js';
import { POETRY_INDEX } from '../engine/poetry-index.js';

globalThis.__XJ_NAME_DATA__ = { strokes: STROKES, pinyin: PINYIN, poetry: POETRY_INDEX };
