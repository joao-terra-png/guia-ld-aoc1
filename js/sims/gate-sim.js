/*
 * <gate-sim inputs="2"> — as sete portas lado a lado, todas ligadas às mesmas entradas.
 * Clique numa porta para ver a tabela-verdade dela com a linha atual destacada.
 * Depende de simkit.js.
 */
(function () {
'use strict';
const LD = window.LDAOC, K = LD.kit;
const OR_BODY = 'M28 10 Q56 10 82 30 Q56 50 28 50 Q40 30 28 10 Z';
const AND_BODY = 'M30 10 H58 A20 20 0 0 1 58 50 H30 Z';
const GATES = [
  { id: 'and', name: 'AND', pt: 'E', expr: 'x·y', body: AND_BODY, f: v => v.every(Boolean), rule: 'todas as entradas em 1' },
  { id: 'or', name: 'OR', pt: 'OU', expr: 'x + y', body: OR_BODY, f: v => v.some(Boolean), rule: 'pelo menos uma entrada em 1' },
  { id: 'not', name: 'NOT', pt: 'NÃO (inversor)', expr: "x'", body: 'M34 12 L74 30 L34 48 Z', bubble: 78, one: true, f: v => !v[0], rule: 'a entrada em 0' },
  { id: 'nand', name: 'NAND', pt: 'NÃO-E', expr: "(x·y)'", body: AND_BODY, bubble: 82, f: v => !v.every(Boolean), rule: 'nem todas as entradas em 1' },
  { id: 'nor', name: 'NOR', pt: 'NÃO-OU', expr: "(x + y)'", body: OR_BODY, bubble: 86, f: v => !v.some(Boolean), rule: 'todas as entradas em 0' },
  { id: 'xor', name: 'XOR', pt: 'OU-exclusivo', expr: 'x ⊕ y', body: OR_BODY, extra: true, f: v => v.filter(Boolean).length % 2 === 1, rule: 'número ímpar de entradas em 1' },
  { id: 'xnor', name: 'XNOR', pt: 'coincidência', expr: "(x ⊕ y)'", body: OR_BODY, extra: true, bubble: 86, f: v => v.filter(Boolean).length % 2 === 0, rule: 'número par de entradas em 1 (com 2 entradas: entradas iguais)' }
];
// desenha o símbolo de uma porta; vals = valores das entradas, out = saída
function gateSVG(g, vals, out, label) {
  const k = g.one ? 1 : vals.length;
  const ys = k === 1 ? [30] : k === 2 ? [20, 40] : [17, 30, 43];
  const xEnd = g.bubble ? g.bubble + 4 : (g.id === 'and' ? 78 : 82);
  let s = `<svg class="gsvg" viewBox="0 0 120 60" width="120" height="60" role="img" aria-label="${label}">`;
  ys.forEach((y, i) => {
    const on = vals[i] ? ' on' : '';
    const x2 = g.body === OR_BODY ? (y === 30 ? 34 : 31) : 30;
    s += `<path class="wire${on}" d="M4 ${y} H${g.extra ? x2 - 6 : x2}"/>`;
  });
  if (g.extra) s += '<path class="wire" style="stroke:var(--ink)" d="M21 10 Q33 30 21 50"/>';
  s += `<path class="body" d="${g.body}"/>`;
  if (g.bubble) s += `<circle class="body" cx="${g.bubble}" cy="30" r="4"/>`;
  s += `<path class="wire${out ? ' on' : ''}" d="M${xEnd} 30 H116"/></svg>`;
  return s;
}

class GateSim extends K.Base {
  connectedCallback() {
    if (this._init) return; this._init = true;
    this.k = Math.min(3, Math.max(2, +this.getAttribute('inputs') || 2));
    this.v = Array(this.k).fill(0);
    this.sel = this.getAttribute('gate') || 'xor';
    this.innerHTML = `<div class="sim gate-sim">
  <h3 class="sim-title">${K.esc(this.getAttribute('heading') || 'Sete portas, as mesmas entradas')}</h3>
  <div class="sim-toolbar"><span class="seg gs-k" role="group" aria-label="número de entradas"><button type="button" data-k="2">2 entradas</button><button type="button" data-k="3">3 entradas</button></span>
    <span class="hint">O NOT usa só a entrada x.</span></div>
  <div class="bits gs-in" role="group" aria-label="entradas"></div>
  <div class="gate-grid gs-grid" style="margin-top:.9rem"></div>
  <div class="sim-row gs-detail" style="margin-top:.9rem"></div>
</div>`;
    this.$ = { in: this.querySelector('.gs-in'), grid: this.querySelector('.gs-grid'), det: this.querySelector('.gs-detail') };
    this.querySelector('.gs-k').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; this.k = +b.dataset.k; this.v = Array(this.k).fill(0); this.render(); });
    this.$.in.addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (!b) return; this.v[+b.dataset.i] ^= 1; this.render(); });
    this.$.grid.addEventListener('click', e => { const b = e.target.closest('button[data-g]'); if (!b) return; this.sel = b.dataset.g; this.render(); });
    this.render();
  }
  render() {
    const names = ['x', 'y', 'z'].slice(0, this.k);
    this.querySelectorAll('.gs-k button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.k === this.k)));
    this.$.in.innerHTML = names.map((nm, i) => `<span class="cell">${K.bitBtn(this.v[i], `data-i="${i}" aria-label="entrada ${nm}"`, nm)}</span>`).join('');
    const expr = g => this.k === 3 && !g.one ? g.expr.replace('x·y', 'x·y·z').replace('x + y', 'x + y + z').replace('x ⊕ y', 'x ⊕ y ⊕ z') : g.expr;
    this.$.grid.innerHTML = GATES.map(g => {
      const vals = g.one ? [this.v[0]] : this.v, o = g.f(vals) ? 1 : 0;
      return `<button type="button" class="gate-card" data-g="${g.id}" aria-pressed="${g.id === this.sel}">
        <div class="gn">${g.name} <span class="muted" style="font-weight:400">(${g.pt})</span></div>
        ${gateSVG(g, vals, o, `porta ${g.name}, saída ${o}`)}
        <div class="ge">${expr(g)}</div><div class="go ${o ? 'on' : 'off'}">saída ${o}</div></button>`;
    }).join('');
    const g = GATES.find(x => x.id === this.sel), k = g.one ? 1 : this.k, cur = parseInt((g.one ? [this.v[0]] : this.v).join(''), 2);
    let t = `<table class="tt"><thead><tr>${names.slice(0, k).map(n => `<th>${n}</th>`).join('')}<th class="sep">${g.name}</th></tr></thead><tbody>`;
    for (let m = 0; m < (1 << k); m++) {
      const bits = m.toString(2).padStart(k, '0').split('').map(Number), o = g.f(bits) ? 1 : 0;
      t += `<tr class="${m === cur ? 'cur' : ''}">${bits.map(b => `<td>${b}</td>`).join('')}<td class="sep${o ? ' one' : ''}">${o}</td></tr>`;
    }
    this.$.det.innerHTML = `<div class="tt-wrap">${t}</tbody></table></div><p style="max-width:24rem;margin:0"><b>${g.name}</b> vale 1 quando: ${g.rule}.<br><span class="small muted">A linha destacada é a das entradas atuais.</span></p>`;
  }
}
K.define('gate-sim', GateSim);
LD.gateSVG = gateSVG; LD.GATES = GATES;
})();
