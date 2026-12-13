// Bundles the ES modules back into one self-contained HTML file (for offline play / single-file hosting).
// Zero dependencies:  node tools/build-single.mjs   ->  first-tide-single.html
// Modules are concatenated in the same order the browser evaluates them (depth-first from js/main.js),
// with import lines and `export` keywords removed. All top-level names are unique across modules.
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const seen = new Set(), order = [];
function visit(file) {
  if (seen.has(file)) return; seen.add(file);
  const src = fs.readFileSync(path.join(root, 'js', file), 'utf8');
  for (const m of src.matchAll(/^import\s+\{[^}]*\}\s+from\s+'\.\/([\w-]+\.js)';$/gm)) visit(m[1]);
  order.push(file);
}
visit('main.js');
const code = order.map(f => {
  const src = fs.readFileSync(path.join(root, 'js', f), 'utf8')
    .replace(/^import\s+\{[^}]*\}\s+from\s+'[^']+';\n/gm, '')
    .replace(/(^|[;}\s])export\s+(?=(?:async\s+)?function|const|let|var|class)/gm, '$1');
  if (/\bexport\b\s/.test(src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/'[^'\n]*'|"[^"\n]*"|`[^`]*`/g, ''))) throw new Error('unhandled export in ' + f);
  return `/* ===== ${f} ===== */\n` + src;
}).join('\n');
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css', 'styles.css'), 'utf8');
html = html.replace('<link rel="stylesheet" href="./css/styles.css">', () => `<style>\n${css}</style>`)
           .replace('<script type="module" src="./js/main.js"></script>', () => `<script>\n{\n${code}\n}\n</script>`);
fs.writeFileSync(path.join(root, 'first-tide-single.html'), html);
console.log('wrote first-tide-single.html from', order.join(' -> '), `(${(html.length / 1024).toFixed(0)} KB)`);
