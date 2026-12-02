/*
 * <logic-sim expr="x1 x2' + x3" expr2="..." verilog> — digite expressões, ligue as entradas e veja a tabela-verdade.
 *   Com expr2 (ou o botão "comparar"), mostra se as duas expressões são equivalentes e onde diferem.
 *   Aceita ' ou ~ para NOT, · * & ou justaposição para AND, + ou | para OR, ⊕ ou ^ para XOR.
 *
 * <truth-sim vars="3" minterms="1,4,5,6" dontcares=""> — clique nas saídas da tabela-verdade e veja
 *   Σm, ΠM, as formas canônicas, as mínimas (Karnaugh/Quine-McCluskey) e as versões só com NAND ou só com NOR.
 * Dependem de boolmin.js e simkit.js.
 */
(function () {
'use strict';
const LD = window.LDAOC, B = LD.bool, K = LD.kit;
const PREC = { or: 1, xor: 2, and: 3, not: 4, var: 5, const: 5 };
// AST -> texto (estilo do curso: x1'x2 + x3) ou Verilog (~x1 & x2 | x3)
function show(ast, style = 'math', parent = 0) {
  const v = style === 'verilog';
  let s;
  switch (ast.op) {
    case 'var': s = ast.name; break;
    case 'const': s = v ? `1'b${ast.v}` : String(ast.v); break;
    case 'not': {
      const inner = show(ast.a, style, PREC.not);
      s = v ? '~' + inner : (ast.a.op === 'var' || ast.a.op === 'const' ? inner + "'" : '(' + show(ast.a, style, 0) + ")'");
      if (v && !(ast.a.op === 'var' || ast.a.op === 'const' || ast.a.op === 'not')) s = '~(' + show(ast.a, style, 0) + ')';
      return s;
    }
    case 'and': s = show(ast.a, style, PREC.and) + (v ? ' & ' : '') + show(ast.b, style, PREC.and); break;
    case 'or': s = show(ast.a, style, PREC.or) + (v ? ' | ' : ' + ') + show(ast.b, style, PREC.or); break;
    case 'xor': s = show(ast.a, style, PREC.xor) + (v ? ' ^ ' : ' ⊕ ') + show(ast.b, style, PREC.xor); break;
  }
  return PREC[ast.op] < parent ? '(' + s + ')' : s;
}
function parseSafe(src) { try { return { ast: B.parseExpr(src) }; } catch (e) { return { err: e.message }; } }
const listStr = a => a.length ? a.join(', ') : '—';

class LogicSim extends K.Base {
  connectedCallback() {
    if (this._init) return; this._init = true;
    const a = k => this.getAttribute(k);
    this.cmp = this.hasAttribute('expr2');
    this.fixedVars = a('vars') ? a('vars').split(',').map(s => s.trim()) : null;
    this.env = {};
    this.innerHTML = `<div class="sim logic-sim">
  <h3 class="sim-title">${K.esc(a('heading') || (this.cmp ? 'As duas expressões são iguais?' : 'Expressão → tabela-verdade'))}</h3>
  <div class="exprs">
    <div><label class="k" for="${this.uid('f')}">f =</label><input id="${this.uid('f')}" class="ls-f" style="flex:1;min-width:12rem" spellcheck="false" value="${K.esc(a('expr') || "x1x2' + x3")}"></div>
    <div class="ls-grow"${this.cmp ? '' : ' hidden'}><label class="k" for="${this.uid('g')}">g =</label><input id="${this.uid('g')}" class="ls-g" style="flex:1;min-width:12rem" spellcheck="false" value="${K.esc(a('expr2') || '')}"></div>
  </div>
  <p class="hint" style="margin:.3rem 0 .6rem">NOT: <span class="mono">x'</span> ou <span class="mono">~x</span> · AND: <span class="mono">xy</span>, <span class="mono">x·y</span>, <span class="mono">x&amp;y</span> · OR: <span class="mono">+</span> ou <span class="mono">|</span> · XOR: <span class="mono">^</span> ou <span class="mono">⊕</span>
    ${this.cmp ? '' : '<button type="button" class="btn small ls-addg">Comparar com outra expressão</button>'}</p>
  <div class="err ls-err"></div>
  <div class="bits ls-in" role="group" aria-label="entradas"></div>
  <div class="readout ls-out"></div>
  <div class="sim-row" style="margin-top:.9rem"><div class="tt-wrap ls-tt"></div><div class="exprs ls-info" style="flex:1;min-width:15rem"></div></div>
  <div class="sim-msg ls-msg" aria-live="polite" hidden></div>
</div>`;
    const q = s => this.querySelector(s);
    this.$ = { f: q('.ls-f'), g: q('.ls-g'), err: q('.ls-err'), in: q('.ls-in'), out: q('.ls-out'), tt: q('.ls-tt'), info: q('.ls-info'), msg: q('.ls-msg') };
    this.$.f.addEventListener('input', () => this.update());
    this.$.g.addEventListener('input', () => this.update());
    const addg = q('.ls-addg');
    if (addg) addg.addEventListener('click', () => { this.cmp = true; q('.ls-grow').hidden = false; addg.hidden = true; if (!this.$.g.value) this.$.g.value = this.$.f.value; this.$.g.focus(); this.update(); });
    this.$.in.addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (!b) return; this.env[b.dataset.v] ^= 1; this.render(); });
    this.update();
  }
  uid(k) { if (!this._uid) this._uid = 'ls' + Math.random().toString(36).slice(2, 7); return this._uid + k; }
  update() {
    const f = parseSafe(this.$.f.value), g = this.cmp ? parseSafe(this.$.g.value) : { ast: null };
    const errs = [];
    if (f.err) errs.push('f: ' + f.err); if (this.cmp && this.$.g.value.trim() && g.err) errs.push('g: ' + g.err);
    this.$.err.textContent = errs.join(' · ');
    if (f.err) return;
    this.f = f.ast; this.g = this.cmp && !g.err && this.$.g.value.trim() ? g.ast : null;
    const vs = new Set(B.exprVars(this.f)); if (this.g) B.exprVars(this.g, vs);
    let vars = this.fixedVars ? this.fixedVars.slice() : B.sortVars(vs);
    for (const v of vs) if (!vars.includes(v)) vars.push(v);
    if (vars.length > 6) { this.$.err.textContent = 'Use no máximo 6 variáveis.'; return; }
    this.vars = vars;
    for (const v of vars) if (!(v in this.env)) this.env[v] = 0;
    this.ttf = B.truthTable(this.f, vars); this.ttg = this.g ? B.truthTable(this.g, vars) : null;
    this.render();
  }
  render() {
    if (!this.vars) return;
    const vars = this.vars, n = vars.length;
    const cur = vars.reduce((m, v) => (m << 1) | this.env[v], 0);
    this.$.in.innerHTML = vars.map(v => `<span class="cell">${K.bitBtn(this.env[v], `data-v="${v}" aria-label="entrada ${v}"`, K.sub(v))}</span>`).join('') || '<span class="hint">sem variáveis: a expressão é constante</span>';
    this.$.out.innerHTML = `<div><small>f</small><b>${this.ttf[cur]}</b></div>` + (this.ttg ? `<div><small>g</small><b>${this.ttg[cur]}</b></div>` : '');
    let t = `<table class="tt"><thead><tr><th>#</th>${vars.map(v => `<th>${K.sub(v)}</th>`).join('')}<th class="sep">f</th>${this.ttg ? '<th>g</th>' : ''}</tr></thead><tbody>`;
    const diff = [];
    for (let m = 0; m < (1 << n); m++) {
      const d = this.ttg && this.ttg[m] !== this.ttf[m]; if (d) diff.push(m);
      t += `<tr class="${m === cur ? 'cur' : ''}"><td class="muted">${m}</td>${m.toString(2).padStart(n, '0').split('').map(b => `<td>${b}</td>`).join('')}<td class="sep${this.ttf[m] ? ' one' : ''}${d ? ' diff' : ''}">${this.ttf[m]}</td>${this.ttg ? `<td class="${this.ttg[m] ? 'one' : ''}${d ? ' diff' : ''}">${this.ttg[m]}</td>` : ''}</tr>`;
    }
    this.$.tt.innerHTML = t + '</tbody></table>';
    const ones = [], zeros = [];
    this.ttf.forEach((v, m) => (v ? ones : zeros).push(m));
    const names = vars;
    let info = `<div><span class="k">f = Σm(…)</span><span class="v">Σm(${listStr(ones)})</span></div><div><span class="k">f = ΠM(…)</span><span class="v">ΠM(${listStr(zeros)})</span></div>`;
    if (n >= 1 && n <= 5 && ones.length && zeros.length) {
      const min = B.minimizeSOP(n, ones, []);
      info += `<div><span class="k">mínima (SOP)</span><span class="v">${K.sub(B.sopStr(min.best, names))}</span></div>`;
    }
    if (this.hasAttribute('verilog')) info += `<div><span class="k">em Verilog</span><code class="v">assign f = ${K.esc(show(this.f, 'verilog'))};</code></div>`;
    this.$.info.innerHTML = info;
    if (this.ttg) {
      this.$.msg.hidden = false;
      this.$.msg.className = 'sim-msg ls-msg ' + (diff.length ? 'no' : 'ok');
      this.$.msg.innerHTML = diff.length
        ? `<b>Diferentes.</b> f e g discordam na(s) linha(s) ${diff.slice(0, 8).join(', ')}${diff.length > 8 ? '…' : ''} (marcadas na tabela). Basta <b>uma</b> linha diferente para as expressões não serem equivalentes.`
        : `<b>Equivalentes:</b> as ${1 << n} linhas da tabela coincidem. Isso é uma prova completa (prova por tabela-verdade).`;
    } else this.$.msg.hidden = true;
  }
}

