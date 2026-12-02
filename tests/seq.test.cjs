// Latches, flip-flops, contadores, tempo e FSM.
const t = require('./t.cjs');
const S = require('../js/lib/seq.js');
const qs = r => r.map(x => x.q).join('');

t.section('latches e flip-flops');
// latch SR: set, mantém, reset, mantém, proibido, solta junto -> x
t.eq(qs(S.simulate('sr', [{ S: 1, R: 0 }, { S: 0, R: 0 }, { S: 0, R: 1 }, { S: 0, R: 0 }, { S: 1, R: 1 }, { S: 0, R: 0 }])), '11000x', 'latch SR');
// latch D: transparente com C=1
t.eq(qs(S.simulate('dlatch', [{ D: 1, C: 0 }, { D: 1, C: 1 }, { D: 0, C: 1 }, { D: 1, C: 0 }, { D: 0, C: 0 }])), '01000', 'latch D segue D só com C=1');
// FF D: só na subida
t.eq(qs(S.simulate('dff', [{ D: 1, C: 0 }, { D: 1, C: 1 }, { D: 0, C: 1 }, { D: 0, C: 0 }, { D: 0, C: 1 }])), '01110', 'FF D copia na borda de subida');
t.eq(qs(S.simulate('ms', [{ D: 1, C: 1 }, { D: 1, C: 0 }, { D: 0, C: 0 }, { D: 0, C: 1 }, { D: 1, C: 0 }])), '01110', 'mestre-escravo: na descida Q recebe o último D visto com C=1');
t.eq(qs(S.simulate('tff', [{ T: 1, C: 0 }, { T: 1, C: 1 }, { T: 1, C: 0 }, { T: 1, C: 1 }, { T: 0, C: 0 }, { T: 0, C: 1 }])), '011000', 'FF T inverte com T=1');
t.eq(qs(S.simulate('dff', [{ D: 1, C: 0 }, { D: 1, C: 1 }, { D: 1, C: 1, Clr: 1 }, { D: 1, C: 1 }])), '0100', 'Clear assíncrono sem esperar borda');

t.section('contadores');
t.eq(S.counterCycle('up', 3), [0, 1, 2, 3, 4, 5, 6, 7], 'crescente de 3 bits');
t.eq(S.counterCycle('down', 2), [0, 3, 2, 1], 'decrescente de 2 bits');
t.eq(S.counterCycle('mod', 3, 0, { N: 6 }), [0, 1, 2, 3, 4, 5], 'módulo 6');
t.eq(S.counterCycle('ring', 4, 8), [8, 4, 2, 1], 'anel de 4 bits: 4 estados');
t.eq(S.counterCycle('johnson', 3, 0).length, 6, 'Johnson de 3 bits: 6 estados');
t.eq(S.rippleTransitions(7, 4, 'up'), [7, 6, 4, 0, 8], 'ripple 0111 → 1000 passa por 6, 4 e 0');
t.eq(S.rippleTransitions(8, 4, 'down'), [8, 9, 11, 15, 7], 'ripple decrescente 1000 → 0111');
t.eq(S.asyncModTransitions(5, 3, 6), [5, 6, 0], 'mod-6 assíncrono: o 6 aparece por um instante');
t.eq(S.syncTInputs(0b0111, 4), [1, 1, 1, 1], 'T do contador síncrono em 0111');
t.eq(S.syncTInputs(0b0101, 4), [1, 1, 0, 0], 'T do contador síncrono em 0101');
{
  let bad = 0;
  for (let n = 2; n <= 5; n++) for (let v = 0; v < (1 << n); v++) {
    const r = S.rippleTransitions(v, n, 'up'); if (r[r.length - 1] !== ((v + 1) & ((1 << n) - 1))) bad++;
    const d = S.rippleTransitions(v, n, 'down'); if (d[d.length - 1] !== ((v - 1) & ((1 << n) - 1))) bad++;
    const T = S.syncTInputs(v, n); let nv = v; T.forEach((ti, i) => { if (ti) nv ^= 1 << i; }); if (nv !== ((v + 1) & ((1 << n) - 1))) bad++;
  }
  t.ok(bad === 0, 'ripple e síncrono chegam ao valor certo');
}

