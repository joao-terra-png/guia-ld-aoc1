/*
 * <alu-bits-sim bits="4"> — ULA de n bits montada com n ULAs de 1 bit (Bnegate, Operation, Less/Set, Zero, Overflow).
 * Cada coluna é uma ULA de 1 bit; o vai-um anda da direita (bit 0) para a esquerda.
 * Depende de simkit.js e aoc.js.
 */
(function () {
'use strict';
const LD = window.LDAOC, K = LD.kit, C = LD.aoc;
const OPS = [['and', 'AND'], ['or', 'OR'], ['add', 'soma'], ['sub', 'subtração'], ['slt', 'slt']];

class AluSim extends K.Base {
  connectedCallback() {
    if (this._init) return; this._init = true;
    this.n = +this.getAttribute('bits') || 4;
    this.a = +(this.getAttribute('a') || 5); this.b = +(this.getAttribute('b') || 3); this.op = this.getAttribute('op') || 'sub';
    this.innerHTML = `<div class="sim alu-bits-sim"><h3 class="sim-title">${K.esc(this.getAttribute('heading') || `ULA de ${this.n} bits feita de ULAs de 1 bit`)}</h3>
  <div class="sim-toolbar"><span class="seg al-ops" role="group" aria-label="operação">${OPS.map(([k, t]) => `<button type="button" data-op="${k}" aria-pressed="${k === this.op}">${t}</button>`).join('')}</span>
    <span class="sep"></span><label class="chk"><input type="checkbox" class="al-fix" checked> Set = sinal ⊕ overflow</label></div>
  <div class="sim-row"><div><div class="bits al-a"></div></div><div><div class="bits al-b"></div></div></div>
  <div class="al-ctl mono small"></div>
  <div class="table-wrap"><table class="al-tab"></table></div>
  <div class="readout al-read"></div>
  <div class="sim-msg al-msg" aria-live="polite"></div></div>`;
    this.querySelector('.al-ops').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; this.op = b.dataset.op;
      this.querySelectorAll('.al-ops button').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); this.render();
    });
    this.querySelector('.al-fix').addEventListener('change', () => this.render());
    for (const w of ['a', 'b']) this.querySelector('.al-' + w).addEventListener('click', e => {
      const bt = e.target.closest('button[data-i]'); if (!bt) return; this[w] ^= 1 << +bt.dataset.i; this.render();
    });
    this.render();
  }
  sg(v) { return v >= 2 ** (this.n - 1) ? v - 2 ** this.n : v; }
  sm(v) { return String(v).replace('-', '−'); }
  render() {
    const n = this.n, ctl = C.alu.ALU_PH[this.op], fix = this.querySelector('.al-fix').checked;
    const R = C.alu.aluN(this.a, this.b, n, ctl, fix);
    const bitsRow = (w, v) => `<span class="lbl">${w}</span>` + Array.from({ length: n }, (_, k) => { const i = n - 1 - k; return `<span class="cell">${K.bitBtn((v >> i) & 1, `data-i="${i}" aria-label="${w} bit ${i}"`, String(i))}</span>`; }).join('') +
      `<span class="lbl" style="margin-left:.6rem">= ${v} <small class="muted">(com sinal: ${this.sm(this.sg(v))})</small></span>`;
    this.querySelector('.al-a').innerHTML = bitsRow('a', this.a);
    this.querySelector('.al-b').innerHTML = bitsRow('b', this.b);
    this.querySelector('.al-ctl').innerHTML = `Controle: <b>Bnegate = ${ctl.bnegate}</b> (vai para o Binvert de todas e para o CarryIn da ULA0) · <b>Operation = ${ctl.op.toString(2).padStart(2, '0')}</b> (${['AND', 'OR', 'soma', 'Less'][ctl.op]})`;
    const cols = [...R.cells].reverse();
    const row = (name, f, cls = '') => `<tr class="${cls}"><th>${name}</th>${cols.map(c => `<td class="${f(c) === 1 ? 'one' : ''}">${f(c)}</td>`).join('')}</tr>`;
    this.querySelector('.al-tab').innerHTML = `<thead><tr><th></th>${cols.map(c => `<th>ULA${c.i}</th>`).join('')}</tr></thead><tbody>` +
      row('a', c => c.a) + row('b', c => c.b) + row(ctl.bnegate ? 'b invertido' : 'b (sem inverter)', c => c.bb) +
      row('CarryIn', c => c.cin, 'carry') + row('a AND b', c => c.and, ctl.op === 0 ? 'sel' : '') + row('a OR b', c => c.or, ctl.op === 1 ? 'sel' : '') +
      row('soma', c => c.sum, ctl.op === 2 ? 'sel' : '') + row('CarryOut', c => c.cout, 'carry') + row('Less', c => c.less, ctl.op === 3 ? 'sel' : '') +
      row('<b>Result</b>', c => c.result, 'res') + '</tbody>';
    const sa = this.sg(this.a), sb = this.sg(this.b);
    this.querySelector('.al-read').innerHTML = `<div><small>Result</small><b>${R.result.toString(2).padStart(n, '0')}</b><small>= ${R.result} (com sinal: ${this.sm(this.sg(R.result))})</small></div>
      <div class="${R.zero ? 'good' : ''}"><small>Zero (NOR de todos)</small><b>${R.zero}</b></div>
      <div class="${R.overflow ? 'bad' : ''}"><small>Overflow (CarryIn₃ ⊕ CarryOut₃)</small><b>${R.overflow}</b></div>
      <div><small>Set (sai da ULA${n - 1}, entra no Less da ULA0)</small><b>${R.set}</b></div>`;
    let m;
    if (this.op === 'slt') {
      const right = sa < sb ? 1 : 0;
      m = `${this.sm(sa)} &lt; ${this.sm(sb)}? A ULA calcula a − b e olha o sinal. ` + (R.result === right ? `Resposta certa: <b>${right}</b>.`
        : `<b>Resposta errada (${R.result})!</b> A subtração deu overflow, então o bit de sinal mente. Marque “Set = sinal ⊕ overflow”.`);
    } else if (this.op === 'add' || this.op === 'sub') {
      const exact = this.op === 'add' ? sa + sb : sa - sb;
      m = `Com sinal: ${this.sm(sa)} ${this.op === 'add' ? '+' : '−'} ${sb < 0 ? '(' + this.sm(sb) + ')' : sb} = ${this.sm(exact)}. ` + (R.overflow ? `Não cabe em ${n} bits (−${2 ** (n - 1)} a ${2 ** (n - 1) - 1}): o resultado mostrado, ${this.sm(this.sg(R.result))}, está errado, e o Overflow avisa.`
        : 'Cabe, então o resultado está certo.') + (this.op === 'sub' ? ' A subtração é a + (NOT b) + 1: o “+1” é o CarryIn da ULA0.' : '');
    } else m = 'As portas AND e OR calculam o tempo todo; o multiplexador de cada ULA só escolhe qual saída vai para Result.';
    this.querySelector('.al-msg').innerHTML = m;
  }
}
K.define('alu-bits-sim', AluSim);
})();
