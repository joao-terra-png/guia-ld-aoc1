/*
 * <counter-sim kind="sync" bits="4" kinds="ripple,sync,..." N="6"> — contadores passo a passo.
 *   ripple / ripdown  assíncrono (cada FF recebe o clock da saída do anterior) — mostra os valores intermediários
 *   sync              síncrono com FFs T: Tᵢ = En·Q0·…·Qᵢ₋₁
 *   modsync / modasync  módulo N com reset síncrono ou assíncrono (glitch)
 *   ring / johnson / shift  anel, Johnson e registrador de deslocamento com entrada serial
 * Depende de seq.js, numsys.js e simkit.js.
 */
(function () {
'use strict';
const LD = window.LDAOC, S = LD.seq, N = LD.num, K = LD.kit;
const KINDS = {
  ripple: 'assíncrono crescente (ripple)', ripdown: 'assíncrono decrescente', sync: 'síncrono crescente',
  modsync: 'módulo N, reset síncrono', modasync: 'módulo N, reset assíncrono', ring: 'em anel', johnson: 'Johnson', shift: 'registrador de deslocamento'
};

class CounterSim extends K.Base {
  connectedCallback() {
    if (this._init) return; this._init = true;
    const list = (this.getAttribute('kinds') || Object.keys(KINDS).join(',')).split(',').map(s => s.trim()).filter(k => KINDS[k]);
    this.kind = this.getAttribute('kind') && KINDS[this.getAttribute('kind')] ? this.getAttribute('kind') : list[0];
    this.n = Math.min(6, Math.max(2, +this.getAttribute('bits') || 4));
    this.N = Math.min(1 << this.n, Math.max(2, +this.getAttribute('n') || 6));
    this.en = 1; this.sin = 1; this.detail = true;
    this.innerHTML = `<div class="sim counter-sim"><h3 class="sim-title">${K.esc(this.getAttribute('heading') || 'Contadores')}</h3>
      <div class="sim-toolbar">${list.length > 1 ? `<label>Tipo <select class="cs-kind">${list.map(k => `<option value="${k}"${k === this.kind ? ' selected' : ''}>${KINDS[k]}</option>`).join('')}</select></label>` : ''}
        <span class="cs-opt"></span></div>
      <div class="sim-toolbar"><button type="button" class="btn primary cs-clk">Pulso de clock ▸</button><button type="button" class="btn cs-run">Rodar</button><button type="button" class="btn cs-reset">Zerar</button>
        <label class="chk"><input type="checkbox" class="cs-det" checked> mostrar valores de passagem</label></div>
      <div class="bits cs-ffs"></div>
      <div class="wave-wrap cs-wave" style="margin-top:.8rem"></div>
      <div class="sim-msg cs-msg" aria-live="polite"></div></div>`;
    const q = s => this.querySelector(s);
    this.$ = { ffs: q('.cs-ffs'), wave: q('.cs-wave'), msg: q('.cs-msg'), opt: q('.cs-opt') };
    const ks = q('.cs-kind'); if (ks) ks.addEventListener('change', () => { this.kind = ks.value; this.reset(); });
    q('.cs-clk').addEventListener('click', () => this.clock());
    q('.cs-run').addEventListener('click', e => { if (this.timer) this.stop(); else { this.timer = setInterval(() => this.clock(), 700); e.target.textContent = 'Parar'; } });
    q('.cs-reset').addEventListener('click', () => this.reset());
    q('.cs-det').addEventListener('change', e => { this.detail = e.target.checked; this.render(); });
    this.$.opt.addEventListener('click', e => { const b = e.target.closest('button[data-o]'); if (!b) return; this[b.dataset.o] ^= 1; this.render(); });
    this.$.opt.addEventListener('change', e => { if (e.target.matches('.cs-N')) { this.N = +e.target.value; this.reset(); } });
    this.reset();
  }
  disconnectedCallback() { this.stop(); }
  stop() { clearInterval(this.timer); this.timer = null; const b = this.querySelector('.cs-run'); if (b) b.textContent = 'Rodar'; }
  reset() {
    this.v = this.kind === 'ring' ? 1 << (this.n - 1) : 0;
    this.hist = [{ v: this.v, mid: false }]; this.last = null; this.render();
  }
  clock() {
    const n = this.n, k = this.kind, v = this.v;
    let seq;
    if (k === 'ripple') seq = S.rippleTransitions(v, n, 'up');
    else if (k === 'ripdown') seq = S.rippleTransitions(v, n, 'down');
    else if (k === 'sync') seq = [v, this.en ? S.counterNext('up', v, n) : v];
    else if (k === 'modsync') seq = [v, this.en ? S.counterNext('mod', v, n, { N: this.N }) : v];
    else if (k === 'modasync') seq = this.en ? S.asyncModTransitions(v, n, this.N) : [v, v];
    else seq = [v, S.counterNext(k, v, n, { sin: this.sin })];
    this.last = seq;
    seq.slice(1).forEach((x, i) => this.hist.push({ v: x, mid: i < seq.length - 2 }));
    this.v = seq[seq.length - 1];
    if (this.hist.length > 60) this.hist = this.hist.slice(-60);
    this.render();
  }
  render() {
    const n = this.n, k = this.kind, v = this.v;
    const opt = [];
    if (['sync', 'modsync', 'modasync'].includes(k)) opt.push(`<span class="cell">${K.bitBtn(this.en, 'data-o="en" aria-label="enable"', 'En')}</span>`);
    if (k === 'shift') opt.push(`<span class="cell">${K.bitBtn(this.sin, 'data-o="sin" aria-label="entrada serial"', 'entrada')}</span>`);
    if (k.startsWith('mod')) opt.push(`<label>N = <select class="cs-N">${[3, 5, 6, 10, 12].filter(x => x <= 1 << n).map(x => `<option${x === this.N ? ' selected' : ''}>${x}</option>`).join('')}</select></label>`);
    this.$.opt.innerHTML = `<span class="bits" style="align-items:center">${opt.join('')}</span>`;
    const T = k === 'sync' ? S.syncTInputs(v, n, this.en) : null;
    this.$.ffs.innerHTML = [...Array(n).keys()].reverse().map(i =>
      `<span class="cell">${K.bitBtn((v >> i) & 1, 'disabled', 'Q' + i)}${T ? `<span class="bit-l">T${i}=${T[i]}</span>` : ''}</span>`).join('') +
      `<span class="gap"></span><span class="cell" style="justify-content:center"><b class="mono" style="font-size:1.3rem">= ${v}</b></span>`;
    const H = this.detail ? this.hist : this.hist.filter(h => !h.mid);
    const view = H.slice(-26);
    const rows = [...Array(n).keys()].map(i => ({ name: 'Q' + i, values: view.map(h => (h.v >> i) & 1), hi: view.map((h, j) => h.mid ? j : -1).filter(j => j >= 0) }));
    rows.push({ name: 'valor', kind: 'bus', values: view.map(h => String(h.v)) });
    this.$.wave.innerHTML = K.wave(rows, { w: 30, label: 'histórico das saídas' });
    let msg = '';
    const s = this.last;
    if (k === 'ripple' || k === 'ripdown') msg = s && s.length > 2 ? `Na passagem de ${s[0]} para ${s[s.length - 1]} a saída mostrou <b>${s.slice(1, -1).join(', ')}</b> por instantes: cada flip-flop só muda depois que o anterior mudou (um atraso t<sub>cQ</sub> por estágio). Por isso o contador assíncrono não é totalmente síncrono.` : 'Cada FF é um T com T = 1; o clock de cada um vem da saída do anterior. Clique no clock e repare nos valores de passagem (faixas amarelas).';
    else if (k === 'sync') msg = `Todos os FFs recebem o mesmo clock. Um FF inverte quando todos os bits abaixo dele valem 1: T = [${T.slice().reverse().join(' ')}] agora, então ${T.filter(Boolean).length} bit(s) vão inverter na próxima borda.`;
    else if (k === 'modsync') msg = `Conta de 0 a ${this.N - 1}. Ao detectar ${this.N - 1}, o próximo clock carrega 0: o valor ${this.N} nunca aparece.`;
    else if (k === 'modasync') msg = s && s.length > 2 ? `<b>Glitch:</b> o contador chegou a ${this.N} e a porta de detecção acionou o Clear assíncrono na hora. O ${this.N} durou só o atraso da porta + Clear (faixa amarela), mas existiu — um circuito que leia a saída nesse instante pode errar.` : `Conta de 0 a ${this.N - 1}; quando chega em ${this.N}, um NAND aciona o Clear assíncrono.`;
    else if (k === 'ring') msg = `Um único 1 circula: ${n} FFs → ${n} estados. Não precisa de decodificador para saber o estado.`;
    else if (k === 'johnson') msg = `A saída invertida do último FF volta para o primeiro: ${n} FFs → ${2 * n} estados.`;
    else msg = 'A cada borda, todos os bits andam uma posição para a direita e a entrada serial ocupa o MSB.';
    this.$.msg.innerHTML = msg;
  }
}
K.define('counter-sim', CounterSim);
})();
