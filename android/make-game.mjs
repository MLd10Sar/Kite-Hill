// Copies the built game into the app: run after every `node build.mjs`.
import { readFileSync, writeFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
if (!html.includes('</html>')) throw new Error('index.html looks incomplete; run node build.mjs first');
writeFileSync(new URL('./game.js', import.meta.url), 'export default ' + JSON.stringify(html) + ';\n');
console.log('game.js', (html.length / 1024).toFixed(0) + ' KB');
