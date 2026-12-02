/*
 * Bases numéricas, números com sinal e somadores (LDAOC.num).
 * Cadeias de bits são escritas com o MSB à esquerda, como no papel ("1011").
 * Internamente, arrays de bits usam índice = peso (a[0] é o LSB).
 * Funciona no navegador e no Node (testes em tests/numsys.test.cjs).
 */
(function (root) {
'use strict';
const LD = root.LDAOC = root.LDAOC || {};
const DIG = '0123456789ABCDEF';

// ---------------------------------------------------------------- bases
function toBase(v, base, width = 0) {
  if (!Number.isInteger(v) || v < 0) throw new RangeError('toBase: inteiro não negativo');
  let s = v === 0 ? '0' : '';
  for (let x = v; x > 0; x = Math.floor(x / base)) s = DIG[x % base] + s;
  return s.padStart(width, '0');
}
// aceita "1011", "0b1011", "0x2F", "2f", "1010_0011"; devolve NaN se tiver dígito inválido
function parseBase(str, base) {
  let s = String(str).trim().toUpperCase().replace(/[_\s]/g, '');
  if (base === 2) s = s.replace(/^0B/, '');
  if (base === 16) s = s.replace(/^0X/, '');
  if (base === 8) s = s.replace(/^0O/, '');
  if (!s) return NaN;
  let v = 0;
  for (const ch of s) {
    const d = DIG.indexOf(ch);
    if (d < 0 || d >= base) return NaN;
    v = v * base + d;
  }
  return v;
}
// divisões sucessivas: [{n, q, r}] — o primeiro resto é o dígito menos significativo
function divSteps(v, base = 2) {
  const out = [];
  let n = v;
  do { out.push({ n, q: Math.floor(n / base), r: n % base }); n = Math.floor(n / base); } while (n > 0);
  return out;
}
// soma dos pesos: [{d, w, p}] com d = dígito, w = base^posição (posição 0 = direita)
function weights(str, base) {
  const s = String(str).toUpperCase();
  return s.split('').map((ch, i) => { const p = s.length - 1 - i; return { d: DIG.indexOf(ch), p, w: base ** p }; });
}
// agrupa bits de k em k a partir da direita (completa com zeros à esquerda)
function groupBits(bits, k) {
  const pad = (k - bits.length % k) % k;
  const s = '0'.repeat(pad) + bits;
  const g = [];
  for (let i = 0; i < s.length; i += k) g.push(s.slice(i, i + k));
  return g;
}

// ---------------------------------------------------------------- números com sinal
// rep: 'u' (sem sinal), 'sm' (sinal-magnitude), 'c1' (complemento de 1), 'c2' (complemento de 2)
function range(n, rep) {
  if (rep === 'u') return [0, 2 ** n - 1];
  if (rep === 'c2') return [-(2 ** (n - 1)), 2 ** (n - 1) - 1];
  return [-(2 ** (n - 1) - 1), 2 ** (n - 1) - 1];
}
const invert = bits => bits.replace(/[01]/g, b => b === '0' ? '1' : '0');
// número -> bits (null se não cabe)
function encode(v, n, rep) {
  const [lo, hi] = range(n, rep);
  if (!Number.isInteger(v) || v < lo || v > hi) return null;
  if (rep === 'u' || v >= 0) return toBase(v, 2, n);
  const p = -v;
  if (rep === 'sm') return '1' + toBase(p, 2, n - 1);
  if (rep === 'c1') return invert(toBase(p, 2, n));
  return toBase(2 ** n - p, 2, n);
}
// bits -> número; o -0 do sinal-magnitude e do C1 volta como -0 (Object.is(x, -0))
function decode(bits, rep) {
  const n = bits.length, u = parseInt(bits, 2);
  if (rep === 'u' || bits[0] === '0') return u;
  if (rep === 'sm') return -parseInt(bits.slice(1) || '0', 2);
  if (rep === 'c1') return -parseInt(invert(bits), 2);
  return u - 2 ** n;
}
// complemento de 2 de um padrão de bits (inverte e soma 1, módulo 2^n)
function negate(bits) {
  const n = bits.length;
  return toBase((2 ** n - parseInt(bits, 2)) % 2 ** n, 2, n);
}
// atalho "copia até o primeiro 1 e inverte o resto": devolve quantos bits foram copiados
function negateShortcut(bits) {
  const i = bits.lastIndexOf('1');
  if (i < 0) return { result: bits, copied: bits.length };
  return { result: invert(bits.slice(0, i)) + bits.slice(i), copied: bits.length - i };
}
function signExtend(bits, n) { return bits.length >= n ? bits : bits[0].repeat(n - bits.length) + bits; }
function zeroExtend(bits, n) { return bits.length >= n ? bits : '0'.repeat(n - bits.length) + bits; }

// ---------------------------------------------------------------- somadores
const lsbArr = bits => bits.split('').reverse().map(Number);
const toStr = arr => arr.slice().reverse().join('');
function fullAdd(x, y, c) { return { s: x ^ y ^ c, c: (x & y) | (x & c) | (y & c) }; }
/*
 * Somador ripple-carry de n bits. Devolve:
 *   sum (bits), c (array c0..cn; c[i] é o vem-um do estágio i), cout = c[n],
 *   V = c[n] ⊕ c[n-1] (overflow com sinal), N = MSB da soma, Z = soma toda zero.
 */
function add(xb, yb, cin = 0) {
  if (xb.length !== yb.length) throw new Error('add: tamanhos diferentes');
  const n = xb.length, x = lsbArr(xb), y = lsbArr(yb), s = [], c = [cin & 1];
  for (let i = 0; i < n; i++) { const r = fullAdd(x[i], y[i], c[i]); s.push(r.s); c.push(r.c); }
  const sum = toStr(s);
  return { sum, c, cout: c[n], V: c[n] ^ c[n - 1], N: s[n - 1], Z: /^0+$/.test(sum) ? 1 : 0 };
}
// somador/subtrator: sub=1 inverte Y (XOR) e põe 1 no carry inicial
function addSub(xb, yb, sub) {
  const yy = sub ? invert(yb) : yb;
  return Object.assign(add(xb, yy, sub ? 1 : 0), { yEff: yy });
}
// carry-lookahead: g_i = x_i y_i, p_i = x_i + y_i, c_{i+1} = g_i + p_i c_i
function cla(xb, yb, c0 = 0) {
  const n = xb.length, x = lsbArr(xb), y = lsbArr(yb);
  const g = x.map((xi, i) => xi & y[i]), p = x.map((xi, i) => xi | y[i]);
  const c = [c0 & 1];
  for (let i = 0; i < n; i++) c.push(g[i] | (p[i] & c[i]));
  return { g, p, c };
}
// expressão expandida de c_k em termos de g, p e c0 (texto), ex.: c2 = g1 + p1g0 + p1p0c0
function claExpr(k) {
  const terms = [];
  for (let j = k - 1; j >= -1; j--) {
    let t = j >= 0 ? 'g' + j : 'c0';
    for (let i = j + 1; i < k; i++) t = 'p' + i + t;
    terms.push(t);
  }
  // reordena os p de cada termo do maior para o menor índice
  return terms.map(t => { const ps = (t.match(/p\d+/g) || []).sort((a, b) => +b.slice(1) - +a.slice(1)); return ps.join('') + t.replace(/p\d+/g, ''); }).join(' + ');
}
// atraso (em atrasos de porta) até c_n ficar pronto num ripple-carry com FA de 2 níveis
const rippleDelay = n => 2 * n;

// ---------------------------------------------------------------- ASCII e BCD
function ascii(ch) { const c = ch.charCodeAt(0); return c < 128 ? c : null; }
function bcd(v) { return String(v).split('').map(d => toBase(+d, 2, 4)).join(' '); }
// código Gray de n bits (refletido): g = b ⊕ (b >> 1)
const gray = v => v ^ (v >> 1);
function grayToBin(g) { let b = 0; for (; g; g >>= 1) b ^= g; return b; }

LD.num = { DIG, toBase, parseBase, divSteps, weights, groupBits, range, invert, encode, decode, negate, negateShortcut,
  signExtend, zeroExtend, fullAdd, add, addSub, cla, claExpr, rippleDelay, ascii, bcd, gray, grayToBin };
if (typeof module !== 'undefined' && module.exports) module.exports = LD.num;
})(typeof window !== 'undefined' ? window : globalThis);
