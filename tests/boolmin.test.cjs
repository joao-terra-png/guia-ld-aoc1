// Minimização (Quine-McCluskey) conferida por força bruta + exemplos dos resumos de LD.
const t = require('./t.cjs');
const B = require('../js/lib/boolmin.js');

// ---------- força bruta independente ----------
function allCubes(n) {
  let out = [''];
  for (let i = 0; i < n; i++) out = out.flatMap(c => [c + '0', c + '1', c + '-']);
  return out;
}
function bruteMin(n, ones, dcs) {
  const care0 = [];
  for (let m = 0; m < (1 << n); m++) if (!ones.includes(m) && !dcs.includes(m)) care0.push(m);
  const impl = allCubes(n).filter(c => !care0.some(m => B.cubeCovers(c, m)));
  const isSub = (a, b) => a !== b && B.cubeMinterms(a).every(m => B.cubeCovers(b, m));
  const primes = impl.filter(a => !impl.some(b => isSub(a, b))).filter(p => ones.some(m => B.cubeCovers(p, m)));
  if (!ones.length) return { primes: [], terms: 0, lits: 0 };
  for (let k = 1; k <= primes.length; k++) {
    let best = null;
    const rec = (start, acc) => {
      if (acc.length === k) {
        if (ones.every(m => acc.some(p => B.cubeCovers(p, m)))) {
          const l = acc.reduce((s, p) => s + B.literals(p), 0);
          if (best === null || l < best) best = l;
        }
        return;
      }
      for (let i = start; i < primes.length; i++) { acc.push(primes[i]); rec(i + 1, acc); acc.pop(); }
    };
    rec(0, []);
    if (best !== null) return { primes, terms: k, lits: best };
  }
}
function randFn(r, n, pOne, pDc) {
  const ones = [], dcs = [];
  for (let m = 0; m < (1 << n); m++) { const x = r(); if (x < pOne) ones.push(m); else if (x < pOne + pDc) dcs.push(m); }
  return { ones, dcs };
}
function realizes(n, cubes, ones, dcs) {
  for (let m = 0; m < (1 << n); m++) {
    if (dcs.includes(m)) continue;
    const v = cubes.some(c => B.cubeCovers(c, m)) ? 1 : 0;
    if (v !== (ones.includes(m) ? 1 : 0)) return false;
  }
  return true;
}

const r = t.rng(2024);
let checked = 0;
for (const [n, count] of [[2, 200], [3, 300], [4, 300], [5, 40]]) {
  for (let k = 0; k < count; k++) {
    const { ones, dcs } = randFn(r, n, 0.45, n === 5 ? 0.05 : 0.15);
    const q = B.minimizeSOP(n, ones, dcs);
    const bf = bruteMin(n, ones, dcs);
    const tag = `n=${n} Σm(${ones}) d(${dcs})`;
    t.eq([...q.primes].sort(), [...bf.primes].sort(), `implicantes primos ${tag}`);
    t.eq([q.terms, q.lits], [bf.terms, bf.lits], `custo mínimo SOP ${tag}`);
    for (const cov of q.covers) {
      t.ok(realizes(n, cov, ones, dcs), `cobertura realiza a função ${tag}`);
      t.ok(cov.length === q.terms && cov.reduce((s, p) => s + B.literals(p), 0) === q.lits, `todas as coberturas listadas são mínimas ${tag}`);
    }
    for (const e of q.essentials) t.ok(q.covers.every(c => c.includes(e)), `essencial em toda cobertura ${tag}`);
    // POS: o produto das somas tem que valer f nos pontos que importam
    const p = B.minimizePOS(n, ones, dcs);
    const names = B.defaultNames(n);
    const ast = B.parseExpr(B.posStr(p.best, names));
    const tt = B.truthTable(ast, names);
    t.ok(tt.every((v, m) => dcs.includes(m) || v === (ones.includes(m) ? 1 : 0)), `POS realiza a função ${tag}: ${B.posStr(p.best, names)}`);
    const sast = B.parseExpr(B.sopStr(q.best, names));
    const st = B.truthTable(sast, names);
    t.ok(st.every((v, m) => dcs.includes(m) || v === (ones.includes(m) ? 1 : 0)), `SOP em texto realiza a função ${tag}`);
    checked++;
  }
}
t.info(`${checked} funções aleatórias conferidas por força bruta (2 a 5 variáveis)`);

