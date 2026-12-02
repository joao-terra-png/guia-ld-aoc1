/*
 * <wave-sim kinds="dlatch,dff" steps="24" d="..." s="..." r="..." t="..." c="..." clear>
 *   Diagrama de tempo editável: clique nas formas de onda de entrada para inverter um instante
 *   e veja as saídas de cada elemento (sr, gsr, dlatch, dff, ms, tff) com as mesmas entradas.
 *   O controle deslizante escolhe um instante e explica o que cada elemento fez ali.
 * Depende de seq.js e simkit.js.
 */
(function () {
'use strict';
const LD = window.LDAOC, S = LD.seq, K = LD.kit;
const INFO = {
  sr: { name: 'latch SR', q: 'Q (SR)', needs: ['S', 'R'] },
  gsr: { name: 'latch SR com habilitação', q: 'Q (SR+C)', needs: ['S', 'R', 'C'] },
  dlatch: { name: 'latch D', q: 'Q (latch)', needs: ['D', 'C'] },
  dff: { name: 'flip-flop D (subida)', q: 'Q (FF ↑)', needs: ['D', 'C'] },
  ms: { name: 'flip-flop mestre-escravo (descida)', q: 'Q (M-E ↓)', needs: ['D', 'C'] },
  tff: { name: 'flip-flop T (subida)', q: 'Q (T ↑)', needs: ['T', 'C'] }
};
const ORDER = ['S', 'R', 'D', 'T', 'C', 'Clr'];
const DEFAULTS = { D: '001101100011100110011100', S: '011000000000110000000000', R: '000000110000000001100000', T: '111111110000001111111111' };

class WaveSim extends K.Base {
  connectedCallback() {
    if (this._init) return; this._init = true;
    this.kinds = (this.getAttribute('kinds') || 'dlatch,dff').split(',').map(s => s.trim()).filter(k => INFO[k]);
    this.n = Math.min(40, Math.max(8, +this.getAttribute('steps') || 24));
    const need = new Set(); this.kinds.forEach(k => INFO[k].needs.forEach(x => need.add(x)));
    if (this.hasAttribute('clear')) need.add('Clr');
    this.rows = ORDER.filter(x => need.has(x));
    this.sig = {};
    for (const r of this.rows) {
      const attr = this.getAttribute(r.toLowerCase());
      let p = attr || (r === 'C' ? '0011'.repeat(10) : r === 'Clr' ? '' : DEFAULTS[r]);
      this.sig[r] = Array.from({ length: this.n }, (_, i) => +(p[i] || 0));
    }
    this.cur = Math.floor(this.n / 2);
    this.innerHTML = `<div class="sim wave-sim"><h3 class="sim-title">${K.esc(this.getAttribute('heading') || 'Diagrama de tempo')} <small>clique nas entradas para mudá-las</small></h3>
      <div class="sim-toolbar"><button type="button" class="btn small wv-reset">Valores iniciais</button><button type="button" class="btn small wv-rand">Aleatório</button>
      <label>instante <input type="range" class="wv-t" min="0" max="${this.n - 1}" value="${this.cur}" aria-label="instante analisado"></label></div>
      <div class="wave-wrap wv-svg"></div><div class="sim-msg wv-msg" aria-live="polite"></div></div>`;
    this.$ = { svg: this.querySelector('.wv-svg'), msg: this.querySelector('.wv-msg'), t: this.querySelector('.wv-t') };
    this.initial = JSON.parse(JSON.stringify(this.sig));
    this.$.svg.addEventListener('click', e => {
      const h = e.target.closest('.wv-hit'); if (!h) return;
      const r = h.dataset.row, i = +h.dataset.i; this.sig[r][i] ^= 1; this.cur = i; this.$.t.value = i; this.render();
    });
    this.$.t.addEventListener('input', () => { this.cur = +this.$.t.value; this.render(); });
    this.querySelector('.wv-reset').addEventListener('click', () => { this.sig = JSON.parse(JSON.stringify(this.initial)); this.render(); });
    this.querySelector('.wv-rand').addEventListener('click', () => {
      for (const r of this.rows) if (r !== 'C' && r !== 'Clr') {
        let v = 0; this.sig[r] = this.sig[r].map(() => (Math.random() < 0.3 ? (v ^= 1) : v));
      }
      if (this.sig.S && this.sig.R) this.sig.R = this.sig.R.map((v, i) => this.sig.S[i] && Math.random() < 0.7 ? 0 : v);
      this.render();
    });
    this.render();
  }
  render() {
    const trace = Array.from({ length: this.n }, (_, i) => { const o = {}; for (const r of this.rows) o[r] = this.sig[r][i]; return o; });
    const res = {}; for (const k of this.kinds) res[k] = S.simulate(k, trace, 0);
    const C = this.sig.C, marks = [];
    if (C) for (let i = 1; i < this.n; i++) if (C[i] !== C[i - 1]) marks.push(i);
    const rows = this.rows.map(r => ({ name: r, values: this.sig[r], cls: r === 'C' ? 'clk' : 'in' }));
    for (const k of this.kinds) rows.push({ name: INFO[k].q, values: res[k].map(x => x.q) });
    this.$.svg.innerHTML = K.wave(rows, { marks, cursor: this.cur, editable: this.rows, labelW: 92, w: 24, label: 'formas de onda das entradas e das saídas' });
    const i = this.cur, c = C ? C[i] : null, edge = C && i > 0 && C[i] !== C[i - 1] ? (C[i] ? ' (borda de subida)' : ' (borda de descida)') : '';
    const ins = this.rows.filter(r => r !== 'C').map(r => `${r} = ${this.sig[r][i]}`).join(', ');
    this.$.msg.innerHTML = `<b>Instante ${i}:</b> ${ins}${c != null ? `, C = ${c}${edge}` : ''}.<ul style="margin:.3rem 0 0;padding-left:1.2rem">` +
      this.kinds.map(k => { const x = res[k][i]; return `<li><b>${INFO[k].name}:</b> Q = ${x.q}${x.note ? ' — ' + x.note : (k === 'dlatch' ? ' — C = 0: mantém' : k === 'sr' || k === 'gsr' ? ' — mantém' : ' — fora da borda: mantém')}</li>`; }).join('') + '</ul>';
  }
}
K.define('wave-sim', WaveSim);
})();
