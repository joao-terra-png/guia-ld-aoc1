/*
 * <timing-sim> — dois flip-flops com lógica no meio. Ajuste os atrasos, o período e o skew e veja
 *   as janelas de setup e hold no tempo: Tmin = tcQ(máx) + tlógica(máx) + tsu − skew;
 *   hold ok se tcQ(mín) + tlógica(mín) > th + skew.
 * Depende de seq.js e simkit.js.
 */
(function () {
'use strict';
const LD = window.LDAOC, S = LD.seq, K = LD.kit;
const FIELDS = [
  ['tcqMin', 't<sub>cQ</sub> mín'], ['tcqMax', 't<sub>cQ</sub> máx'], ['tlMin', 't<sub>lógica</sub> mín'], ['tlMax', 't<sub>lógica</sub> máx'],
  ['tsu', 't<sub>su</sub> (setup)'], ['th', 't<sub>h</sub> (hold)'], ['skew', 'skew (FF2 atrasado)'], ['T', 'período T']
];
const PRESETS = {
  inv: { name: 'FF → inversor → FF', tcqMin: 0.7, tcqMax: 0.9, tlMin: 0.5, tlMax: 0.5, tsu: 0.5, th: 0.3, skew: 0, T: 2.5 },
  cnt: { name: 'contador (cadeia de 2 AND + XOR)', tcqMin: 0.7, tcqMax: 0.9, tlMin: 1.0, tlMax: 3.0, tsu: 0.5, th: 0.3, skew: 0, T: 4 },
  skew: { name: 'mesmo contador com skew de 1 ns', tcqMin: 0.7, tcqMax: 0.9, tlMin: 1.0, tlMax: 3.0, tsu: 0.5, th: 0.3, skew: 1, T: 4 },
  hold: { name: 'caminho curto + skew grande (hold!)', tcqMin: 0.7, tcqMax: 0.9, tlMin: 0.2, tlMax: 0.2, tsu: 0.5, th: 0.3, skew: 1, T: 4 }
};
const fmt = x => String(Math.round(x * 100) / 100).replace('.', ',');

class TimingSim extends K.Base {
  connectedCallback() {
    if (this._init) return; this._init = true;
    this.p = Object.assign({}, PRESETS[this.getAttribute('preset') || 'inv']);
    this.innerHTML = `<div class="sim timing-sim"><h3 class="sim-title">${K.esc(this.getAttribute('heading') || 'Setup, hold e frequência máxima')}</h3>
      <div class="sim-toolbar"><label>Exemplo <select class="tm-pre">${Object.entries(PRESETS).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('')}</select></label></div>
      <div class="tm-fields" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(11rem,1fr));gap:.4rem .9rem">${FIELDS.map(([k, l]) =>
        `<label style="display:flex;justify-content:space-between;gap:.4rem;align-items:center"><span>${l}</span><span><input type="number" class="num" data-k="${k}" step="0.1" min="0" style="width:4.6rem"> ns</span></label>`).join('')}</div>
      <div class="wave-wrap tm-svg" style="margin-top:.8rem"></div>
      <div class="readout tm-read"></div><div class="sim-msg tm-msg" aria-live="polite"></div></div>`;
    this.$ = { svg: this.querySelector('.tm-svg'), read: this.querySelector('.tm-read'), msg: this.querySelector('.tm-msg') };
    this.querySelector('.tm-pre').value = this.getAttribute('preset') || 'inv';
    this.querySelector('.tm-pre').addEventListener('change', e => { this.p = Object.assign({}, PRESETS[e.target.value]); this.render(); });
    this.querySelector('.tm-fields').addEventListener('input', e => {
      const k = e.target.dataset.k; if (!k) return;
      const v = parseFloat(String(e.target.value).replace(',', '.')); if (Number.isFinite(v) && v >= 0) { this.p[k] = v; this.render(true); }
    });
    this.render();
  }
  render(fromInput) {
    const p = this.p;
    if (!fromInput) this.querySelectorAll('.tm-fields input').forEach(i => { i.value = p[i.dataset.k]; });
    if (p.tcqMin > p.tcqMax || p.tlMin > p.tlMax) { this.$.msg.className = 'sim-msg tm-msg warn'; this.$.msg.textContent = 'Os mínimos precisam ser menores ou iguais aos máximos.'; return; }
    const r = S.timing(p), slack = S.setupSlack(p, p.T), setupOk = slack >= 0;
    // ---- desenho em escala: 0 .. T + skew + 1
    const span = Math.max(p.T + p.skew + p.th + 0.8, p.tcqMax + p.tlMax + 0.6), W = 640, L = 92, sc = (W - L - 10) / span, X = t => L + t * sc;
    const rowY = [20, 64, 108, 152], H = 186;
    let s = `<svg class="gsvg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="linha do tempo de um ciclo">`;
    const label = (y, t) => `<text x="${L - 8}" y="${y + 4}" text-anchor="end" class="m" style="font-weight:600">${t}</text>`;
    const clk = (y, off) => { let d = `M${L} ${y + 12}`; for (let k = 0; k * p.T + off < span; k++) { const t = k * p.T + off; d += ` H${X(t)} V${y - 12} H${X(Math.min(span, t + p.T / 2))} V${y + 12}`; } return d + ` H${W - 10}`; };
    s += label(rowY[0], 'clk FF1') + `<path class="wire on" d="${clk(rowY[0], 0)}"/>`;
    s += label(rowY[1], 'Q1') + `<rect x="${X(p.tcqMin)}" y="${rowY[1] - 12}" width="${Math.max(1, (p.tcqMax - p.tcqMin) * sc)}" height="24" style="fill:var(--warn);opacity:.35"/><path class="wire" d="M${L} ${rowY[1] + 12} H${X(p.tcqMin)} M${X(p.tcqMax)} ${rowY[1] - 12} H${W - 10}"/>` +
      `<text class="mut" x="${X(p.tcqMax) + 4}" y="${rowY[1] - 16}">muda entre ${fmt(p.tcqMin)} e ${fmt(p.tcqMax)}</text>`;
    const a1 = p.tcqMin + p.tlMin, a2 = p.tcqMax + p.tlMax;
    s += label(rowY[2], 'D2') + `<rect x="${X(a1)}" y="${rowY[2] - 12}" width="${Math.max(1, (a2 - a1) * sc)}" height="24" style="fill:var(--warn);opacity:.35"/><path class="wire" d="M${L} ${rowY[2] + 12} H${X(a1)} M${X(a2)} ${rowY[2] - 12} H${W - 10}"/>` +
      `<text class="mut" x="${X(a2) + 4}" y="${rowY[2] - 16}">estável a partir de ${fmt(a2)}</text>`;
    s += label(rowY[3], 'clk FF2') + `<path class="wire on" d="${clk(rowY[3], p.skew)}"/>`;
    // janela de setup antes da próxima borda do FF2 e de hold depois da borda atual
    const e2 = p.T + p.skew;
    s += `<rect x="${X(e2 - p.tsu)}" y="${rowY[2] - 18}" width="${p.tsu * sc}" height="${rowY[3] - rowY[2] + 30}" style="fill:${setupOk ? 'var(--good)' : 'var(--bad)'};opacity:.22"/><text x="${X(e2 - p.tsu / 2)}" y="${H - 2}" text-anchor="middle" style="font-size:10.5px;fill:${setupOk ? 'var(--good)' : 'var(--bad)'}">setup</text>`;
    s += `<rect x="${X(p.skew)}" y="${rowY[2] - 18}" width="${Math.max(1, p.th * sc)}" height="${rowY[3] - rowY[2] + 30}" style="fill:${r.holdOk ? 'var(--good)' : 'var(--bad)'};opacity:.22"/><text x="${X(p.skew + p.th / 2)}" y="${H - 2}" text-anchor="middle" style="font-size:10.5px;fill:${r.holdOk ? 'var(--good)' : 'var(--bad)'}">hold</text>`;
    this.$.svg.innerHTML = s + '</svg>';
    this.$.read.innerHTML = `<div><small>T<sub>min</sub> = t<sub>cQ</sub>máx + t<sub>lóg</sub>máx + t<sub>su</sub> − skew</small><b>${fmt(r.Tmin)} ns</b><small>${fmt(p.tcqMax)} + ${fmt(p.tlMax)} + ${fmt(p.tsu)} − ${fmt(p.skew)}</small></div>
      <div><small>F<sub>max</sub> = 1 / T<sub>min</sub></small><b>${r.Fmax === Infinity ? '—' : fmt(r.Fmax) + ' MHz'}</b></div>
      <div class="${setupOk ? 'good' : 'bad'}"><small>setup com T = ${fmt(p.T)} ns</small><b>${setupOk ? 'ok' : 'violado'}</b><small>folga ${fmt(slack)} ns</small></div>
      <div class="${r.holdOk ? 'good' : 'bad'}"><small>hold: t<sub>cQ</sub>mín + t<sub>lóg</sub>mín &gt; t<sub>h</sub> + skew?</small><b>${fmt(r.holdArrival)} ${r.holdOk ? '>' : '≤'} ${fmt(r.holdNeed)}</b><small>skew máximo: ${fmt(r.skewLimit)} ns</small></div>`;
    this.$.msg.className = 'sim-msg tm-msg' + (!r.holdOk ? ' no' : !setupOk ? ' warn' : ' ok');
    this.$.msg.innerHTML = !r.holdOk ? '<b>Violação de hold.</b> O dado novo chega ao FF2 antes de ele terminar de capturar o antigo. Aumentar o período <b>não resolve</b>: o problema não depende de T. É preciso atrasar o caminho curto ou reduzir o skew.'
      : !setupOk ? `<b>Violação de setup.</b> O dado não estabiliza antes da próxima borda. Aumente o período para pelo menos ${fmt(r.Tmin)} ns (ou encurte o caminho).`
      : 'Tudo certo. Faixas amarelas: quando o sinal pode estar mudando. Faixas verdes: onde D2 precisa ficar parado (setup antes da borda, hold depois).';
  }
}
K.define('timing-sim', TimingSim);
})();
