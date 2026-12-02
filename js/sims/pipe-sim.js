/*
 * <pipe-sim> — diagrama de pipeline (IF ID EX MEM WB) de um programa de verdade: roda o código, monta a lista
 * dinâmica de instruções e mostra paradas (bolhas) e descartes, com e sem encaminhamento.
 * Exemplos em <script type="application/json">{"examples": {"nome": "código"}, "start": "nome", "forwarding": false}</script>
 * Depende de simkit.js, rvasm.js e aoc.js.
 */
(function () {
'use strict';
const LD = window.LDAOC, K = LD.kit, C = LD.aoc;

class PipeSim extends K.Base {
  connectedCallback() {
    if (this._init) return; this._init = true;
    const J = K.readJSON(this) || {};
    this.examples = J.examples || { exemplo: 'add s0, s1, s2\nsub t0, s0, t1\nebreak' };
    const start = J.start || Object.keys(this.examples)[0];
    this.innerHTML = `<div class="sim pipe-sim"><h3 class="sim-title">${K.esc(J.title || 'Diagrama de pipeline')}</h3>
  <div class="sim-toolbar">
    <label>Exemplo <select class="ps-ex">${Object.keys(this.examples).map(k => `<option${k === start ? ' selected' : ''}>${K.esc(k)}</option>`).join('')}</select></label>
    <span class="sep"></span>
    <label class="chk"><input type="checkbox" class="ps-fwd"${J.forwarding ? ' checked' : ''}> encaminhamento (forwarding)</label>
  </div>
  <div class="table-wrap ps-wrap"><table class="ps-tab"></table></div>
  <div class="readout ps-read"></div>
  <ul class="ps-why small"></ul>
  <details class="dpm-more"><summary>Editar o código</summary>
    <div class="dpm-editor"><textarea class="dpm-src ps-src" spellcheck="false" aria-label="Código assembly RISC-V"></textarea>
      <div><button type="button" class="btn small primary ps-go">Rodar de novo</button> <span class="hint">O diagrama mostra até 40 instruções executadas. Termine com <code>ebreak</code>.</span></div>
      <div class="dpm-errs ps-errs" aria-live="polite"></div></div>
  </details></div>`;
    const q = s => this.querySelector(s);
    q('.ps-src').value = this.examples[start];
    q('.ps-ex').addEventListener('change', () => { q('.ps-src').value = this.examples[q('.ps-ex').value]; this.run(); });
    q('.ps-fwd').addEventListener('change', () => this.run());
    q('.ps-go').addEventListener('click', () => this.run());
    this.run();
  }
  run() {
    const q = s => this.querySelector(s);
    const tr = C.pipe.traceProgram(q('.ps-src').value);
    if (tr.errors) { q('.ps-errs').innerHTML = tr.errors.map(e => `linha ${e.line}: ${K.esc(e.msg)}`).join('<br>'); q('details.dpm-more').open = true; return; }
    q('.ps-errs').textContent = tr.truncated ? 'O programa passou de 40 instruções; o diagrama mostra só as primeiras.' : '';
    const fwd = q('.ps-fwd').checked, P = C.pipe.pipeline(tr.list, { forwarding: fwd });
    const N = P.cycles;
    let h = `<thead><tr><th>instrução</th>${Array.from({ length: N }, (_, i) => `<th>${i + 1}</th>`).join('')}</tr></thead><tbody>`;
    for (const r of P.rows) {
      h += `<tr class="${r.kind}"><td class="mono ins">${K.esc(r.text)}</td>`;
      for (let c = 1; c <= N; c++) { const v = r.cells[c] || ''; h += `<td class="st ${v === '✕' ? 'x' : v.toLowerCase()}">${v === 'bolha' ? 'bolha' : v === 'espera' ? '·' : v}</td>`; }
      h += '</tr>';
    }
    q('.ps-tab').innerHTML = h + '</tbody>';
    const red = tr.list.slice(0, -1).filter(x => x.redirect).length;
    q('.ps-read').innerHTML = `<div><small>instruções executadas (n)</small><b>${P.n}</b></div><div class="${P.stalls ? 'bad' : 'good'}"><small>paradas (bolhas)</small><b>${P.stalls}</b></div>
      <div class="${red ? 'bad' : ''}"><small>desvios tomados / saltos</small><b>${red}</b><small>${red ? `${2 * red} ciclos perdidos com descarte` : 'nenhum descarte'}</small></div>
      <div><small>ciclos = 5 + n − 1 + paradas + 2 · desvios</small><b>${N}</b><small>= 5 + ${P.n} − 1 + ${P.stalls} + ${2 * red}</small></div>
      <div><small>CPI (sem contar o enchimento)</small><b>${((N - 4) / P.n).toFixed(2).replace('.', ',')}</b></div>`;
    const why = P.rows.filter(r => r.stalls).map(r => `<li><span class="mono">${K.esc(r.text)}</span>: ${r.stalls} bolha${r.stalls > 1 ? 's' : ''} esperando o resultado de <span class="mono">${K.esc(r.why)}</span>.</li>`);
    if (red) why.push(`<li>Cada desvio tomado (ou salto) só é resolvido no fim do EX: as 2 instruções buscadas depois dele são descartadas (✕).</li>`);
    q('.ps-why').innerHTML = why.join('') || '<li>Nenhum conflito: uma instrução termina por ciclo depois que o pipeline enche.</li>';
  }
}
K.define('pipe-sim', PipeSim);
})();
