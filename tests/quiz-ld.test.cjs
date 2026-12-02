// Todos os geradores de LD (exceto os da lição 6, que têm teste próprio): questões bem formadas
// e, nas digitadas, a própria `solution` precisa ser aceita.
const t = require('./t.cjs');
const fs = require('fs'), path = require('path');
globalThis.window = globalThis;
globalThis.HTMLElement = globalThis.HTMLElement || class {};
require('../js/lib/boolmin.js');
require('../js/lib/numsys.js');
require('../js/lib/seq.js');
require('../js/core/quiz.js');
const Q = globalThis.LDAOC.quiz;
const before = new Set(Object.keys(Q.gens));
const files = ['ld-num.js', 'ld-comb.js', 'ld-seq.js'].filter(f => fs.existsSync(path.join(__dirname, '../js/quiz', f)));
for (const f of files) require('../js/quiz/' + f);
const names = Object.keys(Q.gens).filter(n => !before.has(n));
t.info(`${names.length} geradores em ${files.join(', ')}`);
for (const name of names) {
  let bad = 0, why = '';
  for (let i = 0; i < 250; i++) {
    let q;
    try { q = Q.gens[name](Q.rng(7000 + i * 13)); } catch (e) { bad++; why = 'exceção: ' + e.message; continue; }
    if (!q || !q.html) { bad++; why = 'sem enunciado'; continue; }
    if (q.choices) {
      if (q.choices.length < 2 || q.answer < 0 || q.answer >= q.choices.length) { bad++; why = 'índice da resposta'; }
      if (new Set(q.choices).size !== q.choices.length) { bad++; why = 'alternativas repetidas: ' + q.choices.join(' | '); }
    } else if (q.input) {
      if (q.solution == null) { bad++; why = 'questão digitada sem solution'; continue; }
      const r = q.input.check(String(q.solution));
      if (!r.ok) { bad++; why = `recusou a própria solução ${q.solution}: ${r.msg}`; }
      if (q.input.check('zzz').ok) { bad++; why = 'aceitou lixo'; }
    } else { bad++; why = 'sem alternativas nem campo'; }
  }
  t.ok(bad === 0, `${name}: 250 questões ok${bad ? ` (${bad} ruins; ${why})` : ''}`);
}
