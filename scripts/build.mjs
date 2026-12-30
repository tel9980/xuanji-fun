import { build } from 'esbuild';

// 把 dsh-xuanji 的确定性引擎打包给浏览器：不引入 DSH 运行时、不联网、不调用模型。
await build({
    entryPoints: ['src/app.js'],
    bundle: true,
    format: 'iife',
    target: ['es2020'],
    outfile: 'dist/assets/engine.js',
    minify: true,
    legalComments: 'none',
    logLevel: 'info',
});
