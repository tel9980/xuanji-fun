// 真浏览器 E2E：起一个本地静态服务 + headless Chrome（CDP），
// 验证「点一下真的出结果」，重点覆盖懒加载包（择日 / 起名 / 更多模块）在浏览器里能加载成功。
// 用法：node test/e2e.mjs   （没有 chrome 时会明确跳过，不当作失败）
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = Number(process.env.E2E_PORT || 8799);
const DEBUG_PORT = Number(process.env.E2E_DEBUG_PORT || 9333);
const ROOT = process.cwd();

const CHROME_CANDIDATES = [
    process.env.CHROME_PATH,
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    // playwright 的缓存目录（本地有 playwright 时可直接复用）
    path.join(os.homedir(), '.cache/ms-playwright/chromium-1243/chrome-linux64/chrome'),
    path.join(os.homedir(), '.cache/ms-playwright/chromium-1148/chrome-linux/chrome'),
].filter(Boolean);

function findChrome() {
    if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
    for (const p of CHROME_CANDIDATES) if (p && fs.existsSync(p)) return p;
    // 兜底：扫一遍 playwright 缓存
    const cache = path.join(os.homedir(), '.cache/ms-playwright');
    if (fs.existsSync(cache)) {
        for (const dir of fs.readdirSync(cache)) {
            for (const rel of ['chrome-linux64/chrome', 'chrome-linux/chrome']) {
                const p = path.join(cache, dir, rel);
                if (fs.existsSync(p)) return p;
            }
        }
    }
    return null;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = findChrome();
if (!chrome) {
    console.log('e2e: 没找到 Chrome，跳过（设置 CHROME_PATH 可指定浏览器路径）');
    process.exit(0);
}

let server;
let chromeProc;
let ws;
let failures = 0;

function ok(name) { console.log(`  ✓ ${name}`); }
function bad(name, detail) { failures += 1; console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`); }
function check(name, cond, detail) { (cond ? ok : bad)(name, cond ? '' : detail); }

async function waitFor(port, timeout = 15000) {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
        try {
            const r = await fetch(`http://127.0.0.1:${port}/json/version`);
            if (r.ok) return await r.json();
        } catch { /* 还没起来 */ }
        await sleep(150);
    }
    throw new Error(`Chrome 调试端口 ${port} 在 ${timeout}ms 内没起来`);
}

function connect(wsUrl) {
    return new Promise((resolve, reject) => {
        const sock = new WebSocket(wsUrl);
        let seq = 0;
        const pending = new Map();
        sock.addEventListener('message', (ev) => {
            const msg = JSON.parse(ev.data);
            if (msg.id && pending.has(msg.id)) {
                const { resolve: res, reject: rej } = pending.get(msg.id);
                pending.delete(msg.id);
                if (msg.error) rej(new Error(msg.error.message)); else res(msg.result);
            }
        });
        sock.addEventListener('open', () => {
            const send = (method, params = {}) => new Promise((res, rej) => {
                seq += 1;
                pending.set(seq, { resolve: res, reject: rej });
                sock.send(JSON.stringify({ id: seq, method, params }));
            });
            resolve({ send, close: () => sock.close() });
        });
        sock.addEventListener('error', () => reject(new Error('CDP WebSocket 连接失败')));
    });
}

