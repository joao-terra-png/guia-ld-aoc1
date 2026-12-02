/*
 * Lógica booleana sem DOM (roda no navegador e no Node):
 *  - cubos/implicantes como strings MSB-primeiro ('1', '0', '-'), x1 = bit mais significativo;
 *  - Quine-McCluskey + cobertura mínima exata (menos termos, depois menos literais);
 *  - layout do mapa de Karnaugh (código Gray) de 2 a 5 variáveis;
 *  - analisador de expressões booleanas (x1'x2 + (a ⊕ b)' ...).
 */
(function (root) {
'use strict';
const LD = root.LDAOC = root.LDAOC || {};

// ---------------------------------------------------------------- cubos
function toBits(m, n) { return m.toString(2).padStart(n, '0'); }
function cubeMinterms(cube) {
  let out = [0];
  for (const ch of cube) {
    const nx = [];
    for (const v of out) {
      if (ch === '0' || ch === '-') nx.push(v * 2);
      if (ch === '1' || ch === '-') nx.push(v * 2 + 1);
    }
    out = nx;
  }
  return out.sort((a, b) => a - b);
}
function cubeCovers(cube, m) {
  const n = cube.length;
  for (let i = 0; i < n; i++) {
    const bit = (m >> (n - 1 - i)) & 1, ch = cube[i];
    if (ch !== '-' && +ch !== bit) return false;
  }
  return true;
}
function literals(cube) { let c = 0; for (const ch of cube) if (ch !== '-') c++; return c; }
function combine(a, b) {
  let diff = -1;
  for (let i = 0; i < a.length; i++) {
    if (a[i] === b[i]) continue;
    if (a[i] === '-' || b[i] === '-' || diff >= 0) return null;
    diff = i;
  }
  return diff < 0 ? null : a.slice(0, diff) + '-' + a.slice(diff + 1);
}
// conjunto de mintermos -> cubo (ou null se não for um retângulo válido do mapa)
function cubeFromSet(n, ms) {
  const set = [...new Set(ms)];
  const k = set.length;
  if (!k || (k & (k - 1))) return null;
  let and = (1 << n) - 1, or = 0;
  for (const m of set) { and &= m; or |= m; }
  const free = and ^ or;
  let pc = 0; for (let x = free; x; x &= x - 1) pc++;
  if ((1 << pc) !== k) return null;
  let s = '';
  for (let i = n - 1; i >= 0; i--) s += (free >> i) & 1 ? '-' : String((and >> i) & 1);
  return s;
}

// ---------------------------------------------------------------- Quine-McCluskey
function primeImplicants(n, ones, dcs) {
  let cur = [...new Set([...ones, ...(dcs || [])])].map(m => toBits(m, n));
  const primes = new Set();
  while (cur.length) {
    const used = new Set(), next = new Set();
    for (let i = 0; i < cur.length; i++)
      for (let j = i + 1; j < cur.length; j++) {
        const c = combine(cur[i], cur[j]);
        if (c) { next.add(c); used.add(cur[i]); used.add(cur[j]); }
      }
    for (const c of cur) if (!used.has(c)) primes.add(c);
    cur = [...next];
  }
  return [...primes].sort(cubeOrder);
}
function cubeOrder(a, b) {
  const la = literals(a), lb = literals(b);
  if (la !== lb) return la - lb;
  return a < b ? 1 : a > b ? -1 : 0;
}
function* combos(arr, k, start = 0, acc = []) {
  if (acc.length === k) { yield acc.slice(); return; }
  for (let i = start; i <= arr.length - (k - acc.length); i++) {
    acc.push(arr[i]); yield* combos(arr, k, i + 1, acc); acc.pop();
  }
}
/*
 * minimizeSOP(n, ones, dcs) -> {
 *   primes (que cobrem algum 1), essentials, covers: [[cubo...]] (todas as mínimas),
 *   best: [cubo...], terms, lits
 * }
 */
function minimizeSOP(n, ones, dcs) {
  ones = [...new Set(ones)].sort((a, b) => a - b);
  dcs = [...new Set(dcs || [])].filter(d => !ones.includes(d));
  if (!ones.length) return { n, primes: [], allPrimes: [], essentials: [], covers: [[]], best: [], terms: 0, lits: 0, constant: 0 };
  const allPrimes = primeImplicants(n, ones, dcs);
  const primes = allPrimes.filter(p => ones.some(m => cubeCovers(p, m)));
  const coverers = new Map(ones.map(m => [m, primes.filter(p => cubeCovers(p, m))]));
  const essentials = primes.filter(p => ones.some(m => coverers.get(m).length === 1 && coverers.get(m)[0] === p));
  const left = ones.filter(m => !essentials.some(p => cubeCovers(p, m)));
  let covers = [essentials.slice()];
  if (left.length) {
    const cand = primes.filter(p => !essentials.includes(p) && left.some(m => cubeCovers(p, m)));
    covers = [];
    let bestLits = Infinity;
    for (let k = 1; k <= cand.length && !covers.length; k++) {
      for (const sub of combos(cand, k)) {
        if (!left.every(m => sub.some(p => cubeCovers(p, m)))) continue;
        const lits = sub.reduce((s, p) => s + literals(p), 0);
        if (lits < bestLits) { bestLits = lits; covers = [sub]; }
        else if (lits === bestLits) covers.push(sub);
      }
    }
    covers = covers.map(sub => essentials.concat(sub).sort(cubeOrder));
  }
  const best = covers[0];
  return {
    n, ones, dcs, allPrimes, primes, essentials, covers, best,
    terms: best.length, lits: best.reduce((s, p) => s + literals(p), 0),
    constant: best.length === 1 && literals(best[0]) === 0 ? 1 : null
  };
}
// POS: agrupa os 0s (SOP de f'), depois lê cada grupo como termo-soma.
function minimizePOS(n, ones, dcs) {
  dcs = dcs || [];
  const zeros = [];
  for (let m = 0; m < (1 << n); m++) if (!ones.includes(m) && !dcs.includes(m)) zeros.push(m);
  const r = minimizeSOP(n, zeros, dcs);
  r.zeros = zeros; r.ones = ones;
  r.constant = !zeros.length ? 1 : (r.constant === 1 ? 0 : null);
  return r;
}

// ---------------------------------------------------------------- formatação
function defaultNames(n) { return Array.from({ length: n }, (_, i) => 'x' + (i + 1)); }
function productStr(cube, names) {
  let s = '';
  for (let i = 0; i < cube.length; i++) if (cube[i] !== '-') s += names[i] + (cube[i] === '0' ? "'" : '');
  return s || '1';
}
function sumStr(cube, names) { // regra invertida: 0 -> normal, 1 -> complementada
  const parts = [];
  for (let i = 0; i < cube.length; i++) if (cube[i] !== '-') parts.push(names[i] + (cube[i] === '1' ? "'" : ''));
  return parts.length ? '(' + parts.join(' + ') + ')' : '0';
}
function sopStr(cubes, names) { return cubes.length ? cubes.map(c => productStr(c, names)).join(' + ') : '0'; }
function posStr(cubes, names) {
  if (!cubes.length) return '1';
  if (cubes.length === 1 && literals(cubes[0]) === 0) return '0';
  return cubes.map(c => sumStr(c, names)).join('');
}
// "x1'x3" -> "x<sub>1</sub>'x<sub>3</sub>"
function htmlVars(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/([A-Za-z])(\d+)/g, '$1<sub>$2</sub>');
}

// ---------------------------------------------------------------- mapa de Karnaugh
const GRAY = { 1: [0, 1], 2: [0, 1, 3, 2] };
/*
 * layout(n) -> { maps, rows, cols, rowBits, colBits, rowLabel, colLabel, cell(map,r,c) }
 * n=2: linha x1, coluna x2 · n=3: linha x1, coluna x2x3 · n=4: linha x1x2, coluna x3x4
 * n=5: dois mapas de 4 variáveis (x5 = 0 e x5 = 1), como no resumo de LD.
 */
function kmapLayout(n) {
  if (n < 2 || n > 5) throw new Error('mapa de Karnaugh: 2 a 5 variáveis');
  const rowBits = n === 2 || n === 3 ? 1 : 2;
  const colBits = n === 2 ? 1 : 2;
  const maps = n === 5 ? 2 : 1;
  const rows = 1 << rowBits, cols = 1 << colBits;
  function cell(map, r, c) {
    const rv = GRAY[rowBits][r], cv = GRAY[colBits][c];
    let m = (rv << colBits) | cv;
    if (n === 5) m = (m << 1) | map;
    return m;
  }
  return { n, maps, rows, cols, rowBits, colBits, cell,
    rowCode: r => toBits(GRAY[rowBits][r], rowBits), colCode: c => toBits(GRAY[colBits][c], colBits) };
}

// ---------------------------------------------------------------- expressões
function tokenize(src) {
  const s = String(src).replace(/[₀-₉]/g, d => String(d.charCodeAt(0) - 0x2080)).replace(/[’´`]/g, "'");
  const out = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) { i++; continue; }
    const m = s.slice(i).match(/^[A-Za-z]\d*/);
    if (m) { out.push({ t: 'id', v: m[0] }); i += m[0].length; continue; }
    if (ch === '0' || ch === '1') { out.push({ t: 'const', v: +ch }); i++; continue; }
    if ('+|∨'.includes(ch)) { out.push({ t: 'or' }); i++; continue; }
    if ('·*&.∧'.includes(ch)) { out.push({ t: 'and' }); i++; continue; }
    if ('⊕^'.includes(ch)) { out.push({ t: 'xor' }); i++; continue; }
    if ('~!¬'.includes(ch)) { out.push({ t: 'not' }); i++; continue; }
    if (ch === "'") { out.push({ t: 'prime' }); i++; continue; }
    if (ch === '(' || ch === ')') { out.push({ t: ch }); i++; continue; }
    throw new SyntaxError(`símbolo inesperado "${ch}" na posição ${i + 1}`);
  }
  return out;
}
function parseExpr(src) {
  const tk = tokenize(src);
  let p = 0;
  const peek = () => tk[p], eat = t => { if (tk[p] && tk[p].t === t) return tk[p++]; return null; };
  function orE() { let a = xorE(); while (eat('or')) a = { op: 'or', a, b: xorE() }; return a; }
  function xorE() { let a = andE(); while (eat('xor')) a = { op: 'xor', a, b: andE() }; return a; }
  function startsPrimary(t) { return t && (t.t === 'id' || t.t === 'const' || t.t === '(' || t.t === 'not'); }
  function andE() {
    let a = un();
    for (;;) {
      if (eat('and')) { a = { op: 'and', a, b: un() }; continue; }
      if (startsPrimary(peek())) { a = { op: 'and', a, b: un() }; continue; }
      return a;
    }
  }
  function un() {
    if (eat('not')) return { op: 'not', a: un() };
    let a = prim();
    while (eat('prime')) a = { op: 'not', a };
    return a;
  }
  function prim() {
    const t = tk[p++];
    if (!t) throw new SyntaxError('expressão terminou cedo');
    if (t.t === 'id') return { op: 'var', name: t.v };
    if (t.t === 'const') return { op: 'const', v: t.v };
    if (t.t === '(') { const e = orE(); if (!eat(')')) throw new SyntaxError('falta fechar parêntese'); return e; }
    throw new SyntaxError('termo esperado');
  }
  if (!tk.length) throw new SyntaxError('expressão vazia');
  const ast = orE();
  if (p < tk.length) throw new SyntaxError('sobrou algo depois do fim da expressão');
  return ast;
}
function exprVars(ast, acc = new Set()) {
  if (ast.op === 'var') acc.add(ast.name);
  if (ast.a) exprVars(ast.a, acc);
  if (ast.b) exprVars(ast.b, acc);
  return acc;
}
function sortVars(vs) {
  return [...vs].sort((a, b) => {
    const ma = a.match(/^([A-Za-z])(\d*)$/), mb = b.match(/^([A-Za-z])(\d*)$/);
    if (ma[1] !== mb[1]) return ma[1] < mb[1] ? -1 : 1;
    return (+ma[2] || 0) - (+mb[2] || 0);
  });
}
function evalExpr(ast, env) {
  switch (ast.op) {
    case 'var': if (!(ast.name in env)) throw new Error('variável desconhecida ' + ast.name); return env[ast.name] ? 1 : 0;
    case 'const': return ast.v;
    case 'not': return 1 - evalExpr(ast.a, env);
    case 'and': return evalExpr(ast.a, env) & evalExpr(ast.b, env);
    case 'or': return evalExpr(ast.a, env) | evalExpr(ast.b, env);
    case 'xor': return evalExpr(ast.a, env) ^ evalExpr(ast.b, env);
  }
}
// tabela-verdade: vars[0] é o MSB; devolve array de 0/1 com 2^n linhas
function truthTable(ast, vars) {
  const n = vars.length, out = [];
  for (let m = 0; m < (1 << n); m++) {
    const env = {};
    vars.forEach((v, i) => { env[v] = (m >> (n - 1 - i)) & 1; });
    out.push(evalExpr(ast, env));
  }
  return out;
}
// custo de uma expressão SOP/POS de dois níveis já analisada: {terms, lits} (ou null se não for 2 níveis)
function twoLevelCost(ast, kind) {
  const outer = kind === 'pos' ? 'and' : 'or', inner = kind === 'pos' ? 'or' : 'and';
  const flat = (e, op, acc) => { if (e.op === op) { flat(e.a, op, acc); flat(e.b, op, acc); } else acc.push(e); return acc; };
  const isLit = e => e.op === 'var' || (e.op === 'not' && e.a.op === 'var');
  const terms = flat(ast, outer, []);
  let lits = 0;
  for (const t of terms) {
    const ls = flat(t, inner, []);
    if (!ls.every(isLit)) return null;
    lits += ls.length;
  }
  return { terms: terms.length, lits };
}

LD.bool = {
  toBits, cubeMinterms, cubeCovers, literals, combine, cubeFromSet, primeImplicants,
  minimizeSOP, minimizePOS, defaultNames, productStr, sumStr, sopStr, posStr, htmlVars,
  kmapLayout, GRAY, tokenize, parseExpr, exprVars, sortVars, evalExpr, truthTable, twoLevelCost
};
if (typeof module !== 'undefined' && module.exports) module.exports = LD.bool;
})(typeof window !== 'undefined' ? window : globalThis);
