/*
 * Simuladores das lições 9 e 10 de AOC:
 *   <muldiv-sim>  multiplicação (algoritmos 1, 2 e 3) e divisão com restauração, uma linha por passo
 *   <float-sim>   bits ⇄ valor em ponto flutuante (6 bits, 8 bits ou IEEE 754 de 32 bits)
 *   <fpadd-sim>   soma em ponto flutuante nos 4 passos (alinhar, somar, normalizar, arredondar)
 * Dependem de simkit.js e aoc.js.
 */
(function () {
'use strict';
const LD = window.LDAOC, K = LD.kit, C = LD.aoc;

// ------------------------------------------------------------------ multiplicação e divisão
const MD_OPS = { m1: 'Multiplicação — algoritmo 1', m2: 'Multiplicação — algoritmo 2', m3: 'Multiplicação — algoritmo 3', div: 'Divisão com restauração' };
class MulDivSim extends K.Base {
  connectedCallback() {
    if (this._init) return; this._init = true;
    const op = this.getAttribute('op') || 'm3', a = this.getAttribute('a') || '6', b = this.getAttribute('b') || '5';
    this.innerHTML = `<div class="sim muldiv-sim"><h3 class="sim-title">${K.esc(this.getAttribute('heading') || 'Passo a passo no hardware')}</h3>
  <div class="sim-toolbar">
    <select class="md-op" aria-label="operação">${Object.entries(MD_OPS).map(([k, t]) => `<option value="${k}"${k === op ? ' selected' : ''}>${t}</option>`).join('')}</select>
    <label>bits <select class="md-n"><option>4</option><option>5</option><option>6</option><option>8</option></select></label>
    <label><span class="md-la">Multiplicando</span> <input class="md-a num" size="4" inputmode="numeric" value="${K.esc(a)}"></label>
    <label><span class="md-lb">Multiplicador</span> <input class="md-b num" size="4" inputmode="numeric" value="${K.esc(b)}"></label>
  </div>
  <div class="sim-toolbar"><button type="button" class="btn small" data-act="reset">⟲ Do começo</button>
    <button type="button" class="btn small primary" data-act="step">Próximo passo ▶</button><button type="button" class="btn small" data-act="all">Mostrar tudo</button></div>
  <div class="table-wrap"><table class="md-tab dpm-table"></table></div>
  <div class="sim-msg md-msg" aria-live="polite"></div></div>`;
    const q = s => this.querySelector(s);
    q('.md-n').value = this.getAttribute('bits') || '4';
    ['.md-op', '.md-n', '.md-a', '.md-b'].forEach(s => q(s).addEventListener('input', () => this.build()));
    this.addEventListener('click', e => {
      const b = e.target.closest('[data-act]'); if (!b || !this.res) return;
      if (b.dataset.act === 'reset') this.shown = 1; else if (b.dataset.act === 'step') this.shown = Math.min(this.shown + 1, this.res.rows.length); else this.shown = this.res.rows.length;
      this.render();
    });
    this.build();
  }
  build() {
    const q = s => this.querySelector(s), op = q('.md-op').value, n = +q('.md-n').value, max = 2 ** n - 1, msg = q('.md-msg');
    q('.md-la').textContent = op === 'div' ? 'Dividendo' : 'Multiplicando'; q('.md-lb').textContent = op === 'div' ? 'Divisor' : 'Multiplicador';
    const a = +q('.md-a').value, b = +q('.md-b').value;
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0 || a > max || b > max || (op === 'div' && b === 0)) {
      this.res = null; q('.md-tab').innerHTML = ''; msg.className = 'sim-msg md-msg no';
      msg.textContent = `Use inteiros de 0 a ${max} (com ${n} bits, sem sinal)` + (op === 'div' ? ' e divisor diferente de zero.' : '.'); return;
    }
    msg.className = 'sim-msg md-msg';
    this.op = op; this.n = n; this.a = a; this.b = b;
    this.res = op === 'div' ? C.md.divSteps(a, b, n) : C.md.mulSteps(+op[1], a, b, n);
    this.shown = 1; this.render();
  }
  render() {
    const q = s => this.querySelector(s), R = this.res, keys = Object.keys(R.rows[0].regs), n = this.n;
    const sp = (s) => s.length > n ? `${s.slice(0, s.length - n)} ${s.slice(-n)}` : s;
    let h = `<thead><tr><th>iter.</th><th>passo</th>${keys.map(k => `<th>${k}</th>`).join('')}</tr></thead><tbody>`;
    R.rows.slice(0, this.shown).forEach((r, i) => {
      h += `<tr class="${i === this.shown - 1 ? 'cur' : ''}"><td>${i === 0 || R.rows[i - 1].iter !== r.iter ? r.iter : ''}</td><td>${K.esc(r.step)}</td>${keys.map(k => `<td class="${r.changed.includes(k) ? 'hot' : ''}">${sp(r.regs[k])}</td>`).join('')}</tr>`;
    });
    q('.md-tab').innerHTML = h + '</tbody>';
    const done = this.shown === R.rows.length, msg = q('.md-msg');
    if (!done) {
      const last = R.rows[this.shown - 1];
      msg.innerHTML = this.op === 'div' ? `Repetição ${last.iter} de ${n + 1}. O divisor começa na metade esquerda; por isso a primeira subtração nunca “cabe” e são n + 1 repetições.`
        : `Iteração ${last.iter} de ${n}. Olhe o bit testado: ${this.op === 'm3' ? 'o bit 0 do Produto' : 'o bit 0 do Multiplicador'}.`;
    } else if (this.op === 'div') msg.innerHTML = `Fim: quociente = ${R.quotient}, resto = ${R.remainder}. Confere: ${R.quotient} × ${this.b} + ${R.remainder} = ${this.a} ✓`;
    else msg.innerHTML = `Fim: produto = ${R.product} = ${this.a} × ${this.b} ✓ (o produto precisa de 2n = ${2 * n} bits).`;
  }
}
K.define('muldiv-sim', MulDivSim);

// ------------------------------------------------------------------ ponto flutuante: bits ⇄ valor
const FMTS = { f6: C.fp.fpFormat(3, 2, '6 bits (1 + 3 + 2, bias 3)'), f8: C.fp.fpFormat(4, 3, '8 bits (1 + 4 + 3, bias 7)'), f32: C.fp.FP32 };
const fmtNum = v => Number.isNaN(v) ? 'NaN' : !Number.isFinite(v) ? (v > 0 ? '+∞' : '−∞') : Object.is(v, -0) ? '−0' : String(+v.toPrecision(9)).replace('-', '−');
class FloatSim extends K.Base {
  connectedCallback() {
    if (this._init) return; this._init = true;
    this.fk = this.getAttribute('format') || 'f6';
    this.innerHTML = `<div class="sim float-sim"><h3 class="sim-title">${K.esc(this.getAttribute('heading') || 'Bits de um número em ponto flutuante')}</h3>
  <div class="sim-toolbar"><label>Formato <select class="fs-f">${Object.entries(FMTS).map(([k, f]) => `<option value="${k}"${k === this.fk ? ' selected' : ''}>${f.name}</option>`).join('')}</select></label>
    <label>Número decimal <input class="fs-dec num" size="12" value="${K.esc(this.getAttribute('value') || '2.5')}"></label><button type="button" class="btn small fs-go">Codificar</button>
    <button type="button" class="btn small fs-list">Listar todos os positivos</button></div>
  <div class="bits fs-bits" role="group" aria-label="bits; clique para inverter"></div>
  <div class="readout fs-read"></div>
  <div class="sim-msg fs-msg" aria-live="polite"></div>
  <div class="fs-all"></div></div>`;
    const q = s => this.querySelector(s);
    q('.fs-f').addEventListener('change', () => { this.fk = q('.fs-f').value; q('.fs-all').innerHTML = ''; this.fromDec(); });
    q('.fs-go').addEventListener('click', () => this.fromDec());
    q('.fs-dec').addEventListener('keydown', e => { if (e.key === 'Enter') this.fromDec(); });
    q('.fs-list').addEventListener('click', () => this.listAll());
    q('.fs-bits').addEventListener('click', e => {
      const b = e.target.closest('button[data-i]'); if (!b) return; const F = FMTS[this.fk], i = +b.dataset.i;
      this.n = (Math.floor(this.n / 2 ** i) % 2) ? this.n - 2 ** i : this.n + 2 ** i; this.note = ''; this.render();
    });
    this.fromDec();
  }
  fromDec() {
    const F = FMTS[this.fk], t = this.querySelector('.fs-dec').value.trim().replace(',', '.').replace('−', '-');
    const x = /^[-+]?inf/i.test(t) ? (t[0] === '-' ? -Infinity : Infinity) : /^nan$/i.test(t) ? NaN : Number(t);
    if (t === '' || (Number.isNaN(x) && !/^nan$/i.test(t))) { this.note = 'Não entendi o número. Use ponto ou vírgula decimal (ex.: −0,75).'; this.n = this.n || 0; this.render(); return; }
    this.n = F.encode(x);
    const got = F.decode(this.n).value;
    this.note = Number.isNaN(x) || got === x ? '' : !Number.isFinite(got) && Number.isFinite(x) ? `${fmtNum(x)} é grande demais para este formato: virou ${fmtNum(got)} (overflow).`
      : `${fmtNum(x)} não cabe exatamente: o mais próximo que este formato guarda é <b>${fmtNum(got)}</b> (erro de ${fmtNum(Math.abs(got - x))}).`;
    this.render();
  }
  render() {
    const F = FMTS[this.fk], n = this.n, d = F.decode(n), T = F.total;
    let h = '';
    for (let i = T - 1; i >= 0; i--) {
      const cls = i === T - 1 ? 's' : i >= F.fbits ? 'e' : 'f', v = Math.floor(n / 2 ** i) % 2;
      if (i === T - 2 || i === F.fbits - 1) h += '<span class="gap"></span>';
      h += `<span class="cell fs-${cls}">${K.bitBtn(v, `data-i="${i}" aria-label="bit ${i}"`, T > 16 ? (i % 4 === 0 ? String(i) : '') : String(i))}</span>`;
    }
    const q = s => this.querySelector(s);
    q('.fs-bits').innerHTML = h;
    const sig = d.kind === 'normalizado' || d.kind === 'desnormalizado' ? `${d.lead},${C.bin(d.F, F.fbits)}` : '—';
    q('.fs-read').innerHTML = `<div class="fs-s"><small>sinal S</small><b>${d.s}</b><small>${d.s ? 'negativo' : 'positivo'}</small></div>
      <div class="fs-e"><small>expoente E (com bias ${F.bias})</small><b>${C.bin(d.E, F.ebits)} = ${d.E}</b><small>${d.exp != null ? `expoente real = ${d.kind === 'desnormalizado' ? `1 − ${F.bias}` : `${d.E} − ${F.bias}`} = ${d.exp}` : 'E máximo: valor especial'}</small></div>
      <div class="fs-f"><small>fração F</small><b>${C.bin(d.F, F.fbits)}</b><small>significando ${sig}</small></div>
      <div><small>tipo</small><b>${d.kind}</b></div><div><small>valor</small><b>${fmtNum(d.value)}</b></div>`;
    const how = d.kind === 'normalizado' ? `(−1)<sup>${d.s}</sup> × ${sig}₂ × 2<sup>${d.exp}</sup> = ${fmtNum(d.value)}`
      : d.kind === 'desnormalizado' ? `E = 0 e F ≠ 0: sem o 1 implícito, e o expoente fica ${1 - F.bias} (o mesmo do menor normalizado): (−1)<sup>${d.s}</sup> × ${sig}₂ × 2<sup>${d.exp}</sup> = ${fmtNum(d.value)}`
      : d.kind === 'zero' ? 'E = 0 e F = 0: zero (existe +0 e −0).' : d.kind === 'infinito' ? 'E máximo e F = 0: infinito.' : 'E máximo e F ≠ 0: NaN (“não é um número”).';
    q('.fs-msg').innerHTML = (this.note ? this.note + '<br>' : '') + how;
  }
  listAll() {
    const F = FMTS[this.fk], q = s => this.querySelector(s);
    if (F.total > 8) { q('.fs-all').innerHTML = '<p class="small muted">Com 32 bits são mais de 2 bilhões de valores positivos. Escolha um formato pequeno para ver a tabela inteira.</p>'; return; }
    const pos = F.all().filter(x => x.s === 0);
    q('.fs-all').innerHTML = `<div class="tt-wrap"><table class="tt"><thead><tr><th>bits</th><th>tipo</th><th>valor</th></tr></thead><tbody>${pos.map(x =>
      `<tr class="${x.kind === 'desnormalizado' ? 'den' : x.kind === 'normalizado' ? '' : 'spec'}"><td class="mono">${C.bin(x.n, F.total)}</td><td>${x.kind}</td><td class="mono">${fmtNum(x.value)}</td></tr>`).join('')}</tbody></table></div>
      <p class="small muted">Repare na distância entre vizinhos: pequena perto do zero, grande longe dele. A precisão é relativa ao tamanho do número.</p>`;
    // separa os campos visualmente
    q('.fs-all').querySelectorAll('tbody td.mono:first-child').forEach(td => { const b = td.textContent.replace(/\s/g, ''); td.textContent = `${b[0]} ${b.slice(1, 1 + F.ebits)} ${b.slice(1 + F.ebits)}`; });
  }
}
K.define('float-sim', FloatSim);

// ------------------------------------------------------------------ soma em ponto flutuante
class FpAddSim extends K.Base {
  connectedCallback() {
    if (this._init) return; this._init = true;
    this.innerHTML = `<div class="sim fpadd-sim"><h3 class="sim-title">${K.esc(this.getAttribute('heading') || 'Soma em ponto flutuante, passo a passo')}</h3>
  <div class="sim-toolbar"><label>x <input class="fa-x num" size="8" value="${K.esc(this.getAttribute('x') || '3.5')}"></label>
    <label>y <input class="fa-y num" size="8" value="${K.esc(this.getAttribute('y') || '0.375')}"></label>
    <label>bits do significando <select class="fa-p"><option>3</option><option selected>4</option><option>5</option><option>8</option></select></label></div>
  <ol class="steps fa-steps"></ol>
  <div class="sim-msg fa-msg" aria-live="polite"></div></div>`;
    this.querySelectorAll('input,select').forEach(x => x.addEventListener('input', () => this.render()));
    this.render();
  }
  render() {
    const q = s => this.querySelector(s), num = s => Number(s.trim().replace(',', '.').replace('−', '-'));
    const x = num(q('.fa-x').value), y = num(q('.fa-y').value), p = +q('.fa-p').value, msg = q('.fa-msg');
    if (!Number.isFinite(x) || !Number.isFinite(y) || !x || !y) { q('.fa-steps').innerHTML = ''; msg.className = 'sim-msg fa-msg no'; msg.textContent = 'Digite dois números diferentes de zero.'; return; }
    const r = C.fp.fpAddSteps(x, y, p);
    if (r.error) { q('.fa-steps').innerHTML = ''; msg.className = 'sim-msg fa-msg no'; msg.textContent = `Com ${p} bits de significando, ${r.error.replace(/^os operandos/, 'x e y')}. Tente valores como 2,5 ou 0,375, ou aumente os bits.`; return; }
    q('.fa-steps').innerHTML = r.steps.map(s => `<li><b>${s.t}.</b> <span class="mono">${s.d.replace(/\^(-?\d+)/g, '<sup>$1</sup>')}</span></li>`).join('');
    msg.className = 'sim-msg fa-msg' + (r.rounded ? ' warn' : ' ok');
    msg.innerHTML = r.rounded ? `A conta exata dá ${fmtNum(x + y)}, mas com ${p} bits de significando o resultado guardado é ${fmtNum(r.value)}: o arredondamento perdeu informação.`
      : `Resultado exato: ${fmtNum(r.value)}.`;
  }
}
K.define('fpadd-sim', FpAddSim);
})();
