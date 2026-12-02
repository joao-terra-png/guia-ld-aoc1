/*
 * <mono-sim> — caminho de dados do processador monociclo (Harris & Harris, RISC-V) com o caminho de cada classe de instrução
 * destacado e a linha da tabela de controle correspondente. Depende de simkit.js e aoc.js.
 */
(function () {
'use strict';
const LD = window.LDAOC, K = LD.kit, C = LD.aoc;

// fios: [id, caminho SVG]
const WIRES = [
  ['pc', 'M110 235 H140'], ['pcadd', 'M125 235 V60 H150'], ['four', 'M132 90 H150'],
  ['p4', 'M200 75 H212 V12'], ['p4pc', 'M212 12 H12 V215 H22'], ['p4res', 'M212 12 H815 V277 H830'],
  ['mpc', 'M40 235 H60'], ['tgtin', 'M125 235 V132 H520 V65 H540'],
  ['imm', 'M285 385 H330'], ['immalu', 'M430 385 H478 V297 H490'], ['immtgt', 'M478 385 H525 V95 H540'],
  ['tgt', 'M600 80 H625 V26 H5 V250 H22'],
  ['ins', 'M250 240 H285 V190'], ['rs1', 'M285 190 H320'], ['rs2', 'M285 240 V225 H320'], ['rd', 'M285 240 V260 H320'], ['insimm', 'M285 260 V385'], ['ctl', 'M285 385 V420 H250'],
  ['rd1', 'M450 200 H540'], ['rd2', 'M450 268 H490'], ['rd2wd', 'M465 268 V345 H645 V282 H660'],
  ['alub', 'M510 280 H540'], ['alur', 'M610 235 H660'], ['alures', 'M630 235 V172 H805 V215 H830'],
  ['rdata', 'M780 247 H830'], ['result', 'M850 246 H870 V452 H300 V297 H320'], ['zero', 'M598 190 H640']
];
const BLOCKS = {
  pcmux: '<path d="M22 205 L40 213 V257 L22 265 Z"/>',
  pc: '<rect x="60" y="210" width="50" height="50" rx="4"/><text class="bt" x="85" y="240">PC</text>',
  imem: '<rect x="140" y="180" width="110" height="120" rx="4"/><text class="bt" x="195" y="232">Memória de</text><text class="bt" x="195" y="248">instruções</text>',
  add4: '<rect x="150" y="45" width="50" height="60" rx="4"/><text class="bt" x="175" y="80">+</text><text class="bs" x="141" y="94">4</text>',
  rf: '<rect x="320" y="170" width="130" height="150" rx="4"/><text class="bt" x="385" y="300">Banco de</text><text class="bt" x="385" y="314">registradores</text><text class="bs" x="338" y="194">A1</text><text class="bs" x="338" y="229">A2</text><text class="bs" x="338" y="264">A3</text><text class="bs" x="342" y="294">WD3</text><text class="bs" x="430" y="204">RD1</text><text class="bs" x="430" y="272">RD2</text>',
  ext: '<rect x="330" y="365" width="100" height="40" rx="4"/><text class="bt" x="380" y="390">Extend</text>',
  srcmux: '<path d="M490 255 L510 263 V302 L490 310 Z"/>',
  alu: '<path d="M540 170 L610 200 V270 L540 300 V250 L555 235 L540 220 Z"/><text class="bt" x="585" y="240">ULA</text>',
  addt: '<rect x="540" y="50" width="60" height="60" rx="4"/><text class="bt" x="570" y="85">+</text>',
  dmem: '<rect x="660" y="190" width="120" height="120" rx="4"/><text class="bt" x="720" y="292">Memória</text><text class="bt" x="720" y="306">de dados</text><text class="bs" x="672" y="239">A</text><text class="bs" x="676" y="286">WD</text><text class="bs" x="764" y="251">RD</text>',
  resmux: '<path d="M830 200 L850 208 V284 L830 292 Z"/>',
  ctrl: '<rect x="140" y="345" width="110" height="95" rx="10"/><text class="bt" x="195" y="388">Unidade de</text><text class="bt" x="195" y="404">controle</text>'
};
const CLASSES = {
  lw:  { ex: 'lw s1, 8(s0)', row: 'lw', f3: '010', op5: 0, f75: 0, blocks: 'pcmux pc imem add4 rf ext srcmux alu dmem resmux ctrl', wires: 'pc pcadd four p4 p4pc mpc ins rs1 rd insimm imm immalu ctl rd1 alub alur rdata result',
    say: 'Endereço = rs1 + imediato (ULA). A memória de dados lê esse endereço e o dado volta pelo mux ResultSrc = 01 até o banco (rd). É o caminho mais longo: passa pelas duas memórias.' },
  sw:  { ex: 'sw s1, 8(s0)', row: 'sw', f3: '010', op5: 1, f75: 0, blocks: 'pcmux pc imem add4 rf ext srcmux alu dmem ctrl', wires: 'pc pcadd four p4 p4pc mpc ins rs1 rs2 insimm imm immalu ctl rd1 rd2wd alub alur',
    say: 'Mesmo cálculo de endereço do lw, mas rs2 vai para o WD da memória e MemWrite = 1. RegWrite = 0: nada volta ao banco, por isso ResultSrc é “x” (tanto faz).' },
  R:   { ex: 'sub s2, s0, s1', row: 'R', f3: '000', op5: 1, f75: 1, blocks: 'pcmux pc imem add4 rf srcmux alu resmux ctrl', wires: 'pc pcadd four p4 p4pc mpc ins rs1 rs2 rd ctl rd1 rd2 alub alures result',
    say: 'ALUSrc = 0 escolhe RD2 (um registrador) para a ULA. O resultado da ULA vai direto ao banco (ResultSrc = 00). funct7₅ = 1 e op₅ = 1 fazem o decodificador da ULA escolher sub.' },
  I:   { ex: 'addi s2, s0, -7', row: 'I', f3: '000', op5: 0, f75: 1, blocks: 'pcmux pc imem add4 rf ext srcmux alu resmux ctrl', wires: 'pc pcadd four p4 p4pc mpc ins rs1 rd insimm imm immalu ctl rd1 alub alures result',
    say: 'Igual ao tipo R, mas ALUSrc = 1 escolhe o imediato estendido. Aqui o bit 30 da instrução faz parte do imediato (−7), por isso o decodificador olha op₅ = 0 e escolhe add mesmo com esse bit em 1.' },
  beqT: { ex: 'beq s0, s1, laço (s0 = s1)', row: 'beq', f3: '000', op5: 1, f75: 0, zero: 1, blocks: 'pcmux pc imem add4 rf ext srcmux alu addt ctrl', wires: 'pc pcadd four p4 mpc tgtin ins rs1 rs2 insimm imm immtgt ctl rd1 rd2 alub zero tgt',
    say: 'A ULA subtrai rs1 − rs2. Deu zero (são iguais): Zero = 1, então PCSrc = Branch · Zero = 1 e o PC recebe PC + imediato (PCTarget).' },
  beqN: { ex: 'beq s0, s1, laço (s0 ≠ s1)', row: 'beq', f3: '000', op5: 1, f75: 0, zero: 0, blocks: 'pcmux pc imem add4 rf ext srcmux alu addt ctrl', wires: 'pc pcadd four p4 p4pc mpc tgtin ins rs1 rs2 insimm imm immtgt ctl rd1 rd2 alub zero',
    say: 'O alvo é calculado mesmo assim (o hardware calcula tudo em paralelo), mas Zero = 0 → PCSrc = 0, e o PC segue para PC + 4.' },
  jal: { ex: 'jal ra, funcao', row: 'jal', f3: '—', blocks: 'pcmux pc imem add4 ext addt resmux rf ctrl', wires: 'pc pcadd four p4 p4res mpc tgtin ins rd insimm imm immtgt ctl tgt result',
    say: 'Dois caminhos ao mesmo tempo: PC + imediato vai para o PC (Jump = 1 → PCSrc = 1), e PC + 4 vai para rd pelo mux ResultSrc = 10. A ULA não é usada.' }
};
const CTL_AT = { // onde escrever cada sinal [x, y]
  RegWrite: [385, 160], ImmSrc: [380, 438], ALUSrc: [500, 245], ALUControl: [575, 320], MemWrite: [720, 180], ResultSrc: [840, 190], PCSrc: [52, 284]
};

class MonoSim extends K.Base {
  connectedCallback() {
    if (this._init) return; this._init = true;
    this.cls = this.getAttribute('start') || 'lw';
    const names = { lw: 'lw', sw: 'sw', R: 'tipo R', I: 'addi', beqT: 'beq (desvia)', beqN: 'beq (não desvia)', jal: 'jal' };
    this.innerHTML = `<div class="sim mono-sim"><h3 class="sim-title">${K.esc(this.getAttribute('heading') || 'O caminho de cada instrução no monociclo')}</h3>
  <div class="sim-toolbar"><div class="seg ms-cls" role="group" aria-label="instrução">${Object.keys(CLASSES).map(k => `<button type="button" data-k="${k}" aria-pressed="${k === this.cls}">${names[k]}</button>`).join('')}</div>
    <button type="button" class="btn small ms-examb" aria-pressed="false">Modo prova</button></div>
  <div class="dpm-now ms-now"></div>
  <div class="ms-exam" hidden>
    <p class="small">Preencha os sinais desta instrução como na prova (use <span class="mono">x</span> onde tanto faz) e clique em Corrigir. A explicação e a tabela ficam escondidas até você terminar.</p>
    <div class="ms-fields">${[...C.mono.SIGS, 'ALUControl'].map(k => `<label><span>${k}</span><input type="text" class="num mono" data-sig="${k}" size="3" maxlength="3" autocomplete="off" spellcheck="false"></label>`).join('')}</div>
    <div class="sim-toolbar"><button type="button" class="btn small primary ms-grade">Corrigir</button><button type="button" class="btn small ms-show">Mostrar resposta</button></div>
    <div class="sim-msg ms-emsg" aria-live="polite"></div>
  </div>
  <svg class="dpm-svg ms-svg" viewBox="0 0 900 465" role="img" aria-label="Caminho de dados do monociclo; os blocos e fios usados pela instrução escolhida ficam destacados."></svg>
  <div class="dpm-explain ms-say" aria-live="polite"></div>
  <h4 class="ms-tabh" style="margin:1rem 0 .4rem">Tabela do decodificador principal</h4>
  <div class="table-wrap"><table class="dpm-table ms-tab"></table></div>
  <p class="ms-alu small"></p></div>`;
    this.querySelector('.ms-cls').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; this.cls = b.dataset.k;
      this.querySelectorAll('.ms-cls button').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); this.resetExam(); this.render();
    });
    this.exam = false; this.revealed = false;
    this.querySelector('.ms-examb').addEventListener('click', e => {
      this.exam = !this.exam; e.currentTarget.setAttribute('aria-pressed', String(this.exam)); this.resetExam(); this.render();
    });
    this.querySelector('.ms-grade').addEventListener('click', () => this.grade(false));
    this.querySelector('.ms-show').addEventListener('click', () => this.grade(true));
    this.querySelector('.ms-fields').addEventListener('keydown', e => { if (e.key === 'Enter') this.grade(false); });
    this.render();
  }
  expected() { const c = CLASSES[this.cls]; return C.mono.monoExpected(c.row, c.f3, c.op5, c.f75); }
  resetExam() {
    this.revealed = false;
    this.querySelectorAll('.ms-fields input').forEach(i => { i.value = ''; i.classList.remove('ok', 'no'); i.removeAttribute('aria-invalid'); });
    const m = this.querySelector('.ms-emsg'); m.className = 'sim-msg ms-emsg'; m.textContent = '';
  }
  grade(show) {
    const exp = this.expected(), ins = [...this.querySelectorAll('.ms-fields input')];
    if (show) ins.forEach(i => { i.value = exp[i.dataset.sig]; });
    const ans = {}; ins.forEach(i => { ans[i.dataset.sig] = i.value; });
    const res = C.mono.monoGrade(exp, ans), wrong = Object.keys(res).filter(k => !res[k]);
    ins.forEach(i => { const ok = res[i.dataset.sig]; i.classList.toggle('ok', ok); i.classList.toggle('no', !ok); i.setAttribute('aria-invalid', String(!ok)); });
    const m = this.querySelector('.ms-emsg');
    if (show) { m.className = 'sim-msg ms-emsg'; m.textContent = 'Resposta preenchida. Leia a explicação abaixo e tente outra instrução.'; }
    else if (!wrong.length) { m.className = 'sim-msg ms-emsg ok'; m.textContent = 'Tudo certo! A explicação apareceu abaixo.'; }
    else { m.className = 'sim-msg ms-emsg no'; m.textContent = `${wrong.length === 1 ? 'Confira o sinal' : 'Confira os sinais'}: ${wrong.join(', ')}. Dica: siga os fios acesos no desenho.`; }
    if (show || !wrong.length) { this.revealed = true; this.render(); }
  }
  render() {
    const c = CLASSES[this.cls], row = C.mono.MAIN[c.row];
    const on = new Set(c.wires.split(' ')), bon = new Set(c.blocks.split(' '));
    const alu = c.row === 'jal' ? null : C.mono.aluDecoder(row.ALUOp, c.f3, c.op5, c.f75);
    const pcsrc = c.row === 'jal' ? 1 : c.row === 'beq' ? c.zero : 0;
    const sig = { RegWrite: row.RegWrite, ImmSrc: row.ImmSrc, ALUSrc: row.ALUSrc, ALUControl: alu || 'xxx', MemWrite: row.MemWrite, ResultSrc: row.ResultSrc, PCSrc: String(pcsrc) };
    let s = '<defs><marker id="ms-ar" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L8 4 L0 8 Z" class="arrow"/></marker></defs>';
    for (const [id, d] of WIRES) s += `<path class="w${on.has(id) ? ' on' : ''}" d="${d}"/>`;
    for (const k in BLOCKS) s += `<g class="blk${bon.has(k) ? ' on' : ''}">${BLOCKS[k]}</g>`;
    const lbl = (x, y, t, id) => `<text class="wl${on.has(id) ? ' on' : ''}" x="${x}" y="${y}">${t}</text>`;
    s += lbl(286, 186, 'rs1', 'rs1') + lbl(296, 221, 'rs2', 'rs2') + lbl(296, 256, 'rd', 'rd') + lbl(288, 380, 'imm', 'imm') + lbl(214, 30, 'PCPlus4', 'p4') +
      lbl(470, 196, 'SrcA', 'rd1') + lbl(616, 230, 'ALUResult', 'alur') + lbl(612, 186, 'Zero', 'zero') + lbl(628, 22, 'PCTarget', 'tgt') + lbl(440, 380, 'ImmExt', 'imm') +
      lbl(785, 243, 'ReadData', 'rdata') + lbl(700, 448, 'Result', 'result') + lbl(142, 458, 'op, funct3, funct7₅', 'ctl');
    s += '<text class="bs" x="25" y="220">0</text><text class="bs" x="25" y="256">1</text><text class="bs" x="494" y="271">0</text><text class="bs" x="494" y="300">1</text>' +
      '<text class="bs" x="836" y="219">00</text><text class="bs" x="836" y="250">01</text><text class="bs" x="836" y="281">10</text>';
    const hide = this.exam && !this.revealed;
    this.querySelector('.ms-exam').hidden = !this.exam;
    for (const el of this.querySelectorAll('.ms-say, .ms-tab, .ms-alu, .ms-tabh')) el.hidden = hide;
    for (const k in CTL_AT) { const [x, y] = CTL_AT[k], v = hide ? '?' : sig[k]; s += `<text class="ctl${/1/.test(v) && !/x/.test(v) ? ' hot' : ''}" x="${x}" y="${y}" text-anchor="middle">${k} = ${v}</text>`; }
    this.querySelector('.ms-svg').innerHTML = s;
    this.querySelector('.ms-now').innerHTML = `<span class="asm">${K.esc(c.ex)}</span>`;
    this.querySelector('.ms-say').innerHTML = c.say;
    const keys = Object.keys(C.mono.MAIN);
    this.querySelector('.ms-tab').innerHTML = `<thead><tr><th>instrução</th><th>op</th>${C.mono.SIGS.map(k => `<th>${k}</th>`).join('')}</tr></thead><tbody>` +
      keys.map(k => { const r = C.mono.MAIN[k]; return `<tr class="${k === c.row ? 'cur' : ''}"><td>${k === 'R' ? 'tipo R' : k === 'I' ? 'tipo I (ULA)' : k}</td><td>${r.op}</td>${C.mono.SIGS.map(g => `<td class="${r[g] === '1' ? 'hot' : /x/.test(r[g]) ? 'off' : ''}">${r[g]}</td>`).join('')}</tr>`; }).join('') + '</tbody>';
    this.querySelector('.ms-alu').innerHTML = alu ? `Decodificador da ULA: ALUOp = ${row.ALUOp}${row.ALUOp === '10' ? `, funct3 = ${c.f3}, op₅ = ${c.op5}, funct7₅ = ${c.f75}` : ''} → <b>ALUControl = ${alu}</b> (${C.alu.ALUCTL[alu]}). PCSrc = Branch · Zero + Jump = <b>${pcsrc}</b>.`
      : `No jal a ULA não é usada (ALUOp = xx). PCSrc = Branch · Zero + Jump = <b>1</b>.`;
  }
}
K.define('mono-sim', MonoSim);
})();
