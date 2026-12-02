/*
 * <kmap-sim> — mapa de Karnaugh interativo (2 a 5 variáveis).
 *
 * Atributos:
 *   vars="4"                 número de variáveis (2..5)
 *   names="a,b,c,d"          nomes (padrão x1..xn; x1 é o bit mais significativo)
 *   minterms="1,3,5-7"       1s da função (em mode="pos" continua sendo a lista de 1s)
 *   dontcares="10-15"        irrelevantes (don't cares)
 *   mode="sop|pos"           agrupar 1s (soma de produtos) ou 0s (produto de somas)
 *   tool="edit|group"        ferramenta inicial
 *   exercise                 modo exercício: função sorteada, sem editar valores
 *   no-index                 esconde o número do mintermo nas células
 *   heading="..."            título do quadro
 *
 * Depende de js/lib/boolmin.js (LDAOC.bool).
 */
(function () {
'use strict';
const LD = window.LDAOC = window.LDAOC || {};
const COLORS = ['#e4572e', '#2e86ab', '#6a994e', '#a23b72', '#f18f01', '#5b5f97', '#c1121f', '#0f9d8a'];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// "1, 3, 5-7" -> {list:[1,3,5,6,7], bad:[...]}
function parseList(s, max) {
  const list = [], bad = [];
  for (const tok of String(s || '').split(/[\s,;]+/).filter(Boolean)) {
    const m = tok.match(/^(\d+)(?:(?:-|\.\.)(\d+))?$/);
    if (!m) { bad.push(tok); continue; }
    const a = +m[1], b = m[2] !== undefined ? +m[2] : a;
    if (a > b || b >= max) { bad.push(tok); continue; }
    for (let i = a; i <= b; i++) list.push(i);
  }
  return { list: [...new Set(list)].sort((x, y) => x - y), bad };
}
// [1,2,3,5] -> "1-3, 5" fica difícil de ler para iniciantes; usamos lista simples
const listStr = a => a.join(', ');

class KmapSim extends HTMLElement {
  connectedCallback() {
    if (this._init) return;
    if (!LD.bool) { this.textContent = 'Erro: boolmin.js não carregado.'; return; }
    this._init = true;
    const a = k => this.getAttribute(k);
    this.exercise = this.hasAttribute('exercise');
    this.mode = a('mode') === 'pos' ? 'pos' : 'sop';
    this.tool = this.exercise ? 'group' : (a('tool') === 'group' ? 'group' : 'edit');
    this.showIdx = !this.hasAttribute('no-index');
    this.lesson = a('lesson') || document.body.dataset.lesson || '';
    this.customNames = a('names') ? a('names').split(',').map(s => s.trim()).filter(Boolean) : null;
    this.build();
    const n = Math.min(5, Math.max(2, +a('vars') || 4));
    if (this.exercise && !a('minterms')) this.setN(n), this.randomize();
    else {
      const max = 1 << n;
      this.setN(n, parseList(a('minterms'), max).list, parseList(a('dontcares'), max).list);
    }
  }

  // ------------------------------------------------------------------ estrutura fixa
  build() {
    const head = this.getAttribute('heading') || (this.exercise ? 'Exercício: agrupe e confira' : 'Mapa de Karnaugh');
    this.innerHTML = `
<div class="sim kmap${this.showIdx ? '' : ' no-idx'}">
  <h3 class="sim-title">${esc(head)} <small class="k-sub"></small></h3>
  <div class="sim-toolbar">
    <label class="k-varsw">Variáveis <select class="k-vars">${[2, 3, 4, 5].map(v => `<option>${v}</option>`).join('')}</select></label>
    <span class="seg k-tool" role="group" aria-label="Ferramenta">
      <button type="button" data-tool="edit">Editar valores</button><button type="button" data-tool="group">Desenhar grupos</button></span>
    <span class="seg k-mode" role="group" aria-label="Forma">
      <button type="button" data-mode="sop" title="agrupar 1s">SOP (1s)</button><button type="button" data-mode="pos" title="agrupar 0s">POS (0s)</button></span>
    <label class="chk"><input type="checkbox" class="k-idx"${this.showIdx ? ' checked' : ''}> índices</label>
  </div>
  <div class="kmap-fn">
    <span class="k-fnlabel">f = Σm(</span><input class="k-list" aria-label="lista de mintermos" spellcheck="false">
    <span>) + d(</span><input class="k-dc dc" aria-label="lista de irrelevantes (don't cares)" spellcheck="false"><span>)</span>
    <button type="button" class="btn small k-apply">Aplicar</button>
    <button type="button" class="btn small k-rand">Função aleatória</button>
  </div>
  <div class="kmap-fntext mono" hidden></div>
  <div class="kmap-maps"></div>
  <div class="kmap-selbar">
    <span class="hint k-hint"></span>
    <button type="button" class="btn small primary k-form" hidden>Formar grupo</button>
    <button type="button" class="btn small k-unsel" hidden>Limpar seleção</button>
  </div>
  <ul class="kmap-groups" aria-label="Seus grupos"></ul>
  <p class="k-mine"></p>
  <div class="sim-toolbar">
    <button type="button" class="btn primary k-check">Conferir</button>
    <button type="button" class="btn k-sol">Solução mínima</button>
    <button type="button" class="btn k-clear">Apagar grupos</button>
    <button type="button" class="btn k-new" hidden>Nova função ▸</button>
  </div>
  <div class="sim-msg" aria-live="polite"></div>
  <div class="kmap-sol" hidden></div>
</div>`;
    const q = s => this.querySelector(s);
    this.$ = { maps: q('.kmap-maps'), groups: q('.kmap-groups'), msg: q('.sim-msg'), sol: q('.kmap-sol'), mine: q('.k-mine'),
      list: q('.k-list'), dc: q('.k-dc'), fnlabel: q('.k-fnlabel'), fntext: q('.kmap-fntext'), vars: q('.k-vars'),
      hint: q('.k-hint'), form: q('.k-form'), unsel: q('.k-unsel'), sub: q('.k-sub'), solBtn: q('.k-sol'), root: q('.kmap') };
    if (this.exercise) {
      q('.k-varsw').hidden = true; q('.k-tool').hidden = true; q('.kmap-fn').hidden = true;
      this.$.fntext.hidden = false; q('.k-new').hidden = false;
    }
    this.$.vars.addEventListener('change', () => { this.setN(+this.$.vars.value); if (this.exercise) this.randomize(); });
    q('.k-tool').addEventListener('click', e => { const b = e.target.closest('button'); if (b) this.setTool(b.dataset.tool); });
    q('.k-mode').addEventListener('click', e => { const b = e.target.closest('button'); if (b) this.setMode(b.dataset.mode); });
    q('.k-idx').addEventListener('change', e => this.$.root.classList.toggle('no-idx', !e.target.checked));
    q('.k-apply').addEventListener('click', () => this.applyInputs());
    [this.$.list, this.$.dc].forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); this.applyInputs(); } }));
    q('.k-rand').addEventListener('click', () => this.randomize());
    q('.k-new').addEventListener('click', () => this.randomize());
    this.$.form.addEventListener('click', () => this.formGroup());
    this.$.unsel.addEventListener('click', () => { this.sel.clear(); this.render(); });
    q('.k-check').addEventListener('click', () => this.check());
    this.$.solBtn.addEventListener('click', () => {
      // primeiro pedido sem nenhuma tentativa: incentiva a tentar antes de ver a resposta
      if (!this.showSol && !this.groups.length && !this.checkedOnce && !this.solNudged) {
        this.solNudged = true;
        this.say('Tente antes: marque pelo menos um grupo e clique em Conferir. Na prova não tem simulador. Se quiser ver a solução mesmo assim, clique de novo.', 'warn');
        return;
      }
      this.showSol = !this.showSol; this.render();
    });
    q('.k-clear').addEventListener('click', () => { this.groups = []; this.sel.clear(); this.say(''); this.render(); });
    this.$.groups.addEventListener('click', e => {
      const b = e.target.closest('button[data-del]'); if (!b) return;
      this.groups.splice(+b.dataset.del, 1); this.render();
    });
    // células: clique/arraste/teclado
    const maps = this.$.maps;
    maps.addEventListener('click', e => {
      const c = e.target.closest('.kcell'); if (!c || this.tool !== 'edit' || this.exercise) return;
      this.cycle(+c.dataset.m);
    });
    maps.addEventListener('pointerdown', e => {
      const c = e.target.closest('.kcell'); if (!c || this.tool !== 'group') return;
      e.preventDefault(); c.focus();
      const m = +c.dataset.m;
      this.paint = !this.sel.has(m);
      this.drag = true; this.applyPaint(m);
      try { maps.setPointerCapture(e.pointerId); } catch (_) { /* ok */ }
    });
    maps.addEventListener('pointermove', e => {
      if (!this.drag) return;
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const c = el && el.closest && el.closest('.kcell');
      if (c && this.contains(c)) this.applyPaint(+c.dataset.m);
    });
    const end = () => { this.drag = false; };
    maps.addEventListener('pointerup', end); maps.addEventListener('pointercancel', end);
    maps.addEventListener('keydown', e => this.onKey(e));
  }

  // ------------------------------------------------------------------ estado
  setN(n, ones, dcs) {
    this.n = n;
    this.L = LD.bool.kmapLayout(n);
    this.names = this.customNames && this.customNames.length === n ? this.customNames : LD.bool.defaultNames(n);
    this.val = new Array(1 << n).fill(0);
    (ones || []).forEach(m => { this.val[m] = 1; });
    (dcs || []).forEach(m => { this.val[m] = 2; });
    this.$.vars.value = String(n);
    this.focusM = this.L.cell(0, 0, 0);
    this.reset();
  }
  reset() {
    this.groups = []; this.sel = new Set(); this.showSol = false; this.checkedOnce = false; this.solNudged = false;
    this.say(''); this.syncInputs(); this.render();
  }
  get ones() { return this.val.map((v, i) => v === 1 ? i : -1).filter(i => i >= 0); }
  get zeros() { return this.val.map((v, i) => v === 0 ? i : -1).filter(i => i >= 0); }
  get dcs() { return this.val.map((v, i) => v === 2 ? i : -1).filter(i => i >= 0); }
  get targets() { return this.mode === 'pos' ? this.zeros : this.ones; }
  get forbidVal() { return this.mode === 'pos' ? 1 : 0; }
  solution() {
    return this.mode === 'pos' ? LD.bool.minimizePOS(this.n, this.ones, this.dcs) : LD.bool.minimizeSOP(this.n, this.ones, this.dcs);
  }
  setTool(t) { this.tool = t; this.sel.clear(); this.say(''); this.render(); }
  setMode(m) { if (m === this.mode) return; this.mode = m; this.groups = []; this.sel.clear(); this.showSol = false; this.say(''); this.syncInputs(); this.render(); }
  cycle(m) {
    this.val[m] = (this.val[m] + 1) % 3;
    if (this.groups.length) this.say('Os valores mudaram, então os grupos foram apagados.', 'warn');
    this.groups = []; this.showSol = false;
    this.syncInputs(); this.render(); this.focusCell(m);
  }
  syncInputs() {
    const list = this.mode === 'pos' ? this.zeros : this.ones;
    this.$.fnlabel.textContent = this.mode === 'pos' ? 'f = ΠM(' : 'f = Σm(';
    this.$.list.setAttribute('aria-label', this.mode === 'pos' ? 'lista de maxtermos (posições dos 0s)' : 'lista de mintermos (posições dos 1s)');
    this.$.list.value = listStr(list);
    this.$.dc.value = listStr(this.dcs);
    const vars = '(' + this.names.join(', ') + ')';
    const d = this.dcs.length ? ` + d(${listStr(this.dcs)})` : '';
    this.$.fntext.innerHTML = LD.bool.htmlVars(`f${vars} = ` + (this.mode === 'pos' ? `ΠM(${listStr(this.zeros)})` : `Σm(${listStr(this.ones)})`)) + esc(d);
    this.$.sub.textContent = `${this.n} variáveis · ${this.mode === 'pos' ? 'produto de somas (POS)' : 'soma de produtos (SOP)'}`;
  }
  applyInputs() {
    const max = 1 << this.n;
    const A = parseList(this.$.list.value, max), D = parseList(this.$.dc.value, max);
    const bad = A.bad.concat(D.bad);
    if (bad.length) { this.say(`Não entendi: ${esc(bad.join(' '))}. Use números de 0 a ${max - 1}, separados por vírgula (ou faixas como 4-7).`, 'no'); return; }
    const both = A.list.filter(m => D.list.includes(m));
    if (both.length) { this.say(`O(s) índice(s) ${both.join(', ')} aparece(m) nas duas listas.`, 'no'); return; }
    this.val = new Array(max).fill(this.mode === 'pos' ? 1 : 0);
    A.list.forEach(m => { this.val[m] = this.mode === 'pos' ? 0 : 1; });
    D.list.forEach(m => { this.val[m] = 2; });
    this.reset();
  }
  randomize() {
    const N = 1 << this.n;
    const useDc = this.n >= 3 && Math.random() < 0.5;
    for (let tries = 0; tries < 50; tries++) {
      this.val = Array.from({ length: N }, () => { const r = Math.random(); return useDc && r < 0.1 ? 2 : r < 0.55 ? 1 : 0; });
      const o = this.ones.length, z = this.zeros.length;
      if (o >= 2 && z >= 2) break;
    }
    this.reset();
  }

  // ------------------------------------------------------------------ grupos
  applyPaint(m) {
    if (this.paint) this.sel.add(m); else this.sel.delete(m);
    this.render();
  }
  formGroup() {
    const cells = [...this.sel].sort((a, b) => a - b);
    if (!cells.length) { this.say('Selecione células primeiro (clique ou arraste).', 'warn'); return; }
    const v = this.validate(cells);
    if (!v.ok) { this.say(v.msg, 'no'); return; }
    this.groups.push({ cells, cube: v.cube });
    this.sel.clear();
    this.say(`Grupo aceito: <b class="mono">${LD.bool.htmlVars(this.termStr(v.cube))}</b>`, 'ok');
    this.render();
  }
  validate(cells) {
    const B = LD.bool;
    const fb = this.forbidVal;
    const bad = cells.filter(m => this.val[m] === fb);
    if (bad.length) return { ok: false, msg: `O grupo contém ${fb === 0 ? '0' : '1'} (célula ${bad.join(', ')}). Em ${this.mode === 'pos' ? 'POS agrupamos só 0s' : 'SOP agrupamos só 1s'} (e, se ajudar, irrelevantes).` };
    const k = cells.length;
    if (k & (k - 1)) return { ok: false, msg: `Um grupo precisa ter 1, 2, 4, 8 ou 16 células — você selecionou ${k}.` };
    const cube = B.cubeFromSet(this.n, cells);
    if (!cube) return { ok: false, msg: 'Essas células não formam um retângulo de células adjacentes. Lembre que a borda “dá a volta” (esquerda ↔ direita, cima ↔ baixo), mas a diagonal não vale.' };
    if (!cells.some(m => this.val[m] !== 2)) return { ok: false, msg: 'Esse grupo só tem irrelevantes (X). Ele não cobre nenhum ' + (this.mode === 'pos' ? '0' : '1') + ', então só deixaria a expressão maior.' };
    if (this.groups.some(g => g.cube === cube)) return { ok: false, msg: 'Você já tem esse grupo.' };
    return { ok: true, cube };
  }
  termStr(cube) { return this.mode === 'pos' ? LD.bool.sumStr(cube, this.names) : LD.bool.productStr(cube, this.names); }
  exprStr(cubes) { return this.mode === 'pos' ? LD.bool.posStr(cubes, this.names) : LD.bool.sopStr(cubes, this.names); }
  groupFlags(sol) {
    const tg = new Set(this.targets);
    return this.groups.map((g, i) => {
      const prime = sol.allPrimes.includes(g.cube);
      const mine = g.cells.filter(m => tg.has(m));
      const redundant = mine.every(m => this.groups.some((h, j) => j !== i && h.cells.includes(m)));
      return { prime, redundant };
    });
  }
  check() {
    const sol = this.solution();
    const tg = this.targets;
    const covered = new Set(this.groups.flatMap(g => g.cells));
    const miss = tg.filter(m => !covered.has(m));
    const what = this.mode === 'pos' ? '0' : '1';
    let ok = false, msg;
    if (!tg.length) {
      ok = !this.groups.length;
      msg = `Não há nenhum ${what} para agrupar: f = ${this.mode === 'pos' ? '1' : '0'} (constante).`;
    } else if (miss.length) {
      msg = `Ainda falta cobrir ${miss.length === 1 ? 'a célula' : 'as células'} ${miss.join(', ')}. Todo ${what} precisa estar em pelo menos um grupo.`;
    } else {
      const terms = this.groups.length, lits = this.groups.reduce((s, g) => s + LD.bool.literals(g.cube), 0);
      const flags = this.groupFlags(sol);
      if (terms === sol.terms && lits === sol.lits) {
        ok = true;
        msg = `<b>Mínima!</b> ${terms} termo(s), ${lits} literal(is) — o mesmo custo da solução de Quine-McCluskey.` +
          (sol.covers.length > 1 ? ` Esta função tem ${sol.covers.length} soluções mínimas diferentes; a sua é uma delas.` : '');
      } else {
        const tips = [];
        const np = flags.map((f, i) => f.prime ? null : i + 1).filter(Boolean);
        const rd = flags.map((f, i) => f.redundant ? i + 1 : null).filter(Boolean);
        if (np.length) tips.push(`o(s) grupo(s) ${np.join(', ')} pode(m) crescer (não é implicante primo)`);
        if (rd.length) tips.push(`o(s) grupo(s) ${rd.join(', ')} é(são) redundante(s): tudo que ele cobre já está em outros grupos`);
        if (!tips.length) tips.push('tente outra escolha de grupos — às vezes começar pelos essenciais muda tudo');
        msg = `Cobre a função, mas não é mínima: você tem ${terms} termo(s)/${lits} literal(is); o mínimo é ${sol.terms}/${sol.lits}. Dica: ${tips.join('; ')}.`;
      }
    }
    this.say(msg, ok ? 'ok' : 'no');
    if (this.exercise && !this.checkedOnce && LD.progress && this.lesson) { LD.progress.quiz(this.lesson, ok); }
    this.checkedOnce = true;
    this.dispatchEvent(new CustomEvent('kmap-check', { detail: { ok }, bubbles: true }));
  }
  say(h, kind) { this.$.msg.className = 'sim-msg' + (kind ? ' ' + kind : ''); this.$.msg.innerHTML = h || (this.tool === 'group' ? 'Selecione células e clique em <b>Formar grupo</b> (ou tecle Enter).' : 'Clique numa célula para trocar o valor: 0 → 1 → X (irrelevante) → 0.'); }

  // ------------------------------------------------------------------ desenho
  neighbor(map, r, c, dr, dc) {
    const L = this.L;
    let nr = r + dr, nc = c + dc;
    if (nr < 0 || nr >= L.rows) { if (L.rows !== 4) return null; nr = (nr + 4) % 4; }
    if (nc < 0 || nc >= L.cols) { if (L.cols !== 4) return null; nc = (nc + 4) % 4; }
    return L.cell(map, nr, nc);
  }
  render() {
    const L = this.L, B = LD.bool, n = this.n;
    const sol = this.solution();
    const solGroups = this.showSol ? sol.best : [];
    const overlays = this.groups.map((g, i) => ({ set: new Set(g.cells), color: COLORS[i % COLORS.length], sol: false }))
      .concat(solGroups.map((cube, i) => ({ set: new Set(B.cubeMinterms(cube)), color: COLORS[(i + 3) % COLORS.length], sol: true })));
    const rowNames = this.names.slice(0, L.rowBits).join(''), colNames = this.names.slice(L.rowBits, L.rowBits + L.colBits).join('');
    const hv = B.htmlVars;
    let out = '';
    for (let map = 0; map < L.maps; map++) {
      out += `<div class="kmap-map">` + (L.maps > 1 ? `<h4>${hv(this.names[4])} = ${map}</h4>` : '');
      out += `<div class="kmap-grid${this.tool === 'group' ? ' drawing' : ''}" role="grid" style="grid-template-columns:auto repeat(${L.cols},var(--kc))">`;
      out += `<div class="kmap-corner" aria-hidden="true"><span class="rv">${hv(rowNames)}</span><span class="cv">${hv(colNames)}</span></div>`;
      for (let c = 0; c < L.cols; c++) out += `<div class="kmap-ch">${L.colCode(c)}</div>`;
      for (let r = 0; r < L.rows; r++) {
        out += `<div class="kmap-rh">${L.rowCode(r)}</div>`;
        for (let c = 0; c < L.cols; c++) {
          const m = L.cell(map, r, c), v = this.val[m];
          const vt = v === 1 ? '1' : v === 2 ? 'X' : '0';
          let ov = '';
          overlays.forEach((o, gi) => {
            if (!o.set.has(m)) return;
            const side = (dr, dc) => { const nb = this.neighbor(map, r, c, dr, dc); return nb === null || !o.set.has(nb) ? '2.5px' : '0'; };
            const inset = 2 + (gi % 6) * 3;
            ov += `<span class="gb${o.sol ? ' sol' : ''}" style="--gc:${o.color};inset:${inset}px;border-width:${side(-1, 0)} ${side(0, 1)} ${side(1, 0)} ${side(0, -1)}"></span>`;
          });
          const vr = r, vc = map * L.cols + c;
          out += `<button type="button" class="kcell${this.sel.has(m) ? ' sel' : ''}" data-m="${m}" data-vr="${vr}" data-vc="${vc}" tabindex="${m === this.focusM ? 0 : -1}"` +
            ` aria-label="célula ${m} (${B.toBits(m, n)}), valor ${v === 2 ? 'irrelevante' : v}${this.sel.has(m) ? ', selecionada' : ''}"` +
            ` aria-pressed="${this.tool === 'group' ? this.sel.has(m) : 'false'}"><span class="idx">${m}</span><span class="v ${v === 1 ? 'one' : v === 2 ? 'dc' : 'zero'}">${vt}</span>${ov}</button>`;
        }
      }
      out += `</div></div>`;
    }
    const hadFocus = this.contains(document.activeElement) && document.activeElement.classList.contains('kcell');
    this.$.maps.innerHTML = out;
    if (hadFocus) this.focusCell(this.focusM);

    // ferramentas
    this.querySelectorAll('.k-tool button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === this.tool)));
    this.querySelectorAll('.k-mode button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === this.mode)));
    const grouping = this.tool === 'group';
    this.$.form.hidden = !grouping; this.$.unsel.hidden = !grouping || !this.sel.size;
    this.$.form.disabled = !this.sel.size;
    this.$.hint.textContent = grouping
      ? (this.sel.size ? `${this.sel.size} célula(s) selecionada(s)` : 'Clique ou arraste sobre as células para selecionar.')
      : 'Ferramenta “Editar valores”: clique para alternar 0 → 1 → X.';
    if (!this.$.msg.textContent) this.say('');

    // lista de grupos
    const flags = this.groupFlags(sol);
    this.$.groups.innerHTML = this.groups.map((g, i) => {
      const f = flags[i];
      const tag = !f.prime ? '<span class="tag bad">pode crescer</span>' : f.redundant ? '<span class="tag bad">redundante</span>' : '<span class="tag">primo</span>';
      return `<li style="--gc:${COLORS[i % COLORS.length]}"><span class="sw"></span><span>${i + 1}. ${hv(this.termStr(g.cube))}</span>${tag}<button type="button" data-del="${i}" aria-label="apagar grupo ${i + 1}" title="apagar">×</button></li>`;
    }).join('');
    this.$.mine.innerHTML = this.groups.length ? `Sua expressão: <span class="mono">f = ${hv(this.exprStr(this.groups.map(g => g.cube)))}</span>` : '';

    // solução
    this.$.solBtn.textContent = this.showSol ? 'Esconder solução' : 'Solução mínima';
    this.$.sol.hidden = !this.showSol;
    if (this.showSol) {
      const isPos = this.mode === 'pos';
      const prm = sol.primes.map(p => {
        const ms = B.cubeMinterms(p);
        const ess = sol.essentials.includes(p);
        return `<li><span class="mono">${hv(this.termStr(p))}</span> cobre ${ms.join(', ')}${ess ? ' — <b>essencial</b>' : ''}</li>`;
      }).join('');
      const others = sol.covers.slice(1, 4).map(cv => `<li class="mono">f = ${hv(this.exprStr(cv))}</li>`).join('');
      this.$.sol.innerHTML = `<div>Expressão mínima (${isPos ? 'POS' : 'SOP'}): <span class="expr">f = ${hv(this.exprStr(sol.best))}</span></div>
        <div class="hint">${sol.terms} termo(s), ${sol.lits} literal(is). Grupos tracejados no mapa.</div>
        ${sol.covers.length > 1 ? `<div>Outras soluções com o mesmo custo (${sol.covers.length} no total):</div><ul>${others}</ul>` : ''}
        ${sol.primes.length ? `<div>${isPos ? 'Grupos primos de 0s' : 'Implicantes primos (prime implicants)'}:</div><ul>${prm}</ul>` : ''}`;
    }
  }
  focusCell(m) {
    this.focusM = m;
    this.$.maps.querySelectorAll('.kcell').forEach(c => { c.tabIndex = +c.dataset.m === m ? 0 : -1; });
    const el = this.$.maps.querySelector(`.kcell[data-m="${m}"]`);
    if (el) el.focus();
  }
  onKey(e) {
    const c = e.target.closest('.kcell'); if (!c) return;
    const m = +c.dataset.m;
    const mv = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (mv) {
      e.preventDefault();
      const vr = +c.dataset.vr + mv[0], vc = +c.dataset.vc + mv[1];
      const t = this.$.maps.querySelector(`.kcell[data-vr="${vr}"][data-vc="${vc}"]`);
      if (t) this.focusCell(+t.dataset.m);
      return;
    }
    if (this.tool === 'group') {
      if (e.key === ' ') { e.preventDefault(); this.focusM = m; this.paint = !this.sel.has(m); this.applyPaint(m); }
      else if (e.key === 'Enter') { e.preventDefault(); this.focusM = m; this.formGroup(); }
      else if (e.key === 'Escape') { this.sel.clear(); this.render(); }
    }
  }
}
if (!customElements.get('kmap-sim')) customElements.define('kmap-sim', KmapSim);
LD.kmapParseList = parseList;
})();
