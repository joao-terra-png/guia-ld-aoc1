// Integridade do site: catálogo, links internos e âncoras, geradores de questões e componentes de cada página.
const t = require('./t.cjs');
const fs = require('fs');
const path = require('path');
globalThis.window = globalThis;
const ROOT = path.join(__dirname, '..');
const cat = require('../js/core/catalog.js');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

// todas as páginas HTML publicadas (fora _privado, tests, tools)
const pages = [];
(function walk(dir) {
  for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = dir ? dir + '/' + e.name : e.name;
    if (e.isDirectory()) { if (!/^(_privado|tests|tools|node_modules|\.git)$/.test(e.name)) walk(rel); }
    else if (e.name.endsWith('.html')) pages.push(rel);
  }
})('');
t.info(`${pages.length} páginas`);

t.section('catálogo');
{
  const ids = new Set(cat.lessons.map(l => l.id));
  const badLinks = cat.lessons.flatMap(l => (l.links || []).filter(k => !ids.has(k.to)).map(k => `${l.id} → ${k.to}`));
  t.eq(badLinks, [], 'todo link do catálogo aponta para uma lição que existe');
  const missing = cat.lessons.filter(l => l.ready && !fs.existsSync(path.join(ROOT, l.file))).map(l => l.file);
  t.eq(missing, [], 'toda lição pronta tem o arquivo');
  const notReady = cat.lessons.filter(l => !l.ready).map(l => l.id);
  t.eq(notReady, [], 'todas as lições estão prontas');
  const wrongId = cat.lessons.filter(l => l.ready && l.disc !== 'guias').filter(l => {
    const h = read(l.file);
    const m = h.match(/data-lesson="([^"]+)"/), q = [...h.matchAll(/<quiz-box[^>]*lesson="([^"]+)"/g)].map(x => x[1]);
    return !m || m[1] !== l.id || q.some(x => x !== l.id);
  }).map(l => l.id);
  t.eq(wrongId, [], 'data-lesson e o lesson do quiz-box batem com o id do catálogo');
  const lonely = cat.lessons.filter(l => l.disc !== 'guias' && !(l.links || []).length && !(l.backlinks || []).length).map(l => l.id);
  t.eq(lonely, [], 'toda lição tem pelo menos uma conexão com outra disciplina ou tópico');
}

t.section('links internos e âncoras');
{
  const ids = f => new Set([...read(f).matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
  const cache = {};
  const idsOf = f => cache[f] || (cache[f] = ids(f));
  const broken = [];
  let n = 0;
  for (const p of pages) {
    const h = read(p).replace(/<script(?![^>]*\bsrc=)[\s\S]*?<\/script>/g, ''); // ignora JS embutido
    for (const m of h.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
      const u = m[1];
      if (/^(https?:|mailto:|data:|javascript:)/.test(u) || u.includes('${')) continue;
      n++;
      const [file, hash] = u.split('#');
      const target = file ? path.posix.normalize(path.posix.join(path.posix.dirname(p), file.split('?')[0])) : p;
      const tfile = target.endsWith('/') ? target + 'index.html' : target;
      if (!fs.existsSync(path.join(ROOT, tfile))) { broken.push(`${p}: ${u}`); continue; }
      if (hash && tfile.endsWith('.html') && !idsOf(tfile).has(hash)) broken.push(`${p}: ${u} (âncora)`);
    }
  }
  t.info(`${n} links e scripts conferidos`);
  t.eq(broken, [], 'nenhum link interno quebrado');
}

t.section('questões e componentes');
{
  const gens = new Set();
  for (const f of fs.readdirSync(path.join(ROOT, 'js/quiz'))) for (const m of read('js/quiz/' + f).matchAll(/register\('([^']+)'/g)) gens.add(m[1]);
  const defs = {};
  for (const dir of ['js/sims', 'js/core']) for (const f of fs.readdirSync(path.join(ROOT, dir)))
    for (const m of read(dir + '/' + f).matchAll(/define\('([a-z0-9-]+)'/g)) (defs[m[1]] = defs[m[1]] || []).push(dir + '/' + f);
  const dup = Object.entries(defs).filter(([, fs_]) => fs_.length > 1).map(([k, v]) => `${k}: ${v.join(', ')}`);
  t.eq(dup, [], 'cada componente é definido em um arquivo só');
  const missingGen = [], missingScript = [];
  for (const p of pages) {
    const h = read(p);
    for (const m of h.matchAll(/<quiz-box[^>]*gens="([^"]+)"/g)) for (const g of m[1].split(',')) if (!gens.has(g.trim())) missingGen.push(`${p}: ${g}`);
    const scripts = new Set([...h.matchAll(/<script[^>]*src="([^"]+)"/g)].map(m => path.posix.normalize(path.posix.join(path.posix.dirname(p), m[1]))));
    const body = h.slice(h.indexOf('<body'));
    for (const tag of new Set([...body.matchAll(/<([a-z0-9]+-[a-z0-9-]+)[\s>]/g)].map(m => m[1]))) {
      if (!defs[tag]) { missingScript.push(`${p}: <${tag}> não é definido em lugar nenhum`); continue; }
      if (!defs[tag].some(f => scripts.has(f))) missingScript.push(`${p}: <${tag}> precisa de ${defs[tag][0]}`);
    }
  }
  t.eq(missingGen, [], 'todo gerador citado num quiz-box existe');
  t.eq(missingScript, [], 'toda página carrega o script de cada componente que usa');
}

t.section('modo offline');
{
  const sw = read('sw.js');
  const listed = new Set([...sw.matchAll(/'\.\/([^']+)'/g)].map(m => m[1]));
  const need = pages.concat(fs.readdirSync(path.join(ROOT, 'js/sims')).map(f => 'js/sims/' + f));
  const off = need.filter(f => !listed.has(f));
  t.eq(off, [], 'toda página e todo simulador estão no cache do service worker (rode tools/update-sw.cjs)');
}
