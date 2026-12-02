/*
 * <mux-sim mode="mux" size="4"> — multiplexador 2-1 ou 4-1: o caminho escolhido acende.
 * <mux-sim mode="shannon" minterms="1,2,4,7"> — implemente f(w1,w2,w3) com um mux 4-1 (seletores w1 w2):
 *   escolha 0, 1, w3 ou w3' para cada entrada de dados e confira.
 * <decoder-sim kind="dec|enc|prio" bits="2"> — decodificador n→2ⁿ com enable, codificador 4→2 e
 *   codificador de prioridade (vence a entrada de maior índice; z indica que alguma entrada está ativa).
 * Dependem de simkit.js.
 */
(function () {
'use strict';
const LD = window.LDAOC, K = LD.kit;
const OPTS = ['0', '1', 'w3', "w3'"];
// resíduo da função para w1w2 = k: olha as linhas 2k (w3=0) e 2k+1 (w3=1)
function residue(f, k) { const a = f[2 * k], b = f[2 * k + 1]; return a === b ? String(a) : b ? 'w3' : "w3'"; }

function muxSVG(nIn, data, sel, out, labels, selNames) {
  const H = nIn === 2 ? 120 : 190, top = 16, bot = H - 40;
  const ys = Array.from({ length: nIn }, (_, i) => top + 18 + i * ((bot - top - 36) / (nIn - 1)));
  let s = `<svg class="gsvg" viewBox="0 0 330 ${H}" width="330" height="${H}" role="img" aria-label="multiplexador ${nIn} para 1, entrada ${sel} selecionada, saída ${out}">`;
  ys.forEach((y, i) => {
    const on = data[i] === 1 || data[i] === '1';
    s += `<path class="wire${i === sel && on ? ' on' : ''}" d="M70 ${y} H130"/><text class="m" x="64" y="${y + 4}" text-anchor="end">${labels[i]}</text>`;
    s += `<text class="mut" x="137" y="${y + 4}">${i}</text>`;
    if (i === sel) s += `<path class="wire${on ? ' on' : ''}" style="stroke-dasharray:4 3" d="M150 ${y} L200 ${(top + bot) / 2}"/>`;
  });
  s += `<path class="body" d="M130 ${top} L210 ${top + 26} V${bot - 26} L130 ${bot} Z"/>`;
  s += `<path class="wire${out ? ' on' : ''}" d="M210 ${(top + bot) / 2} H280"/><text class="m" x="286" y="${(top + bot) / 2 + 4}">f=${out}</text>`;
  selNames.forEach((nm, j) => {
    const x = 160 + j * 28 - (selNames.length - 1) * 14;
    s += `<path class="wire" d="M${x} ${bot - 10} V${H - 18}"/><text class="m" x="${x}" y="${H - 4}" text-anchor="middle">${nm}</text>`;
  });
  return s + '</svg>';
}

class MuxSim extends K.Base {
  connectedCallback() {
    if (this._init) return; this._init = true;
    this.mode = this.getAttribute('mode') === 'shannon' ? 'shannon' : 'mux';
    this.size = this.getAttribute('size') === '2' ? 2 : 4;
    this.d = [0, 1, 1, 0].slice(0, this.size); this.s = 0;
    if (this.mode === 'shannon') {
      this.f = Array(8).fill(0);
      (this.getAttribute('minterms') || '1,2,4,7').split(/[\s,]+/).filter(Boolean).forEach(m => { if (+m < 8) this.f[+m] = 1; });
      this.choice = Array(4).fill('');
      this.w = [0, 0, 0];
    }
    this.innerHTML = `<div class="sim mux-sim">
  <h3 class="sim-title">${K.esc(this.getAttribute('heading') || (this.mode === 'shannon' ? 'Uma função qualquer com um mux 4-1' : `Multiplexador ${this.size}-para-1`))}</h3>
  <div class="ms-body"></div><div class="sim-msg ms-msg" aria-live="polite"></div></div>`;
    this.$ = { body: this.querySelector('.ms-body'), msg: this.querySelector('.ms-msg') };
    this.addEventListener('click', e => this.click(e));
    this.addEventListener('change', e => { const sel = e.target.closest('select[data-k]'); if (sel) { this.choice[+sel.dataset.k] = sel.value; this.verdict = null; this.render(); } });
    this.render();
  }
  click(e) {
    const b = e.target.closest('button'); if (!b || !this.contains(b)) return;
    if (b.dataset.d != null) this.d[+b.dataset.d] ^= 1;
    else if (b.dataset.s != null) this.s ^= 1 << +b.dataset.s;
    else if (b.dataset.w != null) this.w[+b.dataset.w] ^= 1;
    else if (b.dataset.m != null) { this.f[+b.dataset.m] ^= 1; this.verdict = null; }
    else if (b.classList.contains('ms-check')) this.verdict = 'check';
    else if (b.classList.contains('ms-show')) { this.choice = [0, 1, 2, 3].map(k => residue(this.f, k)); this.verdict = 'shown'; }
    else if (b.classList.contains('ms-rand')) { this.f = this.f.map(() => Math.random() < 0.5 ? 1 : 0); this.choice.fill(''); this.verdict = null; }
    else return;
    this.render();
  }
  render() { if (this.mode === 'shannon') this.renderShannon(); else this.renderMux(); }
  renderMux() {
    const n = this.size, sb = n === 2 ? 1 : 2, out = this.d[this.s];
    const selNames = n === 2 ? ['s'] : ['s1', 's0'];
    this.$.body.innerHTML = `<div class="sim-row"><div><p class="small muted" style="margin:0 0 .3rem">Entradas de dados</p><div class="bits">${this.d.map((v, i) => `<span class="cell">${K.bitBtn(v, `data-d="${i}" aria-label="w${i}"`, 'w' + i)}</span>`).join('')}</div>
      <p class="small muted" style="margin:.7rem 0 .3rem">Seleção</p><div class="bits">${selNames.map((nm, j) => { const bit = sb - 1 - j; return `<span class="cell">${K.bitBtn((this.s >> bit) & 1, `data-s="${bit}" aria-label="${nm}"`, nm)}</span>`; }).join('')}</div></div>
      ${muxSVG(n, this.d, this.s, out, this.d.map((v, i) => `w${i}=${v}`), selNames)}</div>`;
    this.$.msg.innerHTML = n === 2 ? `s = ${this.s} → f = w${this.s} = ${out}. Equação: <span class="mono">f = s'·w0 + s·w1</span>.`
      : `s1s0 = ${this.s.toString(2).padStart(2, '0')} → f = w${this.s} = ${out}. O número formado pelos seletores é o índice da entrada que passa.`;
  }
  renderShannon() {
    const f = this.f, ok = [0, 1, 2, 3].map(k => this.choice[k] === residue(f, k));
    const k = (this.w[0] << 1) | this.w[1];
    const val = c => c === '0' ? 0 : c === '1' ? 1 : c === 'w3' ? this.w[2] : c === "w3'" ? 1 - this.w[2] : null;
    const outMux = val(this.choice[k]), fTrue = f[(k << 1) | this.w[2]];
    let t = `<table class="tt"><thead><tr><th>w1</th><th>w2</th><th>w3</th><th class="sep">f</th><th class="sep">entrada do mux</th></tr></thead><tbody>`;
    for (let m = 0; m < 8; m++) {
      const bits = m.toString(2).padStart(3, '0'), kk = m >> 1;
      t += `<tr class="${m === ((k << 1) | this.w[2]) ? 'cur' : ''}">${bits.split('').map(b => `<td>${b}</td>`).join('')}<td class="sep"><button type="button" class="out${f[m] ? ' one' : ''}" data-m="${m}" aria-label="f na linha ${m}: ${f[m]}">${f[m]}</button></td>` +
        (m % 2 === 0 ? `<td class="sep" rowspan="2">w${kk} = <select data-k="${kk}" aria-label="entrada de dados w${kk}"><option value="">?</option>${OPTS.map(o => `<option${this.choice[kk] === o ? ' selected' : ''}>${o}</option>`).join('')}</select>${this.verdict ? (ok[kk] ? ' ✓' : ' ✗') : ''}</td>` : '') + '</tr>';
    }
    t += '</tbody></table>';
    const labels = this.choice.map((c, i) => `w${i}=${c || '?'}`);
    this.$.body.innerHTML = `<p style="margin-top:0">Os seletores são <b>w1 w2</b>. Para cada par de linhas (w3 = 0 e w3 = 1), qual é f em função de w3? Escolha a entrada de dados correspondente. Clique em f para mudar a função.</p>
      <div class="sim-row"><div class="tt-wrap">${t}</div><div>${muxSVG(4, this.choice.map(val), k, outMux == null ? '?' : outMux, labels, ['w1', 'w2'])}
      <div class="bits" style="margin-top:.4rem">${['w1', 'w2', 'w3'].map((nm, i) => `<span class="cell">${K.bitBtn(this.w[i], `data-w="${i}" aria-label="${nm}"`, nm)}</span>`).join('')}</div></div></div>
      <div class="sim-toolbar" style="margin-top:.7rem"><button type="button" class="btn primary ms-check">Conferir</button><button type="button" class="btn ms-show">Mostrar resposta</button><button type="button" class="btn ms-rand">Função aleatória</button></div>`;
    const mins = f.map((v, m) => v ? m : -1).filter(m => m >= 0).join(', ');
    let msg = `f = Σm(${mins || '—'}). Com w1w2w3 = ${this.w.join('')}, f vale ${fTrue}` + (outMux == null ? '; a entrada selecionada ainda não foi escolhida.' : `, e o mux entrega ${outMux}${outMux === fTrue ? ' ✓' : ' ✗'}.`);
    if (this.verdict === 'check') msg = ok.every(Boolean) ? '<b>Certo!</b> As quatro entradas reproduzem f em todas as 8 linhas.' : `<b>Ainda não:</b> confira a(s) entrada(s) ${ok.map((o, i) => o ? null : 'w' + i).filter(Boolean).join(', ')}. Olhe as duas linhas do par: iguais → constante (0 ou 1); iguais a w3 → w3; o contrário → w3'.`;
    if (this.verdict === 'shown') msg = 'Resposta mostrada. Para cada par de linhas, f é 0, 1, w3 ou w3\' — é a expansão de Shannon em w1 e w2.';
    this.$.msg.className = 'sim-msg ms-msg' + (this.verdict === 'check' ? (ok.every(Boolean) ? ' ok' : ' no') : '');
    this.$.msg.innerHTML = msg;
  }
}

class DecoderSim extends K.Base {
  connectedCallback() {
    if (this._init) return; this._init = true;
    this.kind = this.getAttribute('kind') || 'dec';
    this.n = this.kind === 'dec' ? Math.min(3, Math.max(2, +this.getAttribute('bits') || 2)) : 2;
    this.w = this.kind === 'dec' ? 0 : 0b0100; this.en = 1;
    this.innerHTML = `<div class="sim dec-sim"><h3 class="sim-title">${K.esc(this.getAttribute('heading') || { dec: `Decodificador ${this.n}-para-${1 << this.n}`, enc: 'Codificador 4-para-2', prio: 'Codificador de prioridade 4-para-2' }[this.kind])}</h3>
      <div class="ds-body"></div><div class="sim-msg ds-msg" aria-live="polite"></div></div>`;
    this.$ = { body: this.querySelector('.ds-body'), msg: this.querySelector('.ds-msg') };
    this.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || !this.contains(b)) return;
      if (b.dataset.i != null) this.w ^= 1 << +b.dataset.i; else if (b.dataset.en != null) this.en ^= 1; else return;
      this.render();
    });
    this.render();
  }
  render() {
    if (this.kind === 'dec') return this.renderDec();
    const inN = 4, act = [0, 1, 2, 3].filter(i => (this.w >> i) & 1);
    let y = null, z = act.length ? 1 : 0, note;
    if (this.kind === 'prio') { y = act.length ? Math.max(...act) : 0; note = act.length > 1 ? `Várias entradas ativas: vence a de maior prioridade (w${y}).` : act.length ? '' : 'Nenhuma entrada ativa: z = 0 avisa que a saída y não significa nada.'; }
    else { y = act.length === 1 ? act[0] : null; note = act.length === 1 ? '' : act.length ? 'Codificador simples supõe exatamente uma entrada ativa. Com duas ou mais, a saída é inválida — é para isso que existe o de prioridade.' : 'Nenhuma entrada ativa: o codificador simples não tem como indicar isso.'; }
    const ins = [3, 2, 1, 0].map(i => `<span class="cell">${K.bitBtn((this.w >> i) & 1, `data-i="${i}" aria-label="w${i}"`, 'w' + i)}</span>`).join('');
    const yb = y == null ? 'xx' : y.toString(2).padStart(2, '0');
    const outs = [1, 0].map(i => `<span class="cell">${K.bitBtn(yb[1 - i] === 'x' ? 'x' : +yb[1 - i], 'disabled', 'y' + i)}</span>`).join('') +
      (this.kind === 'prio' ? `<span class="gap"></span><span class="cell">${K.bitBtn(z, 'disabled', 'z')}</span>` : '');
    this.$.body.innerHTML = `<div class="sim-row" style="align-items:center"><div><p class="small muted" style="margin:0 0 .3rem">Entradas</p><div class="bits">${ins}</div></div><span style="font-size:1.5rem">→</span><div><p class="small muted" style="margin:0 0 .3rem">Saídas</p><div class="bits">${outs}</div></div></div>`;
    this.$.msg.innerHTML = (y == null ? 'Saída inválida. ' : `y1y0 = ${yb} (= ${y}). `) + (note || '');
  }
  renderDec() {
    const n = this.n, N = 1 << n, sel = this.w;
    const ins = [...Array(n).keys()].reverse().map(i => `<span class="cell">${K.bitBtn((this.w >> i) & 1, `data-i="${i}" aria-label="w${i}"`, 'w' + i)}</span>`).join('') +
      `<span class="gap"></span><span class="cell">${K.bitBtn(this.en, 'data-en="1" aria-label="enable"', 'En')}</span>`;
    const outs = [...Array(N).keys()].map(i => `<span class="cell">${K.bitBtn(this.en && i === sel ? 1 : 0, 'disabled', 'y' + i)}</span>`).join('');
    const names = [...Array(n).keys()].reverse().map(i => 'w' + i);
    const mint = names.map((nm, j) => nm + (((sel >> (n - 1 - j)) & 1) ? '' : "'")).join('');
    this.$.body.innerHTML = `<div class="sim-row" style="align-items:center"><div><p class="small muted" style="margin:0 0 .3rem">Entradas</p><div class="bits">${ins}</div></div><span style="font-size:1.5rem">→</span><div><p class="small muted" style="margin:0 0 .3rem">Saídas (só uma em 1)</p><div class="bits">${outs}</div></div></div>`;
    this.$.msg.innerHTML = this.en ? `Entrada ${sel.toString(2).padStart(n, '0')} = ${sel} → só y${sel} = 1. Cada saída é um mintermo: <span class="mono">y${sel} = En·${K.sub(mint)}</span>.`
      : 'En = 0: todas as saídas em 0, qualquer que seja a entrada. É o enable que permite montar decodificadores maiores em árvore.';
  }
}
K.define('mux-sim', MuxSim);
K.define('decoder-sim', DecoderSim);
LD.muxResidue = residue;
})();
