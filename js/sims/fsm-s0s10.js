/*
 * <fsm-s0s10> — a FSM de 11 estados do multiciclo da teoria (Harris & Harris, Parte 7 do guia).
 * Escolha a instrução: o caminho de estados acende e a tabela mostra os sinais de cada ciclo.
 */
(function () {
'use strict';
const LD = window.LDAOC = window.LDAOC || {};
// nome, x, y, descrição curta
const ST = {
  S0: ['Fetch', 325, 10, 'IR ← Mem[PC]; PC ← PC+4'],
  S1: ['Decode', 325, 84, 'lê regs; ALUOut ← OldPC+imm'],
  S2: ['MemAdr', 20, 172, 'ALUOut ← rs1+imm'],
  S6: ['ExecuteR', 170, 172, 'ALUOut ← rs1 op rs2'],
  S8: ['ExecuteI', 320, 172, 'ALUOut ← rs1 op imm'],
  S9: ['JAL', 470, 172, 'PC ← ALUOut; ALUOut ← OldPC+4'],
  S10: ['BEQ', 620, 172, 'se Zero: PC ← ALUOut'],
  S3: ['MemRead', 0, 262, 'Data ← Mem[ALUOut]'],
  S5: ['MemWrite', 140, 262, 'Mem[ALUOut] ← rs2'],
  S7: ['ALUWB', 395, 262, 'rd ← ALUOut'],
  S4: ['MemWB', 0, 340, 'rd ← Data']
};
const EDGES = [['S0', 'S1'], ['S1', 'S2', 'lw/sw'], ['S1', 'S6', 'R'], ['S1', 'S8', 'I'], ['S1', 'S9', 'jal'], ['S1', 'S10', 'beq'],
  ['S2', 'S3', 'lw'], ['S2', 'S5', 'sw'], ['S3', 'S4'], ['S6', 'S7'], ['S8', 'S7'], ['S9', 'S7']];
const BACK = ['S4', 'S5', 'S7', 'S10']; // voltam para S0
const PATHS = { lw: ['S0', 'S1', 'S2', 'S3', 'S4'], sw: ['S0', 'S1', 'S2', 'S5'], R: ['S0', 'S1', 'S6', 'S7'], I: ['S0', 'S1', 'S8', 'S7'],
  jal: ['S0', 'S1', 'S9', 'S7'], beq: ['S0', 'S1', 'S10'] };
const LABEL = { lw: 'lw', sw: 'sw', R: 'tipo R', I: 'tipo I (addi…)', jal: 'jal', beq: 'beq' };
// PCWrite AdrSrc MemWrite IRWrite RegWrite ALUSrcA ALUSrcB ALUOp ResultSrc (x = não importa)
const COLS = ['PCWrite', 'AdrSrc', 'MemWrite', 'IRWrite', 'RegWrite', 'ALUSrcA', 'ALUSrcB', 'ALUOp', 'ResultSrc'];
const SIG = {
  S0: ['1', '0', '0', '1', '0', '00', '10', '00', '10'], S1: ['0', 'x', '0', '0', '0', '01', '01', '00', 'xx'],
  S2: ['0', 'x', '0', '0', '0', '10', '01', '00', 'xx'], S3: ['0', '1', '0', '0', '0', 'xx', 'xx', 'xx', '00'],
  S4: ['0', 'x', '0', '0', '1', 'xx', 'xx', 'xx', '01'], S5: ['0', '1', '1', '0', '0', 'xx', 'xx', 'xx', '00'],
  S6: ['0', 'x', '0', '0', '0', '10', '00', '10', 'xx'], S7: ['0', 'x', '0', '0', '1', 'xx', 'xx', 'xx', '00'],
  S8: ['0', 'x', '0', '0', '0', '10', '01', '10', 'xx'], S9: ['1', 'x', '0', '0', '0', '01', '10', '00', '00'],
  S10: ['Zero', 'x', '0', '0', '0', '10', '00', '01', '00']
};
const W = 120, H = 46;
const mid = (s, side) => { const [, x, y] = ST[s]; return side === 'b' ? [x + W / 2, y + H] : side === 't' ? [x + W / 2, y] : [x + W / 2, y + H / 2]; };

class FsmS0S10 extends HTMLElement {
  connectedCallback() {
    if (this._init) return; this._init = true;
    this.kind = this.getAttribute('instr') || 'lw';
    this.step = -1;
    let svg = `<svg viewBox="0 0 790 400" role="img" aria-label="Máquina de estados S0 a S10 do multiciclo dos slides"><defs><marker id="f11-ar" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="context-stroke"/></marker></defs>`;
    for (const [a, b, lab] of EDGES) {
      const [x1, y1] = mid(a, 'b'), [x2, y2] = mid(b, 't');
      const my = (y1 + y2) / 2;
      svg += `<path class="tr" data-e="${a}-${b}" d="M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}" marker-end="url(#f11-ar)"/>`;
      if (lab) svg += `<text class="tl" x="${(x1 + x2) / 2 + (x2 > x1 ? 6 : x2 < x1 ? -6 : 4)}" y="${my - 4}" text-anchor="${x2 > x1 ? 'start' : x2 < x1 ? 'end' : 'start'}">${lab}</text>`;
    }
    for (const [s, [n, x, y, d]] of Object.entries(ST)) {
      svg += `<g class="st" data-s="${s}"><rect x="${x}" y="${y}" width="${W}" height="${H}" rx="10"/><text class="n" x="${x + W / 2}" y="${y + 17}">${s}: ${n}</text><text x="${x + W / 2}" y="${y + 34}" style="font-size:9px">${d}</text></g>`;
      if (BACK.includes(s)) svg += `<text class="tl" x="${x + W + 4}" y="${y + H / 2 + 4}">→ S0</text>`;
    }
    svg += `<text class="tl" x="${ST.S0[1] + W + 6}" y="${ST.S0[2] + 26}">reset</text></svg>`;
    this.innerHTML = `<div class="sim fsm11">
      <h3 class="sim-title">FSM dos slides: S0–S10 <small>Moore · 11 estados · registrador de estado de 4 bits</small></h3>
      <div class="sim-toolbar"><span class="seg" role="group" aria-label="Instrução">${Object.keys(PATHS).map(k => `<button type="button" data-k="${k}">${LABEL[k]}</button>`).join('')}</span>
        <span class="sep"></span><button type="button" class="btn small" data-a="prev">◀</button><button type="button" class="btn small primary" data-a="next">Próximo ciclo ▶</button><button type="button" class="btn small" data-a="all">Caminho todo</button></div>
      ${svg}
      <p class="f11-msg sim-msg" aria-live="polite"></p>
      <div style="overflow-x:auto"><table class="f11-tab mono small"><thead><tr><th>ciclo</th><th>estado</th>${COLS.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody></tbody></table></div>
      <p class="hint">Sinais de escrita que não aparecem num estado valem 0; seletores marcados “x” não importam. PCWrite = (Branch AND Zero) OR PCUpdate.</p>
    </div>`;
    this.querySelector('.seg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { this.kind = b.dataset.k; this.step = -1; this.render(); } });
    this.querySelector('[data-a="prev"]').addEventListener('click', () => { this.step = Math.max(-1, this.step - 1); this.render(); });
    this.querySelector('[data-a="next"]').addEventListener('click', () => { const n = PATHS[this.kind].length; this.step = this.step >= n - 1 ? 0 : this.step + 1; this.render(); });
    this.querySelector('[data-a="all"]').addEventListener('click', () => { this.step = -1; this.render(); });
    this.render();
  }
  render() {
    const path = PATHS[this.kind], cur = this.step >= 0 ? path[this.step] : null;
    const upto = this.step >= 0 ? path.slice(0, this.step + 1) : path;
    this.querySelectorAll('.seg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === this.kind)));
    this.querySelectorAll('.st').forEach(g => { g.classList.toggle('on', upto.includes(g.dataset.s)); g.classList.toggle('cur', g.dataset.s === cur); });
    const edges = new Set(upto.slice(1).map((s, i) => upto[i] + '-' + s));
    this.querySelectorAll('.tr').forEach(p => p.classList.toggle('on', edges.has(p.dataset.e)));
    this.querySelector('tbody').innerHTML = upto.map((s, i) => `<tr${s === cur ? ' style="background:var(--accent-soft);font-weight:700"' : ''}><td>${i + 1}</td><td>${s} ${ST[s][0]}</td>${SIG[s].map(v => `<td${v === '1' || v === 'Zero' ? ' style="color:var(--bad);font-weight:700"' : v.includes('x') ? ' class="muted"' : ''}>${v}</td>`).join('')}</tr>`).join('');
    this.querySelector('.f11-msg').innerHTML = cur
      ? `Ciclo ${this.step + 1} de ${path.length} do <b>${LABEL[this.kind]}</b> — <b>${cur} (${ST[cur][0]})</b>: ${ST[cur][3]}.`
      : `<b>${LABEL[this.kind]}</b>: ${path.join(' → ')} = <b>${path.length} ciclos</b> nesta FSM.`;
  }
}
if (!customElements.get('fsm-s0s10')) customElements.define('fsm-s0s10', FsmS0S10);
})();
