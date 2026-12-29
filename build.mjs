// 构建：把 src 下的 Three.js 游戏打包并内联为单文件 index.html
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(fileURLToPath(import.meta.url));
const outJs = join(root, 'build', 'game.bundle.js');

const result = await build({
  entryPoints: [join(root, 'src', 'main.js')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  write: false,
  legalComments: 'none',
  logLevel: 'warning',
});

const js = result.outputFiles[0].text;
const tpl = readFileSync(join(root, 'src', 'index.template.html'), 'utf8');
const marker = '/*__BUNDLE__*/';
if (!tpl.includes(marker)) throw new Error('template marker missing');
const html = tpl.split(marker).join(js.replace(/<\/script/gi, '<\\/script'));
writeFileSync(join(root, 'index.html'), html);
writeFileSync(outJs, js);
console.log('built index.html', (html.length / 1024).toFixed(1) + ' KB', '| js', (js.length / 1024).toFixed(1) + ' KB');