async function evaluate(expression) {
    const r = await ws.send('Runtime.evaluate', {
        expression,
        awaitPromise: true,
        returnByValue: true,
        userGesture: true,
    });
    if (r.exceptionDetails) {
        const d = (r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text || '页面执行出错';
        throw new Error(`${d} ← ${expression.slice(0, 90)}`);
    }
    return r.result.value;
}

/** 在页面里等一个条件成立（轮询 JS），返回最终值。 */
async function until(expression, timeout = 10000) {
    const deadline = Date.now() + timeout;
    let last;
    let err;
    while (Date.now() < deadline) {
        // 页面刚打开时可能还是 about:blank，表达式取不到元素会抛错，这里当成「还没好」继续等
        try { last = await evaluate(expression); } catch (e) { err = e; last = ''; }
        if (last) return last;
        await sleep(200);
    }
    throw new Error(`等待超时：${expression}${err ? `（最后一次报错：${err.message}）` : ''}`);
}

const BASE = `http://127.0.0.1:${PORT}`;

try {
    // 1. 静态服务
    server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
    for (let i = 0; i < 50; i += 1) {
        try { const r = await fetch(`${BASE}/index.html`); if (r.ok) break; } catch { /* 等待 */ }
        await sleep(100);
    }

    // 2. headless Chrome
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'xuanji-e2e-'));
    chromeProc = spawn(chrome, [
        '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
        '--no-first-run', '--no-default-browser-check',
        `--user-data-dir=${profile}`,
        `--remote-debugging-port=${DEBUG_PORT}`,
        'about:blank',
    ], { stdio: 'ignore' });
    const version = await waitFor(DEBUG_PORT);

    // 3. 开一个标签页
    const targetRes = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/new?${encodeURIComponent(`${BASE}/index.html`)}`, { method: 'PUT' });
    const target = await targetRes.json();
    ws = await connect(target.webSocketDebuggerUrl);
    await ws.send('Runtime.enable');

    // 4. 首屏
    await until(`document.readyState === 'complete' && document.getElementById('out-almanac').textContent.length > 0`);
    check('首屏渲染出黄历结果', await evaluate(`document.getElementById('out-almanac').textContent.includes('今天能做什么')`));
    check('首屏没有报错提示', !(await evaluate(`document.body.innerText.includes('未知操作')`)));
    check('首屏只加载了首屏包（没把择日/起名/更多包一起拉下来）', await evaluate(`!window.XuanjiZeri && !window.XuanjiName && !window.XuanjiMoreHandlers`));

    // 5. 八字：点「开始」出结果
    await evaluate(`document.querySelector('#panel-bazi form button[type=submit], #panel-bazi button[type=submit]').click()`);
    const baziOut = await until(`(() => { const t = (document.getElementById('out-bazi') || {}).textContent || ''; return t && !t.includes('算着') ? t : ''; })()`, 15000);
    check('八字提交后出结果', baziOut.includes('日主') || baziOut.includes('四柱'), baziOut.slice(0, 60));

    // 6. 择日：切 tab → 懒加载 engine-zeri → 提交出结果
    await evaluate(`document.querySelector('#tabs button[data-tab=zeri]').click()`);
    await evaluate(`(() => { const s = document.querySelector('#zeri-task'); if (s && !s.value) s.value = s.options[0].value; })()`);
    await evaluate(`document.querySelector('#panel-zeri button[type=submit]').click()`);
    const zeriOut = await until(`(() => { const t = (document.getElementById('out-zeri') || {}).textContent || ''; return t && !t.includes('算着') ? t : ''; })()`, 15000);
    check('择日切 tab 后懒加载引擎并出结果', zeriOut.includes('推荐') || zeriOut.includes('天'), zeriOut.slice(0, 60));

    // 7. 更多 → 塔罗：模块级懒加载
    await evaluate(`document.querySelector('#tabs button[data-tab=more]').click()`);
    await evaluate(`document.querySelector('#more-chips button[data-more=tarot]').click()`);
    await evaluate(`document.querySelector('#more-form button[type=submit], #panel-more button[type=submit]').click()`);
    const tarotOut = await until(`(() => { const t = (document.getElementById('out-more') || {}).textContent || ''; return t && !t.includes('算着') ? t : ''; })()`, 15000);
    check('更多页点「塔罗」才加载对应模块并出牌', tarotOut.includes('牌') || tarotOut.includes('塔罗'), tarotOut.slice(0, 60));

    // 7.5 六爻摇币：点六次，自动成卦并出结果
    await evaluate(`document.querySelector('#more-chips button[data-more=liuyao]').click()`);
    for (let i = 0; i < 6; i += 1) {
        await evaluate(`document.querySelector('#toss-btn').click()`);
        await sleep(700);
    }
    const tossOut = await until(`(() => { const t = (document.getElementById('out-more') || {}).textContent || ''; return t && !t.includes('算着') ? t : ''; })()`, 15000);
    check('六爻摇币六次后自动出卦', tossOut.includes('本卦'), tossOut.slice(0, 60));

    // 7.6 梅花易数摇数：摇一次就按报数起卦
    await evaluate(`document.querySelector('#more-chips button[data-more=meihua]').click()`);
    await evaluate(`document.querySelector('#toss-btn').click()`);
    const mhOut = await until(`(() => { const t = (document.getElementById('out-more') || {}).textContent || ''; return t && !t.includes('算着') ? t : ''; })()`, 15000);
    check('梅花易数摇数后自动出卦', mhOut.includes('体卦'), mhOut.slice(0, 60));

    // 7.7 小六壬摇三个数
    await evaluate(`document.querySelector('#more-chips button[data-more=xiaoliuren]').click()`);
    await evaluate(`document.querySelector('#toss-btn').click()`);
    const xlrOut = await until(`(() => { const t = (document.getElementById('out-more') || {}).textContent || ''; return t && !t.includes('算着') ? t : ''; })()`, 15000);
    check('小六壬摇数后自动起课', xlrOut.includes('掐指'), xlrOut.slice(0, 60));

    // 7.8 奇门遁甲摇时辰（活时）
    await evaluate(`document.querySelector('#more-chips button[data-more=qimen]').click()`);
    await evaluate(`document.querySelector('#toss-btn').click()`);
    const qmOut = await until(`(() => { const t = (document.getElementById('out-more') || {}).textContent || ''; return t && !t.includes('算着') ? t : ''; })()`, 15000);
    check('奇门摇时辰后自动起局', qmOut.includes('奇门') || qmOut.includes('局'), qmOut.slice(0, 60));

    // 8. 起名：懒加载 engine-name
    await evaluate(`document.querySelector('#tabs button[data-tab=name]').click()`);
    await evaluate(`(() => { const i = document.querySelector('#panel-name form[data-form=nameAssess] input[name=givenName]'); if (i && !i.value) i.value = '清禾'; })()`);
    await evaluate(`document.querySelector('#panel-name form[data-form=nameAssess] button[type=submit]').click()`);
    const nameOut = await until(`(() => { const t = (document.getElementById('out-name') || {}).textContent || ''; return t && !t.includes('算着') ? t : ''; })()`, 15000);
    check('起名切 tab 后懒加载引擎并出结果', nameOut.includes('五行') || nameOut.includes('名字'), nameOut.slice(0, 60));
} catch (e) {
    bad('E2E 运行', e.message);
} finally {
    try { ws?.close(); } catch { /* 忽略 */ }
    try { chromeProc?.kill('SIGKILL'); } catch { /* 忽略 */ }
    try { server?.kill('SIGKILL'); } catch { /* 忽略 */ }
}

console.log(failures ? `e2e: ${failures} 项失败` : 'e2e: 全部通过');
process.exit(failures ? 1 : 0);
