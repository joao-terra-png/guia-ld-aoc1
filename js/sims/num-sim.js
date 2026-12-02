/*
 * <num-sim> — bits que você liga e desliga, vistos em várias bases ou como número com sinal.
 *   mode="bases"  (padrão) decimal, binário, octal e hexa + divisões sucessivas e soma dos pesos
 *   mode="signed" sem sinal, sinal-magnitude, C1 e C2 + negação, extensão de sinal e o "relógio" de 4 bits
 *   bits="8"  value="183"
 * Depende de numsys.js e simkit.js.
 */
(function () {
'use strict';
const LD = window.LDAOC, N = LD.num, K = LD.kit;

class NumSim extends K.Base {
  connectedCallback() {
    if (this._init) return; this._init = true;
    if (this.getAttribute('mode') === 'ascii') return this.initAscii();
    this.mode = this.getAttribute('mode') === 'signed' ? 'signed' : 'bases';
    this.n = +this.getAttribute('bits') || (this.mode === 'signed' ? 4 : 8);
    const v0 = parseInt(this.getAttribute('value') || '0', 10);
    this.v = this.mode === 'signed' && v0 < 0 ? (2 ** this.n + v0) : (v0 % 2 ** this.n);
    this.note = '';
    const sizes = this.mode === 'signed' ? [4, 8] : [4, 8, 12, 16];
    this.innerHTML = `<div class="sim num-sim">
  <h3 class="sim-title">${K.esc(this.getAttribute('heading') || (this.mode === 'signed' ? 'Os mesmos bits, quatro leituras' : 'Bits, pesos e bases'))}</h3>
  <div class="sim-toolbar"><label>Bits <select class="ns-n">${sizes.map(s => `<option${s === this.n ? ' selected' : ''}>${s}</option>`).join('')}</select></label>
    <button type="button" class="btn small ns-zero">Zerar</button>
    ${this.mode === 'signed' ? '<button type="button" class="btn small ns-neg">Negar (C2)</button><button type="button" class="btn small ns-ext">Estender o sinal</button>' : '<button type="button" class="btn small ns-inc">+1</button>'}
  </div>
  <div class="bits ns-bits" role="group" aria-label="bits; clique para ligar ou desligar"></div>
  <div class="sim-row" style="margin-top:.8rem">${this.mode === 'signed'
    ? `<label>Decimal com sinal <input class="num ns-dec" inputmode="numeric" aria-label="número decimal com sinal"></label><span class="err ns-err"></span>`
    : `<label>Decimal <input class="num ns-in" data-b="10" inputmode="numeric"></label>
       <label>Binário <input class="num ns-in" data-b="2" style="width:12rem"></label>
       <label>Octal <input class="num ns-in" data-b="8"></label>
       <label>Hexa <input class="num ns-in" data-b="16"></label><span class="err ns-err"></span>`}</div>
  <div class="readout ns-read"></div>
  <div class="ns-extra"></div>
  <div class="sim-msg ns-msg" aria-live="polite"></div>
</div>`;
    const q = s => this.querySelector(s);
    this.$ = { bits: q('.ns-bits'), read: q('.ns-read'), extra: q('.ns-extra'), msg: q('.ns-msg'), err: q('.ns-err') };
    q('.ns-n').addEventListener('change', e => this.resize(+e.target.value));
    q('.ns-zero').addEventListener('click', () => { this.v = 0; this.note = ''; this.render(); });
    this.$.bits.addEventListener('click', e => {
      const b = e.target.closest('button[data-i]'); if (!b) return;
      this.v ^= 1 << +b.dataset.i; this.note = ''; this.render();
    });
    if (this.mode === 'signed') {
      q('.ns-neg').addEventListener('click', () => this.negate());
      q('.ns-ext').addEventListener('click', () => this.extend());
      q('.ns-dec').addEventListener('input', e => this.fromSigned(e.target.value));
    } else {
      q('.ns-inc').addEventListener('click', () => { this.v = (this.v + 1) % 2 ** this.n; this.note = ''; this.render(); });
      this.querySelectorAll('.ns-in').forEach(inp => inp.addEventListener('input', () => this.fromBase(inp)));
    }
    this.render();
  }
  // modo ASCII: cada caractere vira 7 bits
  initAscii() {
    this.innerHTML = `<div class="sim num-sim"><h3 class="sim-title">${K.esc(this.getAttribute('heading') || 'Texto vira bits (ASCII)')}</h3>
  <label>Texto <input class="na-in" style="width:14rem" maxlength="16" value="${K.esc(this.getAttribute('value') || 'Oi 2026!')}"></label>
  <div class="tt-wrap na-tt" style="margin-top:.7rem"></div><div class="sim-msg na-msg"></div></div>`;
    const inp = this.querySelector('.na-in');
    const draw = () => {
      const rows = [...inp.value].map(ch => {
        const c = N.ascii(ch);
        if (c == null) return `<tr><td>${K.esc(ch)}</td><td colspan="3" class="muted">fora da tabela ASCII de 7 bits</td></tr>`;
        const b = N.toBase(c, 2, 7);
        const shown = c < 33 ? (c === 32 ? 'espaço' : 'controle') : K.esc(ch);
        return `<tr><td>${shown}</td><td>${c}</td><td>${N.toBase(c, 16)}</td><td><span class="muted">${b.slice(0, 3)}</span>${b.slice(3)}</td></tr>`;
      }).join('');
      this.querySelector('.na-tt').innerHTML = `<table class="tt"><thead><tr><th>caractere</th><th>decimal</th><th>hexa</th><th>7 bits</th></tr></thead><tbody>${rows}</tbody></table>`;
      this.querySelector('.na-msg').innerHTML = 'Repare: os dígitos 0–9 começam com <span class="mono">011</span> e os 4 bits de baixo são o próprio valor do dígito. Letras maiúsculas e minúsculas diferem só no bit de peso 32.';
    };
    inp.addEventListener('input', draw); draw();
  }
  get bitsStr() { return N.toBase(this.v, 2, this.n); }
  resize(n) {
    if (this.mode === 'signed' && n > this.n) this.v = parseInt(N.signExtend(this.bitsStr, n), 2);
    else this.v %= 2 ** n;
    this.n = n; this.note = ''; this.render();
  }
  fromBase(inp) {
    const b = +inp.dataset.b, val = N.parseBase(inp.value, b);
    if (inp.value.trim() === '') return;
    if (Number.isNaN(val)) { this.$.err.textContent = `“${inp.value}” não é um número na base ${b}.`; return; }
    if (val >= 2 ** this.n) { this.$.err.textContent = `${val} não cabe em ${this.n} bits (máximo ${2 ** this.n - 1}).`; return; }
    this.$.err.textContent = ''; this.v = val; this.note = ''; this.render(inp);
  }
  fromSigned(txt) {
    if (!/^\s*[-+−]?\d+\s*$/.test(txt)) { this.$.err.textContent = txt.trim() ? 'Digite um inteiro, como -5.' : ''; return; }
    const v = parseInt(txt.replace('−', '-'), 10), b = N.encode(v, this.n, 'c2');
    if (b === null) { const [lo, hi] = N.range(this.n, 'c2'); this.$.err.textContent = `${v} não cabe em ${this.n} bits com sinal (C2 vai de ${lo} a ${hi}).`; return; }
    this.$.err.textContent = ''; this.v = parseInt(b, 2); this.note = ''; this.render(this.querySelector('.ns-dec'));
  }
  negate() {
    const b = this.bitsStr, inv = N.invert(b), r = N.negate(b), sc = N.negateShortcut(b);
    const before = N.decode(b, 'c2'), after = N.decode(r, 'c2');
    this.note = `<b>Negar em C2:</b> ${b} → inverte → <span class="mono">${inv}</span> → soma 1 → <span class="mono hl">${r}</span>. ` +
      `Atalho: copie da direita até o primeiro 1 (${sc.copied} bit${sc.copied > 1 ? 's' : ''}) e inverta o resto. ` +
      (before === -(2 ** (this.n - 1)) ? `<br><b>Repare:</b> ${before} não tem positivo correspondente em ${this.n} bits; negar devolve o mesmo padrão.` : `Valor: ${before} → ${after}.`);
    this.v = parseInt(r, 2); this.render();
  }
  extend() {
    if (this.n >= 8) { this.note = 'Já está em 8 bits. Volte para 4 bits para ver a extensão.'; this.render(); return; }
    const b = this.bitsStr, se = N.signExtend(b, 8), ze = N.zeroExtend(b, 8);
    this.note = `<b>4 → 8 bits.</b> Repetindo o MSB (extensão de sinal): <span class="mono hl">${se}</span> = ${N.decode(se, 'c2')}. ` +
      `Completando com zeros: <span class="mono">${ze}</span> = ${N.decode(ze, 'c2')}` + (b[0] === '1' ? ' — o valor muda! Para números negativos só a extensão de sinal funciona.' : ' — igual, porque o número é positivo.');
    this.n = 8; this.querySelector('.ns-n').value = '8'; this.v = parseInt(se, 2); this.render();
  }
  render(skip) {
    const b = this.bitsStr, n = this.n;
    let h = '';
    for (let i = n - 1; i >= 0; i--) {
      const w = this.mode === 'signed' && i === n - 1 ? '−' + 2 ** i : String(2 ** i);
      h += `<span class="cell">${K.bitBtn(+b[n - 1 - i], `data-i="${i}" aria-label="bit ${i}, peso ${w}"`, this.mode === 'signed' && i === n - 1 ? 'sinal' : w)}</span>`;
      if (i % 4 === 0 && i) h += '<span class="gap"></span>';
    }
    this.$.bits.innerHTML = h;
    this.$.msg.innerHTML = this.note || (this.mode === 'signed' ? 'Clique nos bits. No C2, o bit de sinal pesa <b>−' + 2 ** (n - 1) + '</b>.' : 'Clique nos bits ou digite em qualquer base.');
    if (this.mode === 'signed') return this.renderSigned(b, skip);
    for (const inp of this.querySelectorAll('.ns-in')) if (inp !== skip) inp.value = N.toBase(this.v, +inp.dataset.b);
    const ones = N.weights(b, 2).filter(x => x.d);
    const hexG = N.groupBits(b, 4), octG = N.groupBits(b, 3);
    this.$.read.innerHTML = `<div><small>decimal</small><b>${this.v}</b></div><div><small>hexadecimal</small><b>${N.toBase(this.v, 16)}<sub>16</sub></b></div>
      <div><small>octal</small><b>${N.toBase(this.v, 8)}<sub>8</sub></b></div><div><small>faixa com ${n} bits</small><b>0 a ${2 ** n - 1}</b></div>`;
    const div = N.divSteps(this.v);
    this.$.extra.innerHTML = `<div class="sim-steps"><b>Binário → decimal</b> (some os pesos dos bits em 1): ${ones.length ? ones.map(x => x.w).join(' + ') + ' = ' + this.v : '0'}</div>
      <div class="sim-steps"><b>Grupos de 4 bits → hexa:</b> ${hexG.map(g => `${g}→<span class="hl">${N.toBase(parseInt(g, 2), 16)}</span>`).join(' ')}<br>
      <b>Grupos de 3 bits → octal:</b> ${octG.map(g => `${g}→<span class="hl">${parseInt(g, 2)}</span>`).join(' ')}</div>
      <details class="sim-steps"><summary><b>Decimal → binário</b> (divisões sucessivas por 2)</summary><table>${div.map((s, k) =>
        `<tr><td>${s.n} ÷ 2</td><td>= ${s.q}</td><td>resto <span class="hl">${s.r}</span></td><td class="muted">${k === 0 ? '← LSB (sai primeiro)' : k === div.length - 1 ? '← MSB (sai por último)' : ''}</td></tr>`).join('')}</table>
      Restos de baixo para cima: <b>${div.map(s => s.r).reverse().join('')}</b></details>`;
  }
  renderSigned(b, skip) {
    const n = this.n, f = x => Object.is(x, -0) ? '−0' : String(x).replace('-', '−');
    const dec = this.querySelector('.ns-dec'); if (dec !== skip) dec.value = N.decode(b, 'c2');
    const r = rep => N.range(n, rep).map(f).join(' a ');
    this.$.read.innerHTML = [['u', 'sem sinal'], ['sm', 'sinal-magnitude'], ['c1', 'complemento de 1'], ['c2', 'complemento de 2']].map(([k, name]) =>
      `<div${k === 'c2' ? ' class="good"' : ''}><small>${name}</small><b>${f(N.decode(b, k))}</b><small>faixa: ${r(k)}</small></div>`).join('');
    if (n !== 4) { this.$.extra.innerHTML = ''; return; }
    // relógio do C2 de 4 bits: somar 1 anda no sentido horário; entre 0111 e 1000 está o overflow
    const cx = 150, cy = 150, R = 112;
    let s = `<svg class="gsvg" viewBox="0 0 300 300" style="max-width:300px" role="img" aria-label="Os 16 padrões de 4 bits em círculo, com o valor em complemento de 2. O padrão atual é ${b}.">`;
    s += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="var(--line)" stroke-width="18"/>`;
    for (let k = 0; k < 16; k++) {
      const a = -Math.PI / 2 + k * 2 * Math.PI / 16, x = cx + R * Math.cos(a), y = cy + R * Math.sin(a);
      const bits = N.toBase(k, 2, 4), cur = bits === b;
      s += `<circle cx="${x}" cy="${y}" r="15" class="${cur ? 'out1' : 'blk'}"/><text class="m" x="${x}" y="${y + 4}" text-anchor="middle" style="${cur ? 'fill:#fff;font-weight:700' : ''}">${f(N.decode(bits, 'c2'))}</text>`;
      const x2 = cx + (R - 34) * Math.cos(a), y2 = cy + (R - 34) * Math.sin(a);
      s += `<text class="mut m" x="${x2}" y="${y2 + 4}" text-anchor="middle" style="font-size:9px">${bits}</text>`;
    }
    const a8 = -Math.PI / 2 + 7.5 * 2 * Math.PI / 16;
    s += `<line x1="${cx + 60 * Math.cos(a8)}" y1="${cy + 60 * Math.sin(a8)}" x2="${cx + 140 * Math.cos(a8)}" y2="${cy + 140 * Math.sin(a8)}" stroke="var(--bad)" stroke-width="2.5" stroke-dasharray="5 3"/>`;
    s += `<text x="${cx}" y="${cy - 6}" text-anchor="middle" class="mut">+1 anda no</text><text x="${cx}" y="${cy + 8}" text-anchor="middle" class="mut">sentido horário</text>`;
    s += `<text x="${cx}" y="${cy + 26}" text-anchor="middle" style="fill:var(--bad);font-size:10.5px">tracejado: overflow</text><text x="${cx}" y="${cy + 39}" text-anchor="middle" style="fill:var(--bad);font-size:10.5px">(+7 → −8)</text></svg>`;
    this.$.extra.innerHTML = `<div class="sim-row" style="margin-top:.8rem;align-items:center">${s}<p class="small" style="max-width:22rem">Em 4 bits só existem 16 padrões. O complemento de 2 usa metade para os negativos: andar <b>uma casa no sentido horário</b> é somar 1, e passar pelo tracejado vermelho (de 0111 para 1000) é o <b>overflow</b>. Já de 1111 (−1) para 0000 (0) é só o carry de saída, que é ignorado: a conta está certa.</p></div>`;
  }
}
K.define('num-sim', NumSim);
})();
