/* Geradores de questões da lição 7 de AOC (multiciclo). Respostas calculadas pelo modelo multicycle.js. */
(function () {
'use strict';
const LD = window.LDAOC, Q = LD.quiz, M = LD.multi;
const code = s => `<span class="mono">${s}</span>`;
const REGS = ['t0', 't1', 't2', 's0', 's1', 'a0', 'a1'];

// instrução aleatória (texto) com sua classe
function randInstr(r) {
  const rd = r.pick(REGS), a = r.pick(REGS), b = r.pick(REGS);
  const k = r.pick(['R', 'R', 'I', 'I', 'lw', 'lw', 'sw', 'beq', 'jal', 'lui', 'lb', 'sb', 'jalr']);
  const off = 4 * r.int(0, 3);
  switch (k) {
    case 'R': return { k: 'R', txt: `${r.pick(['add', 'sub', 'and', 'or', 'xor', 'slt'])} ${rd}, ${a}, ${b}` };
    case 'I': return { k: 'I', txt: `${r.pick(['addi', 'andi', 'ori', 'slti'])} ${rd}, ${a}, ${r.int(-8, 20)}` };
    case 'lw': return { k: 'load', txt: `lw ${rd}, ${off}(${a})` };
    case 'lb': return { k: 'load', txt: `lb ${rd}, ${r.int(0, 3)}(${a})` };
    case 'sw': return { k: 'store', txt: `sw ${b}, ${off}(${a})` };
    case 'sb': return { k: 'store', txt: `sb ${b}, ${r.int(0, 3)}(${a})` };
    case 'beq': return { k: 'branch', txt: `${r.pick(['beq', 'bne', 'blt'])} ${a}, ${b}, rotulo` };
    case 'jal': return { k: 'jal', txt: 'jal ra, funcao' };
    case 'jalr': return { k: 'jalr', txt: 'jalr zero, 0(ra)' };
    case 'lui': return { k: 'lui', txt: `lui ${rd}, 0x${r.int(1, 0xfff).toString(16)}` };
  }
}
const LAB = { R: 4, I: 4, load: 6, store: 5, branch: 4, jal: 4, jalr: 4, lui: 4 };
const SLIDES = { R: 4, I: 4, load: 5, store: 4, branch: 3, jal: 4 };

Q.register('aoc07-cycles', r => {
  const ins = randInstr(r);
  const right = LAB[ins.k];
  const { choices, answer } = Q.shuffleChoices(r, String(right), ['3', '4', '5', '6', '1'].filter(x => x !== String(right)).slice(0, 3));
  return {
    html: `No processador multiciclo <b>do lab</b> (riscvmulti.sv), quantos ciclos leva ${code(ins.txt)}?`,
    choices, answer,
    explain: ins.k === 'load' ? 'Load: FETCH_INSTR, WAIT_INSTR, FETCH_REGS, EXECUTE, LOAD, WAIT_DATA = 6.'
      : ins.k === 'store' ? 'Store: os 4 estados comuns + STORE = 5.'
      : 'Todas as outras terminam em EXECUTE: FETCH_INSTR, WAIT_INSTR, FETCH_REGS, EXECUTE = 4.'
  };
});

const STATE_QS = [
  { q: 'Em que estado do lab o sinal <b>MemWrite</b> vale 1?', a: 'STORE', w: ['EXECUTE', 'WAIT_DATA', 'LOAD'], e: 'Só o store escreve na memória, e a escrita acontece no estado STORE, depois que o endereço já foi calculado.' },
  { q: `Em que estado um ${code('lw')} escreve o registrador de destino (writeBackEn = 1)?`, a: 'WAIT_DATA', w: ['LOAD', 'EXECUTE', 'FETCH_REGS'], e: 'O dado só existe em ReadData no WAIT_DATA, um ciclo depois de o endereço ir para a memória no LOAD.' },
  { q: `Em que estado um ${code('add')} escreve o registrador de destino?`, a: 'EXECUTE', w: ['WAIT_DATA', 'FETCH_REGS', 'STORE'], e: 'Instruções de ULA, jal, jalr, lui e auipc escrevem rd em EXECUTE (writeBackEn = 1).' },
  { q: 'Em que estado do lab o PC recebe o endereço da próxima instrução?', a: 'EXECUTE', w: ['FETCH_INSTR', 'WAIT_INSTR', 'FETCH_REGS'], e: 'No riscvmulti.sv, PC <= PCNext acontece em EXECUTE, para todas as instruções (menos as de sistema).' },
  { q: 'Em que estado a instrução lida é guardada no registrador <span class="mono">instr</span>?', a: 'WAIT_INSTR', w: ['FETCH_INSTR', 'FETCH_REGS', 'EXECUTE'], e: 'A memória é síncrona: o endereço vai em FETCH_INSTR e a instrução chega em ReadData no WAIT_INSTR, que a copia para instr.' },
  { q: 'Por que o processador do lab precisa dos estados WAIT_INSTR e WAIT_DATA?', a: 'porque a memória é síncrona: o dado sai um ciclo depois do endereço', w: ['para esperar a ULA terminar a conta', 'para dar tempo de o banco de registradores ser escrito', 'para evitar conflito entre duas instruções no pipeline'], e: 'mem.sv registra a leitura na borda (rd <= RAM[a]).' },
  { q: 'Nos slides (FSM S0–S10), em que estado o <b>PC + 4</b> é gravado no PC?', a: 'S0 (Fetch)', w: ['S1 (Decode)', 'S7 (ALUWB)', 'S9 (JAL)'], e: 'Em S0 a ULA calcula PC + 4 e ResultSrc = 10 manda o resultado direto ao PC (PCWrite = 1).' },
  { q: 'Nos slides, para que serve o registrador <span class="mono">OldPC</span>?', a: 'guardar o PC da instrução atual, porque o PC já foi incrementado na busca', w: ['guardar o PC da instrução anterior para o ret', 'guardar o endereço de retorno do jal', 'guardar PC + 4 para o próximo ciclo'], e: 'Desvio (PC + imm em S1) e jal (PC + 4 em S9) precisam do endereço da própria instrução.' }
];
Q.register('aoc07-state', r => {
  const s = r.pick(STATE_QS);
  const { choices, answer } = Q.shuffleChoices(r, s.a, s.w);
  return { html: s.q, choices: choices.map(c => /^[A-Z_]+$/.test(c) ? code(c) : c), answer, explain: s.e };
});

Q.register('aoc07-program', r => {
  const n = r.int(4, 6);
  const prog = Array.from({ length: n }, () => randInstr(r)).filter(x => x.k !== 'jalr' && x.k !== 'jal' && x.k !== 'branch');
  while (prog.length < 4) prog.push({ k: 'R', txt: 'add t0, t1, t2' });
  const total = prog.reduce((s, x) => s + LAB[x.k], 0);
  const cpi = total / prog.length;
  const askCpi = r() < 0.4;
  const list = '<pre class="mono" style="margin:.4rem 0">' + prog.map(x => '    ' + x.txt).join('\n') + '</pre>';
  if (askCpi) {
    const right = cpi.toFixed(2).replace('.', ',');
    const wr = [(total / (prog.length + 1)).toFixed(2), (cpi + 0.5).toFixed(2), '4,00', '6,00'].map(x => String(x).replace('.', ','));
    const { choices, answer } = Q.shuffleChoices(r, right, wr);
    return { html: 'Qual o CPI deste trecho no multiciclo do lab (sem contar o que vem antes ou depois)?' + list, choices, answer,
      explain: `Ciclos: ${prog.map(x => LAB[x.k]).join(' + ')} = ${total}. CPI = ${total} / ${prog.length} = ${right}.` };
  }
  return {
    html: 'Quantos ciclos o multiciclo do lab leva para executar este trecho?' + list,
    input: { placeholder: 'número de ciclos', check: s => {
      const v = parseInt(s, 10);
      return v === total ? { ok: true } : { ok: false, msg: `Resposta: ${total}.` };
    } },
    explain: `Load = 6, store = 5, o resto = 4: ${prog.map(x => LAB[x.k]).join(' + ')} = ${total}.`
  };
});

Q.register('aoc07-slides', r => {
  const opts = [['lw', 'load'], ['sw', 'store'], ['add', 'R'], ['addi', 'I'], ['beq', 'branch'], ['jal', 'jal']];
  const [name, k] = r.pick(opts);
  const right = SLIDES[k];
  const { choices, answer } = Q.shuffleChoices(r, String(right), ['3', '4', '5', '6'].filter(x => x !== String(right)));
  const path = { load: 'S0 S1 S2 S3 S4', store: 'S0 S1 S2 S5', R: 'S0 S1 S6 S7', I: 'S0 S1 S8 S7', branch: 'S0 S1 S10', jal: 'S0 S1 S9 S7' }[k];
  return { html: `Na FSM <b>dos slides</b> (S0–S10), quantos ciclos leva um ${code(name)}?`, choices, answer,
    explain: `Caminho: ${path} → ${right} ciclos. (No lab seriam ${LAB[k]}.)` };
});

Q.register('aoc07-address', r => {
  const st = r.pick(['FETCH_INSTR', 'WAIT_INSTR', 'LOAD', 'STORE']);
  const pc = 4 * r.int(1, 30), base = 0x200 + 4 * r.int(0, 8), off = 4 * r.int(0, 4);
  const isLoad = st !== 'STORE';
  const ins = isLoad ? `lw t0, ${off}(s0)` : `sw t0, ${off}(s0)`;
  const lsa = base + off;
  const right = (st === 'FETCH_INSTR' || st === 'WAIT_INSTR') ? pc : lsa;
  const h = v => '0x' + v.toString(16);
  const { choices, answer } = Q.shuffleChoices(r, h(right), [h(pc), h(lsa), h(pc + 4), h(base)].filter(x => x !== h(right)));
  return {
    html: `A instrução ${code(ins)} está no endereço ${code(h(pc))} e s0 = ${code(h(base))}. No estado ${code(st)}, quanto vale o sinal ${code('Address')}?`,
    choices: choices.map(code), answer,
    explain: (right === lsa ? `Em ${st} a memória precisa do <b>dado</b>, cujo endereço é rs1 + imediato = ${h(base)} + ${off} = ${h(lsa)}.` : `Em ${st} a memória ainda está entregando a <b>instrução</b>, então o endereço é o do PC.`)
  };
});

LD.quizAoc07 = { LAB, SLIDES };
// confere a tabela do quiz contra o modelo: um número errado aqui quebraria as respostas
if (M && M.SLIDES_CYCLES.lw !== SLIDES.load) console.warn('aoc-07: tabela de ciclos dos slides diferente do modelo');
})();