// ---------- exemplos dos resumos de LD ----------
const N = B.defaultNames;
const sop = (n, ones, dcs) => B.sopStr(B.minimizeSOP(n, ones, dcs || []).best, N(n));
const same = (n, ones, dcs, expr) => {
  const m = B.minimizeSOP(n, ones, dcs || []);
  const c = B.twoLevelCost(B.parseExpr(expr), 'sop');
  const tt = B.truthTable(B.parseExpr(expr), N(n));
  return c.terms === m.terms && c.lits === m.lits && tt.every((v, i) => (dcs || []).includes(i) || v === (ones.includes(i) ? 1 : 0));
};
t.eq(sop(2, [0, 1, 3]), "x1' + x2", 'Σm(0,1,3) = x1\' + x2');
t.ok(same(3, [0, 2, 4, 5, 6], [], "x3' + x1x2'"), 'Σm(0,2,4,5,6) = x3\' + x1x2\'');
t.ok(same(3, [1, 4, 5, 6], [], "x2'x3 + x1x3'"), 'Σm(1,4,5,6) = x2\'x3 + x1x3\'');
t.ok(same(4, [1, 5, 6, 7, 11, 12, 13, 15], [], "x1'x3'x4 + x1'x2x3 + x1x3x4 + x1x2x3'"), 'exemplo de 4 variáveis com primo não essencial');
{
  const m = B.minimizeSOP(4, [1, 5, 6, 7, 11, 12, 13, 15], []);
  t.ok(m.primes.includes('-1-1') && !m.best.includes('-1-1'), 'x2x4 é primo mas fica fora da solução');
}
t.eq(B.posStr(B.minimizePOS(3, [0, 1, 2, 3, 7], []).best, N(3)), "(x1' + x2)(x1' + x3)", 'ΠM(4,5,6) = (x1\'+x2)(x1\'+x3)');
t.ok(same(4, [3, 6, 9], [10, 11, 12, 13, 14, 15], "x1x4 + x2'x3x4 + x2x3x4'"), 'BCD Σm(3,6,9)+d(10..15) = b3b0 + b2\'b1b0 + b2b1b0\'');
t.eq(B.minimizeSOP(3, [1, 2, 4, 7], []).terms, 4, 'XOR de 3 variáveis não simplifica (4 termos)');
t.eq(sop(3, [0, 1, 2, 3, 4, 5, 6, 7]), '1', 'função sempre 1');
t.eq(sop(3, []), '0', 'função sempre 0');

// ---------- layout do mapa ----------
for (let n = 2; n <= 5; n++) {
  const L = B.kmapLayout(n);
  const seen = new Set();
  let adjOk = true;
  for (let mp = 0; mp < L.maps; mp++) for (let r0 = 0; r0 < L.rows; r0++) for (let c = 0; c < L.cols; c++) {
    const m = L.cell(mp, r0, c);
    seen.add(m);
    const right = L.cell(mp, r0, (c + 1) % L.cols), down = L.cell(mp, (r0 + 1) % L.rows, c);
    const one = x => x && !(x & (x - 1));
    if (L.cols > 1 && !one(m ^ right)) adjOk = false;
    if (L.rows > 1 && !one(m ^ down)) adjOk = false;
    if (L.maps === 2 && !one(m ^ L.cell(1 - mp, r0, c))) adjOk = false;
  }
  t.eq(seen.size, 1 << n, `mapa de ${n} variáveis tem cada mintermo uma vez`);
  t.ok(adjOk, `mapa de ${n} variáveis: vizinhos (inclusive pelas bordas) diferem em 1 bit`);
}
const L4 = B.kmapLayout(4);
t.eq([0, 1, 2, 3].map(c => L4.cell(0, 2, c)), [12, 13, 15, 14], 'linha 11 do mapa de 4 variáveis = m12 m13 m15 m14');
t.eq(B.cubeFromSet(4, [0, 2, 8, 10]), '-0-0', 'quatro cantos formam um grupo (x2\'x4\')');
t.eq(B.cubeFromSet(4, [0, 1, 2]), null, 'três células não formam grupo');
t.eq(B.cubeFromSet(4, [0, 5]), null, 'células na diagonal não formam grupo');

// ---------- expressões ----------
const tt = s => B.truthTable(B.parseExpr(s), B.sortVars(B.exprVars(B.parseExpr(s)))).join('');
t.eq(tt("x1'x2 + x1x2'"), tt('x1 ⊕ x2'), 'x1\'x2 + x1x2\' = XOR');
t.eq(tt("(x+y)'"), tt("x'y'"), 'DeMorgan');
t.eq(tt('a + bc'), tt('(a+b)(a+c)'), 'distributiva do OR');
t.eq(tt("x + x'y"), tt('x + y'), 'identidade 16');
t.eq(B.twoLevelCost(B.parseExpr("x1'x3 + x2"), 'sop'), { terms: 2, lits: 3 }, 'custo de SOP');
let threw = false; try { B.parseExpr('x1 + (x2'); } catch (e) { threw = true; }
t.ok(threw, 'parêntese aberto gera erro');
