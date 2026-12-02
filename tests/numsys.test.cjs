// Bases, sinal, somadores: confere contra a aritmética do JavaScript.
const t = require('./t.cjs');
const N = require('../js/lib/numsys.js');

t.section('bases');
t.eq(N.toBase(183, 2), '10110111', '183 em binário');
t.eq(N.toBase(0xAF25, 16), 'AF25', 'hexa');
t.eq(N.toBase(5, 2, 8), '00000101', 'largura fixa');
t.eq(N.parseBase('0x2f', 16), 47, 'parse hexa com prefixo');
t.eq(N.parseBase('1010_0011', 2), 163, 'parse binário com _');
t.ok(Number.isNaN(N.parseBase('102', 2)), 'dígito inválido dá NaN');
t.eq(N.divSteps(13).map(s => s.r), [1, 0, 1, 1], 'divisões sucessivas de 13 (restos do LSB ao MSB)');
t.eq(N.groupBits('110101101', 3), ['110', '101', '101'], 'grupos de 3');
t.eq(N.groupBits('110101101', 4), ['0001', '1010', '1101'], 'grupos de 4 completam com zeros');
{
  let bad = 0;
  for (let v = 0; v < 5000; v += 7) for (const b of [2, 8, 10, 16]) if (N.parseBase(N.toBase(v, b), b) !== v) bad++;
  t.ok(bad === 0, 'ida e volta em todas as bases');
  let wbad = 0;
  for (let v = 1; v < 3000; v += 13) { const s = N.toBase(v, 16); if (N.weights(s, 16).reduce((a, x) => a + x.d * x.w, 0) !== v) wbad++; }
  t.ok(wbad === 0, 'soma dos pesos reconstrói o valor');
}

t.section('números com sinal');
t.eq(N.encode(-5, 4, 'sm'), '1101', '-5 em sinal-magnitude');
t.eq(N.encode(-5, 4, 'c1'), '1010', '-5 em C1');
t.eq(N.encode(-5, 4, 'c2'), '1011', '-5 em C2');
t.eq(N.encode(-8, 4, 'c2'), '1000', '-8 cabe em C2 de 4 bits');
t.eq(N.encode(8, 4, 'c2'), null, '+8 não cabe em C2 de 4 bits');
t.eq(N.encode(-8, 4, 'sm'), null, '-8 não cabe em sinal-magnitude de 4 bits');
t.ok(Object.is(N.decode('1000', 'sm'), -0), '1000 em sinal-magnitude é -0');
t.ok(Object.is(N.decode('1111', 'c1'), -0), '1111 em C1 é -0');
t.eq(N.range(8, 'c2'), [-128, 127], 'faixa C2 de 8 bits');
for (const rep of ['u', 'sm', 'c1', 'c2']) {
  let bad = 0;
  for (const n of [3, 4, 6, 8]) {
    const [lo, hi] = N.range(n, rep);
    for (let v = lo; v <= hi; v++) { const b = N.encode(v, n, rep); if (b === null || b.length !== n || N.decode(b, rep) !== v) bad++; }
  }
  t.ok(bad === 0, `encode/decode ${rep} em toda a faixa`);
}
{
  let bad = 0;
  for (let v = -127; v <= 127; v++) {
    const b = N.encode(v, 8, 'c2');
    if (N.negate(b) !== N.encode(-v, 8, 'c2')) bad++;
    if (N.negateShortcut(b).result !== N.negate(b)) bad++;
  }
  t.ok(bad === 0, 'negação: inverte+1 e atalho do primeiro 1 concordam');
}
t.eq(N.signExtend('1011', 8), '11111011', 'extensão de sinal de negativo');
t.eq(N.signExtend('0101', 8), '00000101', 'extensão de sinal de positivo');

t.section('somadores');
{
  let bad = 0;
  for (let n = 2; n <= 6; n++) {
    const M = 1 << n;
    for (let x = 0; x < M; x++) for (let y = 0; y < M; y++) for (const cin of [0, 1]) {
      const r = N.add(N.toBase(x, 2, n), N.toBase(y, 2, n), cin);
      const tot = x + y + cin;
      if (parseInt(r.sum, 2) !== tot % M || r.cout !== (tot >= M ? 1 : 0)) bad++;
      const sx = N.decode(N.toBase(x, 2, n), 'c2'), sy = N.decode(N.toBase(y, 2, n), 'c2');
      const [lo, hi] = N.range(n, 'c2');
      const ovf = cin === 0 && (sx + sy < lo || sx + sy > hi) ? 1 : 0;
      if (cin === 0 && r.V !== ovf) bad++;
      const cl = N.cla(N.toBase(x, 2, n), N.toBase(y, 2, n), cin);
      if (cl.c.join() !== r.c.join()) bad++;
    }
  }
  t.ok(bad === 0, 'ripple-carry: soma, carry, overflow = cn ⊕ cn-1 e carries do lookahead (2 a 6 bits)');
}
{
  let bad = 0;
  for (let x = -8; x <= 7; x++) for (let y = -8; y <= 7; y++) {
    const r = N.addSub(N.encode(x, 4, 'c2'), N.encode(y, 4, 'c2'), 1);
    const d = x - y, fits = d >= -8 && d <= 7;
    if (r.V !== (fits ? 0 : 1)) bad++;
    if (fits && N.decode(r.sum, 'c2') !== d) bad++;
  }
  t.ok(bad === 0, 'subtrator de 4 bits: resultado e overflow');
}
t.eq(N.claExpr(1), 'g0 + p0c0', 'c1 expandido');
t.eq(N.claExpr(2), 'g1 + p1g0 + p1p0c0', 'c2 expandido');
t.eq(N.claExpr(3), 'g2 + p2g1 + p2p1g0 + p2p1p0c0', 'c3 expandido');

t.section('códigos');
t.eq(N.ascii('A'), 65, 'ASCII de A');
t.eq(N.bcd(59), '0101 1001', 'BCD de 59');
{
  let bad = 0;
  for (let v = 0; v < 255; v++) {
    const a = N.gray(v), b = N.gray(v + 1), d = a ^ b;
    if ((d & (d - 1)) !== 0) bad++;
    if (N.grayToBin(a) !== v) bad++;
  }
  t.ok(bad === 0, 'Gray: vizinhos diferem em 1 bit e a conversão volta');
}