t.section('análise de tempo');
{
  const ff = { tcqMin: 0.8, tcqMax: 1.0, tsu: 0.6, th: 0.4 };
  const a = S.timing(Object.assign({ tlMax: 1.1, tlMin: 1.1 }, ff));
  t.eq([a.Tmin, a.holdOk], [2.7, true], 'FF com inversor: 2,7 ns');
  const b = S.timing(Object.assign({ tlMax: 4.8, tlMin: 1.2 }, ff));
  t.eq(b.Tmin, 6.4, 'contador: 6,4 ns');
  const c = S.timing(Object.assign({ tlMax: 4.8, tlMin: 2.4, skew: 1.5 }, ff));
  t.eq([c.Tmin, c.holdOk, c.skewLimit], [4.9, true, 2.8], 'com skew: 4,9 ns, hold ok, limite 2,8 ns');
}

t.section('máquinas de estados');
const det = { kind: 'moore', inputs: ['w'], outputs: ['z'], states: ['A', 'B', 'C'], start: 'A',
  next: { A: { 0: 'A', 1: 'B' }, B: { 0: 'A', 1: 'C' }, C: { 0: 'A', 1: 'C' } }, out: { A: '0', B: '0', C: '1' } };
t.eq(S.run(det, ['1', '1', '1', '0']).rows.map(r => r.state + r.out).join(' '), 'A0 B0 C1 C1', 'run Moore');
// máquina com estados redundantes: D ≡ B, E ≡ C
const red = { kind: 'moore', inputs: ['w'], outputs: ['z'], states: ['A', 'B', 'C', 'D', 'E'], start: 'A',
  next: { A: { 0: 'A', 1: 'B' }, B: { 0: 'D', 1: 'C' }, C: { 0: 'A', 1: 'E' }, D: { 0: 'D', 1: 'E' }, E: { 0: 'A', 1: 'C' } },
  out: { A: '0', B: '0', C: '1', D: '0', E: '1' } };
{
  const r = S.minimize(red);
  t.eq(r.steps.map(P => P.map(b => b.join('')).join(' ')), ['ABCDE', 'ABD CE', 'A BD CE'], 'particionamento passo a passo');
  t.ok(S.equivalent(red, 'B', 'D') && !S.equivalent(red, 'A', 'B'), 'equivalência por busca concorda');
  // a máquina reduzida produz as mesmas saídas que a original
  let bad = 0; const rr = t.rng(7);
  for (let k = 0; k < 200; k++) {
    const seq = Array.from({ length: 12 }, () => rr() < 0.5 ? '0' : '1');
    if (S.run(red, seq).rows.map(x => x.out).join() !== S.run(r.reduced, seq).rows.map(x => x.out).join()) bad++;
  }
  t.ok(bad === 0, 'máquina reduzida é equivalente em 200 sequências');
}
// Mealy: detecta 11 com 2 estados
const mealy = { kind: 'mealy', inputs: ['w'], outputs: ['z'], states: ['A', 'B'], start: 'A',
  next: { A: { 0: 'A', 1: 'B' }, B: { 0: 'A', 1: 'B' } }, out: { A: { 0: '0', 1: '0' }, B: { 0: '0', 1: '1' } } };
t.eq(S.run(mealy, ['1', '1', '0', '1']).rows.map(r => r.out).join(''), '0100', 'run Mealy');
t.eq(S.minimize(mealy).blocks.length, 2, 'Mealy mínima continua com 2 estados');
t.eq(S.ffCount(5), 3, '5 estados → 3 FFs'); t.eq(S.ffCount(5, 'onehot'), 5, 'one-hot → 5 FFs');
{
  const rows = S.tableFromEquations(['y2', 'y1'], ['w'], [e => e.w & (e.y1 | e.y2), e => e.w], e => e.y2 & e.y1);
  t.eq(rows.length, 8, 'tabela de análise com 8 linhas');
  t.eq(rows.find(r => r.code === '01' && r.input === '1').nextCode, '11', 'Y2Y1 de 01 com w=1');
}
