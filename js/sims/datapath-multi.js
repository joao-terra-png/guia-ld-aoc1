/*
 * <datapath-multi> — processador RISC-V multiciclo do lab (riscvmulti.sv), ciclo a ciclo.
 *
 * Atributos:
 *   program="nome"     exemplo inicial (soma, memoria, laco, desvio) — ou coloque o código
 *                      dentro de <script type="text/plain"> como filho do elemento
 *   compact            esconde editor e memória (para usar no meio do texto)
 *
 * Depende de js/lib/rvasm.js (montador) e js/lib/multicycle.js (modelo).
 */
(function () {
'use strict';
const LD = window.LDAOC = window.LDAOC || {};
const NS = 'http://www.w3.org/2000/svg';
const hex = v => '0x' + (v >>> 0).toString(16).padStart(8, '0');
const hexs = v => '0x' + (v >>> 0).toString(16);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const EXAMPLES = {
  soma: { title: 'Soma simples (4 ciclos cada)', src:
`# três instruções de ULA e um ebreak
    addi t0, zero, 20     # t0 = 20
    addi t1, zero, 22     # t1 = 22
    add  t2, t0, t1       # t2 = 42
    ebreak` },
  memoria: { title: 'Load e store (6 e 5 ciclos)', src:
`# lê dois números da memória, soma e guarda
    la   s0, dados        # s0 = 0x200
    lw   t0, 0(s0)        # 6 ciclos
    lw   t1, 4(s0)
    add  t2, t0, t1
    sw   t2, 8(s0)        # 5 ciclos
    lb   t3, 1(s0)        # carrega só um byte
    ebreak
.data
dados: .word 100, 0x00ABCDEF, 0` },
  laco: { title: 'Laço (desvio para trás)', src:
`# soma 1 + 2 + 3 + 4 em a0
    addi a0, zero, 0
    addi t0, zero, 4
laco:
    add  a0, a0, t0
    addi t0, t0, -1
    bne  t0, zero, laco
    ebreak` },
  desvio: { title: 'jal, jalr, lui e auipc', src:
`# chamada de função e instruções do tipo U
    lui   s1, 0x12345     # s1 = 0x12345000
    auipc s2, 0           # s2 = PC desta instrução
    addi  a0, zero, 7
    jal   ra, dobro       # ra = PC + 4
    ebreak
dobro:
    add   a0, a0, a0
    jalr  zero, 0(ra)     # volta (ret)` }
};

// ------------------------------------------------------------------ geometria do desenho
const BLOCKS = {
  pcnext: { x: 50, y: 118, w: 80, h: 34, t: 'PCNext', s: 'mux' },
  pc: { x: 60, y: 210, w: 62, h: 60, t: 'PC', reg: true },
  amux: { x: 150, y: 210, w: 36, h: 80, t: 'mux', s: 'Address', mux: true },
  mem: { x: 212, y: 180, w: 120, h: 150, t: 'Memória', s: 'síncrona (1 KB)' },
  pc4: { x: 160, y: 40, w: 72, h: 40, t: 'PC + 4' },
  pct: { x: 258, y: 40, w: 90, h: 40, t: 'PC + imm', s: 'PCTarget' },
  instr: { x: 372, y: 118, w: 70, h: 44, t: 'instr', reg: true },
  lalign: { x: 372, y: 380, w: 92, h: 40, t: 'alinha load', s: 'lb/lh/lw' },
  dec: { x: 482, y: 28, w: 140, h: 82, t: 'Decodificação', s: 'opcode, rs1, rs2, rd, imm' },
  rf: { x: 482, y: 170, w: 140, h: 170, t: 'Banco de', t2: 'registradores' },
  rs1: { x: 652, y: 190, w: 56, h: 36, t: 'rs1', reg: true },
  rs2: { x: 652, y: 280, w: 56, h: 36, t: 'rs2', reg: true },
  srcb: { x: 737, y: 278, w: 26, h: 72, t: 'B', mux: true },
  alu: { x: 792, y: 180, w: 70, h: 160, t: 'ULA', alu: true },
  lsa: { x: 792, y: 430, w: 90, h: 46, t: 'rs1 + imm', s: 'LoadStoreAddress' },
  salign: { x: 212, y: 466, w: 120, h: 40, t: 'alinha store', s: 'sb/sh/sw' },
  wb: { x: 900, y: 150, w: 30, h: 230, t: 'WB', mux: true }
};
// fios: pontos, rótulo (posição + chave do valor)
const WIRES = [
  { id: 'pc_amux', p: [[122, 235], [150, 235]] },
  { id: 'amux_mem', p: [[186, 250], [212, 250]], lab: [188, 244, 'Address'] },
  { id: 'lsa_amux', p: [[837, 476], [837, 522], [140, 522], [140, 272], [150, 272]], lab: [520, 516, 'LoadStoreAddress'] },
  { id: 'mem_rd', p: [[332, 232], [352, 232]], lab: [336, 226, 'ReadData', 'short'] },
  { id: 'rd_instr', p: [[352, 232], [352, 140], [372, 140]] },
  { id: 'rd_lalign', p: [[352, 232], [352, 400], [372, 400]] },
  { id: 'instr_dec', p: [[442, 140], [462, 140], [462, 70], [482, 70]], lab: [446, 132, 'instr', 'short'] },
  { id: 'dec_rs1id', p: [[520, 110], [520, 170]] },
  { id: 'dec_rs2id', p: [[552, 110], [552, 170]] },
  { id: 'dec_rdid', p: [[590, 110], [590, 170]] },
  { id: 'rf_rs1', p: [[622, 208], [652, 208]] },
  { id: 'rf_rs2', p: [[622, 298], [652, 298]] },
  { id: 'rs1_alu', p: [[708, 208], [792, 208]], lab: [712, 202, 'SrcA'] },
  { id: 'rs2_srcb', p: [[708, 298], [737, 298]] },
  { id: 'imm_srcb', p: [[622, 92], [727, 92], [727, 332], [737, 332]], lab: [640, 86, 'imm'] },
  { id: 'srcb_alu', p: [[763, 314], [792, 314]], lab: [765, 308, 'SrcB', 'short'] },
  { id: 'alu_wb', p: [[862, 260], [900, 260]], lab: [864, 254, 'ALUResult', 'short'] },
  { id: 'lalign_wb', p: [[464, 400], [886, 400], [886, 352], [900, 352]], lab: [520, 394, 'LOAD_data'] },
  { id: 'pc4_wb', p: [[884, 172], [900, 172]], stub: [880, 176, 'PC+4'] },
  { id: 'pct_wb', p: [[884, 198], [900, 198]], stub: [880, 202, 'PCTarget'] },
  { id: 'uimm_wb', p: [[884, 224], [900, 224]], stub: [880, 228, 'Uimm'] },
  { id: 'wb_rf', p: [[930, 265], [955, 265], [955, 538], [470, 538], [470, 318], [482, 318]], lab: [600, 532, 'writeBackData'] },
  { id: 'rs1_lsa', p: [[778, 208], [778, 446], [792, 446]] },
  { id: 'imm_lsa', p: [[727, 332], [727, 464], [792, 464]] },
  { id: 'rs2_salign', p: [[716, 298], [716, 486], [332, 486]], lab: [560, 480, 'rs2'] },
  { id: 'salign_mem', p: [[212, 486], [196, 486], [196, 308], [212, 308]], lab: [200, 458, 'WriteData', 'v'] },
  { id: 'pc_adders', p: [[122, 225], [140, 225], [140, 60], [160, 60]] },
  { id: 'pc_pct', p: [[140, 60], [140, 24], [276, 24], [276, 40]] },
  { id: 'imm_pct', p: [[482, 50], [348, 50]] },
  { id: 'pc4_next', p: [[196, 80], [196, 100], [70, 100], [70, 118]] },
  { id: 'pct_next', p: [[303, 80], [303, 108], [90, 108], [90, 118]] },
  { id: 'alu_next', p: [[876, 260], [876, 12], [112, 12], [112, 118]] },
  { id: 'next_pc', p: [[91, 152], [91, 210]], lab: [96, 186, 'PCNext', 'short'] }
];

class DatapathMulti extends HTMLElement {
  connectedCallback() {
    if (this._init) return;
    if (!LD.rvasm || !LD.multi) { this.textContent = 'Erro: rvasm.js/multicycle.js não carregados.'; return; }
    this._init = true;
    const inline = this.querySelector('script[type="text/plain"]');
    const startSrc = inline ? inline.textContent.replace(/^\n/, '') : (EXAMPLES[this.getAttribute('program')] || EXAMPLES.soma).src;
    this.compact = this.hasAttribute('compact');
    this.build(startSrc);
    this.assemble();
  }

  build(src) {
    const ex = Object.entries(EXAMPLES).map(([k, v]) => `<option value="${k}">${esc(v.title)}</option>`).join('');
    this.innerHTML = `
<div class="sim dpm">
  <h3 class="sim-title">Multiciclo do lab <small>riscvmulti.sv · 7 estados</small></h3>
  <div class="dpm-ctl" role="toolbar" aria-label="Controles da simulação">
    <button type="button" class="btn small" data-act="reset" title="Reiniciar (R)">⟲ Reiniciar</button>
    <button type="button" class="btn small" data-act="back" title="Ciclo anterior (←)">◀ Ciclo</button>
    <button type="button" class="btn small primary" data-act="tick" title="Próximo ciclo (→)">Ciclo ▶</button>
    <button type="button" class="btn small" data-act="instr" title="Até o fim da instrução (Shift+→)">Instrução ⏭</button>
    <button type="button" class="btn small" data-act="run" title="Executar até o ebreak">Executar tudo ⏩</button>
    <span class="hint">teclas: ← → (Shift+→ = instrução)</span>
  </div>
  <div class="dpm-status" aria-live="polite"></div>
  <div class="dpm-now"></div>
  <div class="dpm-layout" style="margin-top:.7rem">
    <svg class="dpm-svg" viewBox="0 0 980 550" role="img" aria-label="Caminho de dados do processador multiciclo; os blocos e fios usados no ciclo atual ficam destacados."></svg>
    <div class="dpm-side">
      <div><b style="font-size:.9rem">Máquina de estados</b><svg class="dpm-fsm" viewBox="0 0 280 300" role="img" aria-label="Diagrama de estados do controle"></svg></div>
      <div><p class="dpm-explain" aria-live="polite" style="margin-top:0"></p><b style="font-size:.9rem">Sinais agora</b><div class="dpm-sig mono small"></div></div>
    </div>
  </div>
  <h4 style="margin:1rem 0 .4rem">Ciclo a ciclo</h4>
  <div class="dpm-tablewrap"><table class="dpm-table"><thead><tr><th>ciclo</th><th>estado</th><th>instrução</th><th>Address</th><th>MemWrite</th><th>WriteData</th><th>writeBackEn</th><th>writeBackData</th></tr></thead><tbody></tbody></table></div>
  <details class="dpm-more" open><summary>Registradores e memória</summary>
    <div class="dpm-regs"></div>
    <div class="dpm-mem mono small" style="margin-top:.6rem"></div>
  </details>
  <details class="dpm-more"${this.compact ? '' : ' open'}><summary>Programa (edite e monte)</summary>
    <div class="dpm-editor">
      <label>Exemplo: <select class="dpm-ex"><option value="">— escolher —</option>${ex}</select></label>
      <textarea class="dpm-src" spellcheck="false" aria-label="Código assembly RISC-V"></textarea>
      <div><button type="button" class="btn small primary" data-act="asm">Montar e reiniciar</button> <span class="hint">.text começa em 0x000 e .data em 0x200; termine com <code>ebreak</code>.</span></div>
      <div class="dpm-errs" aria-live="polite"></div>
    </div>
  </details>
  <details class="dpm-more"><summary>Comparação: lab × slides × monociclo</summary><div class="dpm-cmp"></div></details>
</div>`;
    const q = s => this.querySelector(s);
    this.$ = { svg: q('.dpm-svg'), fsm: q('.dpm-fsm'), status: q('.dpm-status'), now: q('.dpm-now'), explain: q('.dpm-explain'),
      sig: q('.dpm-sig'), tbody: q('tbody'), wrap: q('.dpm-tablewrap'), regs: q('.dpm-regs'), mem: q('.dpm-mem'),
      src: q('.dpm-src'), errs: q('.dpm-errs'), cmp: q('.dpm-cmp'), ex: q('.dpm-ex') };
    this.$.src.value = src;
    this.drawStatic();
    this.addEventListener('click', e => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      ({ reset: () => this.reset(), back: () => this.back(), tick: () => this.tick(), instr: () => this.stepInstr(), run: () => this.runAll(), asm: () => this.assemble() })[b.dataset.act]();
    });
    this.$.ex.addEventListener('change', () => { const v = this.$.ex.value; if (v) { this.$.src.value = EXAMPLES[v].src; this.assemble(); } });
    this.tabIndex = -1;
    this.addEventListener('keydown', e => {
      if (e.target.closest('textarea, select, input')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); e.shiftKey ? this.stepInstr() : this.tick(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); this.back(); }
      else if (e.key === 'r' || e.key === 'R') this.reset();
    });
  }

  // ------------------------------------------------------------------ simulação
  assemble() {
    const r = LD.rvasm.assemble(this.$.src.value);
    if (r.errors.length) {
      this.$.errs.innerHTML = r.errors.map(e => `linha ${e.line}: ${esc(e.msg)}`).join('<br>');
      return false;
    }
    this.$.errs.textContent = '';
    this.prog = r;
    this.lines = this.$.src.value.split('\n');
    this.reset();
    return true;
  }
  reset() {
    this.cpu = LD.multi.createMulti(this.prog.mem);
    this.snaps = []; this.rows = []; this.tally = {};
    this.render();
  }
  asmAt(pc) {
    const ln = this.prog.pcLine[pc];
    if (!ln) return '?';
    return (this.lines[ln - 1] || '').replace(/#.*$/, '').replace(/^\s*\w+:\s*/, '').trim() || '?';
  }
  snapshot() {
    const c = this.cpu;
    return { mem: c.mem.slice(), regs: c.regs.slice(), PC: c.PC, instr: c.instr, rs1: c.rs1, rs2: c.rs2, state: c.state, ReadData: c.ReadData,
      halt: c.halt, cycle: c.cycle, instrs: c.instrs, instrStart: c.instrStart, lastWrite: c.lastWrite, lastRegWrite: c.lastRegWrite,
      rows: this.rows.length, tally: JSON.parse(JSON.stringify(this.tally)), curPC: this.curPC };
  }
  restore(s) {
    const c = this.cpu;
    c.mem.set(s.mem); c.regs.set(s.regs);
    Object.assign(c, { PC: s.PC, instr: s.instr, rs1: s.rs1, rs2: s.rs2, state: s.state, ReadData: s.ReadData, halt: s.halt, cycle: s.cycle,
      instrs: s.instrs, instrStart: s.instrStart, lastWrite: s.lastWrite, lastRegWrite: s.lastRegWrite });
    this.rows.length = s.rows; this.tally = s.tally; this.curPC = s.curPC;
  }
  // pc da instrução em andamento (o PC muda em EXECUTE, então guardamos no FETCH)
  get instrPC() { return this.cpu.state <= 2 ? this.cpu.PC : this.curPC; }
  tick(silent) {
    const c = this.cpu;
    if (c.halt) { if (!silent) this.render(); return false; }
    if (this.snaps.length > 4000) this.snaps.shift();
    this.snaps.push(this.snapshot());
    if (c.state === 0) this.curPC = c.PC;
    const pc = this.instrPC;
    const sg = c.signals();
    const asm = c.state <= 1 ? '(buscando)' : this.asmAt(pc);
    this.rows.push({ cycle: c.cycle, state: sg.stateName, asm, Address: sg.Address, MemWrite: sg.MemWrite, WriteData: sg.WriteData,
      writeBackEn: sg.writeBackEn, writeBackData: sg.writeBackData, rd: sg.rdId });
    const beforeInstrs = c.instrs, startC = c.instrStart;
    c.tick();
    if (c.instrs > beforeInstrs) {
      const k = this.kind(sg);
      this.tally[k] = this.tally[k] || { n: 0, cyc: 0 };
      this.tally[k].n++; this.tally[k].cyc += c.cycle - startC;
    }
    if (!silent) this.render();
    return true;
  }
  back() { const s = this.snaps.pop(); if (!s) return; this.restore(s); this.render(); }
  stepInstr() {
    let guard = 0;
    do { if (!this.tick(true)) break; } while (this.cpu.state !== 0 && !this.cpu.halt && guard++ < 10);
    this.render();
  }
  runAll() {
    let guard = 0;
    while (!this.cpu.halt && guard++ < 20000) this.tick(true);
    this.render();
    if (!this.cpu.halt) this.$.errs.textContent = 'Parei depois de 20 000 ciclos: o programa tem um laço sem fim ou falta o ebreak?';
  }
  kind(sg) {
    if (sg.isLoad) return 'load'; if (sg.isStore) return 'store'; if (sg.isBranch) return 'branch';
    if (sg.isJAL) return 'jal'; if (sg.isJALR) return 'jalr'; if (sg.isLUI) return 'lui'; if (sg.isAUIPC) return 'auipc';
    if (sg.isALUreg) return 'R'; if (sg.isALUimm) return 'I'; return 'sistema';
  }

  // ------------------------------------------------------------------ desenho fixo
  drawStatic() {
    const svg = this.$.svg;
    let h = `<defs><marker id="dpm-ar" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L8,4 L0,8 z" fill="context-stroke"/></marker></defs>`;
    for (const w of WIRES) {
      h += `<polyline class="w" data-w="${w.id}" points="${w.p.map(p => p.join(',')).join(' ')}" marker-end="url(#dpm-ar)"/>`;
      if (w.stub) h += `<text class="wl" data-wl="${w.id}" x="${w.stub[0]}" y="${w.stub[1]}" text-anchor="end">${w.stub[2]}</text>`;
      if (w.lab) h += `<text class="wl" data-wl="${w.id}" x="${w.lab[0]}" y="${w.lab[1]}"${w.lab[3] === 'v' ? ` transform="rotate(-90 ${w.lab[0]} ${w.lab[1]})"` : ''}>${w.lab[3] === 'short' ? '' : w.lab[2] + ' '}<tspan class="val" data-val="${w.lab[2]}"></tspan></text>`;
    }
    for (const [id, b] of Object.entries(BLOCKS)) {
      let shape;
      if (b.mux) shape = `<path d="M${b.x},${b.y} L${b.x + b.w},${b.y + 10} L${b.x + b.w},${b.y + b.h - 10} L${b.x},${b.y + b.h} Z"/>`;
      else if (b.alu) shape = `<path d="M${b.x},${b.y} L${b.x + b.w},${b.y + 40} L${b.x + b.w},${b.y + b.h - 40} L${b.x},${b.y + b.h} L${b.x},${b.y + b.h / 2 + 14} L${b.x + 14},${b.y + b.h / 2} L${b.x},${b.y + b.h / 2 - 14} Z"/>`;
      else shape = `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="${b.reg ? 2 : 7}"/>`;
      const cx = b.x + b.w / 2;
      let txt;
      if (b.mux) txt = `<text class="bs" x="${cx}" y="${b.y - 4}">${b.s || ''}</text>`;
      else if (b.alu) txt = `<text class="bt" x="${cx + 8}" y="${b.y + b.h / 2 - 22}">${b.t}</text><text class="bv" data-bv="${id}" x="${cx + 8}" y="${b.y + b.h / 2 + 34}"></text>`;
      else txt = `<text class="bt" x="${cx}" y="${b.y + (b.h > 60 ? 24 : b.h / 2 - 1)}">${b.t}</text>` + (b.t2 ? `<text class="bt" x="${cx}" y="${b.y + 40}">${b.t2}</text>` : '') +
        (b.s ? `<text class="bs" x="${cx}" y="${b.y + (b.h > 60 ? 40 : b.h / 2 + 12)}">${b.s}</text>` : '') +
        `<text class="bv" data-bv="${id}" x="${cx}" y="${b.y + (b.h > 60 ? b.h - 14 : b.s ? b.h + 13 : b.h - 4)}"></text>`;
      h += `<g class="blk${b.reg ? ' reg' : ''}" data-b="${id}">${shape}${txt}${b.reg ? `<path d="M${b.x + b.w / 2 - 6},${b.y + b.h} l6,-7 l6,7" style="fill:none"/>` : ''}</g>`;
    }
    // rótulos de controle
    h += `<text class="ctl" data-ctl="MemWrite" x="236" y="174">MemWrite</text>`;
    h += `<text class="ctl" data-ctl="writeBackEn" x="552" y="356" text-anchor="middle"></text>`;
    h += `<text class="ctl" data-ctl="amux" x="168" y="306" text-anchor="middle"></text>`;
    h += `<text class="ctl" data-ctl="srcb" x="750" y="364" text-anchor="middle"></text>`;
    h += `<text class="ctl" data-ctl="wb" x="915" y="394" text-anchor="middle"></text>`;
    h += `<text class="ctl" data-ctl="next" x="16" y="140" text-anchor="start"></text>`;
    h += `<text class="wl" x="522" y="166" text-anchor="middle">rs1</text><text class="wl" x="554" y="166" text-anchor="middle">rs2</text><text class="wl" x="592" y="166" text-anchor="middle">rd</text>`;
    svg.innerHTML = h;
    // FSM
    const S = [
      ['FETCH_INSTR', 20, 14], ['WAIT_INSTR', 20, 74], ['FETCH_REGS', 20, 134], ['EXECUTE', 20, 194],
      ['LOAD', 160, 134], ['WAIT_DATA', 160, 74], ['STORE', 160, 254]
    ];
    const T = [
      ['F-W', 'M75,44 V74', ''], ['W-R', 'M75,104 V134', ''], ['R-E', 'M75,164 V194', ''],
      ['E-F', 'M20,209 H8 V29 H20', 'outras', 12, 120],
      ['E-L', 'M130,202 L160,156', 'load', 138, 172], ['E-S', 'M130,216 L160,264', 'store', 128, 248],
      ['L-WD', 'M215,134 V104', ''], ['WD-F', 'M215,74 V24 H130', '', 0, 0], ['S-F', 'M270,269 H274 V18 H130', '', 0, 0]
    ];
    let f = '';
    for (const t of T) f += `<path class="tr" data-t="${t[0]}" d="${t[1]}" marker-end="url(#dpm-ar)"/>` + (t[2] ? `<text class="tl" data-tl="${t[0]}" x="${t[3]}" y="${t[4]}">${t[2]}</text>` : '');
    for (const [n, x, y] of S) f += `<g class="st" data-s="${n}"><rect x="${x}" y="${y}" width="110" height="30" rx="15"/><text x="${x + 55}" y="${y + 19}">${n}</text></g>`;
    f += `<text class="tl" x="20" y="292">4 ciclos: ULA, desvio, jal, jalr, lui, auipc</text><text class="tl" x="20" y="280">load 6 · store 5</text>`;
    this.$.fsm.innerHTML = f;
  }

  // ------------------------------------------------------------------ desenho dinâmico
  render() {
    const c = this.cpu, sg = c.signals(), st = c.state;
    const F = st === 0, W = st === 1, R = st === 2, E = st === 3, L = st === 4, WD = st === 5, ST = st === 6;
    const fetched = st >= 2;
    const d = fetched ? sg : {};
    const useRs2 = d.isALUreg || d.isBranch;
    const ldst = d.isLoad || d.isStore;
    const pcSel = (d.isBranch && sg.takeBranch) || d.isJAL ? 'PCTarget' : d.isJALR ? 'ULA' : 'PC+4';
    const on = {
      pc_amux: F || W, amux_mem: F || W || L || ST, lsa_amux: L || ST, mem_rd: W || WD, rd_instr: W, rd_lalign: WD,
      instr_dec: R || E || L || WD || ST, dec_rs1id: R, dec_rs2id: R, dec_rdid: sg.writeBackEn === 1 && fetched, rf_rs1: R, rf_rs2: R,
      rs1_alu: E && !d.isSYSTEM && !d.isLUI && !d.isAUIPC && !d.isJAL, rs2_srcb: E && useRs2, imm_srcb: E && (d.isALUimm || d.isJALR),
      srcb_alu: E && (d.isALUreg || d.isALUimm || d.isBranch || d.isJALR),
      alu_wb: E && (d.isALUreg || d.isALUimm), lalign_wb: WD, pc4_wb: E && (d.isJAL || d.isJALR), pct_wb: E && d.isAUIPC, uimm_wb: E && d.isLUI,
      wb_rf: sg.writeBackEn === 1 && fetched, rs1_lsa: (E && ldst) || L || ST, imm_lsa: (E && ldst) || L || ST,
      rs2_salign: ST, salign_mem: ST, pc_adders: E && !d.isSYSTEM, pc_pct: E && pcSel === 'PCTarget' || (E && d.isAUIPC), imm_pct: E && (pcSel === 'PCTarget' || d.isAUIPC),
      pc4_next: E && !d.isSYSTEM && pcSel === 'PC+4', pct_next: E && pcSel === 'PCTarget', alu_next: E && pcSel === 'ULA', next_pc: E && !d.isSYSTEM
    };
    const bon = {
      pc: F || W || E, amux: F || W || L || ST, mem: F || W || L || ST || WD, instr: W || R, dec: R || E, rf: R || (sg.writeBackEn && fetched),
      rs1: R || E || L || ST, rs2: R || (E && useRs2) || ST, srcb: on.srcb_alu, alu: on.srcb_alu || on.rs1_alu, lsa: on.rs1_lsa,
      lalign: WD, salign: ST, wb: on.wb_rf, pc4: on.pc_adders, pct: on.pc_pct, pcnext: on.next_pc
    };
    this.$.svg.querySelectorAll('[data-w]').forEach(el => el.classList.toggle('on', !!on[el.dataset.w]));
    this.$.svg.querySelectorAll('[data-wl]').forEach(el => el.classList.toggle('on', !!on[el.dataset.wl]));
    this.$.svg.querySelectorAll('[data-b]').forEach(el => el.classList.toggle('on', !!bon[el.dataset.b]));
    const imm = d.isStore ? sg.Simm : d.isBranch ? sg.Bimm : d.isJAL ? sg.Jimm : (d.isLUI || d.isAUIPC) ? sg.Uimm : sg.Iimm;
    const vals = {
      Address: hexs(sg.Address), LoadStoreAddress: hexs(sg.LoadStoreAddress), ReadData: hex(sg.ReadData), instr: hex(c.instr),
      SrcA: hexs(sg.SrcA), imm: fetched ? hexs(imm) : '', SrcB: hexs(sg.SrcB), ALUResult: hexs(sg.ALUResult), LOAD_data: hexs(sg.LOAD_data),
      writeBackData: hexs(sg.writeBackData), rs2: hexs(c.rs2), WriteData: hex(sg.WriteData), PCNext: hexs(sg.PCNext)
    };
    this.$.svg.querySelectorAll('[data-val]').forEach(el => { el.textContent = vals[el.dataset.val] || ''; });
    const bv = { pc: hexs(c.PC), instr: fetched ? '' : '', rs1: hexs(c.rs1), rs2: hexs(c.rs2), pc4: hexs(sg.PCplus4), pct: hexs(sg.PCTarget),
      alu: E ? hexs(sg.ALUResult) : '', lsa: hexs(sg.LoadStoreAddress), mem: '', rf: sg.writeBackEn && fetched && sg.rdId ? `escreve x${sg.rdId}` : '',
      lalign: '', salign: '', dec: fetched ? this.asmAt(this.instrPC) : '', pcnext: E ? pcSel : '' };
    this.$.svg.querySelectorAll('[data-bv]').forEach(el => { el.textContent = bv[el.dataset.bv] || ''; });
    const ctl = (k, txt, hot) => { const el = this.$.svg.querySelector(`[data-ctl="${k}"]`); el.textContent = txt; el.classList.toggle('hot', !!hot); };
    ctl('MemWrite', 'MemWrite = ' + sg.MemWrite, sg.MemWrite);
    ctl('writeBackEn', 'writeBackEn = ' + sg.writeBackEn, sg.writeBackEn);
    ctl('amux', F || W ? 'sel: PC' : 'sel: rs1+imm');
    ctl('srcb', fetched ? (useRs2 ? 'sel: rs2' : 'sel: imm') : '');
    ctl('wb', fetched ? (d.isLoad ? 'load' : d.isJAL || d.isJALR ? 'PC+4' : d.isAUIPC ? 'PCTarget' : d.isLUI ? 'Uimm' : 'ULA') : '');
    ctl('next', '');

    // FSM
    const next = c.halt ? null : F ? 'F-W' : W ? 'W-R' : R ? 'R-E' : E ? (d.isLoad ? 'E-L' : d.isStore ? 'E-S' : 'E-F') : L ? 'L-WD' : WD ? 'WD-F' : 'S-F';
    this.$.fsm.querySelectorAll('.st').forEach(el => el.classList.toggle('cur', el.dataset.s === sg.stateName));
    this.$.fsm.querySelectorAll('[data-t]').forEach(el => el.classList.toggle('next', el.dataset.t === next));
    this.$.fsm.querySelectorAll('[data-tl]').forEach(el => el.classList.toggle('next', el.dataset.tl === next));

    // status e texto
    const done = c.halt;
    const cpi = c.instrs ? (c.cycle / c.instrs).toFixed(2).replace('.', ',') : '—';
    this.$.status.innerHTML = `<span>ciclo <b>${c.cycle}</b></span><span>estado <b>${sg.stateName}</b></span><span>instruções concluídas <b>${c.instrs}</b></span><span>CPI <b>${cpi}</b></span>` +
      (done ? `<span style="color:var(--bad)"><b>parado</b> (${esc(c.halt)})</span>` : '');
    const ipc = this.instrPC;
    const ciclosDa = c.cycle - c.instrStart + 1;
    this.$.now.innerHTML = fetched || !F ? `PC da instrução = ${hexs(ipc)} · <span class="asm">${esc(this.asmAt(ipc))}</span> · ${ciclosDa}º ciclo desta instrução` :
      `PC = ${hexs(c.PC)} · próxima: <span class="asm">${esc(this.asmAt(c.PC))}</span>`;
    this.$.explain.innerHTML = done ? 'O processador executou <b>ebreak</b> e parou. Use ◀ para voltar ciclos ou ⟲ para recomeçar.' : this.explainState(sg, d, pcSel);

    // sinais
    const sigs = [['estado', sg.stateName], ['Address', hex(sg.Address)], ['MemWrite', sg.MemWrite], ['WriteData', sg.MemWrite ? hex(sg.WriteData) : '—'],
      ['WriteMask', sg.MemWrite ? sg.WriteMask.toString(2).padStart(4, '0') : '—'], ['writeBackEn', sg.writeBackEn],
      ['writeBackData', sg.writeBackEn ? hex(sg.writeBackData) : '—'], ['rd', fetched ? 'x' + sg.rdId : '—'], ['PCNext', E ? hex(sg.PCNext) : '—']];
    this.$.sig.innerHTML = sigs.map(([k, v]) => `<div style="display:flex;justify-content:space-between;gap:.5rem"><span class="muted">${k}</span><b>${v}</b></div>`).join('');

    // tabela
    const row = (r, cur) => `<tr${cur ? ' class="cur"' : ''}><td>${r.cycle}</td><td>${r.state}</td><td>${esc(r.asm)}</td><td>${hexs(r.Address)}</td>` +
      `<td class="${r.MemWrite ? 'hot' : ''}">${r.MemWrite}</td><td class="${r.MemWrite ? '' : 'off'}">${hex(r.WriteData)}</td>` +
      `<td class="${r.writeBackEn ? 'hot' : ''}">${r.writeBackEn}</td><td class="${r.writeBackEn ? '' : 'off'}">${hexs(r.writeBackData)}${r.writeBackEn ? ' → x' + r.rd : ''}</td></tr>`;
    const curRow = done ? '' : row({ cycle: c.cycle, state: sg.stateName, asm: F || W ? '(buscando)' : this.asmAt(ipc), Address: sg.Address, MemWrite: sg.MemWrite,
      WriteData: sg.WriteData, writeBackEn: sg.writeBackEn, writeBackData: sg.writeBackData, rd: sg.rdId }, true);
    this.$.tbody.innerHTML = this.rows.slice(-300).map(r => row(r)).join('') + curRow;
    this.$.wrap.scrollTop = this.$.wrap.scrollHeight;

    // registradores
    const ABI = LD.rvasm.ABI, lw = c.lastRegWrite;
    this.$.regs.innerHTML = Array.from(c.regs, (v, i) => `<span class="${lw && lw.reg === i ? 'chg' : ''}"><i>x${i} ${ABI[i]}</i>${(v | 0) === 0 ? '0' : hexs(v) + ((v | 0) < 0 || v > 9 ? '' : '')}</span>`).join('');
    // memória de dados
    const D0 = LD.rvasm.DATA0, end = Math.max(D0 + 16, (this.prog.dataEnd + 3) & ~3);
    let m = '<div class="muted">memória de dados (a partir de 0x200):</div>';
    for (let a = D0; a < Math.min(end, D0 + 64); a += 4) {
      const hot = c.lastWrite && c.lastWrite.addr === a;
      m += `<span style="display:inline-block;margin-right:1rem;${hot ? 'background:var(--accent-soft);font-weight:700' : ''}">${hexs(a)}: ${hex(c.readWord(a))}</span>`;
    }
    this.$.mem.innerHTML = m;
    this.renderCmp();
  }
  explainState(sg, d, pcSel) {
    switch (sg.state) {
      case 0: return '<b>FETCH_INSTR</b>: o PC vai para o endereço da memória (Address = PC). A memória é <b>síncrona</b>: ela só entrega o dado na próxima borda de clock, por isso existe o estado seguinte.';
      case 1: return '<b>WAIT_INSTR</b>: agora ReadData tem a instrução. Na borda, ela é copiada para o registrador <b>instr</b>.';
      case 2: return '<b>FETCH_REGS</b>: a instrução já está decodificada; os campos rs1 e rs2 leem o banco de registradores. Na borda, os valores vão para os registradores <b>rs1</b> e <b>rs2</b>.';
      case 3: {
        if (d.isSYSTEM) return '<b>EXECUTE</b> de <b>ebreak</b>: o PC <i>não</i> avança e o sinal halt vai a 1 na borda — no lab, a simulação termina aqui.';
        let s = '<b>EXECUTE</b>: ';
        if (d.isLoad || d.isStore) s += `calcula o endereço rs1 + imm = <b>${hexs(sg.LoadStoreAddress)}</b> e o PC já recebe PC+4. Próximo estado: <b>${d.isLoad ? 'LOAD' : 'STORE'}</b>.`;
        else if (d.isBranch) s += `a ULA compara rs1 e rs2: o desvio ${sg.takeBranch ? '<b>é tomado</b>, PC ← PCTarget' : '<b>não</b> é tomado, PC ← PC+4'}. Nada é escrito no banco.`;
        else if (d.isJAL) s += 'PC ← PC + imm (PCTarget) e rd ← PC+4 (writeBackEn = 1).';
        else if (d.isJALR) s += 'PC ← (rs1 + imm) calculado pela ULA, e rd ← PC+4.';
        else if (d.isLUI) s += 'rd ← imm << 12 (Uimm); PC ← PC+4.';
        else if (d.isAUIPC) s += 'rd ← PC + (imm << 12) (PCTarget); PC ← PC+4.';
        else s += `a ULA calcula <b>${hexs(sg.ALUResult)}</b>; com writeBackEn = 1, o resultado é gravado em x${sg.rdId} na borda, e o PC recebe PC+4.`;
        return s + ' Esta é a última etapa de quase todas as instruções: 4 ciclos.';
      }
      case 4: return `<b>LOAD</b>: Address = rs1 + imm = <b>${hexs(sg.Address)}</b> vai para a memória. O dado só chega na próxima borda.`;
      case 5: return `<b>WAIT_DATA</b>: ReadData tem a palavra; o alinhador escolhe o byte/meia palavra (lb, lh…) e estende o sinal. Com writeBackEn = 1, <b>${hexs(sg.LOAD_data)}</b> é gravado em x${sg.rdId}. Load = 6 ciclos.`;
      case 6: return `<b>STORE</b>: MemWrite = 1. Na borda, WriteData = ${hex(sg.WriteData)} é escrito em ${hexs(sg.Address & ~3)} com máscara ${sg.WriteMask.toString(2).padStart(4, '0')} (quais bytes mudam). Store = 5 ciclos.`;
    }
    return '';
  }
  renderCmp() {
    const t = this.tally, M = LD.multi;
    const names = { R: 'tipo R (add…)', I: 'imediato (addi…)', load: 'load (lw/lb…)', store: 'store (sw/sb…)', branch: 'desvio (beq…)', jal: 'jal', jalr: 'jalr', lui: 'lui', auipc: 'auipc', sistema: 'ebreak' };
    const slides = { R: M.SLIDES_CYCLES.R, I: M.SLIDES_CYCLES.I, load: M.SLIDES_CYCLES.lw, store: M.SLIDES_CYCLES.sw, branch: M.SLIDES_CYCLES.beq, jal: M.SLIDES_CYCLES.jal };
    let rows = '', N = 0, lab = 0, sl = 0, slOk = true;
    for (const k of Object.keys(names)) {
      if (!t[k]) continue;
      N += t[k].n; lab += t[k].cyc;
      const s = slides[k];
      if (s === undefined) slOk = false; else sl += s * t[k].n;
      rows += `<tr><td>${names[k]}</td><td>${t[k].n}</td><td>${t[k].cyc}</td><td>${s === undefined ? '—' : s * t[k].n}</td><td>${t[k].n}</td></tr>`;
    }
    if (!N) { this.$.cmp.innerHTML = '<p class="hint">Execute o programa (por exemplo com “Executar tudo”) para ver a comparação.</p>'; return; }
    this.$.cmp.innerHTML = `<table class="dpm-cmp"><thead><tr><th>classe</th><th>quantas</th><th>ciclos no lab</th><th>ciclos na FSM dos slides</th><th>ciclos no monociclo</th></tr></thead><tbody>${rows}
      <tr><th>total</th><th>${N}</th><th>${lab} (CPI ${(lab / N).toFixed(2).replace('.', ',')})</th><th>${slOk ? `${sl} (CPI ${(sl / N).toFixed(2).replace('.', ',')})` : 'n/d'}</th><th>${N} (CPI 1)</th></tr></tbody></table>
      <p class="hint">A FSM S0–S10 dos slides não tem lui/auipc/jalr/ebreak (“—”). O monociclo faz tudo em 1 ciclo, mas o ciclo dele precisa caber a instrução mais lenta (lw), então é bem mais longo. O que importa é tempo = ciclos × período.</p>`;
  }
}
if (!customElements.get('datapath-multi')) customElements.define('datapath-multi', DatapathMulti);
LD.multiExamples = EXAMPLES;
})();
