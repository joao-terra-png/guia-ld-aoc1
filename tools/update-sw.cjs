// Atualiza a lista de arquivos e a versão do sw.js.  Uso: node tools/update-sw.cjs
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const INCLUDE = /\.(html|css|js|svg|webmanifest|png|woff2?)$/;
const SKIP = new Set(['tests', 'tools', '.git', '.claude', 'node_modules', '_privado']);
const files = [];
(function walk(dir) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(f.name) || f.name.startsWith('.')) continue;
    const p = path.join(dir, f.name);
    if (f.isDirectory()) walk(p);
    else if (INCLUDE.test(f.name) && f.name !== 'sw.js') files.push(path.relative(ROOT, p).split(path.sep).join('/'));
  }
})(ROOT);
files.sort();
const hash = crypto.createHash('sha1');
for (const f of files) hash.update(f).update(fs.readFileSync(path.join(ROOT, f)));
const version = hash.digest('hex').slice(0, 10);
const swPath = path.join(ROOT, 'sw.js');
let sw = fs.readFileSync(swPath, 'utf8');
sw = sw.replace(/const VERSION = '[^']*';/, `const VERSION = '${version}';`)
       .replace(/const PRECACHE = \[[\s\S]*?\];/, 'const PRECACHE = [\n  ' + ['./'].concat(files.map(f => './' + f)).map(f => `'${f}'`).join(',\n  ') + '\n];');
fs.writeFileSync(swPath, sw);
console.log(`sw.js: ${files.length} arquivos, versão ${version}`);
