/*
 * <rv-run> — roda um programa RISC-V instrução por instrução: linha atual, registradores, pilha, dados e console (ecall).
 * Exemplos em <script type="application/json">{"examples": {"nome": "código", ...}, "start": "nome"}</script>
 * Serviços de ecall (a7): 1 imprime inteiro (a0), 4 imprime texto (endereço em a0), 11 imprime caractere, 10 encerra.
 * Depende de simkit.js, rvasm.js e aoc.js.
 */
(function () {
'use strict';
const LD = window.LDAOC, K = LD.kit, A = LD.rvasm, C = LD.aoc;
const SP0 = 0x400, MAXSTEPS = 5000;

class RvRun extends K.Base {
  connectedCallback() {
    if (this._init) return; this._init = true;
    const J = K.readJSON(this) || {};
    this.examples = J.examples || { vazio: 'ebreak' };
    const start = J.start || Object.keys(this.examples)[0];
    this.innerHTML = `<div class="sim rv-run"><h3 class="sim-title">${K.esc(J.title || 'Rodando um programa, instrução por instrução')}</h3>
  <div class="sim-toolbar">
    <label>Exemplo <select class="rr-ex">${Object.keys(this.examples).map(k => `<option${k === start ? ' selected' : ''}>${K.esc(k)}</option>`).join('')}</select></label>
    <span class="sep"></span>
    <button type="button" class="btn small" data-act="reset" title="tecla R">⟲ Reiniciar</button>
    <button type="button" class="btn small" data-act="back" title="seta para a esquerda">◀ Voltar</button>
    <button type="button" class="btn small primary" data-act="step" title="seta para a direita">Passo ▶</button>
    <button type="button" class="btn small" data-act="run">Executar tudo ▶▶</button>
  </div>
  <div class="dpm-status rr-status" aria-live="polite"></div>
  <div class="rr-main">
    <div><b class="small">Programa</b><pre class="rr-list" aria-label="listagem; a linha da próxima instrução fica destacada"></pre></div>
    <div class="rr-side">
      <b class="small">Registradores <span class="muted">(em destaque: o que a última instrução mudou)</span></b><div class="dpm-regs rr-regs"></div>
      <div class="rr-mems"><div><b class="small">Pilha</b><div class="rr-stack mono small"></div></div><div><b class="small">Dados (.data)</b><div class="rr-data mono small"></div></div></div>
      <b class="small">Console</b><pre class="rr-out" aria-live="polite"></pre>
    </div>
  </div>
  <details class="dpm-more"><summary>Editar o código</summary>
    <div class="dpm-editor"><textarea class="dpm-src rr-src" spellcheck="false" aria-label="Código assembly RISC-V"></textarea>
      <div><button type="button" class="btn small primary" data-act="asm">Montar e reiniciar</button> <span class="hint">.text começa em 0x000, .data em 0x200, sp começa em 0x400. Termine com <code>ebreak</code> ou ecall 10.</span></div>
      <div class="dpm-errs rr-errs" aria-live="polite"></div></div>
  </details></div>`;
    const q = s => this.querySelector(s);
    this.$ = { list: q('.rr-list'), regs: q('.rr-regs'), stack: q('.rr-stack'), data: q('.rr-data'), out: q('.rr-out'), status: q('.rr-status'), src: q('.rr-src'), errs: q('.rr-errs'), ex: q('.rr-ex') };
    this.$.src.value = this.examples[start];
    this.addEventListener('click', e => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      ({ reset: () => this.reset(), back: () => this.back(), step: () => this.step(), run: () => this.run(), asm: () => this.assemble() })[b.dataset.act]();
    });
    this.$.ex.addEventListener('change', () => { this.$.src.value = this.examples[this.$.ex.value]; this.assemble(); });
    this.tabIndex = -1;
    this.addEventListener('keydown', e => {
      if (e.target.closest('textarea, select, input')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); this.step(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); this.back(); }
      else if (e.key === 'r' || e.key === 'R') this.reset();
    });
    this.assemble();
  }
  assemble() {
    const r = A.assemble(this.$.src.value);
    if (r.errors.length) { this.$.errs.innerHTML = r.errors.map(e => `linha ${e.line}: ${K.esc(e.msg)}`).join('<br>'); this.querySelector('details.dpm-more').open = true; return; }
    this.$.errs.textContent = ''; this.prog = r; this.lines = this.$.src.value.split('\n');
    this.reset();
  }
  reset() {
    this.M = A.Machine(this.prog.mem); this.M.x[2] = SP0;
    this.out = ''; this.done = null; this.hist = []; this.changed = new Set(); this.memChanged = new Set();
    this.render();
  }
  word(a) { const m = this.M.mem, i = ((a >>> 2) & 255) * 4; return m[i] | m[i + 1] << 8 | m[i + 2] << 16 | m[i + 3] << 24; }
  step(silent) {
    const M = this.M; if (this.done) { if (!silent) this.render(); return false; }
    if (this.hist.length > 3000) this.hist.shift();
    this.hist.push({ mem: M.mem.slice(), x: M.x.slice(), pc: M.pc, out: this.out, instrs: M.instrs, halted: M.halted });
    const before = M.x.slice(), memBefore = M.mem.slice(), pc = M.pc, w = this.word(pc) >>> 0;
    if (w === 0x73) { // ecall
      const a7 = M.x[17], a0 = M.x[10];
      if (a7 === 1) this.out += a0;
      else if (a7 === 11) this.out += String.fromCharCode(a0 & 255);
      else if (a7 === 4) { let s = '', a = a0; for (let k = 0; k < 200; k++) { const c = M.mem[a & 1023]; if (!c) break; s += String.fromCharCode(c); a++; } this.out += s; }
      else if (a7 === 10) this.done = 'programa encerrado (ecall 10)';
      else this.done = `ecall com a7 = ${a7}: serviço não suportado aqui`;
      M.pc = (pc + 4) | 0; M.instrs++;
    } else {
      M.step();
      if (M.halted) this.done = M.halted.startsWith('ebreak') ? 'chegou ao ebreak: fim' : M.halted;
    }
    this.changed = new Set(); for (let i = 1; i < 32; i++) if (before[i] !== M.x[i]) this.changed.add(i);
    this.memChanged = new Set(); for (let a = 0; a < 1024; a += 4) for (let k = 0; k < 4; k++) if (memBefore[a + k] !== M.mem[a + k]) this.memChanged.add(a);
    this.lastPC = pc;
    if (!silent) this.render();
    return true;
  }
  back() {
    const s = this.hist.pop(); if (!s) return;
    const M = this.M; M.mem.set(s.mem); M.x.set(s.x); M.pc = s.pc; M.instrs = s.instrs; M.halted = s.halted;
    this.out = s.out; this.done = null; this.changed = new Set(); this.memChanged = new Set(); this.render();
  }
  run() {
    let n = 0; while (!this.done && n < MAXSTEPS) { this.step(true); n++; }
    if (!this.done) this.done = `parei depois de ${MAXSTEPS} instruções (laço infinito?)`;
    this.render();
  }
  render() {
    const M = this.M, ln = this.prog.pcLine[M.pc], last = this.prog.pcLine[this.lastPC];
    this.$.list.innerHTML = this.lines.map((s, i) => `<span class="rr-line${i + 1 === ln && !this.done ? ' cur' : ''}${i + 1 === last && this.hist.length ? ' last' : ''}">${K.esc(s) || ' '}</span>`).join('');
    const cur = this.$.list.querySelector('.cur'); if (cur && this.isConnected) { const L = this.$.list; const top = cur.offsetTop - L.offsetTop; if (top < L.scrollTop || top > L.scrollTop + L.clientHeight - 20) L.scrollTop = top - 40; }
    this.$.status.innerHTML = `<span>PC = <b>0x${C.hex(M.pc, 3)}</b></span><span>instruções executadas: <b>${M.instrs}</b></span>` +
      (this.done ? `<span class="${/fim|encerrado/.test(this.done) ? 'ok' : 'bad'}">${K.esc(this.done)}</span>` : '');
    this.$.regs.innerHTML = Array.from({ length: 32 }, (_, i) => `<span class="${this.changed.has(i) ? 'chg' : ''}"><i>x${i} ${A.ABI[i]}</i>${M.x[i]}</span>`).join('');
    const sp = M.x[2] >>> 0, rows = [];
    const low = Math.max(Math.min(sp, SP0) - 8, SP0 - 4 * 24);
    for (let a = SP0 - 4; a >= low && a >= 0x200; a -= 4)
      rows.push(`<div class="${a >= sp ? 'used' : 'free'}${this.memChanged.has(a) ? ' chg' : ''}">0x${C.hex(a, 3)}: ${a >= sp ? this.word(a) : '·'}${a === sp ? ' ← sp' : ''}</div>`);
    this.$.stack.innerHTML = (sp === SP0 ? '<div class="muted">vazia (sp = 0x400)</div>' : '') + rows.join('');
    const dEnd = Math.min(Math.max(this.prog.dataEnd, 0x200), 0x240), drows = [];
    for (let a = 0x200; a < dEnd; a += 4) drows.push(`<div class="${this.memChanged.has(a) ? 'chg' : ''}">0x${C.hex(a, 3)}: ${this.word(a)}</div>`);
    this.$.data.innerHTML = drows.join('') || '<div class="muted">sem .data</div>';
    this.$.out.textContent = this.out || ' ';
  }
}
K.define('rv-run', RvRun);
})();
