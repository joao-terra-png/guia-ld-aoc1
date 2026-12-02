// Geradores de questões da lição 6: a alternativa marcada como certa é mínima e as outras não.
const t = require('./t.cjs');
globalThis.window = globalThis;
globalThis.HTMLElement = globalThis.HTMLElement || class {};
require('../js/lib/boolmin.js');
require('../js/core/quiz.js');
require('../js/quiz/ld-06.js');
const LD = globalThis.LDAOC, B = LD.bool, Q = LD.quiz;
const strip = h => h.replace(/<sub>(\d+)<\/sub>/g, '$1').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');

t.section('geradores de múltipla escolha');
for (const name of ['kmap-cell', 'kmap-read', 'kmap-choose']) {
  let bad = 0;
  for (let i = 0; i < 400; i++) {
    const q = Q.gens[name](Q.rng(1000 + i));
    if (!(q.choices.length >= 2 && q.answer >= 0 && q.answer < q.choices.length)) bad++;
    if (new Set(q.choices).size !== q.choices.length) bad++;
  }
  t.ok(bad === 0, `${name}: 400 questões bem formadas (${bad} ruins)`);
}
// kmap-cell: confere a resposta com o layout
{
  let bad = 0;
  for (let i = 0; i < 300; i++) {
    const q = Q.gens['kmap-cell'](Q.rng(5000 + i));
    const txt = strip(q.html);
    const n = +txt.match(/mapa de (\d)/)[1];
    const [, rb, cb] = txt.match(/linha (\d+), coluna (\d+)/);
    const ans = +strip(q.choices[q.answer]).slice(1);
    if (ans !== parseInt(rb + cb, 2) || n < 3) bad++;
  }
  t.ok(bad === 0, 'kmap-cell: resposta = bits de linha + coluna');
}
// kmap-choose: a certa é equivalente e mínima; nenhuma errada é
{
  let bad = 0;
  for (let i = 0; i < 300; i++) {
    const q = Q.gens['kmap-choose'](Q.rng(9000 + i));
    const txt = strip(q.html);
    const ones = txt.match(/Σm\(([^)]*)\)/)[1].split(',').map(Number);
    const dm = txt.match(/d\(([^)]*)\)/);
    const dcs = dm ? dm[1].split(',').map(Number) : [];
    const chk = LD.quizLd06.checker(3, ones, dcs, 'sop');
    q.choices.forEach((c, k) => { const ok = chk(strip(c)).ok; if (ok !== (k === q.answer)) bad++; });
  }
  t.ok(bad === 0, 'kmap-choose: só a alternativa certa é mínima e equivalente');
}
t.section('geradores de resposta digitada');
for (const name of ['kmap-type', 'kmap-pos']) {
  let bad = 0;
  for (let i = 0; i < 300; i++) {
    const q = Q.gens[name](Q.rng(20000 + i));
    const sol = strip(q.explain).match(/f = ([^(.]*(?:\([^)]*\)[^(.]*)*)/)[1].trim().replace(/\s*\(há.*$/, '');
    if (!q.input.check(sol).ok) { bad++; if (bad < 3) t.info(name + ' rejeitou a própria solução: ' + sol); }
    if (q.input.check('x1 + x2 + x3 + x1x2x3').ok) bad++;
  }
  t.ok(bad === 0, `${name}: aceita a solução mínima e recusa respostas erradas`);
}
t.done();