class TruthSim extends K.Base {
  connectedCallback() {
    if (this._init) return; this._init = true;
    const a = k => this.getAttribute(k);
    this.n = Math.min(4, Math.max(2, +a('vars') || 3));
    this.names = a('names') ? a('names').split(',').map(s => s.trim()) : B.defaultNames(this.n);
    this.allowDC = this.hasAttribute('dontcares');
    this.show = (a('show') || 'canon,min,nand').split(',');
    this.val = Array(1 << this.n).fill(0);
    const parse = s => String(s || '').split(/[\s,]+/).filter(Boolean).map(Number);
    parse(a('minterms')).forEach(m => { if (m < this.val.length) this.val[m] = 1; });
    parse(a('dontcares')).forEach(m => { if (m < this.val.length) this.val[m] = 2; });
    this.innerHTML = `<div class="sim truth-sim">
  <h3 class="sim-title">${K.esc(a('heading') || 'Da tabela-verdade à expressão')}</h3>
  <div class="sim-toolbar"><span class="hint">Clique na coluna f para trocar ${this.allowDC ? '0 → 1 → X' : '0 ↔ 1'}.</span>
    <button type="button" class="btn small ts-clear">Zerar</button></div>
  <div class="sim-row"><div class="tt-wrap ts-tt"></div><div class="exprs ts-info" style="flex:1;min-width:16rem"></div></div>
</div>`;
    this.$ = { tt: this.querySelector('.ts-tt'), info: this.querySelector('.ts-info') };
    this.$.tt.addEventListener('click', e => { const b = e.target.closest('button[data-m]'); if (!b) return; const m = +b.dataset.m; this.val[m] = (this.val[m] + 1) % (this.allowDC ? 3 : 2); this.render(); this.querySelector(`button[data-m="${m}"]`).focus(); });
    this.querySelector('.ts-clear').addEventListener('click', () => { this.val.fill(0); this.render(); });
    this.render();
  }
  render() {
    const n = this.n, N = 1 << n, nm = this.names;
    const ones = [], zeros = [], dcs = [];
    this.val.forEach((v, m) => (v === 1 ? ones : v === 2 ? dcs : zeros).push(m));
    let t = `<table class="tt"><thead><tr><th>#</th>${nm.map(v => `<th>${K.sub(v)}</th>`).join('')}<th class="sep">f</th><th>mintermo</th><th>maxtermo</th></tr></thead><tbody>`;
    for (let m = 0; m < N; m++) {
      const bits = m.toString(2).padStart(n, '0'), v = this.val[m];
      const mt = B.productStr(bits, nm), Mt = B.sumStr(bits, nm);
      t += `<tr><td class="muted">${m}</td>${bits.split('').map(b => `<td>${b}</td>`).join('')}<td class="sep"><button type="button" class="out${v === 1 ? ' one' : v === 2 ? ' dc' : ''}" data-m="${m}" aria-label="saída da linha ${m}: ${v === 2 ? 'irrelevante' : v}">${v === 2 ? 'X' : v}</button></td>` +
        `<td class="${v === 1 ? 'one' : 'muted'}">m${m} = ${K.sub(mt)}</td><td class="${v === 0 ? 'one' : 'muted'}">M${m} = ${K.sub(Mt)}</td></tr>`;
    }
    this.$.tt.innerHTML = t + '</tbody></table>';
    const dcTxt = dcs.length ? ` + d(${dcs.join(', ')})` : '';
    let info = `<div><span class="k">soma de mintermos</span><span class="v">f = Σm(${listStr(ones)})${dcTxt}</span></div>
      <div><span class="k">produto de maxtermos</span><span class="v">f = ΠM(${listStr(zeros)})${dcTxt}</span></div>`;
    const canonS = ones.length ? ones.map(m => B.productStr(m.toString(2).padStart(n, '0'), nm)).join(' + ') : '0';
    const canonP = zeros.length ? zeros.map(m => B.sumStr(m.toString(2).padStart(n, '0'), nm)).join('') : '1';
    if (this.show.includes('canon')) info += `<div><span class="k">SOP canônica</span><span class="v">${K.sub(canonS)}</span></div><div><span class="k">POS canônica</span><span class="v">${K.sub(canonP)}</span></div>`;
    if (this.show.includes('min') || this.show.includes('nand')) {
      const s = B.minimizeSOP(n, ones, dcs), p = B.minimizePOS(n, ones, dcs);
      if (this.show.includes('min')) info += `<div><span class="k">SOP mínima</span><span class="v hl">${K.sub(B.sopStr(s.best, nm))}</span></div><div><span class="k">POS mínima</span><span class="v hl">${K.sub(B.posStr(p.best, nm) || '1')}</span></div>` +
        `<div><span class="k">custo canônico → mínimo</span><span class="v">${ones.length} termos → ${s.terms} termo(s), ${s.lits} literal(is)</span></div>`;
      if (this.show.includes('nand') && s.best.length && ones.length + dcs.length < N) {
        // NAND-NAND: cada termo-produto vira um NAND; termo de 1 literal vira só o literal invertido
        const parts = s.best.map(c => { const t = B.productStr(c, nm); return B.literals(c) === 1 ? (t.endsWith("'") ? t.slice(0, -1) : t + "'") : `(${t})'`; });
        const nand = parts.length === 1 ? parts[0].replace(/^\((.*)\)'$/, "(($1)')'") : '(' + parts.join(' · ') + ")'";
        info += `<div><span class="k">só NAND (2 níveis)</span><span class="v">${K.sub(nand)}</span></div>`;
      }
    }
    this.$.info.innerHTML = info;
  }
}
K.define('logic-sim', LogicSim);
K.define('truth-sim', TruthSim);
LD.showExpr = show;
})();
