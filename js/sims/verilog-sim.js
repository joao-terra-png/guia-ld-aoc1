/*
 * <latch-sim> — um always @(*) com case incompleto: veja a saída "lembrar" o valor antigo (latch inferido)
 *   e como default ou um valor padrão resolvem.
 * <nb-sim> — três registradores em sequência escritos com = ou <=, em duas ordens:
 *   avance o clock e veja que hardware cada versão descreve.
 * Dependem de simkit.js.
 */
(function () {
'use strict';
const LD = window.LDAOC, K = LD.kit;
const LUZ = { '00': '001', '01': '010', '10': '100' };
const NOME = { '00': 'VERDE', '01': 'AMARELO', '10': 'VERMELHO', '11': '(nenhum)' };

class LatchSim extends K.Base {
  connectedCallback() {
    if (this._init) return; this._init = true;
    this.def = false; this.pre = false; this.e = 0; this.luz = '001'; this.hist = [];
    this.innerHTML = `<div class="sim latch-sim"><h3 class="sim-title">${K.esc(this.getAttribute('heading') || 'Faltou um caso? Nasce um latch')}</h3>
      <div class="sim-toolbar"><label class="chk"><input type="checkbox" class="lt-pre"> valor padrão antes do case</label><label class="chk"><input type="checkbox" class="lt-def"> linha default</label></div>
      <pre class="lt-code"></pre>
      <div class="sim-row" style="align-items:center"><div><p class="small muted" style="margin:0 0 .3rem">estado (2 bits)</p><div class="bits lt-in"></div></div>
        <span style="font-size:1.4rem">→</span><div><p class="small muted" style="margin:0 0 .3rem">luz[2:0] (vermelho, amarelo, verde)</p><div class="bits lt-out"></div></div></div>
      <div class="wave-wrap lt-wave" style="margin-top:.7rem"></div>
      <div class="sim-msg lt-msg" aria-live="polite"></div></div>`;
    const q = s => this.querySelector(s);
    this.$ = { code: q('.lt-code'), in: q('.lt-in'), out: q('.lt-out'), wave: q('.lt-wave'), msg: q('.lt-msg') };
    q('.lt-pre').addEventListener('change', e => { this.pre = e.target.checked; this.apply(); });
    q('.lt-def').addEventListener('change', e => { this.def = e.target.checked; this.apply(); });
    this.$.in.addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (!b) return; this.e ^= 1 << +b.dataset.i; this.apply(); });
    this.apply();
  }
  apply() {
    const k = this.e.toString(2).padStart(2, '0');
    if (LUZ[k]) this.luz = LUZ[k]; else if (this.def || this.pre) this.luz = '000';
    this.hist.push({ e: k, luz: this.luz }); if (this.hist.length > 18) this.hist.shift();
    this.render();
  }
  render() {
    const k = this.e.toString(2).padStart(2, '0'), latch = !this.def && !this.pre;
    this.$.code.innerHTML = K.esc(`always @(*) begin\n`) + (this.pre ? `<span class="hl">  luz = 3'b000;          // valor padrão</span>\n` : '') +
      K.esc(`  case (estado)\n    2'b00: luz = 3'b001;   // VERDE\n    2'b01: luz = 3'b010;   // AMARELO\n    2'b10: luz = 3'b100;   // VERMELHO\n`) +
      (this.def ? `<span class="hl">    default: luz = 3'b000;</span>\n` : '') + K.esc('  endcase\nend');
    this.$.in.innerHTML = [1, 0].map(i => `<span class="cell">${K.bitBtn((this.e >> i) & 1, `data-i="${i}" aria-label="estado bit ${i}"`, 'e' + i)}</span>`).join('');
    this.$.out.innerHTML = [...this.luz].map((b, j) => `<span class="cell">${K.bitBtn(+b, 'disabled', ['verm', 'amar', 'verde'][j])}</span>`).join('');
    this.$.wave.innerHTML = K.wave([{ name: 'estado', kind: 'bus', values: this.hist.map(h => h.e) }, { name: 'luz', kind: 'bus', values: this.hist.map(h => h.luz) }],
      { w: 34, labelW: 60, label: 'histórico de estado e luz' });
    this.$.msg.className = 'sim-msg lt-msg' + (k === '11' && latch ? ' no' : '');
    this.$.msg.innerHTML = k !== '11' ? `estado = ${k} (${NOME[k]}) → luz = ${this.luz}. Agora coloque estado = 11, que o case não lista.`
      : latch ? `<b>estado = 11 não está no case</b>, então nada é atribuído a luz e ela <b>continua com o valor anterior</b> (${this.luz}). Lembrar valor é memória: a ferramenta cria um <b>latch</b>. Marque “default” ou “valor padrão”.`
      : `Com ${this.def ? 'o default' : 'o valor padrão'}, luz recebe um valor em <b>todos</b> os caminhos: o circuito volta a ser puramente combinacional (sem latch).`;
  }
}

