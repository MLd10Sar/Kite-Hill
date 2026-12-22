import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false });
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script');
writeFileSync('index.html', readFileSync('src/page.html', 'utf8').replace('/*BUNDLE*/', () => js).replace(/FONT\(([\w-]+)\)/g, (_, f) => `url(data:font/woff;base64,${readFileSync(`src/${f}.woff`, 'base64')})`));
console.log('index.html', (js.length / 1024).toFixed(0) + ' KB');
