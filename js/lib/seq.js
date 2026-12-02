/*
 * Circuitos sequenciais (LDAOC.seq): latches e flip-flops em tempo discreto, contadores,
 * análise de tempo e máquinas de estados (passo a passo e minimização por particionamento).
 * Funciona no navegador e no Node (testes em tests/seq.test.cjs).
 */
(function (root) {
'use strict';
const LD = root.LDAOC = root.LDAOC || {};

// ================================================================ latches e flip-flops
/*
 * simulate(kind, trace, q0) — trace é um array de "instantes", cada um com os sinais de entrada
 * ({S, R}, {S, R, C}, {D, C} ou {T, C}, mais Clr/Pre opcionais, ativos em 1 aqui para simplificar).
 * Devolve [{q, qn, note}] para cada instante. q pode ser 'x' (indefinido).
 *   sr     latch SR com NOR (sensível a nível, sem clock)
 *   gsr    latch SR com habilitação (C = clock/enable)
 *   dlatch latch D com habilitação: C=1 transparente, C=0 mantém
 *   dff    flip-flop D na borda de subida
 *   ms     flip-flop D mestre-escravo: o mestre segue D enquanto C=1; na descida, Q recebe o que o mestre guardou
 *   tff    flip-flop T na borda de subida
 */
function simulate(kind, trace, q0 = 0) {
  let master = q0, q = q0, qn = q0 === 'x' ? 'x' : 1 - q0, prevC = trace.length ? (trace[0].C || 0) : 0, forbidden = false;
  const out = [];
  for (let t = 0; t < trace.length; t++) {
    const s = trace[t];
    const C = s.C || 0;
    let note = '';
    const rise = t > 0 && prevC === 0 && C === 1, fall = t > 0 && prevC === 1 && C === 0;
    if (kind === 'sr' || kind === 'gsr') {
      const en = kind === 'sr' ? 1 : C;
      const S = en ? s.S : 0, R = en ? s.R : 0;
      if (S && R) { q = 0; qn = 0; forbidden = true; note = 'S = R = 1: as duas saídas vão a 0 (proibido)'; }
      else if (S) { q = 1; qn = 0; forbidden = false; }
      else if (R) { q = 0; qn = 1; forbidden = false; }
      else if (forbidden) { q = 'x'; qn = 'x'; forbidden = false; note = 'S e R voltaram juntos a 0: estado indefinido'; }
    } else if (kind === 'dlatch') {
      if (C) { q = s.D; note = 'transparente'; }
    } else if (kind === 'dff') {
      if (rise) { q = s.D; note = 'borda de subida: copia D'; }
    } else if (kind === 'ms') {
      if (fall) { q = master; note = 'borda de descida: escravo copia o mestre'; }
      if (C) master = s.D;
    } else if (kind === 'tff') {
      if (rise) { if (s.T) { q = q === 'x' ? 'x' : 1 - q; note = 'T = 1: inverte'; } else note = 'T = 0: mantém'; }
    } else throw new Error('simulate: tipo desconhecido ' + kind);
    if (s.Clr) { q = 0; note = 'Clear assíncrono'; }
    if (s.Pre) { q = 1; note = 'Preset assíncrono'; }
    if (kind !== 'sr' && kind !== 'gsr') qn = q === 'x' ? 'x' : 1 - q;
    else if (s.Clr || s.Pre) qn = 1 - q;
    out.push({ q, qn, note });
    prevC = C;
  }
  return out;
}

// ================================================================ contadores
const mask = n => (1 << n) - 1;
/*
 * Próximo valor de um contador de n bits.
 *   up / down       contagem binária
 *   mod             conta 0..N-1 (opts.N)
 *   ring            anel: um único 1 circula (rotação)
 *   johnson         anel torcido: entra o inverso do último bit (2n estados)
 *   shift           registrador de deslocamento à direita com entrada serial opts.sin
 */
function counterNext(kind, v, n, opts = {}) {
  switch (kind) {
    case 'up': return (v + 1) & mask(n);
    case 'down': return (v - 1) & mask(n);
    case 'mod': return (v + 1) % opts.N;
    case 'ring': return ((v >> 1) | ((v & 1) << (n - 1))) & mask(n);
    case 'johnson': return ((v >> 1) | (((v & 1) ^ 1) << (n - 1))) & mask(n);
    case 'shift': return ((v >> 1) | ((opts.sin & 1) << (n - 1))) & mask(n);
  }
  throw new Error('counterNext: ' + kind);
}
// sequência de estados a partir de start, até repetir (ou limite)
function counterCycle(kind, n, start = 0, opts = {}, limit = 64) {
  const seen = [start];
  let v = start;
  for (let i = 0; i < limit; i++) { v = counterNext(kind, v, n, opts); if (seen.includes(v)) break; seen.push(v); }
  return seen;
}
/*
 * Contador assíncrono (ripple) de n bits: devolve os valores intermediários que aparecem
 * na saída durante a propagação, um por atraso tcQ. up: o bit i+1 inverte quando o bit i cai (1→0);
 * down: quando o bit i sobe (0→1).
 */
function rippleTransitions(v, n, dir = 'up') {
  const seq = [v];
  let cur = v, i = 0;
  for (;;) {
    const old = (cur >> i) & 1;
    cur ^= 1 << i;
    seq.push(cur & mask(n));
    const triggers = dir === 'up' ? old === 1 : old === 0;
    if (!triggers || ++i >= n) break;
  }
  return seq;
}
// contador módulo N com reset assíncrono: o valor N aparece por um instante (glitch) antes de zerar
function asyncModTransitions(v, n, N) {
  const nx = (v + 1) & mask(n);
  return nx === N ? [v, nx, 0] : [v, nx];
}
// entradas T do contador síncrono: T0 = En, Ti = En·Q0·…·Q(i-1)
function syncTInputs(v, n, en = 1) {
  const t = [];
  let all = en;
  for (let i = 0; i < n; i++) { t.push(all); all = all & ((v >> i) & 1); }
  return t;
}

// ================================================================ análise de tempo
/*
 * p = {tcqMin, tcqMax, tsu, th, tlMax, tlMin, skew}  (ns; skew > 0: o clock chega DEPOIS no FF de destino)
 * Tmin = tcQ(máx) + tlógica(máx) + tsu − skew ; hold ok se tcQ(mín) + tlógica(mín) > th + skew.
 */
function timing(p) {
  const skew = p.skew || 0;
  const Tmin = round(p.tcqMax + p.tlMax + p.tsu - skew);
  const holdArrival = round(p.tcqMin + p.tlMin), holdNeed = round(p.th + skew);
  return { Tmin, Fmax: Tmin > 0 ? round(1000 / Tmin) : Infinity, holdArrival, holdNeed, holdOk: holdArrival > holdNeed,
    holdSlack: round(holdArrival - holdNeed), skewLimit: round(p.tcqMin + p.tlMin - p.th) };
}
const round = x => Math.round(x * 100) / 100;
// folga de setup num período T
function setupSlack(p, T) { return round(T - (p.tcqMax + p.tlMax + p.tsu - (p.skew || 0))); }

// ================================================================ máquinas de estados
/*
 * Máquina: { kind: 'moore'|'mealy', inputs: ['w'], outputs: ['z'], states: ['A','B',...], start,
 *   next: { A: { '0': 'A', '1': 'B' }, ... }   (chave = bits das entradas na ordem de inputs)
 *   out:  moore -> { A: '0', ... }   mealy -> { A: { '0': '0', '1': '0' }, ... }  (bits das saídas) }
 * Transições ausentes ou '-' são irrelevantes (máquina incompletamente especificada).
 */
const combos = k => Array.from({ length: 1 << k }, (_, i) => i.toString(2).padStart(k, '0')).map(s => k ? s : '');
function step(m, s, inBits) {
  const nx = m.next[s] && m.next[s][inBits];
  const z = m.kind === 'mealy' ? (m.out[s] && m.out[s][inBits]) : m.out[s];
  return { next: nx, out: z };
}
// executa uma sequência de entradas (array de strings de bits). Moore: a saída listada é a do estado atual.
function run(m, inputs, s0 = m.start) {
  const rows = [];
  let s = s0;
  for (const inp of inputs) {
    const r = step(m, s, inp);
    rows.push({ state: s, input: inp, out: r.out, next: r.next });
    s = r.next;
    if (s === undefined || s === '-') break;
  }
  return { rows, final: s };
}
// assinatura de saída de um estado (Moore: a saída; Mealy: saídas para cada combinação de entrada)
function outSig(m, s) {
  return m.kind === 'mealy' ? combos(m.inputs.length).map(c => m.out[s][c]).join('|') : String(m.out[s]);
}
/*
 * Minimização por particionamento. Devolve { steps: [P1, P2, ...], blocks, map, reduced }
 * cada Pk é um array de blocos (arrays de estados), na ordem em que os estados aparecem em m.states.
 * Para máquinas completamente especificadas.
 */
function minimize(m) {
  const C = combos(m.inputs.length);
  const order = s => m.states.indexOf(s);
  const groupBy = (list, keyFn) => {
    const map = new Map();
    for (const s of list) { const k = keyFn(s); if (!map.has(k)) map.set(k, []); map.get(k).push(s); }
    return [...map.values()];
  };
  const norm = P => P.map(b => b.slice().sort((a, b2) => order(a) - order(b2))).sort((a, b) => order(a[0]) - order(b[0]));
  const steps = [[m.states.slice()]];
  let P = norm(groupBy(m.states, s => outSig(m, s)));
  steps.push(P);
  for (let guard = 0; guard < 50; guard++) {
    const blockOf = s => P.findIndex(b => b.includes(s));
    const Pn = norm(P.flatMap(b => groupBy(b, s => C.map(c => blockOf(m.next[s][c])).join(','))));
    if (Pn.length === P.length) break;
    steps.push(Pn); P = Pn;
  }
  const map = {};
  P.forEach(b => b.forEach(s => { map[s] = b[0]; }));
  const reduced = { kind: m.kind, inputs: m.inputs, outputs: m.outputs, states: P.map(b => b[0]), start: map[m.start], next: {}, out: {} };
  for (const b of P) {
    const s = b[0];
    reduced.next[s] = {}; for (const c of C) reduced.next[s][c] = map[m.next[s][c]];
    reduced.out[s] = m.kind === 'mealy' ? Object.assign({}, m.out[s]) : m.out[s];
  }
  return { steps, blocks: P, map, reduced };
}
// estados equivalentes? (mesma saída para toda sequência) — por busca em largura sobre pares
function equivalent(m, a, b) {
  const C = combos(m.inputs.length), seen = new Set(), q = [[a, b]];
  while (q.length) {
    const [x, y] = q.shift();
    const k = x < y ? x + ',' + y : y + ',' + x;
    if (seen.has(k) || x === y) continue;
    seen.add(k);
    if (outSig(m, x) !== outSig(m, y)) return false;
    for (const c of C) q.push([m.next[x][c], m.next[y][c]]);
  }
  return true;
}
// estados alcançáveis a partir do inicial
function reachable(m) {
  const C = combos(m.inputs.length), seen = new Set([m.start]), q = [m.start];
  while (q.length) { const s = q.shift(); for (const c of C) { const n = m.next[s][c]; if (n && n !== '-' && !seen.has(n)) { seen.add(n); q.push(n); } } }
  return m.states.filter(s => seen.has(s));
}
/*
 * Tabela de estados a partir das equações de próximo estado (análise de circuito):
 * eqs = { Y1: fn(env), ... } com env = {y1, y2, ..., w}; stateVars = ['y2','y1'] (MSB primeiro).
 * Devolve linhas { code, input, nextCode, out }.
 */
function tableFromEquations(stateVars, inputVars, nextFns, outFn) {
  const rows = [];
  for (const code of combos(stateVars.length)) for (const inp of combos(inputVars.length)) {
    const env = {};
    stateVars.forEach((v, i) => { env[v] = +code[i]; });
    inputVars.forEach((v, i) => { env[v] = +inp[i]; });
    rows.push({ code, input: inp, nextCode: nextFns.map(f => f(env) & 1).join(''), out: String(outFn(env) & 1) });
  }
  return rows;
}
// número de flip-flops: binário ⌈log2 k⌉, one-hot k
const ffCount = (k, enc = 'bin') => enc === 'onehot' ? k : Math.max(1, Math.ceil(Math.log2(k)));

LD.seq = { simulate, counterNext, counterCycle, rippleTransitions, asyncModTransitions, syncTInputs,
  timing, setupSlack, combos, step, run, outSig, minimize, equivalent, reachable, tableFromEquations, ffCount };
if (typeof module !== 'undefined' && module.exports) module.exports = LD.seq;
})(typeof window !== 'undefined' ? window : globalThis);
