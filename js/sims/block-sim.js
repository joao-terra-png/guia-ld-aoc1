/*
 * <seg7-sim> — dígito hexa em 4 bits → display de 7 segmentos. Clique num segmento para ver
 *   em quais dígitos ele acende (a coluna da tabela-verdade daquele segmento) e a expressão mínima.
 * <alu-sim tab="alu|cmp|shift"> — ULA de 4 bits com 8 operações, comparador por subtração e barrel shifter.
 * Dependem de numsys.js, boolmin.js e simkit.js.
 */
(function () {
'use strict';
const LD = window.LDAOC, N = LD.num, B = LD.bool, K = LD.kit;
const SEGS = 'abcdefg';
// segmentos acesos para 0..F (dígitos b e d minúsculos, como na placa)
const PAT = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg', 'abcefg', 'cdefg', 'adef', 'bcdeg', 'adefg', 'aefg'];
// polígonos dos segmentos (viewBox 0 0 60 100)
const POLY = {
  a: '12,6 48,6 44,11 16,11', b: '49,8 54,13 54,45 49,48 45,44 45,12', c: '49,52 54,55 54,87 49,92 45,88 45,56',
  d: '12,94 16,89 44,89 48,94', e: '11,52 15,56 15,88 11,92 6,87 6,55', f: '11,8 15,12 15,44 11,48 6,45 6,13', g: '13,50 17,46 43,46 47,50 43,54 17,54'
};
const LBL = { a: [30, 9.5], b: [50, 30], c: [50, 72], d: [30, 93], e: [10, 72], f: [10, 30], g: [30, 52.5] };

class Seg7Sim extends K.Base {
  connectedCallback() {
    if (this._init) return; this._init = true;
    this.v = 0xA; this.pick = 'g'; this.low = false;
    this.innerHTML = `<div class="sim seg7-sim"><h3 class="sim-title">${K.esc(this.getAttribute('heading') || 'Hexadecimal → 7 segmentos')}</h3>
      <div class="sim-toolbar"><label class="chk"><input type="checkbox" class="s7-low"> segmentos ativos em 0 (como na placa DE0-CV)</label></div>
      <div class="sim-row s7-body" style="align-items:flex-start"></div><div class="sim-msg s7-msg" aria-live="polite"></div></div>`;
    this.$ = { body: this.querySelector('.s7-body'), msg: this.querySelector('.s7-msg') };
    this.querySelector('.s7-low').addEventListener('change', e => { this.low = e.target.checked; this.render(); });
    this.addEventListener('click', e => {
      const b = e.target.closest('[data-i],[data-seg]'); if (!b || !this.contains(b)) return;
      if (b.dataset.i != null) this.v ^= 1 << +b.dataset.i; else this.pick = b.dataset.seg;
      this.render();
    });
    this.render();
  }
  render() {
    const on = PAT[this.v];
    let svg = `<svg class="seg7" viewBox="0 0 60 100" role="img" aria-label="display mostrando ${N.toBase(this.v, 16)}">`;
    for (const sg of SEGS) svg += `<polygon class="s${on.includes(sg) ? ' on' : ''}${sg === this.pick ? ' pick' : ''}" data-seg="${sg}" points="${POLY[sg]}"><title>segmento ${sg}</title></polygon><text x="${LBL[sg][0]}" y="${LBL[sg][1] + 2.5}" text-anchor="middle">${sg}</text>`;
    svg += '</svg>';
    const bits = [3, 2, 1, 0].map(i => `<span class="cell">${K.bitBtn((this.v >> i) & 1, `data-i="${i}" aria-label="x${3 - i}"`, 'x' + (4 - i))}</span>`).join('');
    const vec = [...'gfedcba'].map(sg => { const lit = on.includes(sg) ? 1 : 0; return this.low ? 1 - lit : lit; }).join('');
    const ones = PAT.map((p, d) => p.includes(this.pick) ? d : -1).filter(d => d >= 0);
    const min = B.minimizeSOP(4, ones, []);
    this.$.body.innerHTML = `<div><p class="small muted" style="margin:0 0 .3rem">Entrada x1x2x3x4 = ${N.toBase(this.v, 2, 4)} = ${N.toBase(this.v, 16)}</p><div class="bits">${bits}</div>
      <p class="mono" style="margin:.8rem 0 0">gfedcba = <b>${vec}</b></p><p class="small muted" style="margin:.1rem 0 0">${this.low ? 'Ativo em 0: segmento aceso recebe 0.' : 'Ativo em 1: segmento aceso recebe 1.'}</p></div>${svg}
      <div style="flex:1;min-width:14rem"><p style="margin:0"><b>Segmento ${this.pick}</b> (clique noutro segmento para trocar) acende nos dígitos:</p>
      <p class="mono">${ones.map(d => N.toBase(d, 16)).join(' ')}</p><p class="small" style="margin:.2rem 0">${this.pick} = Σm(${ones.join(', ')})</p>
      <p class="small" style="margin:.2rem 0">mínima: <span class="mono hl">${K.sub(B.sopStr(min.best, B.defaultNames(4)))}</span></p></div>`;
    this.$.msg.innerHTML = 'Cada segmento é uma <b>função separada</b> das mesmas 4 entradas: um conversor de 7 segmentos é um circuito com 4 entradas e 7 saídas, cada saída com sua própria tabela-verdade.';
  }
}

const OPS = [
  ['000', 'clear', () => 0], ['001', 'B − A', (a, b) => b - a], ['010', 'A − B', (a, b) => a - b], ['011', 'A + B', (a, b) => a + b],
  ['100', 'A ⊕ B', (a, b) => a ^ b], ['101', 'A | B', (a, b) => a | b], ['110', 'A & B', (a, b) => a & b], ['111', 'preset', () => 15]
];
class AluSim extends K.Base {
  connectedCallback() {
    if (this._init) return; this._init = true;
    this.tab = this.getAttribute('tab') || 'alu';
    this.a = 0b0110; this.b = 0b0011; this.op = 3; this.w = 0b0110; this.sh = 1; this.dir = 'rot';
    this.innerHTML = `<div class="sim alu-sim"><h3 class="sim-title">${K.esc(this.getAttribute('heading') || 'Blocos de 4 bits')}</h3>
      <div class="sim-toolbar"><span class="seg al-tab" role="group" aria-label="bloco"><button type="button" data-t="alu">ULA</button><button type="button" data-t="cmp">Comparador</button><button type="button" data-t="shift">Barrel shifter</button></span></div>
      <div class="al-body"></div><div class="sim-msg al-msg" aria-live="polite"></div></div>`;
    this.$ = { body: this.querySelector('.al-body'), msg: this.querySelector('.al-msg') };
    this.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || !this.contains(b)) return;
      if (b.dataset.t) this.tab = b.dataset.t;
      else if (b.dataset.a != null) this.a ^= 1 << +b.dataset.a;
      else if (b.dataset.b != null) this.b ^= 1 << +b.dataset.b;
      else if (b.dataset.w != null) this.w ^= 1 << +b.dataset.w;
      else if (b.dataset.s != null) this.sh ^= 1 << +b.dataset.s;
      else return;
      this.render();
    });
    this.addEventListener('change', e => { if (e.target.matches('.al-op')) { this.op = +e.target.value; this.render(); } if (e.target.matches('.al-dir')) { this.dir = e.target.value; this.render(); } });
    this.render();
  }
  bits(v, key, name, n = 4) { return `<span class="lbl">${name}</span>` + [...Array(n).keys()].reverse().map(i => `<span class="cell">${K.bitBtn((v >> i) & 1, `data-${key}="${i}" aria-label="${name}${i}"`, name.toLowerCase() + i)}</span>`).join(''); }
  render() {
    this.querySelectorAll('.al-tab button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t === this.tab)));
    const f = v => String(v).replace('-', '−'), s4 = v => N.decode(N.toBase(v & 15, 2, 4), 'c2');
    if (this.tab === 'shift') {
      const W = this.w, S = this.sh, wb = N.toBase(W, 2, 4);
      let out, how;
      if (this.dir === 'rot') { const ww = (W << 4) | W; out = (ww >> S) & 15; how = `{W, W} = ${wb}${wb} → desloca ${S} à direita → pega os 4 bits de baixo`; }
      else if (this.dir === 'srl') { out = W >> S; how = `entram ${S} zero(s) pela esquerda`; }
      else if (this.dir === 'sra') { out = parseInt(N.signExtend(wb, 4 + S).slice(0, 4), 2); how = `entra o bit de sinal (${wb[0]}) pela esquerda: ${f(s4(W))} ÷ 2${S ? '<sup>' + S + '</sup>' : '⁰'} → ${f(s4(out))}`; }
      else { out = (W << S) & 15; how = `entram ${S} zero(s) pela direita: ${W} × 2${S ? '<sup>' + S + '</sup>' : '⁰'} = ${W << S}${(W << S) > 15 ? ' (não cabe: perdeu bits)' : ''}`; }
      this.$.body.innerHTML = `<div class="bits">${this.bits(W, 'w', 'W')}</div><div class="bits" style="margin-top:.35rem">${this.bits(S, 's', 'S', 2)}</div>
        <div class="sim-toolbar" style="margin-top:.6rem"><label>Operação <select class="al-dir"><option value="rot">rotação à direita</option><option value="srl">deslocamento lógico à direita (&gt;&gt;)</option><option value="sra">deslocamento aritmético à direita (&gt;&gt;&gt;)</option><option value="sll">deslocamento à esquerda (&lt;&lt;)</option></select></label></div>
        <div class="readout"><div><small>saída Y</small><b>${N.toBase(out, 2, 4)}</b></div></div><div class="sim-steps">${how}</div>`;
      this.querySelector('.al-dir').value = this.dir;
      this.$.msg.innerHTML = 'O barrel shifter é <b>combinacional</b>: desloca qualquer quantidade em um só passo, com camadas de multiplexadores (uma camada desloca 1, a seguinte desloca 2…).';
      return;
    }
    const ab = this.bits(this.a, 'a', 'A') + '<span class="gap"></span>', bb = this.bits(this.b, 'b', 'B');
    if (this.tab === 'cmp') {
      const r = N.addSub(N.toBase(this.a, 2, 4), N.toBase(this.b, 2, 4), 1);
      const ltU = r.cout === 0, ltS = (r.N ^ r.V) === 1, eq = r.Z === 1;
      this.$.body.innerHTML = `<div class="bits">${ab}</div><div class="bits" style="margin-top:.35rem">${bb}</div>
        <div class="sim-steps">A − B = A + B' + 1 = <b>${r.sum}</b> · c<sub>4</sub> = ${r.cout} · V = ${r.V} · N = ${r.N} · Z = ${r.Z}</div>
        <div class="readout"><div><small>sem sinal</small><b>${this.a} ${eq ? '=' : ltU ? '<' : '>'} ${this.b}</b><small>${eq ? 'Z = 1' : ltU ? 'c4 = 0: precisou “pedir emprestado”' : 'c4 = 1 e Z = 0'}</small></div>
        <div><small>com sinal (C2)</small><b>${f(s4(this.a))} ${eq ? '=' : ltS ? '<' : '>'} ${f(s4(this.b))}</b><small>${eq ? 'Z = 1' : ltS ? 'N ⊕ V = 1' : 'N ⊕ V = 0 e Z = 0'}</small></div></div>`;
      this.$.msg.innerHTML = 'O comparador por subtração reaproveita o somador: basta olhar os <b>flags</b>. Repare que os mesmos bits podem dar respostas diferentes com e sem sinal (tente A = 1000 e B = 0001).';
      return;
    }
    const [code, name, fn] = OPS[this.op], raw = fn(this.a, this.b), out = raw & 15;
    this.$.body.innerHTML = `<div class="bits">${ab}</div><div class="bits" style="margin-top:.35rem">${bb}</div>
      <div class="sim-toolbar" style="margin-top:.6rem"><label>S = <select class="al-op">${OPS.map((o, i) => `<option value="${i}"${i === this.op ? ' selected' : ''}>${o[0]}: ${o[1]}</option>`).join('')}</select></label></div>
      <div class="readout"><div><small>F (${name})</small><b>${N.toBase(out, 2, 4)}</b><small>sem sinal ${out} · C2 ${f(s4(out))}</small></div></div>`;
    this.$.msg.innerHTML = `S = ${code} escolhe a operação. Por dentro, a ULA calcula as opções e um <b>multiplexador</b> controlado por S escolhe qual vai para F. (Tabela de operações inspirada no 74381.)`;
  }
}
K.define('seg7-sim', Seg7Sim);
K.define('alu-sim', AluSim);
LD.SEG7 = PAT;
})();