class NbSim extends K.Base {
  connectedCallback() {
    if (this._init) return; this._init = true;
    this.op = '<='; this.rev = false; this.d = 1; this.q = [0, 0, 0]; this.hist = [];
    this.innerHTML = `<div class="sim nb-sim"><h3 class="sim-title">${K.esc(this.getAttribute('heading') || 'Bloqueante (=) ou não bloqueante (<=)?')}</h3>
      <div class="sim-toolbar"><span class="seg nb-op" role="group" aria-label="tipo de atribuição"><button type="button" data-op="<=">&lt;= não bloqueante</button><button type="button" data-op="=">= bloqueante</button></span>
        <label class="chk"><input type="checkbox" class="nb-rev"> inverter a ordem das linhas</label></div>
      <pre class="nb-code"></pre>
      <div class="sim-toolbar"><span class="bits nb-d"></span><button type="button" class="btn primary nb-clk">Borda de subida ▸</button><button type="button" class="btn nb-zero">Zerar</button></div>
      <div class="bits nb-q"></div><div class="nb-circ" style="margin-top:.6rem"></div>
      <div class="wave-wrap nb-wave"></div><div class="sim-msg nb-msg" aria-live="polite"></div></div>`;
    const q = s => this.querySelector(s);
    this.$ = { code: q('.nb-code'), d: q('.nb-d'), q: q('.nb-q'), circ: q('.nb-circ'), wave: q('.nb-wave'), msg: q('.nb-msg') };
    q('.nb-op').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; this.op = b.dataset.op; this.zero(); });
    q('.nb-rev').addEventListener('change', e => { this.rev = e.target.checked; this.zero(); });
    this.$.d.addEventListener('click', e => { if (e.target.closest('button')) { this.d ^= 1; this.render(); } });
    q('.nb-clk').addEventListener('click', () => this.clock());
    q('.nb-zero').addEventListener('click', () => this.zero());
    this.zero();
  }
  zero() { this.q = [0, 0, 0]; this.hist = [{ d: this.d, q: [0, 0, 0] }]; this.render(); }
  lines() { const l = [['q1', 'd'], ['q2', 'q1'], ['q3', 'q2']]; return this.rev ? l.reverse() : l; }
  // efeito real: <= usa os valores de antes da borda; = executa linha a linha
  clock() {
    const old = { d: this.d, q1: this.q[0], q2: this.q[1], q3: this.q[2] };
    const env = Object.assign({}, old);
    for (const [lhs, rhs] of this.lines()) env[lhs] = this.op === '<=' ? old[rhs] : env[rhs];
    this.q = [env.q1, env.q2, env.q3];
    this.hist.push({ d: this.d, q: this.q.slice() }); if (this.hist.length > 16) this.hist.shift();
    this.render();
  }
  // que hardware sai: para cada q, de onde vem a entrada D do flip-flop?
  sources() {
    const src = {}, cur = { q1: 'q1', q2: 'q2', q3: 'q3', d: 'd' };
    for (const [lhs, rhs] of this.lines()) { src[lhs] = this.op === '<=' ? rhs : cur[rhs]; if (this.op === '=') cur[lhs] = cur[rhs]; }
    return src;
  }
  render() {
    this.querySelectorAll('.nb-op button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.op === this.op)));
    this.$.code.textContent = 'always @(posedge clk) begin\n' + this.lines().map(([l, r]) => `  ${l} ${this.op} ${r};`).join('\n') + '\nend';
    this.$.d.innerHTML = `<span class="cell">${K.bitBtn(this.d, 'aria-label="entrada d"', 'd')}</span>`;
    this.$.q.innerHTML = this.q.map((v, i) => `<span class="cell">${K.bitBtn(v, 'disabled', 'q' + (i + 1))}</span>`).join('');
    const src = this.sources(), chain = src.q1 === 'd' && src.q2 === 'q1' && src.q3 === 'q2';
    this.$.circ.innerHTML = `<p style="margin:0">Hardware descrito: ${['q1', 'q2', 'q3'].map(q => `<span class="mono">${q} ← ${src[q]}</span>`).join(' · ')}</p>`;
    this.$.wave.innerHTML = K.wave([{ name: 'd', values: this.hist.map(h => h.d), cls: 'in' }, ...[0, 1, 2].map(i => ({ name: 'q' + (i + 1), values: this.hist.map(h => h.q[i]) }))], { w: 30, label: 'histórico' });
    this.$.msg.innerHTML = chain
      ? (this.op === '<=' ? '<b>Três flip-flops em cadeia</b> (registrador de deslocamento): cada um recebe o valor que o anterior tinha <i>antes</i> da borda. Com <=, a ordem das linhas não importa.'
        : '<b>Funcionou</b>, mas por sorte da ordem: com = escrito de trás para a frente, cada linha ainda lê o valor antigo. Mude a ordem e quebra. Em lógica sequencial, use <=.')
      : '<b>Os flip-flops colapsaram:</b> com = a linha seguinte já enxerga o valor novo, então todos recebem d na mesma borda. Não é um registrador de deslocamento.';
  }
}
K.define('latch-sim', LatchSim);
K.define('nb-sim', NbSim);
})();
