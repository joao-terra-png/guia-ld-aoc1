// Geradores das lições 1–6 e 8–12 de AOC: questões bem formadas e soluções aceitas pela própria correção.
const t = require('./t.cjs');
globalThis.window = globalThis;
globalThis.HTMLElement = globalThis.HTMLElement || class {};
require('../js/lib/rvasm.js');
require('../js/lib/aoc.js');
require('../js/core/quiz.js');
const Q = globalThis.LDAOC.quiz;
const before = new Set(Object.keys(Q.gens));
require('../js/quiz/aoc.js');
const names = Object.keys(Q.gens).filter(n => !before.has(n));
t.info(`${names.length} geradores em aoc.js`);
for (const name of names) {
  let bad = 0, why = '';
  for (let i = 0; i < 250; i++) {
    let q;
    try { q = Q.gens[name](Q.rng(9100 + i * 17)); } catch (e) { bad++; why = 'exceção: ' + e.message; continue; }
    if (!q || !q.html || /undefined|NaN/.test(q.html)) { bad++; why = 'enunciado ruim: ' + (q && q.html); continue; }
    if (q.choices) {
      if (q.choices.length < 3 || q.answer < 0 || q.answer >= q.choices.length) { bad++; why = 'alternativas/índice: ' + q.choices.join(' | '); }
      if (new Set(q.choices).size !== q.choices.length) { bad++; why = 'alternativas repetidas: ' + q.choices.join(' | '); }
      if (q.choices.some(c => /undefined|NaN/.test(c))) { bad++; why = 'alternativa ruim: ' + q.choices.join(' | '); }
    } else if (q.input) {
      if (q.solution == null) { bad++; why = 'sem solution'; continue; }
      const r = q.input.check(String(q.solution));
      if (!r.ok) { bad++; why = `recusou a própria solução ${q.solution}: ${r.msg}`; }
      if (q.input.check('zzz').ok) { bad++; why = 'aceitou lixo'; }
    } else { bad++; why = 'sem alternativas nem campo'; }
    if (q.explain && /undefined|NaN/.test(q.explain)) { bad++; why = 'explicação ruim: ' + q.explain; }
  }
  t.ok(bad === 0, `${name}: 250 questões ok${bad ? ` (${bad} ruins; ${why})` : ''}`);
}
