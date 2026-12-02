// Tabela de ciclos usada no quiz da lição 7 de AOC = o que o modelo do riscvmulti.sv realmente faz.
const t = require('./t.cjs');
globalThis.window = globalThis;
globalThis.HTMLElement = globalThis.HTMLElement || class {};
const A = require('../js/lib/rvasm.js');
require('../js/lib/multicycle.js');
require('../js/core/quiz.js');
require('../js/quiz/aoc-07.js');
const LD = globalThis.LDAOC, Q = LD.quiz;

t.section('ciclos por instrução (quiz × modelo)');
for (let i = 0; i < 200; i++) {
  const r = Q.rng(777 + i);
  const q = Q.gens['aoc07-cycles'](r);
  const txt = q.html.replace(/<[^>]+>/g, '');
  const ins = txt.match(/leva (.*)\?/)[1];
  const src = `li s0, 0x200\nli ra, 12\n${ins}\nebreak\nrotulo: ebreak\nfuncao: ebreak`;
  const p = A.assemble(src);
  if (p.errors.length) { t.ok(false, 'montagem: ' + ins + ' ' + JSON.stringify(p.errors)); continue; }
  const cpu = LD.multi.createMulti(p.mem);
  cpu.stepInstr(); cpu.stepInstr();             // li, li
  const c0 = cpu.cycle; cpu.stepInstr();
  const got = cpu.cycle - c0, said = +q.choices[q.answer];
  if (got !== said) t.ok(false, `${ins}: quiz diz ${said}, modelo faz ${got}`);
  else t.ok(true, '');
}
t.section('outros geradores bem formados');
for (const g of ['aoc07-state', 'aoc07-program', 'aoc07-slides', 'aoc07-address']) {
  let bad = 0;
  for (let i = 0; i < 300; i++) {
    const q = Q.gens[g](Q.rng(3000 + i));
    if (q.choices) { if (q.answer < 0 || new Set(q.choices).size !== q.choices.length || q.choices.length < 2) bad++; }
    else if (!q.input || !q.input.check) bad++;
  }
  t.ok(bad === 0, `${g}: 300 questões bem formadas`);
}
t.done();
